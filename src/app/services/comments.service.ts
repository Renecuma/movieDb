import { Injectable, inject, signal } from '@angular/core';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
} from 'firebase/firestore';
import { AuthService } from './auth.service';
import { firestoreDb } from './firebase';

export interface MovieComment {
  id: string;
  userId: string;
  userName: string;
  rating: number; // 1 až 5 hvězdiček
  text: string;
  createdAt: number;
}

@Injectable({ providedIn: 'root' })
export class CommentsService {
  private auth = inject(AuthService);

  // Seznam komentářů pro aktuálně otevřený film
  comments = signal<MovieComment[]>([]);

  // 1. Načte všechny komentáře k filmu (od nejnovějšího)
  async loadComments(movieId: number) {
    const ref = collection(firestoreDb, `movies/${movieId}/comments`);
    const q = query(ref, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    const list = snapshot.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MovieComment, 'id'>),
    }));
    this.comments.set(list);
  }

  // 2. Přidá nový komentář s hodnocením
  async addComment(movieId: number, rating: number, text: string) {
    const user = this.auth.currentUser();
    if (!user || !text.trim()) return;

    const ref = collection(firestoreDb, `movies/${movieId}/comments`);
    await addDoc(ref, {
      userId: user.uid,
      userName: user.displayName || user.email || 'Anonym',
      rating,
      text: text.trim(),
      createdAt: Date.now(),
    });

    await this.loadComments(movieId);
  }

  // 3. Upraví vlastní komentář
  async editComment(movieId: number, commentId: string, rating: number, text: string) {
    const commentRef = doc(firestoreDb, `movies/${movieId}/comments/${commentId}`);
    await updateDoc(commentRef, {
      rating,
      text: text.trim(),
    });

    await this.loadComments(movieId);
  }

  // 4. Smaže vlastní komentář
  async deleteComment(movieId: number, commentId: string) {
    const commentRef = doc(firestoreDb, `movies/${movieId}/comments/${commentId}`);
    await deleteDoc(commentRef);

    await this.loadComments(movieId);
  }
}