import { describe, expect, it } from 'vitest';
import { Event, Inventory, Performance, SeatMap } from '../src/domain/catalog';
import { TicketingService } from '../src/application/ticketing-service';
import { BrowserRepository, InMemoryRepository, StoragePort } from '../src/infrastructure/repositories';
import { SeatHold, SeatSale } from '../src/domain/seat-record';
import { SeatId } from '../src/domain/values';

class FakeStorage implements StoragePort {
  private readonly data = new Map<string, string>();
  getItem(key: string): string | null { return this.data.get(key) ?? null; }
  setItem(key: string, value: string): void { this.data.set(key, value); }
}
function setup(kind = 'memory') {
  const storage = new FakeStorage();
  const inventories = kind === 'memory' ? new InMemoryRepository<Inventory>() : new BrowserRepository<Inventory>(storage, 'inventory', value => value as Inventory);
  const events = new InMemoryRepository<Event>();
  const performances = new InMemoryRepository<Performance>();

  events.save({ id: 'E', title: 'Hamlet', city: 'Ankara', kind: 'theatre' });
  const seats = new SeatMap(Array.from({ length: 10 }, (_, i) => ({ id: 'PAR-A' + (i + 1), category: 'VIP' as const })));
  performances.save({ id: 'P', eventId: 'E', venue: 'Ladin', hall: '1', startsAt: 1000000, seats: seats.seats, prices: { VIP: 100, CAT1: 100, CAT2: 100 } });
  const alerts: string[] = [];
  const service = new TicketingService(events, performances, inventories, { now: () => 20 }, { almostSoldOut: id => alerts.push(id) });
  return { service, alerts, inventories, storage };
}
describe.each(['memory', 'browser'])('M2 application using %s', kind => {
  it.each(['hamlet', 'Ankara', 'theatre'])('searches by %s', query => {
    expect(setup(kind).service.search(query)).toHaveLength(1);
  });
  it('returns no unmatched events', () => expect(setup(kind).service.search('missing')).toEqual([]));
  it('lists only the selected event performances', () => {
    expect(setup(kind).service.listPerformances('E')).toHaveLength(1);
    expect(setup(kind).service.listPerformances('unknown')).toEqual([]);
  });
  it('counts available seats by category', () => {
    expect(setup(kind).service.counts('P', 'VIP')).toEqual({ available: 10, held: 0, sold: 0, capacity: 10 });
  });
  it('applies hold and sale polymorphically and retains history', () => {
    const { service } = setup(kind);
    service.record(new SeatHold(SeatId.parse('PAR-A1'), 'P', 'B', 10));
    service.record(new SeatSale(SeatId.parse('PAR-A1'), 'P', 'B', 15));
    expect(service.counts('P').sold).toBe(1);
    expect(service.history('P').map(entry => entry.type)).toEqual(['Hold', 'Sale']);
  });
  it('does not persist a second hold or sale for another booking', () => {
    const { service } = setup(kind);
    service.record(new SeatHold(SeatId.parse('PAR-A1'), 'P', 'B', 10));
    expect(() => service.record(new SeatHold(SeatId.parse('PAR-A1'), 'P', 'C', 15))).toThrow();
    expect(() => service.record(new SeatSale(SeatId.parse('PAR-A1'), 'P', 'C', 15))).toThrow();
    expect(service.history('P')).toHaveLength(1);
  });
  it('rejects seats outside the hall', () => {
    expect(() => setup(kind).service.record(new SeatHold(SeatId.parse('PAR-B1'), 'P', 'B', 10))).toThrow();
  });
  it('requires a release reason and persists the successful release', () => {
    const { service } = setup(kind);
    service.record(new SeatHold(SeatId.parse('PAR-A1'), 'P', 'B', 10));
    expect(() => service.release('P', 'PAR-A1', '  ')).toThrow();
    expect(service.history('P')).toHaveLength(1);
    service.release('P', 'PAR-A1', 'Müşteri iptali');
    expect(service.state('P', 'PAR-A1').status).toBe('Available');
    expect(service.history('P').at(-1)?.note).toBe('Müşteri iptali');
  });
  it('rejects manual release of sold seats', () => {
    const { service } = setup(kind);
    service.record(new SeatHold(SeatId.parse('PAR-A1'), 'P', 'B', 10));
    service.record(new SeatSale(SeatId.parse('PAR-A1'), 'P', 'B', 15));
    expect(() => service.release('P', 'PAR-A1', 'Cancel')).toThrow();
  });
  it('alerts at exactly 90 percent and lists almost sold out performances', () => {
    const { service, alerts } = setup(kind);
    for (let i = 1; i <= 8; i++) service.record(new SeatHold(SeatId.parse('PAR-A' + i), 'P', 'B', 10));
    expect(alerts).toEqual([]);
    service.record(new SeatHold(SeatId.parse('PAR-A9'), 'P', 'B', 10));
    expect(alerts).toEqual(['P']);
    expect(service.almostSoldOut()[0].percentage).toBe(90);
  });
});
describe.each(['memory', 'browser'])('%s repository', kind => {
  it('supports save, replace, find and delete across instances', () => {
    const storage = new FakeStorage();
    const decode = (value: unknown): Event => value as Event;
    const repository = kind === 'memory' ? new InMemoryRepository<Event>() : new BrowserRepository<Event>(storage, 'events', decode);
    repository.save({ id: 'E', title: 'Old', city: 'Ankara', kind: 'concert' });
    repository.save({ id: 'E', title: 'New', city: 'Ankara', kind: 'concert' });
    expect(repository.findAll()).toHaveLength(1);
    expect(repository.findById('E')?.title).toBe('New');
    if (kind === 'browser') expect(new BrowserRepository(storage, 'events', decode).findById('E')?.title).toBe('New');
    repository.delete('E');
    expect(repository.findById('E')).toBeUndefined();
  });
});

describe('Storage failures', () => {
  it('preserves the previous collection if writing fails', () => {
    const storage = new FakeStorage();
    const repository = new BrowserRepository<Event>(storage, 'events', value => value as Event);
    repository.save({ id: 'E', title: 'Original', city: 'Ankara', kind: 'concert' });
    storage.setItem = () => { throw new Error('QuotaExceededError'); };
    expect(() => repository.save({ id: 'E', title: 'Changed', city: 'Ankara', kind: 'concert' })).toThrow('QuotaExceededError');
    expect(repository.findById('E')?.title).toBe('Original');
  });
  it.each(['{broken', '{}', 'null'])('rejects corrupt collection %s without overwriting it', raw => {
    const storage = new FakeStorage();
    storage.setItem('events', raw);
    const repository = new BrowserRepository<Event>(storage, 'events', value => value as Event);
    expect(() => repository.findAll()).toThrow();
    expect(storage.getItem('events')).toBe(raw);
  });
  it('does not expose mutable repository state', () => {
    const repository = new InMemoryRepository<Inventory>();
    repository.save({ id: 'P', history: [] });
    const copy = repository.findById('P');
    if (!copy) throw new Error('Missing inventory');
    const history = copy.history as import('../src/domain/catalog').SeatHistory[];
    history.push({ seat: 'PAR-A1', type: 'Hold', bookingNumber: 'B', time: 10, note: '', resultingStatus: 'Held' });
    expect(repository.findById('P')?.history).toEqual([]);
  });
});

describe('Failed inventory persistence', () => {
  it('keeps held state and history when release cannot be saved', () => {
    const { service, storage } = setup('browser');
    service.record(new SeatHold(SeatId.parse('PAR-A1'), 'P', 'B', 10));
    storage.setItem = () => { throw new Error('Quota exceeded'); };
    expect(() => service.release('P', 'PAR-A1', 'Cancel')).toThrow('Quota exceeded');
    expect(service.state('P', 'PAR-A1').status).toBe('Held');
    expect(service.history('P')).toHaveLength(1);
  });
});
