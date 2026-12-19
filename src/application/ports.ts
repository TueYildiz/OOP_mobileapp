export interface Repository<T, Id> {
  findById(id: Id): T | undefined;
  findAll(): readonly T[];
  save(entity: T): void;
  delete(id: Id): void;
}
export interface Clock { now(): number }
export interface SalesAlertListener { almostSoldOut(performanceId: string, percentage: number): void }
