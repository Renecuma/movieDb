import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { bookmark, bookmarkOutline, eye, eyeOutline, logOutOutline, personCircleOutline } from 'ionicons/icons';
import { AuthService } from '../services/auth.service';
import { TmdbService } from '../services/tmdb.service';
import { SavedMovie, UserMoviesService } from '../services/user-movies.service';

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
  ],
})
export class Tab2Page {
  auth = inject(AuthService);
  userMovies = inject(UserMoviesService);
  tmdb = inject(TmdbService);

  isRegisterMode = signal(false);
  name = '';
  email = '';
  password = '';
  errorMessage = signal('');

  activeList = signal<'watchlist' | 'watched'>('watchlist');

  constructor() {
    addIcons({ bookmark, bookmarkOutline, eye, eyeOutline, logOutOutline, personCircleOutline });
    this.tmdb.loadGenres();
  }

  ionViewWillEnter() {
    this.userMovies.loadMovies();
  }

  async submitAuth() {
    this.errorMessage.set('');
    try {
      if (this.isRegisterMode()) {
        await this.auth.register(this.email, this.password, this.name);
      } else {
        await this.auth.login(this.email, this.password);
      }
      this.password = '';
      await this.userMovies.loadMovies();
    } catch {
      this.errorMessage.set('Chyba při přihlášení nebo registraci. Zkontroluj e-mail a heslo (min. 6 znaků).');
    }
  }

  async logout() {
    await this.auth.logout();
    this.userMovies.movies.set([]);
  }

  filteredMovies(): SavedMovie[] {
    if (this.activeList() === 'watchlist') {
      return this.userMovies.movies().filter((m) => m.watchlist);
    }
    return this.userMovies.movies().filter((m) => m.watched);
  }

  posterUrl(path: string | null): string | null {
    return this.tmdb.posterUrl(path, 'w342');
  }
}