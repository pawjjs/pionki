import {type Manager} from "./Manager.js";
import {GameException} from "../GameException.js";

class Station {
    #id: string;
    #price: number;

    constructor(id: string, price: number) {
        this.#id = id;
        this.#price = price;
    }

    getPrice(): number { return this.#price; }
    getId(): string { return this.#id; }
}

export class StationManager implements Manager{
    #parkingCostsByCount: Map<number, number> = new Map<number, number>([
        [1, 25],
        [2, 50],
        [3, 100],
        [4, 200],
    ]);

    #stations: Station[] = [
        new Station("5", 200),
        new Station("15", 200),
        new Station("25", 200),
        new Station("35", 200),
    ];

    #playersStations: Map<string, Set<string>> = new Map<string, Set<string>>();

    constructor(playersIds: Array<string>) {

        for (let playerId of playersIds)
            this.#playersStations.set(playerId, new Set<string>());
    }

    #getStationById(stationId: string): Station {
        let station = this.#stations.find((station) => station.getId() === stationId);
        if (station === undefined) throw new GameException("station with id: " + stationId + " not found");
        return station;
    }

    #getPlayerStations(playerId: string): Set<string> {
        const stations = this.#playersStations.get(playerId);
        if (stations === undefined) {
            throw new Error("player not exist");
        }
        return stations;
    }

    getPropertyOwner(propertyId: string): string | null {
        this.#getStationById(propertyId);

        return this.#playersStations
            .entries()
            .find(([, stations]) => stations.has(propertyId))?.[0] ?? null;
    }

    getPropertyPrice(propertyId:string):number{
        return this.#getStationById(propertyId).getPrice();
    }

    makePropertyOwner(playerId: string, propertyId: string) {
        this.#getStationById(propertyId);
        let playerStations = this.#getPlayerStations(playerId);

        if (this.getPropertyOwner(propertyId) !== null) throw Error("station have owner already");

        playerStations.add(propertyId);
    }

    removePlayer(playerId: string): void {
        this.#getPlayerStations(playerId);
        this.#playersStations.delete(playerId);
    }

    getParkingCost(stationId: string): number {
        let ownerId = this.getPropertyOwner(stationId);
        if (ownerId === null) throw Error("station has no owner");

        let ownedCount = this.#getPlayerStations(ownerId).size;
        let cost = this.#parkingCostsByCount.get(ownedCount);
        if (cost === undefined) throw Error("undefined parking costs for stations count");

        return cost;
    }
}