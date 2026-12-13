export interface Manager {
    getPropertyOwner(propertyId: string): string | null;
    getPropertyPrice(propertyId:string):number;
    makePropertyOwner(playerId: string, propertyId: string): void;
    removePlayer(playerId: string): void;
    getParkingCost(stationId: string, sumDice?:number): number
}