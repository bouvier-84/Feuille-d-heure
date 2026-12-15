import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Configuration publique du projet Firebase : elle n'est pas secrète.
// La sécurité des données repose sur les règles Firestore.
const firebaseConfig = {
  apiKey: 'AIzaSyCd10nZahYQd1pVVnLJgTmUwRGyvRBuPY4',
  authDomain: 'feuille-d-heure-a12c0.firebaseapp.com',
  projectId: 'feuille-d-heure-a12c0',
  storageBucket: 'feuille-d-heure-a12c0.firebasestorage.app',
  messagingSenderId: '204899672687',
  appId: '1:204899672687:web:2fb79cb0df94f700fda39a',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
