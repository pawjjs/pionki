export enum SpaceType {
    Street,
    Station,
    Utility,
    Chance,
    CommunityChest,
    Nothing,
    Prison,
    SendingToPrison,
    Tax
}

export type Positions = {
    readonly startPosition:string;
    readonly endPosition:string;
}

export type Dices = {
    readonly firstDice:number;
    readonly secondDice:number;
}

export type BoardMoveResult = {
    readonly playerId:string;
    readonly dices:Dices;
    readonly positions:Positions;
    readonly endPositionSpaceType:SpaceType;
    passGo:boolean;
}

export type EscapeFromJailAttemptResult = {
    readonly playerId:string;
    readonly dices:Dices;
    readonly positions:Positions;
    readonly endPositionSpaceType:SpaceType;
    readonly isSuccess:boolean;
}

export class Board {
    readonly #spacesCount = 40;

    #playerPositions:Map<string, number>;
    readonly #spaceTypes:Map<SpaceType, Set<number>> = new Map<SpaceType, Set<number>> ([
        [SpaceType.Street, new Set<number>([1, 3, 6, 8, 9, 11, 13, 14, 16, 18, 19, 21, 23, 24, 26, 27, 29, 31, 32, 34, 37, 39])],
        [SpaceType.Utility, new Set<number>([12, 28])],
        [SpaceType.Tax, new Set<number>([4, 38])],
        [SpaceType.Station, new Set<number>([5, 15, 25, 35])],
        [SpaceType.CommunityChest, new Set<number>([2, 17, 33])],
        [SpaceType.Chance, new Set<number>([7, 22, 36])],
        [SpaceType.Nothing, new Set<number>([0, 20])],
        [SpaceType.SendingToPrison, new Set<number>([30])],
        [SpaceType.Prison, new Set<number>([10])]
    ]);

    constructor(playersIds:Array<string>) {
        this.#playerPositions = new Map<string, number>();
        playersIds.forEach((id) => this.#playerPositions.set(id, 0));
        console.log(this.#playerPositions);
    }

    #rollDice():Dices{
        return {firstDice: Math.floor(Math.random()*6), secondDice:Math.floor(Math.random()*6)};
    }

    getPositionByPlayerId(playerId:string){
        let position = this.#playerPositions.get(playerId);
        if (position === undefined) throw Error("Player with id: " + playerId +" not found");
        return position;
    }

    #getSpaceTypeByPosition(position:number):SpaceType{
        if (position >= this.#spacesCount) throw Error("Position cant be bigger then 39");
        let spaceType = this.#spaceTypes.entries()
            .find(([key, value]) => value.has(position))?.[0];
        if (spaceType === undefined) throw Error("Space type for this position does not exist")

        return spaceType;

    }

    #setPlayerPosition(playerId:string, position:number){
        if (position >= this.#spacesCount) throw Error("Position cant be bigger then 39");
        let setResult = this.#playerPositions.set(playerId, position);
    }

    removePlayer(playerId:string){
        this.#playerPositions.delete(playerId);
    }

    tryToEscapeFromJail(playerId:string):EscapeFromJailAttemptResult {
        let rollDiceResult = this.#rollDice();
        let oldPosition = this.getPositionByPlayerId(playerId);

        if (this.#getSpaceTypeByPosition(oldPosition) !== SpaceType.Prison)
            throw Error("Player not in prison");

        if (rollDiceResult.firstDice !== rollDiceResult.secondDice)
            return {playerId:playerId,
                dices:rollDiceResult,
                positions:{startPosition: String(oldPosition), endPosition: String(oldPosition)},
                endPositionSpaceType: this.#getSpaceTypeByPosition(oldPosition),
                isSuccess: false};

        let diceSuma = rollDiceResult.firstDice + rollDiceResult.secondDice;


        let newPosition = (oldPosition + diceSuma) % this.#spacesCount;

        this.#setPlayerPosition(playerId, newPosition);


        return {playerId:playerId,
                dices:rollDiceResult,
                positions:{startPosition:String(oldPosition), endPosition:String(newPosition)},
                endPositionSpaceType: this.#getSpaceTypeByPosition(newPosition),
                isSuccess: true};
    }

    movePlayerForward(playerId:string):BoardMoveResult{
        let rollDiceResult = this.#rollDice();
        let diceSuma = rollDiceResult.firstDice + rollDiceResult.secondDice;

        let oldPosition = this.getPositionByPlayerId(playerId);
        let newPosition = (oldPosition + diceSuma) % this.#spacesCount;

        let isPassGo = oldPosition > newPosition;

        this.#setPlayerPosition(playerId, newPosition);


        return {playerId:playerId,
                dices:rollDiceResult,
                positions:{startPosition:String(oldPosition), endPosition:String(newPosition)},
                endPositionSpaceType: this.#getSpaceTypeByPosition(newPosition),
                passGo: isPassGo};

    }

    movePlayerForwardOnPosition(playerId:string, newPositionId:string):BoardMoveResult{
        let newPosition = Number(newPositionId);
        if (newPosition >= this.#spacesCount || newPosition < 0) throw Error("Position cant be bigger then 39");

        let oldPosition = this.getPositionByPlayerId(playerId);

        let isPassGo = oldPosition > newPosition;

        this.#setPlayerPosition(playerId, newPosition);


        return {playerId:playerId,
                dices:{firstDice:0, secondDice:0},
                positions:{startPosition:String(oldPosition), endPosition:String(newPosition)},
                endPositionSpaceType: this.#getSpaceTypeByPosition(newPosition),
                passGo: isPassGo};

    }

    moveForwardToNearbySpaceWithType(playerId:string,spaceType:SpaceType):BoardMoveResult{
        let playerPosition = this.getPositionByPlayerId(playerId);

        let sortedSpaces = Array.from(this.#spaceTypes.get(spaceType)??new Set<number>())
            .sort((a,b) => a - b);

        for (const x of sortedSpaces) {
            if (x > this.getPositionByPlayerId(playerId))
                return this.movePlayerForwardOnPosition(playerId, String(x));
        }
        return this.movePlayerForwardOnPosition(playerId, String(sortedSpaces[0]!));


    }

    movePlayerToPrison(playerId:string){
        let boardResult = this.movePlayerForwardOnPosition(playerId, String(10));
        boardResult.passGo = false;
        return boardResult;
    }

}
