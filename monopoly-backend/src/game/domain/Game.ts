import {StationManager} from "./managers/StationManager.js";
import {StreetManager} from "./managers/StreetManager.js";
import {UtilityManager} from './managers/UtilityManager.js';
import {ChanceDeck, CommunityChestDeck} from './decks/decks.js';
import {DeckFactory} from "./decks/DeckFactory.js";
import {Board, BoardMoveResult, SpaceType} from './Board.js';
import {Manager} from "./managers/Manager.js";
import {
  Card,
  CashCard,
  OnePlayerPayManyPlayersCard,
  PrisonExitCard,
  ReplaceIntoPrisonCard,
  ReplacePlayerDeltaCard,
  ReplacePlayerOnPositionCard,
  ReplaceToNearestStation,
  ReplaceToNearestUtility,
} from './decks/cards.js';

enum GameState {
    Normal,
    WaitForBuyDecision
}

type MoveOperation = (x:BoardMoveResult) => void;
type CardOperation = (card:Card, playerId:string) => void;

class PlayersQueue {
    #players:string[];
    #notActivePlayers:Set<string>;
    #currentIndex:number;

    constructor(playersId:string[]) {
        this.#players = playersId;
        this.#currentIndex = Math.floor(Math.random() * this.#players.length);
    }

    nextTurn(){
        for(
            let i = this.#currentIndex + 1;
            i % this.#players.length !== this.#currentIndex;
            i = (i+1)%this.#players.length
        ){
            if (!this.#notActivePlayers.has(this.#players[i])){
                this.#currentIndex = i;
                return;
            }
        }
        throw Error("No players for next turn")
    }

    getByCurrentTurnPlayer():string{
        if (this.#notActivePlayers.has(this.#players[this.#currentIndex]))
            throw Error("Current turn point to not active player");

        return this.#players[this.#currentIndex];
    }

    removePlayer(playerId:string){
        this.#notActivePlayers.add(playerId);
    }

}

export class Game {

    #state:GameState;

    #playersCash:Map<string, number>;
    #playersInPrison:Set<string>;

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

    #processStayingInPropertySpace(manager:Manager, boardMoveResult:BoardMoveResult, eventName:string):void{
         let propertyOwnerId = manager.getPropertyOwner(boardMoveResult.positions[1]);
                if (propertyOwnerId !== null){
                    let parkingCost = manager.getParkingCost(boardMoveResult.positions[1], boardMoveResult.dices[0]+boardMoveResult.dices[1]);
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
                    if (this.#getPlayerCash(boardMoveResult.playerId) > manager.getPropertyPrice(boardMoveResult.positions[1])){
                        this.#state =
                        this.#events.push({type:"WAIT_FOR_BUY_DECISION", playerId:boardMoveResult.playerId});
                    }
                }
    }

    #spaceActions: Map<SpaceType, MoveOperation> = new Map<SpaceType, MoveOperation>(
        [
            [SpaceType.Tax, r => {
                let currentPlayerCash = this.#getPlayerCash(r.playerId);
                let tax = this.#getTaxByPosition(r.positions[1]);
                this.#setPlayerCash(r.playerId, currentPlayerCash - tax);
                this.#events.push({type:"PAY_TAX", playerId:r.playerId, tax:tax, newPlayerCash:currentPlayerCash - tax});
                this.#bankruptsRemove();
            }],
            [SpaceType.Street, r =>
                this.#processStayingInPropertySpace(this.#streetManager, r, "PAY_FOR_STREET")],
            [SpaceType.Utility, r =>
                this.#processStayingInPropertySpace(this.#utilityManager, r, "PAY_FOR_UTILITY")],
            [SpaceType.Station, r =>
                this.#processStayingInPropertySpace(this.#streetManager, r, "PAY_FOR_STATION")],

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

            [SpaceType.Prison, r => {return}],
            [SpaceType.Nothing, r => {return}]

        ]
    )

    #cardsActions:Map<any, CardOperation> = new Map<any, CardOperation>(
        [
            [CashCard.constructor, (c, playerId) => {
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

            [ReplacePlayerOnPositionCard.constructor, (c, playerId) => {
                let card = c as ReplacePlayerOnPositionCard;
                let boardResult = this.#board.movePlayerForwardOnPosition(playerId,card.position);
                this.#events.push({type:"REPLACE_PLAYER_ON_POSITION_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],

            [ReplacePlayerDeltaCard.constructor, (c, playerId) => {
                let card = c as ReplacePlayerDeltaCard;
                let boardResult = this.#board.movePlayerForwardOnPosition(playerId,this.#board.getPositionByPlayerId(playerId) + card.delta);
                boardResult.passGo = false;
                this.#events.push({type:"REPLACE_PLAYER_DELTA_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],
            [ReplaceToNearestStation.constructor, (c, playerId) => {
                let card = c as ReplaceToNearestStation;
                let boardResult = this.#board.moveForwardToNearbySpaceWithType(playerId, SpaceType.Station);
                this.#events.push({type:"REPLACE_TO_NEAREST_STATION_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],
            [ReplaceToNearestUtility.constructor, (c, playerId) => {
                let card = c as ReplaceToNearestUtility;
                let boardResult = this.#board.moveForwardToNearbySpaceWithType(playerId, SpaceType.Station);
                this.#events.push({type:"REPLACE_TO_NEAREST_UTILITY_CARD", details:boardResult, cardId:card.cardId});
                this.#applySpaceAction(boardResult);
            }],

            [ReplaceIntoPrisonCard.constructor, (c, playerId) => {
                let card = c as ReplaceIntoPrisonCard;
                let boardResult = this.#board.movePlayerToPrison(playerId);
                let currentPlayerCash = this.#getPlayerCash(boardResult.playerId);
                let tax = 50;
                this.#setPlayerCash(boardResult.playerId, currentPlayerCash - tax);
                this.#board.movePlayerToPrison(boardResult.playerId);
                this.#events.push({
                    type:"REPLACED_TO_PRISON_CARD",
                    playerId:boardResult.playerId,
                    tax:tax,
                    newPlayerCash:currentPlayerCash - tax,
                    newPlayerPosition:10,
                    cardId:card.cardId
                });
                this.#bankruptsRemove();
            }],
            [PrisonExitCard.constructor, (c, playerId) => {
                let card = c as PrisonExitCard;
                this.#events.push({type:"PRISON_EXIT_CARD", playerId:playerId, cardId:card.cardId});
            }],
            [OnePlayerPayManyPlayersCard.constructor, (c, playerId) => {
                let card = c as OnePlayerPayManyPlayersCard;
                let payPlayerCash = this.#getPlayerCash(playerId);
                let newPayPlayerCash = payPlayerCash - (this.#playersCash.size - 1)*card.cash;


            }]
    ]);
}