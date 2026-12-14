import {StationManager} from "./managers/StationManager.js";
import {StreetManager} from "./managers/StreetManager.js";
import {UtilityManager} from './managers/UtilityManager.js';
import {ChanceDeck, CommunityChestDeck} from './decks/decks.js';
import {DeckFactory} from "./decks/DeckFactory.js";

import {
    type Card,
    CashCard,
    ManyPlayersPayOnePlayerCard,
    OnePlayerPayManyPlayersCard,
    PlayerPayForHisHousesCard,
    PrisonExitCard,
    ReplaceIntoPrisonCard,
    ReplacePlayerDeltaCard,
    ReplacePlayerOnPositionCard,
    ReplaceToNearestStation,
    ReplaceToNearestUtility,
} from './decks/cards.js';
import {PlayersQueue} from "./PlayersQueue.js";
import {Board, type BoardMoveResult, SpaceType} from "./Board.js";
import type {Manager} from "./managers/Manager.js";

enum GameState {
    Normal,
    WaitForBuyDecision
}

type WaitForBuyDecision = {playerId:string, spaceId:string, propertyType:SpaceType};

type MoveOperation = (x:BoardMoveResult) => void;
type CardOperation = (card:Card, playerId:string) => void;


export class Game {

    #state:GameState;

    #playersCash:Map<string, number>;
    #playersInPrison:Set<string>;
    #waitingForBuyDecisionPlayer:WaitForBuyDecision|null;

    #taxes:Map<string, number> = new Map<string, number>([["4", 100], ["38", 200]]);

    #playersQueue:PlayersQueue;

    #stationManager:StationManager;
    #streetManager:StreetManager;
    #utilityManager:UtilityManager;

    #board:Board;

    #chanceDeck:ChanceDeck;
    #communityChestDeck:CommunityChestDeck;

    #events:any[] = [];

    constructor(playersId:string[]) {
        this.#playersCash = new Map<string, number>();
        playersId.forEach(x => this.#playersCash.set(x, 1500));
        this.#stationManager = new StationManager(playersId);
        this.#streetManager = new StreetManager(playersId);
        this.#utilityManager = new UtilityManager(playersId);
        this.#chanceDeck = DeckFactory.createChanceDeck();
        this.#communityChestDeck = DeckFactory.createCommunityChestDeck();
        this.#playersQueue = new PlayersQueue(playersId);
        this.#playersInPrison = new Set<string>;
        this.#state = GameState.Normal;
        this.#board = new Board(playersId);
        this.#waitingForBuyDecisionPlayer = null;
    }

    #getPlayerCash(playerId:string):number{
        let cash = this.#playersCash.get(playerId);
        if (cash === undefined) throw Error("Player for getting cash not found");
        return cash;
    }

    #setPlayerCash(playerId:string, newCash:number){
        this.#getPlayerCash(playerId); // checking player existing
        this.#playersCash.set(playerId, newCash);
    }

    #getTaxByPosition(position:string){
        let tax = this.#taxes.get(position)
        if (tax === undefined) throw Error("No tax find on this position")
        return tax;
    }

    #getManagerBySpaceType(spaceType:SpaceType):Manager{
        if (spaceType === SpaceType.Street) return this.#streetManager;
        else if (spaceType === SpaceType.Station) return this.#stationManager;
        else if (spaceType === SpaceType.Utility) return this.#utilityManager;
        else throw Error("Not find manager for this space type");
    }

    getEvents(){
        let temp = Array.from(this.#events);
        this.#events = [];
        return temp;
    }

    buyProperty(playerId:string, decision:boolean){
        if (!decision) return;
        let waitedPlayerInfo = this.#waitingForBuyDecisionPlayer;
        if (waitedPlayerInfo === null || waitedPlayerInfo.playerId !== playerId) throw Error("Player have no permissions for buy this property");

        let playerCash = this.#getPlayerCash(playerId);
        let propertyManager = this.#getManagerBySpaceType(waitedPlayerInfo.propertyType);
        if (playerCash < propertyManager.getPropertyPrice(waitedPlayerInfo.spaceId)) throw Error("Player have no money for buy this property");
        let newPlayerCash = playerCash - propertyManager.getPropertyPrice(waitedPlayerInfo.spaceId)
        this.#setPlayerCash(playerId, newPlayerCash);
        propertyManager.makePropertyOwner(playerId, waitedPlayerInfo.spaceId);
        this.#events.push({
            type:"PLAYER_BUY_PROPERTY",
            playerId:playerId,
            propertyPrice:propertyManager.getPropertyPrice(waitedPlayerInfo.spaceId),
            newPlayerCash:newPlayerCash,
            propertyId:waitedPlayerInfo.spaceId,
            propertyType:waitedPlayerInfo.propertyType.toString()
        });
        this.#state = GameState.Normal;


    }

    doMove(){
        if (this.#state !== GameState.Normal) throw Error("Cant move when game in state: " + this.#state.toString())

        this.#playersQueue.nextTurn();
        let currentPlayerIdMove = this.#playersQueue.getByCurrentTurnPlayer();
        let moveResult = this.#board.movePlayerForward(currentPlayerIdMove);
        this.#events.push({type:"CHANGED_POSITION_BY_DICE", details:moveResult});
        if (moveResult.passGo){
            let oldPlayerCash = this.#getPlayerCash(moveResult.playerId);
            this.#setPlayerCash(moveResult.playerId, oldPlayerCash + 200);
            this.#events.push({
                type:"PASS_GO",
                playerId:moveResult.playerId,
                cashBonus:200,
                newPlayerCash:this.#getPlayerCash(moveResult.playerId)
            })
        }
        this.#applySpaceAction(moveResult);
    }


    #removePlayer(playerId:string){
        this.#playersCash.delete(playerId);
        this.#playersInPrison.delete(playerId);
        this.#playersQueue.removePlayer(playerId);
        this.#utilityManager.removePlayer(playerId);
        this.#streetManager.removePlayer(playerId);
        this.#stationManager.removePlayer(playerId);
        this.#board.removePlayer(playerId);
    }

    #bankruptsRemove(){
        let bankruptsId = this.#playersCash.entries()
            .filter(([playerId, cash]) => cash < 0)
            .map(([key,]) => key)
            .toArray();

        bankruptsId.forEach(x => {
            this.#removePlayer(x);
            this.#events.push({type: "BANKRUPTED", playerId:x});
        })
    }


    #applySpaceAction(moveResult:BoardMoveResult):void{
        let action = this.#spaceActions.get(moveResult.endPositionSpaceType);
        if (action === undefined) throw Error("Not implemented action for this space type");
        action(moveResult);
    }

    #applyCardAction(playerId:string, card:Card){
        let action = this.#cardsActions.get(card.constructor);
        if (action === undefined) throw Error("Not implemented action for this card");
        action(card, playerId);
    }

    #processStayingInPropertySpace(manager:Manager, boardMoveResult:BoardMoveResult, eventName:string):void{
        console.log(boardMoveResult);
         let propertyOwnerId = manager.getPropertyOwner(boardMoveResult.positions.endPosition);
                if (propertyOwnerId !== null){
                    let parkingCost = manager.getParkingCost(boardMoveResult.positions.endPosition, boardMoveResult.dices.firstDice+boardMoveResult.dices.secondDice);
                    let currentPropertyOwnerCash = this.#getPlayerCash(propertyOwnerId);
                    let currentParkedPlayerCash = this.#getPlayerCash(boardMoveResult.playerId);

                    if (currentParkedPlayerCash - parkingCost > 0){
                        this.#setPlayerCash(propertyOwnerId, currentPropertyOwnerCash + parkingCost);
                        this.#setPlayerCash(boardMoveResult.playerId, currentPropertyOwnerCash - parkingCost);
                        this.#events.push({
                            type:eventName,
                            cost:parkingCost,
                            fromPlayer:boardMoveResult.playerId,
                            toPlayer:propertyOwnerId});
                    }
                    else this.#bankruptsRemove();
                }
                else {
                    if (this.#getPlayerCash(boardMoveResult.playerId) > manager.getPropertyPrice(boardMoveResult.positions.endPosition)){
                        this.#state = GameState.WaitForBuyDecision;
                        this.#waitingForBuyDecisionPlayer = {playerId:boardMoveResult.playerId, spaceId:boardMoveResult.positions.endPosition, propertyType:boardMoveResult.endPositionSpaceType};
                        this.#events.push({type:"WAIT_FOR_BUY_DECISION", playerId:boardMoveResult.playerId});
                    }
                }
    }

    #spaceActions: Map<SpaceType, MoveOperation> = new Map<SpaceType, MoveOperation>(
        [
            [SpaceType.Tax, r => {
                let currentPlayerCash = this.#getPlayerCash(r.playerId);
                let tax = this.#getTaxByPosition(r.positions.endPosition);
                this.#setPlayerCash(r.playerId, currentPlayerCash - tax);
                this.#events.push({type:"PAY_TAX", playerId:r.playerId, tax:tax, newPlayerCash:currentPlayerCash - tax});
                this.#bankruptsRemove();
            }],
            [SpaceType.Street, r =>
                this.#processStayingInPropertySpace(this.#streetManager, r, "PAY_FOR_STREET")],
            [SpaceType.Utility, r =>
                this.#processStayingInPropertySpace(this.#utilityManager, r, "PAY_FOR_UTILITY")],
            [SpaceType.Station, r =>
                this.#processStayingInPropertySpace(this.#stationManager, r, "PAY_FOR_STATION")],

            [SpaceType.SendingToPrison, r => {
                let currentPlayerCash = this.#getPlayerCash(r.playerId);
                let tax = 50;
                this.#setPlayerCash(r.playerId, currentPlayerCash - tax);
                this.#board.movePlayerToPrison(r.playerId);
                this.#events.push({
                    type:"REPLACED_IN_PRISON",
                    playerId:r.playerId,
                    tax:tax,
                    newPlayerCash:currentPlayerCash - tax,
                    newPlayerPosition:10});
                this.#bankruptsRemove();
            }],
            [SpaceType.Chance, r => {
                let card = this.#chanceDeck.getCard();
                if (card === null) return;
                this.#applyCardAction(r.playerId, card);
            }],
            [SpaceType.CommunityChest, r => {
                let card = this.#communityChestDeck.getCard();
                if (card === null) return;
                this.#applyCardAction(r.playerId, card);
            }],

            [SpaceType.Prison, r => {return}],
            [SpaceType.Nothing, r => {return}],


        ]
    )

    #cardsActions:Map<any, CardOperation> = new Map<any, CardOperation>(
        [
            [CashCard, (c, playerId) => {
                 let card = c as CashCard;
                 let playerCash = this.#getPlayerCash(playerId);
                 this.#setPlayerCash(playerId, playerCash + card.cash);
                 this.#events.push({
                     type:"CASH_CARD",
                     cardId:card.cardId,
                     playerId:playerId,
                     cash:card.cash,
                     newPlayerCash:playerCash+card.cash});
            }],

            [ReplacePlayerOnPositionCard, (c, playerId) => {
                let card = c as ReplacePlayerOnPositionCard;
                let boardResult = this.#board.movePlayerForwardOnPosition(playerId,card.position);
                this.#events.push({type:"REPLACE_PLAYER_ON_POSITION_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],

            [ReplacePlayerDeltaCard, (c, playerId) => {
                let card = c as ReplacePlayerDeltaCard;
                let boardResult = this.#board.movePlayerForwardOnPosition(playerId,String(Number(this.#board.getPositionByPlayerId(playerId)) + card.delta));
                boardResult.passGo = false;
                this.#events.push({type:"REPLACE_PLAYER_DELTA_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],
            [ReplaceToNearestStation, (c, playerId) => {
                let card = c as ReplaceToNearestStation;
                let boardResult = this.#board.moveForwardToNearbySpaceWithType(playerId, SpaceType.Station);
                this.#events.push({type:"REPLACE_TO_NEAREST_STATION_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],
            [ReplaceToNearestUtility, (c, playerId) => {
                let card = c as ReplaceToNearestUtility;
                let boardResult = this.#board.moveForwardToNearbySpaceWithType(playerId, SpaceType.Utility);
                this.#events.push({type:"REPLACE_TO_NEAREST_UTILITY_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],

            [ReplaceIntoPrisonCard, (c, playerId) => {
                let card = c as ReplaceIntoPrisonCard;
                let boardResult = this.#board.movePlayerToPrison(playerId);
                let currentPlayerCash = this.#getPlayerCash(boardResult.playerId);
                let tax = 50;
                this.#setPlayerCash(boardResult.playerId, currentPlayerCash - tax);
                this.#board.movePlayerToPrison(boardResult.playerId);
                this.#events.push({
                    type:"REPLACE_TO_PRISON_CARD",
                    playerId:boardResult.playerId,
                    tax:tax,
                    newPlayerCash:currentPlayerCash - tax,
                    newPlayerPosition:10,
                    cardId:card.cardId
                });
                this.#bankruptsRemove();
            }],
            [PrisonExitCard, (c, playerId) => {
                let card = c as PrisonExitCard;
                this.#events.push({type:"PRISON_EXIT_CARD", playerId:playerId, cardId:card.cardId});
            }],
            [OnePlayerPayManyPlayersCard, (c, playerId) => {
                let card = c as OnePlayerPayManyPlayersCard;
                let payPlayerCash = this.#getPlayerCash(playerId);
                let newPayPlayerCash = payPlayerCash - (this.#playersCash.size - 1)*card.cash;
                this.#setPlayerCash(playerId,newPayPlayerCash);
                this.#playersCash.entries().forEach(([k, v]) => {
                    if (k !== playerId) this.#setPlayerCash(k, this.#getPlayerCash(k) + card.cash);
                })
                this.#events.push({type:"ONE_PLAYER_PAY_MANY_PLAYERS_CARD", playerId:playerId, cash:card.cash, cardId:card.cardId});
                this.#bankruptsRemove()
            }],

            [ManyPlayersPayOnePlayerCard, (c, playerId) => {
                let card = c as ManyPlayersPayOnePlayerCard;
                let payPlayerCash = this.#getPlayerCash(playerId);
                let newPayPlayerCash = payPlayerCash + (this.#playersCash.size - 1)*card.cash;
                this.#setPlayerCash(playerId,newPayPlayerCash);
                this.#playersCash.entries().forEach(([k, v]) => {
                    if (k !== playerId) this.#setPlayerCash(k, this.#getPlayerCash(k) - card.cash);
                })
                this.#events.push({type:"MANY_PLAYERS_PAY_ONE_PLAYER_CARD", playerId:playerId, cash:card.cash, cardId:card.cardId});
                this.#bankruptsRemove();
            }],

            [PlayerPayForHisHousesCard, (c, playerId) => {
                let card = c as PlayerPayForHisHousesCard;
                let newPlayerCash = this.#getPlayerCash(playerId) - this.#streetManager.getCountOfPlayerHouses(playerId)*card.cash;
                this.#setPlayerCash(playerId, newPlayerCash);
                this.#events.push({
                    type:"PLAYER_PAY_FOR_HIS_HOUSES_CARD",
                    playerId:playerId,
                    cash:this.#streetManager.getCountOfPlayerHouses(playerId)*card.cash,
                    newPlayerCash:newPlayerCash
                });
                this.#bankruptsRemove();
            }]

    ]);
}