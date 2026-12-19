import { SeatId } from './values';

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class SeatUnavailableError extends DomainError {}
export class InvalidTransitionError extends DomainError {}
export class HoldExpiredError extends DomainError {}

export type SeatState =
  | { readonly status: 'Available' }
  | { readonly status: 'Held'; readonly bookingNumber: string; readonly expiresAt?: number }
  | { readonly status: 'Sold'; readonly bookingNumber: string };

export abstract class SeatRecord {
  abstract readonly kind: 'Hold' | 'Sale' | 'Release';
  constructor(
    readonly seat: SeatId,
    readonly performance: string,
    readonly bookingNumber: string,
    readonly time: number,
    readonly note = '',
  ) {
    if (!performance.trim() || !bookingNumber.trim() || !Number.isSafeInteger(time)) {
      throw new DomainError('A performance, booking number and valid timestamp are required');
    }
  }

  abstract applyTo(state: SeatState): SeatState;
}

export class SeatHold extends SeatRecord {
  readonly kind = 'Hold' as const;
  constructor(
    seat: SeatId,
    performance: string,
    bookingNumber: string,
    time: number,
    note = '',
    readonly expiresAt?: number,
  ) {
    super(seat, performance, bookingNumber, time, note);
    if (expiresAt !== undefined && (!Number.isSafeInteger(expiresAt) || expiresAt <= time)) {
      throw new DomainError('A hold must expire after its creation');
    }
  }

  override applyTo(state: SeatState): SeatState {
    if (state.status !== 'Available') throw new SeatUnavailableError('Seat is already reserved');
    return { status: 'Held', bookingNumber: this.bookingNumber, expiresAt: this.expiresAt };
  }
}

export class SeatSale extends SeatRecord {
  readonly kind = 'Sale' as const;
  override applyTo(state: SeatState): SeatState {
    if (state.status !== 'Held' || state.bookingNumber !== this.bookingNumber) {
      throw new InvalidTransitionError('The sale requires a hold for the same booking');
    }
    if (state.expiresAt !== undefined && this.time >= state.expiresAt) {
      throw new HoldExpiredError('Hold has expired');
    }
    return { status: 'Sold', bookingNumber: this.bookingNumber };
  }
}

export class SeatRelease extends SeatRecord {
  readonly kind = 'Release' as const;
  override applyTo(state: SeatState): SeatState {
    if (state.status === 'Available' || state.bookingNumber !== this.bookingNumber) {
      throw new InvalidTransitionError('The release requires a hold or sale for the same booking');
    }
    if (!this.note.trim()) throw new DomainError('A release reason is required');
    return { status: 'Available' };
  }
}
