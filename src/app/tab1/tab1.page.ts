import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, effect, inject, signal, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
  IonTextarea,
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
  createOutline,
  eye,
  eyeOutline,
  filmOutline,
  star,
  starOutline,
  trashOutline,
} from 'ionicons/icons';
import { AuthService } from '../services/auth.service';
import { CommentsService, MovieComment } from '../services/comments.service';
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
    FormsModule,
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
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class Tab1Page {
  readonly tmdb = inject(TmdbService);
  readonly auth = inject(AuthService);
  readonly userMovies = inject(UserMoviesService);
  readonly commentsService = inject(CommentsService);

  readonly error = signal<string | null>(null);

  readonly saving = signal(false);

  readonly searchQuery = signal('');
  readonly searchResults = signal<TmdbMovie[]>([]);
  readonly searchLoading = signal(false);
  readonly searchHasMore = signal(false);
  private searchPage = 0;
  private searchSub?: Subscription;

  readonly selectedMovie = signal<TmdbMovie | null>(null);

  // Komentáře a hodnocení
  commentRating = 5;
  commentText = '';
  editingCommentId: string | null = null;
  readonly stars = [1, 2, 3, 4, 5];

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
      createOutline,
      eye,
      eyeOutline,
      filmOutline,
      star,
      starOutline,
      trashOutline,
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
    this.resetCommentForm();
    this.commentsService.loadComments(movie.id);
  }

  closeMovie(): void {
    this.selectedMovie.set(null);
    this.resetCommentForm();
  }

  async submitComment(): Promise<void> {
    const movie = this.selectedMovie();
    if (!movie || !this.commentText.trim()) return;

    if (this.editingCommentId) {
      await this.commentsService.editComment(
        movie.id,
        this.editingCommentId,
        this.commentRating,
        this.commentText,
      );
    } else {
      await this.commentsService.addComment(movie.id, this.commentRating, this.commentText);
    }
    this.resetCommentForm();
  }

  startEditComment(comment: MovieComment): void {
    this.editingCommentId = comment.id;
    this.commentRating = comment.rating;
    this.commentText = comment.text;
  }

  resetCommentForm(): void {
    this.editingCommentId = null;
    this.commentRating = 5;
    this.commentText = '';
  }

  async removeComment(commentId: string): Promise<void> {
    const movie = this.selectedMovie();
    if (!movie) return;
    await this.commentsService.deleteComment(movie.id, commentId);
    if (this.editingCommentId === commentId) {
      this.resetCommentForm();
    }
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