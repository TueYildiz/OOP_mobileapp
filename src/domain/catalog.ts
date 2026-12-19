import { DomainError } from './seat-record';
import { SeatId } from './values';

export type Category = 'VIP' | 'CAT1' | 'CAT2';
export interface Seat { readonly id: string; readonly category: Category }
export interface Event { readonly id: string; readonly title: string; readonly kind: 'concert' | 'theatre' | 'cinema'; readonly city: string }
export interface Performance {
  readonly id: string;
  readonly eventId: string;
  readonly venue: string;
  readonly hall: string;
  readonly startsAt: number;
  readonly seats: readonly Seat[];
  readonly prices: Readonly<Record<Category, number>>;
}
export interface SeatHistory {
  readonly seat: string;
  readonly type: 'Hold' | 'Sale' | 'Release';
  readonly bookingNumber: string;
  readonly time: number;
  readonly note: string;
  readonly expiresAt?: number;
  readonly resultingStatus: 'Available' | 'Held' | 'Sold';
}
export interface Inventory { readonly id: string; readonly history: readonly SeatHistory[] }

export class SeatMap {
  readonly seats: readonly Seat[];
  constructor(seats: readonly Seat[]) {
    const ids = new Set<string>();
    for (const seat of seats) {
      SeatId.parse(seat.id);
      if (ids.has(seat.id)) throw new DomainError('Duplicate seat');
      ids.add(seat.id);
    }
    this.seats = Object.freeze(seats.map(seat => Object.freeze({ ...seat })));
  }
  get capacity(): number { return this.seats.length; }
}
