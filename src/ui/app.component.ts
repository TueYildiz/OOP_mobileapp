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
              <span>{{event.city}} · {{event.kind}}</span><h2>{{event.title}}</h2>
              <span>Gösterimleri gör →</span>
            </button>
          </div>
          <p *ngIf="events.length === 0">Aramanıza uygun etkinlik bulunamadı.</p>
          <h2>Dolmak üzere olan gösterimler</h2>
          <p *ngFor="let item of service.almostSoldOut()">{{item.performance.venue}} · {{item.performance.hall}} · %{{item.percentage | number:'1.0-1'}} dolu</p>
        </ng-container>
        <ng-container *ngIf="selectedEvent">
          <ion-button fill="clear" (click)="back()">← Etkinlikler</ion-button>
          <h1>{{selectedEvent.title}}</h1>
          <p>{{selectedEvent.city}} · {{selectedEvent.kind}}</p>
          <article *ngFor="let show of shows">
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
                  [class.held]="service.state(show.id, seat.id).status === 'Held'"
                  [class.sold]="service.state(show.id, seat.id).status === 'Sold'"
                  [attr.aria-label]="seat.id + ' ' + service.state(show.id, seat.id).status">
                  {{seat.id}}<small>{{service.state(show.id, seat.id).status}}</small>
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
    main { max-width: 1000px; margin: auto; padding: 24px; color: #20302b; }
    h1 { font-size: 32px; } .cards { display: grid; grid-template-columns: repeat(auto-fit,minmax(220px,1fr)); gap: 16px; }
    .event { text-align: left; background: #eef5ef; padding: 24px; border-radius: 12px; color: #20302b; }
    article, section { margin-top: 24px; padding: 20px; border: 1px solid #dce5df; border-radius: 12px; }
    .seats { display: grid; grid-template-columns: repeat(auto-fit,minmax(90px,1fr)); gap: 8px; }
    .seats button { padding: 14px 4px; background: #d9efdf; border-radius: 6px; color: #20302b; }
    .seats button.held { background: #ffdf9b; } .seats button.sold { background: #e4c9cd; }
    small { display: block; margin-top: 6px; } .history { padding: 10px 0; border-bottom: 1px solid #ddd; }
    [role=alert] { padding: 16px; background: #ffe1df; } button { cursor: pointer; } .release { margin: 24px 0; }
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
