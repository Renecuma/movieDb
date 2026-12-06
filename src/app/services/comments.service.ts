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
  rating: number;
  text: string;
  createdAt: number;
}

@Injectable({ providedIn: 'root' })
export class CommentsService {
  private auth = inject(AuthService);

  comments = signal<MovieComment[]>([]);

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

  async editComment(movieId: number, commentId: string, rating: number, text: string) {
    const commentRef = doc(firestoreDb, `movies/${movieId}/comments/${commentId}`);
    await updateDoc(commentRef, {
      rating,
      text: text.trim(),
    });

    await this.loadComments(movieId);
  }

  async deleteComment(movieId: number, commentId: string) {
    const commentRef = doc(firestoreDb, `movies/${movieId}/comments/${commentId}`);
    await deleteDoc(commentRef);

    await this.loadComments(movieId);
  }
}