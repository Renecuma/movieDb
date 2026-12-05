import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, inject, signal, WritableSignal } from '@angular/core';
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
  calendarOutline,
  chevronDownOutline,
  chevronUpOutline,
  filmOutline,
  star,
} from 'ionicons/icons';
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
  private readonly tmdb = inject(TmdbService);

  readonly error = signal<string | null>(null);

  // Search state: while `searchQuery` is non-empty the page shows results instead of the rows.
  readonly searchQuery = signal('');
  readonly searchResults = signal<TmdbMovie[]>([]);
  readonly searchLoading = signal(false);
  readonly searchHasMore = signal(false);
  private searchPage = 0;
  private searchSub?: Subscription;

  // Movie shown in the quick-overview sheet; null when the sheet is closed.
  readonly selectedMovie = signal<TmdbMovie | null>(null);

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
    inject(DestroyRef).onDestroy(() => this.searchSub?.unsubscribe());
    addIcons({ calendarOutline, chevronDownOutline, chevronUpOutline, filmOutline, star });

    if (!this.tmdb.hasApiKey) {
      this.error.set('TMDB API key is missing. Add it to src/environments/tmdb-key.ts.');
      return;
    }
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

  backdropUrl(movie: TmdbMovie): string | null {
    return this.tmdb.posterUrl(movie.backdrop_path, 'w780');
  }

  releaseYear(movie: TmdbMovie): string {
    return movie.release_date ? movie.release_date.slice(0, 4) : 'TBA';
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

    // Unsubscribing on a new query cancels the in-flight request, so stale results never land.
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
        this.error.set('Search failed. Check your connection and try again.');
        done?.();
      },
    });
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
