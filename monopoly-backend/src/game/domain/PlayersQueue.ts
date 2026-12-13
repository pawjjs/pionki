export class PlayersQueue {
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