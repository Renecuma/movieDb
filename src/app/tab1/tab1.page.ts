import { Component, inject, signal, WritableSignal } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronDownOutline, chevronUpOutline, filmOutline, star } from 'ionicons/icons';
import { MovieListType, TmdbMovie, TmdbService } from '../services/tmdb.service';

interface MovieRow {
  title: string;
  list: MovieListType;
  movies: WritableSignal<TmdbMovie[]>;
  expanded: WritableSignal<boolean>;
  loading: WritableSignal<boolean>;
  page: number;
  totalPages: number;
}

// Start loading the next page when the user is this close (px) to the end of a row.
const LOAD_THRESHOLD = 300;

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss'],
  imports: [IonButton, IonContent, IonHeader, IonIcon, IonSpinner, IonTitle, IonToolbar],
})
export class Tab1Page {
  private readonly tmdb = inject(TmdbService);

  readonly error = signal<string | null>(null);

  readonly rows: MovieRow[] = (
    [
      ['Trending Now', 'trending'],
      ['Top Rated', 'top_rated'],
      ['New Releases', 'now_playing'],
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
    addIcons({ chevronDownOutline, chevronUpOutline, filmOutline, star });

    if (!this.tmdb.hasApiKey) {
      this.error.set('TMDB API key is missing. Add it to src/environments/tmdb-key.ts.');
      return;
    }
    this.rows.forEach((row) => this.loadNextPage(row));
  }

  posterUrl(movie: TmdbMovie): string | null {
    return this.tmdb.posterUrl(movie.poster_path, 'w342');
  }

  toggleExpanded(row: MovieRow): void {
    row.expanded.update((expanded) => !expanded);
  }

  // Collapsed rows scroll sideways, expanded rows scroll down; load more near either end.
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
        // TMDB caps paging at 500 pages.
        row.totalPages = Math.min(res.total_pages, 500);
        // Lists can shift between requests, so skip movies already shown.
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
            ? 'TMDB rejected the API key (401). Check the key in src/environments/tmdb-key.ts.'
            : 'Could not load movies from TMDB. Check your connection and try again.',
        );
      },
    });
  }
}
