import {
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
} from './cards.js';
import { ChanceDeck, CommunityChestDeck } from './decks.js';

export class DeckFactory {
    static createChanceDeck(): ChanceDeck {
        return new ChanceDeck([
            new ReplacePlayerOnPositionCard('CHANCE-01', 0),
            new ReplacePlayerOnPositionCard('CHANCE-02', 24),
            new ReplacePlayerOnPositionCard('CHANCE-03', 11),
            new ReplacePlayerOnPositionCard('CHANCE-04', 5),
            new ReplacePlayerOnPositionCard('CHANCE-05', 39),
            new ReplaceToNearestStation('CHANCE-06'),
            new ReplaceToNearestStation('CHANCE-07'),
            new ReplaceToNearestUtility('CHANCE-08'),
            new ReplacePlayerDeltaCard('CHANCE-09', -3),
            new ReplaceIntoPrisonCard('CHANCE-10'),
            new PrisonExitCard('CHANCE-11'),
            new CashCard('CHANCE-12', 50),
            new CashCard('CHANCE-13', 150),
            new CashCard('CHANCE-14', -15),
            new OnePlayerPayManyPlayersCard('CHANCE-15', 50),
            new PlayerPayForHisHousesCard('CHANCE-16', 25),
        ]);
    }

    static createCommunityChestDeck(): CommunityChestDeck {
        return new CommunityChestDeck([
            new ReplacePlayerOnPositionCard('COMMUNITY-CHEST-01', 0),
            new ReplaceIntoPrisonCard('COMMUNITY-CHEST-02'),
            new PrisonExitCard('COMMUNITY-CHEST-03'),
            new CashCard('COMMUNITY-CHEST-04', 200),
            new CashCard('COMMUNITY-CHEST-05', 100),
            new CashCard('COMMUNITY-CHEST-06', 100),
            new CashCard('COMMUNITY-CHEST-07', 100),
            new CashCard('COMMUNITY-CHEST-08', 50),
            new CashCard('COMMUNITY-CHEST-09', 25),
            new CashCard('COMMUNITY-CHEST-10', 20),
            new CashCard('COMMUNITY-CHEST-11', 10),
            new ManyPlayersPayOnePlayerCard('COMMUNITY-CHEST-12', 10),
            new CashCard('COMMUNITY-CHEST-13', -50),
            new CashCard('COMMUNITY-CHEST-14', -50),
            new CashCard('COMMUNITY-CHEST-15', -100),
            new PlayerPayForHisHousesCard('COMMUNITY-CHEST-16', 40),
        ]);
    }
}