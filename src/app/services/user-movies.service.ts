import { Injectable, inject, signal } from '@angular/core';
import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { AuthService } from './auth.service';
import { firestoreDb } from './firebase';
import { TmdbMovie } from './tmdb.service';

export interface SavedMovie {
  id: number;
  title: string;
  poster_path: string | null;
  release_date: string;
  vote_average: number;
  genre_ids?: number[];
  watchlist: boolean;
  watched: boolean;
}

@Injectable({ providedIn: 'root' })
export class UserMoviesService {
  private auth = inject(AuthService);

  movies = signal<SavedMovie[]>([]);

  async loadMovies() {
    const user = this.auth.currentUser();
    if (!user) {
      this.movies.set([]);
      return;
    }

    const ref = collection(firestoreDb, `users/${user.uid}/movies`);
    const snapshot = await getDocs(ref);
    const loaded = snapshot.docs.map((d) => d.data() as SavedMovie);
    this.movies.set(loaded);
  }

  isInWatchlist(movieId: number): boolean {
    return this.movies().some((m) => m.id === movieId && m.watchlist);
  }

  isWatched(movieId: number): boolean {
    return this.movies().some((m) => m.id === movieId && m.watched);
  }

  async toggleWatchlist(movie: TmdbMovie | SavedMovie) {
    const old = this.movies().find((m) => m.id === movie.id);
    await this.save(movie, !(old?.watchlist ?? false), old?.watched ?? false);
  }

  async toggleWatched(movie: TmdbMovie | SavedMovie) {
    const old = this.movies().find((m) => m.id === movie.id);
    await this.save(movie, old?.watchlist ?? false, !(old?.watched ?? false));
  }

  private async save(movie: TmdbMovie | SavedMovie, watchlist: boolean, watched: boolean) {
    const user = this.auth.currentUser();
    if (!user) return;

    const movieRef = doc(firestoreDb, `users/${user.uid}/movies/${movie.id}`);

    if (!watchlist && !watched) {
      await deleteDoc(movieRef);
    } else {
      await setDoc(movieRef, {
        id: movie.id,
        title: movie.title,
        poster_path: movie.poster_path,
        release_date: movie.release_date,
        vote_average: movie.vote_average,
        genre_ids: movie.genre_ids ?? [],
        watchlist,
        watched,
      });
    }

    await this.loadMovies();
  }
}