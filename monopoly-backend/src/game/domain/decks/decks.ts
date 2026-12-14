import {type Card} from "./cards.js";

abstract class Deck {
    #cards: Array<Card>;

    protected constructor(cards:Array<Card>) {
        this.#cards = cards;
        this.#shuffle(this.#cards);
    }

    #shuffle (cards:Array<Card>){
        let currentIndex = cards.length;

        while (currentIndex != 0) {
            let randomIndex = Math.floor(Math.random() * currentIndex);
            currentIndex--;
            [cards[currentIndex]!, cards[randomIndex]!] = [cards[randomIndex]!, cards[currentIndex]!];
        }
    }

    getCard():Card|null {
        return this.#cards.pop() ?? null;
    }
}

export class ChanceDeck extends Deck {
    constructor(cards:Array<Card>) {
        super(cards);
    }
}

export class CommunityChestDeck extends Deck {
    constructor(cards:Array<Card>) {
        super(cards);
    }
}

