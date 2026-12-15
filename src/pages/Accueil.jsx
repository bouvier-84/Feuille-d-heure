import { signOut } from 'firebase/auth';
import { auth } from '../firebase.js';
import { STATUTS } from '../constantes.js';
import Logo from '../composants/Logo.jsx';
import SaisieSemaine from './SaisieSemaine.jsx';
import EspaceDirecteur from './EspaceDirecteur.jsx';

export default function Accueil({ profil }) {
  const admin = profil.role === 'admin';
  return (
    <div className="ecran-app">
      <header className="barre">
        <Logo className="logo-petit" />
        <div className="barre-droite">
          <span className="barre-nom">
            {profil.prenom} {profil.nom}
            <small>
              {admin
                ? 'Directeur'
                : `${STATUTS[profil.statut]}${profil.agence ? ` · ${profil.agence}` : ''}`}
            </small>
          </span>
          <button className="lien" onClick={() => signOut(auth)}>Déconnexion</button>
        </div>
      </header>
      <main className={`contenu ${admin ? 'contenu-large' : ''}`}>
        {admin ? (
          <EspaceDirecteur profil={profil} />
        ) : (
          <SaisieSemaine profil={profil} />
        )}
      </main>
    </div>
  );
}
