import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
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

export interface TmdbPage<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

/** Movie lists the app knows how to load, mapped to their TMDB endpoints. */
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

  get hasApiKey(): boolean {
    return this.config.apiKey.trim().length > 0;
  }

  getMovies(list: MovieListType, page = 1): Observable<TmdbPage<TmdbMovie>> {
    return this.get<TmdbPage<TmdbMovie>>(LIST_ENDPOINTS[list], { page });
  }

  searchMovies(query: string, page = 1): Observable<TmdbPage<TmdbMovie>> {
    return this.get<TmdbPage<TmdbMovie>>('/search/movie', { query, page });
  }

  posterUrl(path: string | null, size: PosterSize = 'w342'): string | null {
    return path ? `${this.config.imageBaseUrl}/${size}${path}` : null;
  }

  private get<T>(endpoint: string, query: Record<string, string | number> = {}): Observable<T> {
    const key = this.config.apiKey.trim();
    // v4 read access tokens are JWTs and go in the Authorization header;
    // v3 API keys go in the query string.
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
