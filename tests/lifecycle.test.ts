import { describe, expect, it } from 'vitest';
import { Booking, SeatExchange } from '../src/domain/lifecycle';
import { InvalidTransitionError } from '../src/domain/seat-record';

describe('LifecycleDocument', () => {
  it('records booking transitions chronologically and rejects cancellation after check-in', () => {
    const booking = new Booking('B1', 10);
    booking.transitionTo('Confirmed', 20);
    booking.transitionTo('CheckedIn', 30);
    expect(() => booking.transitionTo('Cancelled', 40)).toThrow(InvalidTransitionError);
    expect(booking.statusHistory).toEqual([
      { status: 'Held', time: 10 },
      { status: 'Confirmed', time: 20 },
      { status: 'CheckedIn', time: 30 },
    ]);
  });

  it('does not confirm an expired booking', () => {
    const booking = new Booking('B1', 10);
    booking.transitionTo('Expired', 20);
    expect(() => booking.transitionTo('Confirmed', 30)).toThrow(InvalidTransitionError);
    expect(booking.status).toBe('Expired');
  });

  it('rejects a backdated exchange change and preserves terminal states', () => {
    const exchange = new SeatExchange('E1', 'B1', 10);
    expect(() => exchange.transitionTo('Completed', 9)).toThrow(InvalidTransitionError);
    exchange.transitionTo('Completed', 20);
    expect(() => exchange.transitionTo('Cancelled', 30)).toThrow(InvalidTransitionError);
    expect(exchange.status).toBe('Completed');
    expect(exchange.statusHistory).toHaveLength(2);
  });
});
