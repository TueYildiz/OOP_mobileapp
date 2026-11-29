import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { IonApp, IonContent, IonHeader, IonTitle, IonToolbar, provideIonicAngular } from '@ionic/angular/standalone';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [IonApp, IonContent, IonHeader, IonTitle, IonToolbar],
  template: `
    <ion-app>
      <ion-header>
        <ion-toolbar><ion-title>Ladin Tickets</ion-title></ion-toolbar>
      </ion-header>
      <ion-content class="ion-padding">SE 237 · Milestone 1</ion-content>
    </ion-app>
  `,
})
class AppComponent {}

void bootstrapApplication(AppComponent, { providers: [provideIonicAngular()] });
