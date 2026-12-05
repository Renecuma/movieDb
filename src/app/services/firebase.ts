import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { FIREBASE_CONFIG } from '../../environments/firebase-config';

const app = initializeApp(FIREBASE_CONFIG);

export const firebaseAuth = getAuth(app);
export const firestoreDb = getFirestore(app);