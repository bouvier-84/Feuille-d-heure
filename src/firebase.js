import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

// Configuration publique du projet Firebase : elle n'est pas secrète.
// La sécurité des données repose sur les règles Firestore (firestore.rules).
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

// En local uniquement : `VITE_EMULATEUR=1 npm run dev` utilise les émulateurs Firebase
// au lieu de la vraie base.
if (import.meta.env.VITE_EMULATEUR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
