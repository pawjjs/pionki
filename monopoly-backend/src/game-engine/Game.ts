import Board from './Board.js';
import Deck from './Deck.js';
import Player from './Player.js';

/*
    STANY GRY:
        1. WAITING_FOR_ROLL - rzut kości przez gracza, przesunięcie znacznika na dane pole
        2. FIELD_CHECKING - sprawdzamy co to za pole na, którym gracz stanął właśnie i co trzeba zrobić (jaką akcje wykonać)
        3. END_TURN - podsumowanie tury, sprawdzenie czy gracz ma dodatkowy ruch za dublet, zmiana gracza na następnego
        4. GAME_OVER - koniec gry

    STANY DECYZJI GRACZA PODCZAS TURY:
        1. WAITING_FOR_BUY_DECISION - gracz stanął na wolnym polu, silnik czeka na decyzję dotyczącą zakupu przez gracza
        2. IN_PRISON_DECISION - gracz zaczyna turę w więzieniu, zanim będzie mógł normalnie zagrać, serwer czeka na decyzję czy opłaca wyjście, czy używa kartę (jeśli dostępna) czy próbuje wyrzucić dublet
        3. DRAWING_CARD - jeśli gracz stanie na polu szansa dobiera kartę i wykonuje jej efekt
 */

export type GameEvent =
    | { type: 'DICE_ROLLED'; message: string; playerId: number; dice1: number; dice2: number; total: number; isDouble: boolean }
    | { type: 'PLAYER_MOVED'; message: string; playerId: number; from: number; to: number; reason: 'ROLL' | 'CARD' | 'PRISON' }
    | { type: 'PASSED_START'; message: string; playerId: number; amount: number }
    | { type: 'CARD_DRAWN'; message: string; playerId: number; cardId: number; cardType: string; text: string; value: number }
    | { type: 'PROPERTY_BOUGHT'; message: string; playerId: number; spaceId: number; spaceName: string; price: number }
    | { type: 'PROPERTY_SKIPPED'; message: string; playerId: number; spaceId: number; spaceName: string }
    | { type: 'INSUFFICIENT_FUNDS'; message: string; playerId: number; spaceId: number; spaceName: string; price: number }
    | { type: 'RENT_PAID'; message: string; payerId: number; ownerId: number; spaceId: number; spaceName: string; amount: number; monopoly?: boolean }
    | { type: 'TAX_PAID'; message: string; playerId: number; spaceId: number; spaceName: string; amount: number }
    | { type: 'MONEY_CHANGED'; message: string; playerId: number; amount: number; source: 'CARD' }
    | { type: 'SENT_TO_PRISON'; message: string; playerId: number; from: number; reason: 'SPACE' | 'CARD' | 'THREE_DOUBLES' }
    | { type: 'LEFT_PRISON'; message: string; playerId: number; method: 'PAY' | 'CARD' | 'DOUBLE' | 'THIRD_TURN_PAY' }
    | { type: 'PRISON_TURN_SKIPPED'; message: string; playerId: number; turnsInPrison: number }
    | { type: 'PRISON_ACTION_FAILED'; message: string; playerId: number; action: string; reason: 'INSUFFICIENT_FUNDS' | 'NO_CARD' | 'UNKNOWN_ACTION' }
    | { type: 'OUT_OF_PRISON_CARD_RECEIVED'; message: string; playerId: number }
    | { type: 'SPACE_VISITED'; message: string; playerId: number; spaceId: number; spaceName: string; spaceType: string }
    | { type: 'PLAYER_BANKRUPT'; message: string; playerId: number; creditorId: number | null; releasedSpaceIds: number[] }
    | { type: 'GAME_OVER'; message: string; winnerId: number; winnerName: string }
    | { type: 'INFO'; message: string };

export default class Game {
    board: Board;
    deck: Deck;
    players: Player[];
    currentPlayerIndex: number;
    dublets_in_a_row: number;
    state: string;
    extraTurn: boolean;
    lastRoll: number;
    events: GameEvent[];

    constructor(players: Player[]) {
        this.board = new Board();
        this.deck = new Deck();
        this.players = players;
        this.currentPlayerIndex = 0;
        this.dublets_in_a_row = 0;
        this.state = "WAITING_FOR_ROLL";
        this.extraTurn = false;
        this.lastRoll = 0;
        this.events = [];
    }

    private awardPassStart(player: Player): void {
        const startBonus = this.board.spaces[0]?.baseRent ?? 200;
        player.accountBalance += startBonus;
        this.emit({
            type: 'PASSED_START',
            message: `Gracz: ${player.name} przechodzi przez Start i otrzymuje ${startBonus} zł stypendium`,
            playerId: player.id,
            amount: startBonus,
        });
    }

    private emit(event: GameEvent): void {
        this.events.push(event);
    }

    cleanEvents(): GameEvent[] {
        const flushed = [...this.events];
        this.events = [];
        return flushed;
    }

    private endTurn(): void {
        if (this.extraTurn === false) {
            this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        }
        this.extraTurn = false;
        const activePlayer = this.players[this.currentPlayerIndex];

        if (activePlayer.inPrison === true) {
            this.state = "IN_PRISON_DECISION";
        }
        else if (activePlayer.bankruptcy === true) {
            this.endTurn();
        }
        else {
            this.state = "WAITING_FOR_ROLL";
        }
    }

    handlePrisonDecision(action: string): void {
        if (this.state === "IN_PRISON_DECISION") {
            const activePlayer = this.players[this.currentPlayerIndex];

            switch (action) {
                case "PAY":
                    if (activePlayer.accountBalance >= 50) {
                        activePlayer.accountBalance -= 50;
                        activePlayer.inPrison = false;
                        activePlayer.turnsInPrison = 0;
                        this.emit({
                            type: 'LEFT_PRISON',
                            message: `Gracz: ${activePlayer.name} płaci 50 zł kary dyscyplinarnej i pomyślnie opuszcza Komisję`,
                            playerId: activePlayer.id,
                            method: 'PAY',
                        });
                        this.state = "WAITING_FOR_ROLL";
                    } else {
                        this.emit({
                            type: 'PRISON_ACTION_FAILED',
                            message: `Gracz: ${activePlayer.name} nie ma wystarczająco pieniędzy, by opłacić karę`,
                            playerId: activePlayer.id,
                            action,
                            reason: 'INSUFFICIENT_FUNDS',
                        });
                    }
                    break;

                case "CARD":
                    if (activePlayer.hasOutOfPrisonCard === true) {
                        activePlayer.hasOutOfPrisonCard = false;
                        activePlayer.inPrison = false;
                        activePlayer.turnsInPrison = 0;
                        this.emit({
                            type: 'LEFT_PRISON',
                            message: `Gracz: ${activePlayer.name} używa znajomości i wychodzi wolno z Komisji Dyscyplinarnej!`,
                            playerId: activePlayer.id,
                            method: 'CARD',
                        });
                        this.state = "WAITING_FOR_ROLL";
                    } else {
                        this.emit({
                            type: 'PRISON_ACTION_FAILED',
                            message: `Gracz: ${activePlayer.name} próbował użyć karty wyjścia z Komisji, ale jej nie posiada!`,
                            playerId: activePlayer.id,
                            action,
                            reason: 'NO_CARD',
                        });
                    }
                    break;

                case "ROLL":
                    const dice1 = Math.floor(Math.random() * 6) + 1;
                    const dice2 = Math.floor(Math.random() * 6) + 1;
                    const totalRoll = dice1 + dice2;
                    this.lastRoll = totalRoll;
                    const isDouble = dice1 === dice2;

                    this.emit({
                        type: 'DICE_ROLLED',
                        message: `Gracz: ${activePlayer.name} wyrzuca ${dice1} i ${dice2} (razem ${totalRoll})`,
                        playerId: activePlayer.id,
                        dice1,
                        dice2,
                        total: totalRoll,
                        isDouble,
                    });

                    if (isDouble) {
                        const from = activePlayer.position;
                        const to = (from + totalRoll) % 40;
                        activePlayer.position = to;
                        activePlayer.turnsInPrison = 0;
                        activePlayer.inPrison = false;
                        this.emit({
                            type: 'LEFT_PRISON',
                            message: `Gracz: ${activePlayer.name} wyrzuca dublet i opuszcza Komisję`,
                            playerId: activePlayer.id,
                            method: 'DOUBLE',
                        });
                        this.emit({
                            type: 'PLAYER_MOVED',
                            message: `Gracz: ${activePlayer.name} przesuwa się o ${totalRoll} pola. Nowa pozycja: ${to}`,
                            playerId: activePlayer.id,
                            from,
                            to,
                            reason: 'PRISON',
                        });
                        this.state = "FIELD_CHECKING";
                        this.checkSpace();
                    }
                    else if (activePlayer.turnsInPrison === 2) {
                        if (activePlayer.accountBalance >= 50) {
                            const from = activePlayer.position;
                            const to = (from + totalRoll) % 40;
                            activePlayer.accountBalance -= 50;
                            activePlayer.turnsInPrison = 0;
                            activePlayer.inPrison = false;
                            this.emit({
                                type: 'LEFT_PRISON',
                                message: `Gracz: ${activePlayer.name} płaci 50 zł kary dyscyplinarnej i pomyślnie opuszcza Komisję`,
                                playerId: activePlayer.id,
                                method: 'THIRD_TURN_PAY',
                            });
                            activePlayer.position = to;
                            this.emit({
                                type: 'PLAYER_MOVED',
                                message: `Gracz: ${activePlayer.name} przesuwa się na pozycję ${to}`,
                                playerId: activePlayer.id,
                                from,
                                to,
                                reason: 'PRISON',
                            });
                            this.state = "FIELD_CHECKING";
                            this.checkSpace();
                        } else {
                            this.emit({
                                type: 'PRISON_ACTION_FAILED',
                                message: `Gracz: ${activePlayer.name} nie ma wystarczająco pieniędzy, by opłacić karę`,
                                playerId: activePlayer.id,
                                action,
                                reason: 'INSUFFICIENT_FUNDS',
                            });
                        }
                    }
                    else {
                        activePlayer.turnsInPrison++;
                        this.emit({
                            type: 'PRISON_TURN_SKIPPED',
                            message: `Gracz: ${activePlayer.name} nie wyrzucił dubletu i zostaje w Komisji`,
                            playerId: activePlayer.id,
                            turnsInPrison: activePlayer.turnsInPrison,
                        });
                        this.endTurn();
                    }
                    break;


                default:
                    this.emit({
                        type: 'PRISON_ACTION_FAILED',
                        message: "Nieznana akcja",
                        playerId: activePlayer.id,
                        action,
                        reason: 'UNKNOWN_ACTION',
                    });
                    break;
            }
        }
    }

    buyProperty(wantsToBuy: boolean): void {
        if (this.state === "WAITING_FOR_BUY_DECISION") {
            const activePlayer = this.players[this.currentPlayerIndex];
            const currentSpace = this.board.spaces[activePlayer.position]

            if (wantsToBuy === true) {
                activePlayer.accountBalance -= currentSpace.price;
                currentSpace.ownerID = activePlayer.id;
                this.emit({
                    type: 'PROPERTY_BOUGHT',
                    message: `Gracz: ${activePlayer.name} płaci za kierunek: ${currentSpace.name} zapłacił: ${currentSpace.price}`,
                    playerId: activePlayer.id,
                    spaceId: currentSpace.id,
                    spaceName: currentSpace.name,
                    price: currentSpace.price,
                });
                this.endTurn();
            }
            else {
                this.emit({
                    type: 'PROPERTY_SKIPPED',
                    message: `Gracz ${activePlayer.name} nie kupuje kierunku ${currentSpace.name}`,
                    playerId: activePlayer.id,
                    spaceId: currentSpace.id,
                    spaceName: currentSpace.name,
                });
                this.endTurn();
            }
        }
    }

    private checkSpace(): void {
        if (this.state === "FIELD_CHECKING") {
            const activePlayer = this.players[this.currentPlayerIndex];
            const currentSpace = this.board.spaces[activePlayer.position]
            switch (currentSpace.type) {
                case "START":
                    activePlayer.accountBalance += currentSpace.baseRent;
                    this.emit({
                        type: 'PASSED_START',
                        message: `Gracz: ${activePlayer.name} rozpoczyna nowy semestr. Dziekanat wypłaca stypendium w wysokości ${currentSpace.baseRent}`,
                        playerId: activePlayer.id,
                        amount: currentSpace.baseRent,
                    });
                    this.endTurn();
                    break;

                case "PROPERTY":
                    if (currentSpace.ownerID != null) {
                        if (currentSpace.ownerID === activePlayer.id) {
                            this.emit({
                                type: 'SPACE_VISITED',
                                message: `Gracz ${activePlayer.name} staje na własnym kierunku ${currentSpace.name}.`,
                                playerId: activePlayer.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                spaceType: currentSpace.type,
                            });
                            this.endTurn();
                            break;
                        }
                        let totalInGroup = 0;
                        let ownedByPlayer = 0;
                        let monopol = false;

                        const owner = this.getPlayerOfThrow(currentSpace.ownerID);

                        for (let i = 0; i < this.board.spaces.length; i++) {
                            const space = this.board.spaces[i];

                            if (space.colour === currentSpace.colour) {
                                totalInGroup++;
                                if (space.ownerID === currentSpace.ownerID) {
                                    ownedByPlayer++;
                                }
                            }
                        }
                        if (totalInGroup > 0 && totalInGroup === ownedByPlayer) {
                            monopol = true;
                        }

                        if (monopol === true) {
                            let rent = currentSpace.baseRent * 2;
                            if (activePlayer.accountBalance >= rent) {
                                activePlayer.accountBalance -= rent;
                                owner.accountBalance += rent;
                                this.emit({
                                    type: 'RENT_PAID',
                                    message: `Gracz ${activePlayer.name} staje na kierunku ${currentSpace.name}, gracz ${owner.name} kontroluje cały wydział. Gracz ${activePlayer.name} opłaca podwójną opłatę warunkową: ${rent}`,
                                    payerId: activePlayer.id,
                                    ownerId: owner.id,
                                    spaceId: currentSpace.id,
                                    spaceName: currentSpace.name,
                                    amount: rent,
                                    monopoly: true,
                                });
                                this.endTurn();
                            } else {
                                this.declareBankruptcy(activePlayer, owner);
                            }
                        }
                        else {
                            let rent = currentSpace.baseRent;
                            if (activePlayer.accountBalance >= rent) {
                                activePlayer.accountBalance -= rent;
                                owner.accountBalance += rent;
                                this.emit({
                                    type: 'RENT_PAID',
                                    message: `Gracz ${activePlayer.name} staje na kierunku ${currentSpace.name}, które należy do gracza ${owner.name}. Gracz ${activePlayer.name} opłaca warunek: ${rent}`,
                                    payerId: activePlayer.id,
                                    ownerId: owner.id,
                                    spaceId: currentSpace.id,
                                    spaceName: currentSpace.name,
                                    amount: rent,
                                    monopoly: false,
                                });
                                this.endTurn();
                            } else {
                                this.declareBankruptcy(activePlayer, owner);
                            }
                        }
                    }
                    else {
                        if (activePlayer.accountBalance >= currentSpace.price) {
                            this.state = "WAITING_FOR_BUY_DECISION";
                        }
                        else {
                            this.emit({
                                type: 'INSUFFICIENT_FUNDS',
                                message: `Gracz ${activePlayer.name} ma za mało pieniędzy by opłacić naukę na kierunku: ${currentSpace.name}`,
                                playerId: activePlayer.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                price: currentSpace.price,
                            });
                            this.endTurn();
                        }
                    }
                    break;

                case "STATION":
                    if (currentSpace.ownerID != null) {
                        if (currentSpace.ownerID === activePlayer.id) {
                            this.emit({
                                type: 'SPACE_VISITED',
                                message: `Gracz ${activePlayer.name} staje na własnej miejscówce ${currentSpace.name}.`,
                                playerId: activePlayer.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                spaceType: currentSpace.type,
                            });
                            this.endTurn();
                            break;
                        }
                        let ownedByPlayer = 0;
                        const owner = this.getPlayerOfThrow(currentSpace.ownerID);

                        for (let i = 0; i < this.board.spaces.length; i++) {
                            const space = this.board.spaces[i];

                            if (space.type === currentSpace.type && space.ownerID === owner.id) {
                                ownedByPlayer++;
                            }
                        }

                        let rent = currentSpace.baseRent * Math.pow(2, ownedByPlayer - 1); // wzór na podwajanie sumy 25 -> 50 -> 100 -> 200 zależnie od ilości posiadanych dworców

                        if (activePlayer.accountBalance >= rent) {
                            activePlayer.accountBalance -= rent;
                            owner.accountBalance += rent;
                            this.emit({
                                type: 'RENT_PAID',
                                message: `Gracz ${activePlayer.name} staje na miejscówce ${currentSpace.name}, gracz ${owner.name} posiada ${ownedByPlayer} miejscówek. Gracz ${activePlayer.name} płaci kwotę w wysokości ${rent}`,
                                payerId: activePlayer.id,
                                ownerId: owner.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                amount: rent,
                            });
                            this.endTurn();
                        } else {
                            this.declareBankruptcy(activePlayer, owner);
                        }
                    }
                    else {
                        if (activePlayer.accountBalance >= currentSpace.price) {
                            this.state = "WAITING_FOR_BUY_DECISION";
                        }
                        else {
                            this.emit({
                                type: 'INSUFFICIENT_FUNDS',
                                message: `Gracz ${activePlayer.name} ma za mało pieniędzy by kupić pole: ${currentSpace.name}`,
                                playerId: activePlayer.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                price: currentSpace.price,
                            });
                            this.endTurn();
                        }
                    }
                    break;

                case "UTILITY":
                    if (currentSpace.ownerID != null) {
                        if (currentSpace.ownerID === activePlayer.id) {
                            this.emit({
                                type: 'SPACE_VISITED',
                                message: `Gracz ${activePlayer.name} staje na własnym polu ${currentSpace.name}.`,
                                playerId: activePlayer.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                spaceType: currentSpace.type,
                            });
                            this.endTurn();
                            break;
                        }
                        let ownedByPlayer = 0;
                        const owner = this.getPlayerOfThrow(currentSpace.ownerID);

                        for (let i = 0; i < this.board.spaces.length; i++) {
                            const space = this.board.spaces[i];
                            if (space.type === currentSpace.type && space.ownerID === owner.id) {
                                ownedByPlayer++;
                            }
                        }

                        const multiplier = ownedByPlayer >= 2 ? 10 : 4;
                        const rent = this.lastRoll * multiplier;

                        if (activePlayer.accountBalance >= rent) {
                            activePlayer.accountBalance -= rent;
                            owner.accountBalance += rent;
                            this.emit({
                                type: 'RENT_PAID',
                                message: `Gracz ${activePlayer.name} staje na polu ${currentSpace.name}, gracz ${owner.name} posiada ${ownedByPlayer} pól tego typu. Gracz ${activePlayer.name} płaci ${rent}`,
                                payerId: activePlayer.id,
                                ownerId: owner.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                amount: rent,
                            });
                            this.endTurn();
                        } else {
                            this.declareBankruptcy(activePlayer, owner);
                        }
                    }
                    else {
                        if (activePlayer.accountBalance >= currentSpace.price) {
                            this.state = "WAITING_FOR_BUY_DECISION";
                        }
                        else {
                            this.emit({
                                type: 'INSUFFICIENT_FUNDS',
                                message: `Gracz ${activePlayer.name} ma za mało pieniędzy by kupić pole: ${currentSpace.name}`,
                                playerId: activePlayer.id,
                                spaceId: currentSpace.id,
                                spaceName: currentSpace.name,
                                price: currentSpace.price,
                            });
                            this.endTurn();
                        }
                    }
                    break;

                case "PARKING":
                    this.emit({
                        type: 'SPACE_VISITED',
                        message: `Gracz: ${activePlayer.name} ma okienko i odpoczywa na polu ${currentSpace.name}`,
                        playerId: activePlayer.id,
                        spaceId: currentSpace.id,
                        spaceName: currentSpace.name,
                        spaceType: currentSpace.type,
                    });
                    this.endTurn();
                    break;

                case "GO_TO_PRISON":
                    const fromBeforePrison = activePlayer.position;
                    activePlayer.position = 10;
                    activePlayer.inPrison = true;
                    this.extraTurn = false;
                    this.emit({
                        type: 'SENT_TO_PRISON',
                        message: `Gracz: ${activePlayer.name} zostaje przyłapany na ściąganiu i trafia prosto do Komisji Dyscyplinarnej`,
                        playerId: activePlayer.id,
                        from: fromBeforePrison,
                        reason: 'SPACE',
                    });
                    this.endTurn();
                    break;

                case "PRISON":
                    this.emit({
                        type: 'SPACE_VISITED',
                        message: `Gracz: ${activePlayer.name} tylko przechodzi obok Komisji Dyscyplinarnej, nic się nie dzieje`,
                        playerId: activePlayer.id,
                        spaceId: currentSpace.id,
                        spaceName: currentSpace.name,
                        spaceType: currentSpace.type,
                    });
                    this.endTurn();
                    break;

                case "TAX":
                    if (activePlayer.accountBalance >= currentSpace.baseRent) {
                        activePlayer.accountBalance -= currentSpace.baseRent;
                        this.emit({
                            type: 'TAX_PAID',
                            message: `Odjęto ${currentSpace.baseRent} z konta gracza: ${activePlayer.name}`,
                            playerId: activePlayer.id,
                            spaceId: currentSpace.id,
                            spaceName: currentSpace.name,
                            amount: currentSpace.baseRent,
                        });
                        this.endTurn();
                    } else {
                        this.declareBankruptcy(activePlayer, null);
                    }
                    break;

                case "CHANCE":
                    const card = this.deck.drawCard();
                    if (!card) {
                        this.emit({ type: 'INFO', message: "Talia jest pusta!" });
                        this.endTurn();
                        break;
                    }
                    this.emit({
                        type: 'CARD_DRAWN',
                        message: `Gracz ${activePlayer.name} wyciąga kartę: ${card.text}`,
                        playerId: activePlayer.id,
                        cardId: card.id,
                        cardType: card.type,
                        text: card.text,
                        value: card.value,
                    });
                    switch (card.type) {
                        case "ADD_MONEY":
                            activePlayer.accountBalance += card.value;
                            this.emit({
                                type: 'MONEY_CHANGED',
                                message: `Gracz ${activePlayer.name} otrzymuje ${card.value} zł`,
                                playerId: activePlayer.id,
                                amount: card.value,
                                source: 'CARD',
                            });
                            this.endTurn();
                            break;

                        case "SUBTRACT_MONEY":
                            if (activePlayer.accountBalance >= card.value) {
                                activePlayer.accountBalance -= card.value;
                                this.emit({
                                    type: 'MONEY_CHANGED',
                                    message: `Gracz ${activePlayer.name} płaci ${card.value} zł`,
                                    playerId: activePlayer.id,
                                    amount: -card.value,
                                    source: 'CARD',
                                });
                                this.endTurn();
                            } else {
                                this.declareBankruptcy(activePlayer, null);
                            }
                            break;

                        case "MOVE_TO_SPACE":
                            const previousPosition = activePlayer.position;
                            activePlayer.position = card.value;
                            this.emit({
                                type: 'PLAYER_MOVED',
                                message: `Gracz ${activePlayer.name} przenosi się na pole ${card.value}`,
                                playerId: activePlayer.id,
                                from: previousPosition,
                                to: card.value,
                                reason: 'CARD',
                            });
                            if (card.value !== 0 && card.value < previousPosition) {
                                this.awardPassStart(activePlayer);
                            }
                            this.checkSpace();
                            break;

                        case "MOVE_RELATIVE":
                            const fromRelative = activePlayer.position;
                            const toRelative = (fromRelative + card.value + 40) % 40;
                            activePlayer.position = toRelative;
                            this.emit({
                                type: 'PLAYER_MOVED',
                                message: `Gracz ${activePlayer.name} przesuwa się na pozycję ${toRelative}`,
                                playerId: activePlayer.id,
                                from: fromRelative,
                                to: toRelative,
                                reason: 'CARD',
                            });
                            this.checkSpace();
                            break;

                        case "GO_TO_PRISON":
                            const fromCardPrison = activePlayer.position;
                            activePlayer.position = 10;
                            activePlayer.inPrison = true;
                            this.extraTurn = false;
                            this.emit({
                                type: 'SENT_TO_PRISON',
                                message: `Gracz ${activePlayer.name} zostaje odesłany do Komisji Dyscyplinarnej!`,
                                playerId: activePlayer.id,
                                from: fromCardPrison,
                                reason: 'CARD',
                            });
                            this.endTurn();
                            break;

                        case "OUT_OF_PRISON":
                            activePlayer.hasOutOfPrisonCard = true;
                            this.emit({
                                type: 'OUT_OF_PRISON_CARD_RECEIVED',
                                message: `Gracz ${activePlayer.name} zachowuje kartę wyjścia z Komisji!`,
                                playerId: activePlayer.id,
                            });
                            this.endTurn();
                            break;
                    }
                    break;
                default:
                    this.emit({
                        type: 'INFO',
                        message: `Gracz: ${activePlayer.name} stanął na polu ${currentSpace.type}, które nie jest jeszcze obsługiwane.`,
                    });
                    this.endTurn();
                    break;
            }
        }
    }

    private declareBankruptcy(bankruptPlayer: Player, creditor: Player | null = null): void {
        bankruptPlayer.bankruptcy = true;
        const releasedSpaceIds: number[] = [];

        // wszystkie wydziały i stacje ZAWSZE wracają do uczelni czyli naszego banku
        for (let i = 0; i < this.board.spaces.length; i++) {
            if (this.board.spaces[i].ownerID === bankruptPlayer.id) {
                this.board.spaces[i].ownerID = null;
                releasedSpaceIds.push(this.board.spaces[i].id);
            }
        }

        // reszta gotówki, którą gracz posiadał zostaje przeniesiona do gracza, który go wyeliminował
        if (creditor !== null) {
            creditor.accountBalance += bankruptPlayer.accountBalance;
        }
        bankruptPlayer.accountBalance = 0;

        this.emit({
            type: 'PLAYER_BANKRUPT',
            message: `Gracz ${bankruptPlayer.name} nie wytrzymał presji, brakuje mu środków i rzuca studia`,
            playerId: bankruptPlayer.id,
            creditorId: creditor ? creditor.id : null,
            releasedSpaceIds,
        });

        this.checkWinCondition();
    }

    private checkWinCondition(): void {
        const activePlayers = this.players.filter(p => p.bankruptcy === false);

        if (activePlayers.length === 1) {
            this.emit({
                type: 'GAME_OVER',
                message: `Koniec gry! Zwycięża i dyplom zgarnia: ${activePlayers[0].name}!`,
                winnerId: activePlayers[0].id,
                winnerName: activePlayers[0].name,
            });
            this.state = "GAME_OVER";
        } else {
            this.endTurn();
        }
    }

    rollDice(): void {
        if (this.state === "WAITING_FOR_ROLL") {
            const activePlayer = this.players[this.currentPlayerIndex];

            if (activePlayer.inPrison === true) {
                this.state = "IN_PRISON_DECISION";
                return;
            }

            const dice1 = Math.floor(Math.random() * 6) + 1;
            const dice2 = Math.floor(Math.random() * 6) + 1;
            const totalRoll = dice1 + dice2;
            this.lastRoll = totalRoll;
            const isDouble = dice1 === dice2;

            this.emit({
                type: 'DICE_ROLLED',
                message: `Gracz: ${activePlayer.name} wyrzuca ${dice1} i ${dice2} (razem ${totalRoll})`,
                playerId: activePlayer.id,
                dice1,
                dice2,
                total: totalRoll,
                isDouble,
            });

            if (isDouble) {
                this.dublets_in_a_row++;
                this.extraTurn = true;
            }
            else {
                this.dublets_in_a_row = 0;
            }
            if (this.dublets_in_a_row === 3) {
                const from = activePlayer.position;
                activePlayer.position = 10;
                activePlayer.inPrison = true;
                this.extraTurn = false;
                this.dublets_in_a_row = 0;
                this.emit({
                    type: 'SENT_TO_PRISON',
                    message: `Gracz: ${activePlayer.name} oszukiwał na studiach (3 dublety pod rząd). Rektor wysyła go do Komisji Dyscyplinarnej`,
                    playerId: activePlayer.id,
                    from,
                    reason: 'THREE_DOUBLES',
                });
                this.endTurn();
                return;
            }
            else {
                const from = activePlayer.position;
                const rawPosition = from + totalRoll;
                const newPosition = rawPosition % 40;
                activePlayer.position = newPosition;
                this.emit({
                    type: 'PLAYER_MOVED',
                    message: `Gracz: ${activePlayer.name} wyrzuca ${totalRoll}. Nowa pozycja: ${newPosition}`,
                    playerId: activePlayer.id,
                    from,
                    to: newPosition,
                    reason: 'ROLL',
                });
                if (rawPosition >= 40 && newPosition !== 0) {
                    this.awardPassStart(activePlayer);
                }
            }
            this.state = "FIELD_CHECKING";
            this.checkSpace();
        }
    }


    private getPlayerOfThrow(ownerID: number) {
        const owner = this.players.find(p => p.id === ownerID);
        if (!owner) {
            throw new Error("owner powinnien istnieć!")
        }
        return owner;
    }

}
