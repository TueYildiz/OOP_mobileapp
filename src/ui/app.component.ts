import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonApp, IonContent, IonHeader, IonTitle, IonToolbar, IonSearchbar, IonButton, IonInput, IonItem } from '@ionic/angular/standalone';
import { TicketingService } from '../application/ticketing-service';
import { Category, Event, Performance } from '../domain/catalog';
import { DomainError } from '../domain/seat-record';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, IonApp, IonContent, IonHeader, IonTitle, IonToolbar, IonSearchbar, IonButton, IonInput, IonItem],
  template: `
  <ion-app>
    <ion-header><ion-toolbar><ion-title>Ladin Tickets</ion-title></ion-toolbar></ion-header>
    <ion-content>
      <main>
        <p role="alert" *ngIf="error">{{error}}</p>
        <ng-container *ngIf="!selectedEvent">
          <h1>Etkinlikler</h1>
          <ion-searchbar aria-label="Etkinlik ara" placeholder="Başlık, tür veya şehir ara" (ionInput)="search($event.detail.value ?? '')"></ion-searchbar>
          <div class="cards">
            <button class="event" *ngFor="let event of events" (click)="selectEvent(event)">
              <span class="event-meta">{{event.city}} · {{kindLabels[event.kind]}}</span><h2>{{event.title}}</h2>
              <span class="event-link">Gösterimleri gör <b>↗</b></span>
            </button>
          </div>
          <p *ngIf="events.length === 0">Aramanıza uygun etkinlik bulunamadı.</p>
          <h2 class="upcoming">Dolmak üzere olan gösterimler</h2>
          <p class="occupancy" *ngFor="let item of service.almostSoldOut()">{{item.performance.venue}} · {{item.performance.hall}} · %{{item.percentage | number:'1.0-1'}} dolu</p>
        </ng-container>
        <ng-container *ngIf="selectedEvent">
          <ion-button fill="clear" (click)="back()">← Etkinlikler</ion-button>
          <h1>{{selectedEvent.title}}</h1>
          <p class="subtitle">{{selectedEvent.city}} · {{kindLabels[selectedEvent.kind]}}</p>
          <article *ngFor="let show of shows" [class.active-show]="selectedPerformance?.id === show.id">
            <h2>{{show.venue}} · {{show.hall}}</h2>
            <p>{{show.startsAt | date:'dd.MM.yyyy HH:mm'}} · {{service.counts(show.id).available}} boş koltuk</p>
            <p *ngFor="let category of categories">{{category}} · {{show.prices[category] / 100 | number:'1.2-2'}} TL</p>
            <ion-button (click)="selectPerformance(show)">Koltuk haritası</ion-button>
          </article>
        </ng-container>
        <section *ngIf="selectedPerformance as show">
          <h2>{{show.venue}} · {{show.hall}} koltukları</h2>
          <p>Boş {{service.counts(show.id).available}} · Bekletilen {{service.counts(show.id).held}} · Satılan {{service.counts(show.id).sold}}</p>
          <div *ngFor="let category of categories">
            <h3>{{category}}</h3>
            <p>Boş {{service.counts(show.id, category).available}} · Bekletilen {{service.counts(show.id, category).held}} · Satılan {{service.counts(show.id, category).sold}}</p>
            <div class="seats">
              <ng-container *ngFor="let seat of show.seats">
                <button *ngIf="seat.category === category" (click)="selectedSeat = seat.id"
                  [class.selected]="selectedSeat === seat.id"
                  [attr.aria-pressed]="selectedSeat === seat.id"
                  [class.held]="service.state(show.id, seat.id).status === 'Held'"
                  [class.sold]="service.state(show.id, seat.id).status === 'Sold'"
                  [attr.aria-label]="seat.id + ' ' + service.state(show.id, seat.id).status">
                  {{seat.id}}<small>{{statusLabels[service.state(show.id, seat.id).status]}}</small>
                </button>
              </ng-container>
            </div>
          </div>
          <div *ngIf="selectedSeat" class="release">
            <h3>{{selectedSeat}}</h3>
            <p>Rezervasyon {{bookingNumber(show.id, selectedSeat)}}</p>
            <ion-item><ion-input label="Serbest bırakma nedeni" [(ngModel)]="reason"></ion-input></ion-item>
            <ion-button (click)="release()">Bekletilen koltuğu serbest bırak</ion-button>
          </div>
          <h3>Koltuk geçmişi</h3>
          <p *ngIf="service.history(show.id).length === 0">Henüz kayıt yok.</p>
          <div class="history" *ngFor="let record of service.history(show.id)">
            {{record.time | date:'dd.MM HH:mm'}} · {{record.seat}} · {{record.type}} · {{record.bookingNumber}} → {{record.resultingStatus}} · {{record.note}}
          </div>
        </section>
      </main>
    </ion-content>
  </ion-app>`,
  styles: [`
    :host {
      --ion-color-primary: #245d4c;
      --ion-color-primary-contrast: #ffffff;
      --ion-font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      --ion-text-color: #20372e;
    }
    ion-toolbar { --background: #183c31; --color: #fff; --min-height: 76px; padding: 0 12px; }
    ion-title { font-size: 23px; font-weight: 700; letter-spacing: -.7px; }
    ion-content { --background: #f6f7f3; }
    main { max-width: 1100px; margin: auto; padding: 48px 28px 72px; color: #20372e; }
    h1 { font-size: clamp(30px, 5vw, 44px); font-weight: 650; letter-spacing: -1.5px; margin: 0 0 24px; }
    h2 { font-size: 22px; font-weight: 650; letter-spacing: -.5px; }
    h3 { font-size: 16px; font-weight: 700; }
    p { line-height: 1.7; color: #5a6b62; }
    ion-searchbar { padding: 0; margin-bottom: 28px; --background: #fff; --border-radius: 12px; --box-shadow: 0 2px 10px #183c3108; --color: #20372e; --placeholder-color: #6b7d73; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit,minmax(260px,1fr)); gap: 18px; }
    .event { position: relative; display: flex; flex-direction: column; align-items: stretch; min-height: 195px; text-align: left; background: #fff; padding: 26px; border: 1px solid #dfe5dc; border-radius: 16px; color: #20372e; transition: transform .18s, box-shadow .18s, border-color .18s; overflow: hidden; }
    .event::before { content: ''; position: absolute; left: 0; top: 0; right: 0; height: 4px; background: #699881; }
    .event:nth-child(3n+2)::before { background: #bd9561; }
    .event:nth-child(3n)::before { background: #8b92ae; }
    .event h2 { margin: 20px 0 25px; line-height: 1.25; }
    .event-meta { color: #758278; font-size: 12px; font-weight: 600; }
    .event-link { margin-top: auto; display: flex; justify-content: space-between; font-size: 13px; font-weight: 650; color: #36634f; }
    .event-link b { font-size: 20px; font-weight: 400; }
    .event:hover { transform: translateY(-3px); box-shadow: 0 12px 28px #183c3110; border-color: #a8bcac; }
    button { cursor: pointer; font: inherit; }
    button:focus-visible { outline: 3px solid #427b63; outline-offset: 4px; }
    .upcoming { margin-top: 42px; font-size: 18px; }
    .occupancy { border: 1px solid #e6d9b7; background: #faf4e4; padding: 16px 20px; border-radius: 12px; color: #78602c; font-size: 14px; }
    .subtitle { margin-top: -12px; }
    article, section { margin-top: 20px; padding: 26px; background: #fff; border: 1px solid #dfe5dc; border-radius: 16px; }
    article h2, section > h2 { margin-top: 0; }
    article p { margin: 6px 0; font-size: 14px; }
    article.active-show { border-color: #427b63; box-shadow: 0 0 0 1px #427b63; }
    ion-button { --border-radius: 9px; font-weight: 600; font-size: 13px; margin: 14px 0 0; text-transform: none; letter-spacing: 0; min-height: 40px; }
    ion-button[fill=clear] { margin: 0 0 20px -12px; }
    .seats { display: grid; grid-template-columns: repeat(auto-fit,minmax(88px,1fr)); gap: 10px; margin-bottom: 28px; }
    .seats button { padding: 16px 4px 12px; background: #e6f1e8; border: 1px solid #bcd6c3; border-bottom: 4px solid #9bbca5; border-radius: 9px 9px 5px 5px; color: #2a533e; font-size: 12px; font-weight: 650; min-height: 66px; }
    .seats button.held { background: #fff0cb; border-color: #edd49a; border-bottom-color: #dab96b; color: #76581a; }
    .seats button.sold { background: #f2e0e3; border-color: #dfbdc5; border-bottom-color: #ca9ca8; color: #7e4252; }
    .seats button.selected { outline: 3px solid #245d4c; outline-offset: 2px; }
    small { display: block; margin-top: 6px; font-size: 10px; font-weight: 400; }
    .release { margin: 28px 0; padding: 22px; border-radius: 12px; background: #f1f5ef; }
    ion-item { --background: #fff; --border-color: #dbe3d8; border-radius: 8px; }
    .history { padding: 14px 0; border-bottom: 1px solid #edf0ea; font-size: 12px; line-height: 1.7; color: #627166; overflow-wrap: anywhere; }
    [role=alert] { padding: 16px 20px; background: #fbe9e5; border: 1px solid #e9c4bc; color: #8b3e30; border-radius: 10px; }
    @media (max-width: 600px) {
      main { padding: 28px 16px 48px; }
      ion-toolbar { --min-height: 64px; }
      .cards { grid-template-columns: 1fr; gap: 14px; }
      .event { min-height: 160px; padding: 22px; }
      .event h2 { margin: 16px 0 20px; }
      article, section { padding: 18px; }
      .seats { grid-template-columns: repeat(4,minmax(0,1fr)); gap: 8px; }
    }
    @media (prefers-reduced-motion: reduce) { .event { transition: none; } .event:hover { transform: none; } }
  `],
})
export class AppComponent {
  events: readonly Event[];
  shows: readonly Performance[] = [];
  selectedEvent?: Event;
  selectedPerformance?: Performance;
  selectedSeat = '';
  reason = '';
  error = '';
  readonly kindLabels = { concert: 'Konser', theatre: 'Tiyatro', cinema: 'Sinema' };
  readonly statusLabels = { Available: 'Boş', Held: 'Bekletilen', Sold: 'Satılan' };
  readonly categories: readonly Category[] = ['VIP', 'CAT1', 'CAT2'];
  constructor(readonly service: TicketingService) { this.events = service.search(); }
  search(text: string): void { this.events = this.service.search(text); }
  selectEvent(event: Event): void {
    this.selectedEvent = event;
    this.shows = this.service.listPerformances(event.id);
    this.selectedPerformance = undefined;
  }
  selectPerformance(show: Performance): void { this.selectedPerformance = show; this.selectedSeat = ''; this.error = ''; }
  back(): void { this.selectedEvent = undefined; this.selectedPerformance = undefined; this.error = ''; }
  bookingNumber(id: string, seat: string): string {
    const state = this.service.state(id, seat);
    return state.status === 'Available' ? '—' : state.bookingNumber;
  }
  release(): void {
    if (!this.selectedPerformance) return;
    try {
      this.service.release(this.selectedPerformance.id, this.selectedSeat, this.reason);
      this.reason = '';
      this.error = '';
    } catch (error: unknown) {
      this.error = error instanceof DomainError ? error.message : 'İşlem kaydedilemedi. Lütfen tekrar deneyin.';
    }
  }
}
