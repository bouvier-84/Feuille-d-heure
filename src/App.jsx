import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import Connexion from './pages/Connexion.jsx';
import Accueil from './pages/Accueil.jsx';

export default function App() {
  // undefined = chargement, null = déconnecté
  const [utilisateur, setUtilisateur] = useState(undefined);
  const [profil, setProfil] = useState(undefined);
  // Pendant une inscription, le compte existe avant le profil : on garde le
  // formulaire affiché (et son éventuel message d'erreur) jusqu'au bout.
  const [inscriptionEnCours, setInscriptionEnCours] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUtilisateur), []);

  useEffect(() => {
    if (!utilisateur) {
      setProfil(utilisateur === null ? null : undefined);
      return;
    }
    setProfil(undefined);
    return onSnapshot(
      doc(db, 'utilisateurs', utilisateur.uid),
      (snap) => setProfil(snap.exists() ? { id: snap.id, ...snap.data() } : null),
      () => setProfil(null)
    );
  }, [utilisateur]);

  // Pendant l'inscription, Firebase montre le profil en local avant que le serveur
  // ne l'accepte : on attend la confirmation (code d'entreprise vérifié).
  if (utilisateur && profil && !inscriptionEnCours) {
    return <Accueil profil={profil} />;
  }
  const chargement =
    !inscriptionEnCours && (utilisateur === undefined || (utilisateur && profil === undefined));
  // L'écran de connexion reste monté pendant le chargement (simplement masqué) :
  // le formulaire ne perd ni sa saisie ni son message d'erreur.
  return (
    <>
      {chargement && <div className="chargement" aria-label="Chargement" />}
      <div hidden={chargement}>
        <Connexion
          utilisateurSansProfil={!inscriptionEnCours && utilisateur && !profil ? utilisateur : null}
          setInscriptionEnCours={setInscriptionEnCours}
        />
      </div>
    </>
  );
}
