import { describe, expect, it } from 'vitest';
import { Money, SeatId } from '../src/domain/values';
import { EarlyBirdPricing, GroupPricing, StandardPricing } from '../src/domain/pricing';
import {
  DomainError, HoldExpiredError, InvalidTransitionError, SeatHold, SeatRecord,
  SeatRelease, SeatSale, SeatState, SeatUnavailableError,
} from '../src/domain/seat-record';

describe('Money', () => {
  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('rejects %s cents', (cents) => {
    expect(() => new Money(cents)).toThrow(RangeError);
  });

  it('returns a new value and preserves its operands', () => {
    const original = new Money(101);
    expect(original.add(new Money(25)).cents).toBe(126);
    expect(original.subtract(new Money(1)).cents).toBe(100);
    expect(original.add(new Money(0))).not.toBe(original);
    expect(original.cents).toBe(101);
    expect(Object.isFrozen(original)).toBe(true);
  });
});

describe('SeatId', () => {
  it('creates equal identifiers from text and parts', () => {
    const seat = SeatId.parse('PAR-C12');
    expect(seat.equals(new SeatId('PAR', 'C', 12))).toBe(true);
    expect(seat.equals(new SeatId('PAR', 'C', 13))).toBe(false);
    expect(seat.toString()).toBe('PAR-C12');
    expect(Object.isFrozen(seat)).toBe(true);
  });

  it.each(['P-C12', 'PAR-c12', 'PAR-C0', 'PAR-C100', 'PAR-C01'])('rejects %s', (text) => {
    expect(() => SeatId.parse(text)).toThrow(RangeError);
  });

  it('validates component construction', () => {
    expect(() => new SeatId('ORCH', 'A', 1.5)).toThrow(RangeError);
  });
});

describe('SeatRecord', () => {
  const seat = SeatId.parse('PAR-C12');
  const available: SeatState = { status: 'Available' };
  const hold = new SeatHold(seat, 'P1', 'B1', 10, '', 30);
  const sale = new SeatSale(seat, 'P1', 'B1', 20);
  const release = new SeatRelease(seat, 'P1', 'B1', 25, 'Cancelled');
  const held = hold.applyTo(available);

  it('dispatches each transition through the abstract contract', () => {
    const records: SeatRecord[] = [hold, sale, release];
    let state = available as SeatState;
    const statuses = records.map((record) => {
      state = record.applyTo(state);
      return state.status;
    });
    expect(statuses).toEqual(['Held', 'Sold', 'Available']);
    expect(available.status).toBe('Available');
  });

  it('releases an unsold hold', () => {
    expect(release.applyTo(held)).toEqual(available);
  });

  it('rejects a second hold', () => {
    expect(() => hold.applyTo(held)).toThrow(SeatUnavailableError);
  });

  it('rejects a sale of an available seat or another booking’s hold', () => {
    expect(() => sale.applyTo(available)).toThrow(InvalidTransitionError);
    expect(() => sale.applyTo({ status: 'Held', bookingNumber: 'B2' })).toThrow(InvalidTransitionError);
  });

  it('rejects sale at the expiry timestamp', () => {
    const lateSale = new SeatSale(seat, 'P1', 'B1', 30);
    expect(() => lateSale.applyTo(held)).toThrow(HoldExpiredError);
  });

  it('rejects a release without a reason', () => {
    const unexplained = new SeatRelease(seat, 'P1', 'B1', 25, '  ');
    expect(() => unexplained.applyTo(held)).toThrow(DomainError);
  });

  it('rejects release of another booking’s seat', () => {
    expect(() => release.applyTo({ status: 'Sold', bookingNumber: 'B2' })).toThrow(InvalidTransitionError);
  });
});

describe('PricingPolicy', () => {
  const performanceAt = 14 * 24 * 60 * 60 * 1000;
  const twoTickets = { bookedAt: 0, performanceAt, ticketPrices: [new Money(101), new Money(101)] };

  it('adds the regular ticket prices', () => {
    expect(new StandardPricing().total(twoTickets).cents).toBe(202);
  });

  it('applies early-bird at exactly 14 days and rounds each ticket', () => {
    expect(new EarlyBirdPricing().total(twoTickets).cents).toBe(162);
  });

  it('charges standard prices just below 14 days', () => {
    expect(new EarlyBirdPricing().total({ ...twoTickets, bookedAt: 1 }).cents).toBe(202);
  });

  it('applies group pricing at five seats, rounding half a cent up per ticket', () => {
    const context = { ...twoTickets, ticketPrices: Array.from({ length: 5 }, () => new Money(5)) };
    expect(new GroupPricing().total(context).cents).toBe(25);
  });

  it('charges standard prices at four seats', () => {
    const context = { ...twoTickets, ticketPrices: Array.from({ length: 4 }, () => new Money(100)) };
    expect(new GroupPricing().total(context).cents).toBe(400);
  });
});
