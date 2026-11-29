import { InvalidTransitionError, SeatRecord } from './seat-record';

export interface StatusChange<Status extends string> {
  readonly status: Status;
  readonly time: number;
}

export abstract class LifecycleDocument<Status extends string> {
  readonly records: readonly SeatRecord[];
  private readonly history: StatusChange<Status>[];
  private current: StatusChange<Status>;

  protected constructor(
    readonly id: string,
    readonly createdAt: number,
    initialStatus: Status,
    records: readonly SeatRecord[],
  ) {
    if (!Number.isSafeInteger(createdAt)) throw new RangeError('Invalid creation time');
    this.records = Object.freeze([...records]);
    this.current = Object.freeze({ status: initialStatus, time: createdAt });
    this.history = [this.current];
  }

  get status(): Status {
    return this.current.status;
  }

  get statusHistory(): readonly StatusChange<Status>[] {
    return [...this.history];
  }

  protected abstract allows(next: Status): boolean;

  transitionTo(next: Status, time: number): void {
    if (!Number.isSafeInteger(time) || time < this.current.time || !this.allows(next)) {
      throw new InvalidTransitionError(`Cannot transition from ${this.status} to ${next}`);
    }
    this.current = Object.freeze({ status: next, time });
    this.history.push(this.current);
  }
}

export type BookingStatus = 'Held' | 'Confirmed' | 'CheckedIn' | 'Expired' | 'Cancelled';

export class Booking extends LifecycleDocument<BookingStatus> {
  constructor(bookingNumber: string, createdAt: number, records: readonly SeatRecord[] = []) {
    super(bookingNumber, createdAt, 'Held', records);
  }

  protected override allows(next: BookingStatus): boolean {
    if (this.status === 'Held') {
      return next === 'Confirmed' || next === 'Expired' || next === 'Cancelled';
    }
    return this.status === 'Confirmed' && (next === 'CheckedIn' || next === 'Cancelled');
  }
}

export type ExchangeStatus = 'Requested' | 'Completed' | 'Cancelled';

export class SeatExchange extends LifecycleDocument<ExchangeStatus> {
  constructor(
    id: string,
    readonly bookingNumber: string,
    createdAt: number,
    records: readonly SeatRecord[] = [],
  ) {
    super(id, createdAt, 'Requested', records);
  }

  protected override allows(next: ExchangeStatus): boolean {
    return this.status === 'Requested' && (next === 'Completed' || next === 'Cancelled');
  }
}
