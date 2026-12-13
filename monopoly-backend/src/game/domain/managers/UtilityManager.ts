class Utility {
    #id: string;
    #price: number;

    constructor(id: string, price: number) {
        this.#id = id;
        this.#price = price;
    }

    getPrice(): number { return this.#price; }
    getId(): string { return this.#id; }
}

export class UtilityManager {
    #multipliersByCount: Map<number, number> = new Map<number, number>([
        [1, 4],
        [2, 10],
    ]);

    #utilities: Utility[] = [
        new Utility("12", 150),
        new Utility("28", 150),
    ];

    #playersUtilities: Map<string, Set<string>> = new Map<string, Set<string>>();

    constructor(playersIds: Array<string>) {
        for (let playerId of playersIds)
            this.#playersUtilities.set(playerId, new Set<string>());
    }

    #getUtilityById(utilityId: string): Utility {
        let utility = this.#utilities.find((utility) => utility.getId() === utilityId);
        if (utility === undefined) throw Error("utility not found");
        return utility;
    }

    #getPlayerUtilities(playerId: string): Set<string> {
        const utilities = this.#playersUtilities.get(playerId);
        if (utilities === undefined) {
            throw new Error("player not exist");
        }
        return utilities;
    }

    getPropertyOwner(propertyId: string): string | null {
        this.#getUtilityById(propertyId);

        return this.#playersUtilities
            .entries()
            .find(([, utilities]) => utilities.has(propertyId))?.[0] ?? null;
    }

    makePropertyOwner(playerId: string, propertyId: string): void {
        this.#getUtilityById(propertyId);
        let playerUtilities = this.#getPlayerUtilities(playerId);

        if (this.getPropertyOwner(propertyId) !== null) throw Error("utility have owner already");

        playerUtilities.add(propertyId);
    }

    removePlayer(playerId: string): void {
        this.#getPlayerUtilities(playerId);
        this.#playersUtilities.delete(playerId);
    }

    getParkingCost(utilityId: string, sumDice:number): number {
        let ownerId = this.getPropertyOwner(utilityId);
        if (ownerId === null) throw Error("utility has no owner");

        let ownedCount = this.#getPlayerUtilities(ownerId).size;
        let multiplier = this.#multipliersByCount.get(ownedCount);
        if (multiplier === undefined) throw Error("undefined multiplier for utilities count");

        return multiplier*sumDice;
    }

    getPropertyPrice(propertyId:string):number{
        return this.#getUtilityById(propertyId).getPrice();
    }
}