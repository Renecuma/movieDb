import { Injectable, signal } from '@angular/core';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { firebaseAuth } from './firebase';

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Drží aktuálně přihlášeného uživatele (nebo null, když je odhlášený)
  currentUser = signal<User | null>(null);

  constructor() {
    // Firebase automaticky hlídá přihlášení i po obnovení stránky
    onAuthStateChanged(firebaseAuth, (user) => {
      this.currentUser.set(user);
    });
  }

  // Registrace nového účtu + uložení přezdívky
  async register(email: string, password: string, name: string) {
    const result = await createUserWithEmailAndPassword(firebaseAuth, email, password);
    await updateProfile(result.user, { displayName: name });
    this.currentUser.set(result.user);
  }

  // Přihlášení
  async login(email: string, password: string) {
    await signInWithEmailAndPassword(firebaseAuth, email, password);
  }

  // Odhlášení
  async logout() {
    await signOut(firebaseAuth);
  }
}