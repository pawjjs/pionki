export interface Card{}

export class ReplacePlayerOnPositionCard implements Card {
    readonly cardId:string;
    readonly position:number;

    constructor(cardId:string, position:number) {
        this.cardId = cardId;
        this.position = position
    }
}

export class ReplacePlayerDeltaCard implements Card {
    readonly cardId:string;
    readonly delta:number; // can be positive or negative

    constructor(cardId:string, delta:number) {
        this.cardId = cardId;
        this.delta = delta;
    }
}

export class ReplaceToNearestStation implements Card{
    readonly cardId:string;

    constructor(cardId:string){
        this.cardId = cardId;
    }
}

export class ReplaceToNearestUtility implements Card{
    readonly cardId:string;

    constructor(cardId:string){
        this.cardId = cardId;
    }
}

export class ReplaceIntoPrisonCard implements Card {
    readonly cardId:string;

    constructor(cardId:string){
        this.cardId = cardId;
    }
}

export class PrisonExitCard implements Card {
    readonly cardId:string;

    constructor(cardId:string) {
        this.cardId = cardId;
    }
}

export class OnePlayerPayManyPlayersCard implements Card {
    readonly cardId:string;
    readonly cash:number;

    constructor(cardId:string, cash:number) {
        this.cardId = cardId;
        this.cash = cash;
    }
}

export class ManyPlayersPayOnePlayerCard implements Card {
    readonly cardId:string;
    readonly cash:number;

    constructor(cardId:string, cash:number) {
        this.cardId = cardId;
        this.cash = cash;
    }
}

export class PlayerPayForHisHousesCard implements Card {
    readonly cardId:string;
    readonly cash:number;

    constructor(cardId:string, cash:number) {
        this.cardId = cardId;
        this.cash = cash;
    }
}

export class CashCard implements Card {
    readonly cardId:string;
    readonly cash:number; // can be positive and negative

    constructor(cardId:string, cash:number) {
        this.cardId = cardId;
        this.cash = cash;
    }
}

