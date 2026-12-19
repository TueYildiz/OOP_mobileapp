import { bootstrapApplication } from '@angular/platform-browser';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { TicketingService } from './application/ticketing-service';
import { createService } from './infrastructure/bootstrap';
import { AppComponent } from './ui/app.component';

void bootstrapApplication(AppComponent, {
  providers: [provideIonicAngular(), { provide: TicketingService, useFactory: createService }],
}).catch(error => console.error('Application startup failed', error));
