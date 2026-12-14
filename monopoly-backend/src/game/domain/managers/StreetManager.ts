import {type Manager} from "./Manager.js";

class Street {
    #id: string;
    #price: number;
    #houseCount: number;
    #parkingCosts: Map<number, number>;


    constructor(id: string, price: number, parkingCosts: Map<number, number>) {
        this.#id = id;
        this.#price = price;
        this.#houseCount = 0;
        this.#parkingCosts = parkingCosts;
    }

    buildHouse() {
        if (this.#houseCount < 4) this.#houseCount++;
        else throw Error("House count cant be bigger then 4")
    }

    destroyHouses(){
        this.#houseCount = 0;
    }

    getParkingCost(): number {
        let cost = this.#parkingCosts.get(this.#houseCount);
        if (cost == null) throw Error("undefined parking costs for house count");

        return cost;
    }


    getPrice(): number { return this.#price; }
    getId(): string { return this.#id; }
    getHouseCount(): number { return this.#houseCount; }
    getParkingCosts(): Map<number, number> { return this.#parkingCosts; }


}

export class StreetManager implements Manager{
    #buildingHousePricingForGroups: Map<string, number> = new Map<string, number>([
        ["a", 200],
        ["b", 200],
        ["c", 150],
        ["d", 150],
        ["e", 100],
        ["f", 100],
        ["g", 50],
        ["h", 50],
    ]);

    #streets: Street[] = [
        new Street("37", 350, new Map([[0, 35], [1, 175], [2, 500], [3, 1100], [4, 1300]])),
        new Street("39", 400, new Map([[0, 50], [1, 200], [2, 600], [3, 1400], [4, 1700]])),
        new Street("31", 300, new Map([[0, 26], [1, 130], [2, 390], [3, 900], [4, 1100]])),
        new Street("32", 300, new Map([[0, 26], [1, 130], [2, 390], [3, 900], [4, 1100]])),
        new Street("34", 320, new Map([[0, 28], [1, 150], [2, 450], [3, 1000], [4, 1200]])),
        new Street("26", 260, new Map([[0, 22], [1, 110], [2, 330], [3, 800], [4, 975]])),
        new Street("27", 260, new Map([[0, 22], [1, 110], [2, 330], [3, 800], [4, 975]])),
        new Street("29", 280, new Map([[0, 24], [1, 120], [2, 360], [3, 850], [4, 1025]])),
        new Street("21", 220, new Map([[0, 18], [1, 90], [2, 250], [3, 700], [4, 875]])),
        new Street("23", 220, new Map([[0, 18], [1, 90], [2, 250], [3, 700], [4, 875]])),
        new Street("24", 240, new Map([[0, 20], [1, 100], [2, 300], [3, 750], [4, 925]])),
        new Street("16", 180, new Map([[0, 14], [1, 70], [2, 200], [3, 550], [4, 750]])),
        new Street("18", 180, new Map([[0, 14], [1, 70], [2, 200], [3, 550], [4, 750]])),
        new Street("19", 200, new Map([[0, 16], [1, 80], [2, 220], [3, 600], [4, 800]])),
        new Street("11", 140, new Map([[0, 10], [1, 50], [2, 150], [3, 450], [4, 625]])),
        new Street("13", 140, new Map([[0, 10], [1, 50], [2, 150], [3, 450], [4, 625]])),
        new Street("14", 160, new Map([[0, 12], [1, 60], [2, 180], [3, 500], [4, 700]])),
        new Street("6", 100, new Map([[0, 6], [1, 30], [2, 90], [3, 270], [4, 400]])),
        new Street("8", 100, new Map([[0, 6], [1, 30], [2, 90], [3, 270], [4, 400]])),
        new Street("9", 120, new Map([[0, 8], [1, 40], [2, 100], [3, 300], [4, 450]])),
        new Street("1", 60, new Map([[0, 2], [1, 10], [2, 30], [3, 90], [4, 160]])),
        new Street("3", 60, new Map([[0, 4], [1, 20], [2, 60], [3, 180], [4, 320]])),
    ];

    #streetGroups: Map<string, Set<string>> = new Map<string, Set<string>>([
        ["a", new Set<string>(["37", "39"])],
        ["b", new Set<string>(["31", "32", "34"])],
        ["c", new Set<string>(["26", "27", "29"])],
        ["d", new Set<string>(["21", "23", "24"])],
        ["e", new Set<string>(["16", "18", "19"])],
        ["f", new Set<string>(["11", "13", "14"])],
        ["g", new Set<string>(["6", "8", "9"])],
        ["h", new Set<string>(["1", "3"])],
    ]);


    #playersStreets: Map<string, Set<string>> = new Map<string, Set<string>>;

    constructor(playersIds: Array<string>) {

        for (let playerId of playersIds)
            this.#playersStreets.set(playerId, new Set<string>());
    }

    #getStreetById(streetId: string): Street {
        let street = this.#streets.find((street) => street.getId() === streetId)
        if (street === undefined) throw Error("street with id: " + streetId +" not found");
        return street;
    }

    #getPlayerStreets(playerId: string): Set<string> {
        const streets = this.#playersStreets.get(playerId);
        if (streets === undefined) {
            throw new Error("player not exist");
        }
        return streets;
    }

    getPropertyOwner(propertyId: string): string | null {
        this.#getStreetById(propertyId); // checking street existing

        return this.#playersStreets
            .entries()
            .find(([, streets]) => streets.has(propertyId))?.[0] ?? null;
    }
    getPropertyPrice(propertyId:string):number{
        return this.#getStreetById(propertyId).getPrice();
    }

    makePropertyOwner(playerId: string, propertyId: string): void {
        this.#getStreetById(propertyId);
        this.#getPlayerStreets(playerId);

        if (this.getPropertyOwner(propertyId) !== null) throw Error("street have owner already")

        let playerStreets = this.#playersStreets.get(playerId);
        playerStreets?.add(propertyId);
    }

    buildHouse(playerId: string, streetId: string) {
        if (this.getPropertyOwner(streetId) !== playerId) throw Error("player is not owner")

        let streetGroup = this.#streetGroups
            .entries()
            .find(([, group]) => group.has(streetId))?.[1];

        if (streetGroup === undefined) throw Error("street group not found");

        if (!streetGroup.isSubsetOf(this.#getPlayerStreets(playerId))) {
            throw Error("player cant build house because he havent group of this street")
        }

        let streetForHouseBuilding = this.#getStreetById(streetId);

        //checking building house opportunities
        let smallestHouseCountOnStreetInGroup = 999;

        for (const i of streetGroup) {
            let street = this.#getStreetById(i);
            if (street.getHouseCount() < smallestHouseCountOnStreetInGroup)
                smallestHouseCountOnStreetInGroup = street.getHouseCount();
        }

        if (streetForHouseBuilding.getHouseCount() > smallestHouseCountOnStreetInGroup){
            throw Error("cant build house on this street because pepe shneine watafa")
        }

        streetForHouseBuilding.buildHouse();

    }

    getCountOfPlayerHouses(playerId:string):number{
        let suma = 0;
        this.#getPlayerStreets(playerId)
            .forEach(x => suma += this.#getStreetById(x).getHouseCount());
        return suma;
    }

    removePlayer(playerId:string){
        let playerStreets = this.#getPlayerStreets(playerId);
        playerStreets.forEach((streetId) => this.#getStreetById(streetId).destroyHouses());

        this.#playersStreets.delete(playerId);
    }

    getParkingCost(streetId:string):number{
        return this.#getStreetById(streetId).getParkingCost();
    }

}