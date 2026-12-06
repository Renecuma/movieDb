import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, WritableSignal } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonModal,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { Subscription } from 'rxjs';
import { addIcons } from 'ionicons';
import {
  bookmark,
  bookmarkOutline,
  calendarOutline,
  chevronDownOutline,
  chevronUpOutline,
  eye,
  eyeOutline,
  filmOutline,
  star,
} from 'ionicons/icons';
import { AuthService } from '../services/auth.service';
import { MovieListType, TmdbMovie, TmdbService } from '../services/tmdb.service';
import { UserMoviesService } from '../services/user-movies.service';

interface MovieRow {
  title: string;
  list: MovieListType;
  movies: WritableSignal<TmdbMovie[]>;
  expanded: WritableSignal<boolean>;
  loading: WritableSignal<boolean>;
  page: number;
  totalPages: number;
}

const LOAD_THRESHOLD = 300;

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss'],
  imports: [
    NgTemplateOutlet,
    IonButton,
    IonContent,
    IonHeader,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonModal,
    IonSearchbar,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class Tab1Page {
  readonly tmdb = inject(TmdbService);
  readonly auth = inject(AuthService);
  readonly userMovies = inject(UserMoviesService);

  readonly error = signal<string | null>(null);

  readonly saving = signal(false);

  readonly searchQuery = signal('');
  readonly searchResults = signal<TmdbMovie[]>([]);
  readonly searchLoading = signal(false);
  readonly searchHasMore = signal(false);
  private searchPage = 0;
  private searchSub?: Subscription;

  readonly selectedMovie = signal<TmdbMovie | null>(null);

  readonly rows: MovieRow[] = (
    [
      ['Populární tento týden', 'trending'],
      ['Nejlépe hodnocené', 'top_rated'],
      ['Novinky v kinech', 'now_playing'],
    ] as const
  ).map(([title, list]) => ({
    title,
    list,
    movies: signal<TmdbMovie[]>([]),
    expanded: signal(false),
    loading: signal(false),
    page: 0,
    totalPages: 1,
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.searchSub?.unsubscribe());
    addIcons({
      bookmark,
      bookmarkOutline,
      calendarOutline,
      chevronDownOutline,
      chevronUpOutline,
      eye,
      eyeOutline,
      filmOutline,
      star,
    });

    effect(() => {
      this.auth.currentUser();
      this.userMovies.loadMovies();
    });

    if (!this.tmdb.hasApiKey) {
      this.error.set('Chybí API klíč pro TMDB. Doplň ho do src/environments/tmdb-key.ts.');
      return;
    }
    this.tmdb.loadGenres();
    this.rows.forEach((row) => this.loadNextPage(row));
  }

  posterUrl(movie: TmdbMovie): string | null {
    return this.tmdb.posterUrl(movie.poster_path, 'w342');
  }

  openMovie(movie: TmdbMovie): void {
    this.selectedMovie.set(movie);
  }

  closeMovie(): void {
    this.selectedMovie.set(null);
  }

  toggleWatchlist(movie: TmdbMovie): Promise<void> {
    return this.saveChange(() => this.userMovies.toggleWatchlist(movie));
  }

  toggleWatched(movie: TmdbMovie): Promise<void> {
    return this.saveChange(() => this.userMovies.toggleWatched(movie));
  }

  private async saveChange(change: () => Promise<void>): Promise<void> {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);
    try {
      await change();
    } catch {
      this.error.set('Film se nepodařilo uložit. Zkontroluj připojení a zkus to znovu.');
    } finally {
      this.saving.set(false);
    }
  }

  backdropUrl(movie: TmdbMovie): string | null {
    return this.tmdb.posterUrl(movie.backdrop_path, 'w780');
  }

  cardInfo(movie: TmdbMovie): string {
    const year = movie.release_date ? movie.release_date.slice(0, 4) : '';
    const genre = this.tmdb.genreNames(movie.genre_ids)[0] ?? '';
    return [year, genre].filter(Boolean).join(' · ');
  }

  onSearch(event: Event): void {
    const query = ((event as CustomEvent).detail?.value ?? '').trim();
    this.searchQuery.set(query);
    this.searchResults.set([]);
    this.searchPage = 0;
    this.searchHasMore.set(false);
    this.searchSub?.unsubscribe();
    this.searchLoading.set(false);
    if (query && this.tmdb.hasApiKey) {
      this.loadSearchPage();
    }
  }

  onSearchInfinite(event: Event): void {
    const target = (event as CustomEvent).target as HTMLIonInfiniteScrollElement;
    this.loadSearchPage(() => target.complete());
  }

  private loadSearchPage(done?: () => void): void {
    if (this.searchLoading()) {
      done?.();
      return;
    }
    const query = this.searchQuery();
    this.searchLoading.set(true);

    this.searchSub = this.tmdb.searchMovies(query, this.searchPage + 1).subscribe({
      next: (res) => {
        this.searchPage = res.page;
        this.searchHasMore.set(res.page < Math.min(res.total_pages, 500));
        this.searchResults.update((movies) => {
          const seen = new Set(movies.map((m) => m.id));
          return [...movies, ...res.results.filter((m) => !seen.has(m.id))];
        });
        this.searchLoading.set(false);
        done?.();
      },
      error: () => {
        this.searchLoading.set(false);
        this.searchHasMore.set(false);
        this.error.set('Vyhledávání selhalo. Zkontroluj připojení a zkus to znovu.');
        done?.();
      },
    });
  }

  toggleExpanded(row: MovieRow): void {
    row.expanded.update((expanded) => !expanded);
  }

  onRowScroll(row: MovieRow, event: Event): void {
    const el = event.target as HTMLElement;
    const nearEnd = row.expanded()
      ? el.scrollTop + el.clientHeight >= el.scrollHeight - LOAD_THRESHOLD
      : el.scrollLeft + el.clientWidth >= el.scrollWidth - LOAD_THRESHOLD;
    if (nearEnd) {
      this.loadNextPage(row);
    }
  }

  private loadNextPage(row: MovieRow): void {
    if (row.loading() || row.page >= row.totalPages) {
      return;
    }
    row.loading.set(true);

    this.tmdb.getMovies(row.list, row.page + 1).subscribe({
      next: (res) => {
        row.page = res.page;
        row.totalPages = Math.min(res.total_pages, 500);
        row.movies.update((movies) => {
          const seen = new Set(movies.map((m) => m.id));
          return [...movies, ...res.results.filter((m) => !seen.has(m.id))];
        });
        row.loading.set(false);
      },
      error: (err) => {
        row.loading.set(false);
        this.error.set(
          err?.status === 401
            ? 'TMDB odmítlo API klíč (401). Zkontroluj klíč v src/environments/tmdb-key.ts.'
            : 'Filmy z TMDB se nepodařilo načíst. Zkontroluj připojení a zkus to znovu.',
        );
      },
    });
  }
}
