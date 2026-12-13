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

export type BoardMoveResult = {
    readonly playerId:string;
    readonly dices:number[];
    readonly positions:string[];
    readonly endPositionSpaceType:SpaceType;
    passGo:boolean;
}

export type EscapeFromJailAttemptResult = {
    readonly playerId:string;
    readonly dices:number[];
    readonly positions:string[];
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
        playersIds.forEach((id) => this.#playerPositions.set(id, 0));
    }

    #rollDice(){
        return [Math.floor(Math.random()*6), Math.floor(Math.random()*6)]
    }

    getPositionByPlayerId(playerId:string){
        let position = this.#playerPositions.get(playerId);
        if (position === undefined) throw Error("Player not found");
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

        if (rollDiceResult[0] !== rollDiceResult[1])
            return {playerId:playerId,
                dices:rollDiceResult,
                positions:[String(oldPosition), String(oldPosition)],
                endPositionSpaceType: this.#getSpaceTypeByPosition(oldPosition),
                isSuccess: false};

        let diceSuma = rollDiceResult[0] + rollDiceResult[1];


        let newPosition = (oldPosition + diceSuma) % this.#spacesCount;

        this.#setPlayerPosition(playerId, newPosition);


        return {playerId:playerId,
                dices:rollDiceResult,
                positions:[String(oldPosition), String(newPosition)],
                endPositionSpaceType: this.#getSpaceTypeByPosition(newPosition),
                isSuccess: true};
    }

    movePlayerForward(playerId:string):BoardMoveResult{
        let rollDiceResult = this.#rollDice();
        let diceSuma = rollDiceResult[0] + rollDiceResult[1];

        let oldPosition = this.getPositionByPlayerId(playerId);
        let newPosition = (oldPosition + diceSuma) % this.#spacesCount;

        let isPassGo = oldPosition > newPosition;

        this.#setPlayerPosition(playerId, newPosition);


        return {playerId:playerId,
                dices:rollDiceResult,
                positions:[String(oldPosition), String(newPosition)],
                endPositionSpaceType: this.#getSpaceTypeByPosition(newPosition),
                passGo: isPassGo};

    }

    movePlayerForwardOnPosition(playerId:string, newPosition:number):BoardMoveResult{
        if (newPosition >= this.#spacesCount || newPosition < 0) throw Error("Position cant be bigger then 39");

        let oldPosition = this.getPositionByPlayerId(playerId);

        let isPassGo = oldPosition > newPosition;

        this.#setPlayerPosition(playerId, newPosition);


        return {playerId:playerId,
                dices:[0, 0],
                positions:[String(oldPosition), String(newPosition)],
                endPositionSpaceType: this.#getSpaceTypeByPosition(newPosition),
                passGo: isPassGo};

    }

    moveForwardToNearbySpaceWithType(playerId:string,spaceType:SpaceType):BoardMoveResult{
        let playerPosition = this.getPositionByPlayerId(playerId);

        let sortedSpaces = Array.from(this.#spaceTypes.get(spaceType)??new Set<number>()) // xD
            .sort((a,b) => a - b);

        for (let i = 0; i < sortedSpaces.length; i++)
            if (playerPosition < sortedSpaces[i])
                return this.movePlayerForwardOnPosition(playerId, i);

        throw Error("Doesnt find nearby position for space with type "+ spaceType.toString() + "player position: " + this.getPositionByPlayerId(playerId));
    }

    movePlayerToPrison(playerId:string){
        let boardResult = this.movePlayerForwardOnPosition(playerId, 10);
        boardResult.passGo = false;
        return boardResult;
    }

}
