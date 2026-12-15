import { signOut } from 'firebase/auth';
import { auth } from '../firebase.js';
import { STATUTS } from '../constantes.js';
import Logo from '../composants/Logo.jsx';

// Page provisoire après connexion : les espaces ouvrier et directeur
// seront construits aux prochaines étapes.
export default function Accueil({ profil }) {
  const admin = profil.role === 'admin';
  return (
    <div className="ecran-app">
      <header className="barre">
        <Logo className="logo-petit" />
        <button className="lien" onClick={() => signOut(auth)}>Se déconnecter</button>
      </header>
      <main className="contenu">
        <h1>Bonjour {profil.prenom}</h1>
        <p className="aide-texte">
          {admin
            ? 'Espace directeur'
            : `${STATUTS[profil.statut]}${profil.agence ? ` · ${profil.agence}` : ''}`}
        </p>
        <div className="carte">
          <p>
            {admin
              ? 'Le tableau de bord des feuilles d’heure arrive bientôt.'
              : 'Votre espace de saisie des heures arrive bientôt.'}
          </p>
        </div>
      </main>
    </div>
  );
}
