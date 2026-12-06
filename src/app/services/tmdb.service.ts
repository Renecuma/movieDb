import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface TmdbMovie {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
  genre_ids: number[];
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbPage<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export type MovieListType = 'trending' | 'top_rated' | 'now_playing' | 'popular' | 'upcoming';

const LIST_ENDPOINTS: Record<MovieListType, string> = {
  trending: '/trending/movie/week',
  top_rated: '/movie/top_rated',
  now_playing: '/movie/now_playing',
  popular: '/movie/popular',
  upcoming: '/movie/upcoming',
};

export type PosterSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'original';

@Injectable({ providedIn: 'root' })
export class TmdbService {
  private readonly http = inject(HttpClient);
  private readonly config = environment.tmdb;

  private readonly genreMap = signal(new Map<number, string>());
  private genresRequested = false;

  get hasApiKey(): boolean {
    return this.config.apiKey.trim().length > 0;
  }

  getMovies(list: MovieListType, page = 1): Observable<TmdbPage<TmdbMovie>> {
    return this.get<TmdbPage<TmdbMovie>>(LIST_ENDPOINTS[list], { page });
  }

  searchMovies(query: string, page = 1): Observable<TmdbPage<TmdbMovie>> {
    return this.get<TmdbPage<TmdbMovie>>('/search/movie', { query, page });
  }

  loadGenres(): void {
    if (this.genresRequested || !this.hasApiKey) {
      return;
    }
    this.genresRequested = true;
    this.get<{ genres: TmdbGenre[] }>('/genre/movie/list').subscribe({
      next: (res) => this.genreMap.set(new Map(res.genres.map((g) => [g.id, g.name]))),
      error: () => (this.genresRequested = false),
    });
  }

  genreNames(ids: number[] | undefined): string[] {
    const map = this.genreMap();
    return (ids ?? []).map((id) => map.get(id)).filter((name): name is string => !!name);
  }

  formatReleaseDate(date: string | undefined): string {
    if (!date) {
      return 'Datum neznámé';
    }
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('cs-CZ', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  posterUrl(path: string | null, size: PosterSize = 'w342'): string | null {
    return path ? `${this.config.imageBaseUrl}/${size}${path}` : null;
  }

  private get<T>(endpoint: string, query: Record<string, string | number> = {}): Observable<T> {
    const key = this.config.apiKey.trim();
    const isBearerToken = key.startsWith('eyJ');

    let params = new HttpParams({ fromObject: { language: this.config.language, ...query } });
    let headers = new HttpHeaders();
    if (isBearerToken) {
      headers = headers.set('Authorization', `Bearer ${key}`);
    } else {
      params = params.set('api_key', key);
    }

    return this.http.get<T>(`${this.config.baseUrl}${endpoint}`, { params, headers });
  }
}
