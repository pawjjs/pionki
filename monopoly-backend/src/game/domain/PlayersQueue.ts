export class PlayersQueue {
    #players:string[];
    #notActivePlayers:Set<string>;
    #currentIndex:number;

    constructor(playersId:string[]) {
        this.#notActivePlayers = new Set<string>();
        this.#players = playersId;
        this.#currentIndex = Math.floor(Math.random() * this.#players.length);
    }

    nextTurn(){
        for (let step = 0; step < this.#players.length; step++) {
            this.#currentIndex = (this.#currentIndex + 1) % this.#players.length;

            if (!this.#notActivePlayers.has(this.#players[this.#currentIndex]!)) {
                return;
            }
        }
        throw Error("No players for next turn");
    }

    getByCurrentTurnPlayer():string{

        if (this.#notActivePlayers.has(this.#players[this.#currentIndex]!))
            throw Error("Current turn point to not active player");

        return this.#players[this.#currentIndex]!;
    }

    removePlayer(playerId:string){
        this.#notActivePlayers.add(playerId);
    }

}