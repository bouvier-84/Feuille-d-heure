import { app } from './firebase.js';

export default function App() {
  return (
    <main className="page">
      <h1>Feuille d'heure</h1>
      <p>Atelier BOUVIER — relevé d'heures</p>
      <p className="muted">Site en construction.</p>
      <p className="muted small">Projet Firebase : {app.options.projectId}</p>
    </main>
  );
}
