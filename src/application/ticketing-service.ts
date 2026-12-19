import { Category, Event, Inventory, Performance, SeatHistory } from '../domain/catalog';
import { DomainError, SeatRecord, SeatRelease, SeatState } from '../domain/seat-record';
import { SeatId } from '../domain/values';
import { Clock, Repository, SalesAlertListener } from './ports';

export class TicketingService {
  constructor(
    private readonly events: Repository<Event, string>,
    private readonly performances: Repository<Performance, string>,
    private readonly inventories: Repository<Inventory, string>,
    private readonly clock: Clock,
    private readonly alerts: SalesAlertListener,
  ) {}
  search(query = ''): readonly Event[] {
    const text = query.toLocaleLowerCase('tr');
    return this.events.findAll().filter(event =>
      [event.title, event.kind, event.city].some(value => value.toLocaleLowerCase('tr').includes(text)));
  }
  listPerformances(eventId: string): readonly Performance[] {
    return this.performances.findAll().filter(performance => performance.eventId === eventId);
  }
  performance(id: string): Performance {
    const performance = this.performances.findById(id);
    if (!performance) throw new DomainError('Gösterim bulunamadı.');
    return performance;
  }
  history(id: string): readonly SeatHistory[] { return this.inventories.findById(id)?.history ?? []; }
  state(id: string, seat: string): SeatState {
    const record = this.history(id).filter(item => item.seat === seat).at(-1);
    if (!record || record.resultingStatus === 'Available') return { status: 'Available' };
    if (record.resultingStatus === 'Sold') return { status: 'Sold', bookingNumber: record.bookingNumber };
    return { status: 'Held', bookingNumber: record.bookingNumber, expiresAt: record.expiresAt };
  }
  counts(id: string, category?: Category): { available: number; held: number; sold: number; capacity: number } {
    const seats = this.performance(id).seats.filter(seat => category === undefined || seat.category === category);
    const states = seats.map(seat => this.state(id, seat.id));
    return {
      capacity: seats.length,
      available: states.filter(state => state.status === 'Available').length,
      held: states.filter(state => state.status === 'Held').length,
      sold: states.filter(state => state.status === 'Sold').length,
    };
  }
  almostSoldOut(): readonly { performance: Performance; percentage: number }[] {
    return this.performances.findAll().map(performance => {
      const counts = this.counts(performance.id);
      return { performance, percentage: counts.capacity === 0 ? 0 : (counts.held + counts.sold) * 100 / counts.capacity };
    }).filter(item => item.percentage >= 90);
  }
  release(id: string, seat: string, reason: string): void {
    if (!reason.trim()) throw new DomainError('Serbest bırakma nedeni zorunludur.');
    const state = this.state(id, seat);
    if (state.status !== 'Held') throw new DomainError('Yalnızca bekletilen koltuk elle serbest bırakılabilir.');
    this.record(new SeatRelease(SeatId.parse(seat), id, state.bookingNumber, this.clock.now(), reason));
  }
  record(record: SeatRecord): void {
    const performance = this.performance(record.performance);
    if (!performance.seats.some(seat => seat.id === record.seat.toString())) throw new DomainError('Koltuk bu salonda bulunmuyor.');
    const next = record.applyTo(this.state(record.performance, record.seat.toString()));
    const type = record.kind;
    const entry: SeatHistory = {
      seat: record.seat.toString(), type, time: record.time, bookingNumber: record.bookingNumber,
      note: record.note, resultingStatus: next.status,
      expiresAt: next.status === 'Held' ? next.expiresAt : undefined,
    };
    const before = this.counts(performance.id);
    this.inventories.save({ id: performance.id, history: [...this.history(performance.id), entry] });
    const after = this.counts(performance.id);
    if ((before.held + before.sold) * 10 < before.capacity * 9 &&
        (after.held + after.sold) * 10 >= after.capacity * 9) {
      this.alerts.almostSoldOut(performance.id, (after.held + after.sold) * 100 / after.capacity);
    }
  }
}

