import { signOut } from 'firebase/auth';
import { auth } from '../firebase.js';
import { STATUTS } from '../constantes.js';
import Logo from '../composants/Logo.jsx';
import EspaceOuvrier from './EspaceOuvrier.jsx';
import EspaceDirecteur from './EspaceDirecteur.jsx';
import EspaceSecretaire from './EspaceSecretaire.jsx';

export default function Accueil({ profil }) {
  const admin = profil.role === 'admin';
  const secretaire = profil.role === 'secretaire';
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
                : secretaire ? 'Secrétariat' : `${STATUTS[profil.statut]}${profil.agence ? ` · ${profil.agence}` : ''}`}
            </small>
          </span>
          <button className="lien" onClick={() => signOut(auth)}>Déconnexion</button>
        </div>
      </header>
      <main className={`contenu ${admin || secretaire ? 'contenu-large' : ''}`}>
        {admin ? <EspaceDirecteur profil={profil} />
          : secretaire ? <EspaceSecretaire profil={profil} />
            : <EspaceOuvrier profil={profil} />}
      </main>
    </div>
  );
}
