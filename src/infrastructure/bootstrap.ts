import { Clock } from '../application/ports';
import { TicketingService } from '../application/ticketing-service';
import { Event, Inventory, Performance, SeatMap } from '../domain/catalog';
import { BrowserRepository } from './repositories';

export class SystemClock implements Clock { now(): number { return Date.now(); } }

function decode<T>(value: unknown): T {
  if (typeof value !== 'object' || value === null || !('id' in value) || typeof value.id !== 'string') {
    throw new Error('Geçersiz kayıt verisi.');
  }
  return value as T;
}

export function createService(): TicketingService {
  const events = new BrowserRepository<Event>(localStorage, 'ladin.m2.events', decode<Event>);
  const performances = new BrowserRepository<Performance>(localStorage, 'ladin.m2.performances', decode<Performance>);
  const inventories = new BrowserRepository<Inventory>(localStorage, 'ladin.m2.inventories', decode<Inventory>);
  if (localStorage.getItem('ladin.m2.seeded') !== '1') {
    const cities = ['İstanbul', 'Ankara', 'İzmir'];
    const titles = ['İstanbul Senfoni', 'Bir Yaz Gecesi', 'Klasik Sinema', 'Caz Akşamı', 'Hamlet', 'Uzay Yolculuğu', 'Piyano Resitali', 'Kibarlık Budalası', 'Kısa Filmler', 'Anadolu Ezgileri'];
    const kinds = ['concert', 'theatre', 'cinema'] as const;
    titles.forEach((title, index) => events.save({ id: 'E' + index, title, city: cities[index % 3], kind: kinds[index % 3] }));
    const map = new SeatMap(['PAR', 'BAL', 'LOC'].flatMap((section, index) =>
      Array.from({ length: 20 }, (_, seat) => ({
        id: section + '-A' + (seat + 1),
        category: (['VIP', 'CAT1', 'CAT2'] as const)[index],
      }))));
    const now = Date.now();
    for (let index = 0; index < 25; index++) {
      const id = 'P' + index;
      performances.save({
        id, eventId: 'E' + (index % 10),
        venue: ['Ladin İstanbul', 'Ladin Ankara', 'Ladin İzmir'][index % 3],
        hall: 'Salon ' + ((index % 5) + 1),
        startsAt: now + (index + 1) * 86400000, seats: map.seats,
        prices: { VIP: 45000, CAT1: 30000, CAT2: 18745 },
      });
      const occupied = index === 0 ? map.seats.slice(0, 54) : map.seats.slice(0, 3);
      inventories.save({ id, history: occupied.map((seat, seatIndex) => ({
        seat: seat.id, type: 'Hold', bookingNumber: 'DEMO-' + index + '-' + seatIndex,
        time: now, note: 'Örnek rezervasyon', resultingStatus: 'Held',
      })) });
    }
  }
  localStorage.setItem('ladin.m2.seeded', '1');
  return new TicketingService(events, performances, inventories, new SystemClock(), { almostSoldOut: () => undefined });
}
