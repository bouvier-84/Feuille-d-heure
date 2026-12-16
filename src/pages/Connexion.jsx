import { useId, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase.js';
import { AGENCES, STATUTS } from '../constantes.js';
import { messageErreur } from '../erreurs.js';
import Logo from '../composants/Logo.jsx';

export default function Connexion({ utilisateurSansProfil, setInscriptionEnCours }) {
  const [onglet, setOnglet] = useState(utilisateurSansProfil ? 'inscription' : 'connexion');

  return (
    <div className="ecran-auth">
      <header className="auth-entete">
        <Logo />
        <h1>Relevé d'heures</h1>
      </header>

      <main className="carte">
        {onglet === 'oubli' ? (
          <MotDePasseOublie retour={() => setOnglet('connexion')} />
        ) : (
          <>
            <div className="onglets" role="tablist">
              <button
                role="tab"
                aria-selected={onglet === 'connexion'}
                className={onglet === 'connexion' ? 'actif' : ''}
                onClick={() => setOnglet('connexion')}
                disabled={!!utilisateurSansProfil}
              >
                Connexion
              </button>
              <button
                role="tab"
                aria-selected={onglet === 'inscription'}
                className={onglet === 'inscription' ? 'actif' : ''}
                onClick={() => setOnglet('inscription')}
              >
                Créer un compte
              </button>
            </div>
            {onglet === 'connexion' ? (
              <FormConnexion motDePasseOublie={() => setOnglet('oubli')} />
            ) : (
              <FormInscription utilisateurSansProfil={utilisateurSansProfil}
                setInscriptionEnCours={setInscriptionEnCours} />
            )}
          </>
        )}
      </main>

      <footer className="auth-pied">Atelier Jean-Loup Bouvier</footer>
    </div>
  );
}

function FormConnexion({ motDePasseOublie }) {
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function valider(e) {
    e.preventDefault();
    setErreur('');
    setEnvoi(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), motDePasse);
    } catch (err) {
      setErreur(messageErreur(err));
      setEnvoi(false);
    }
  }

  return (
    <form onSubmit={valider} noValidate>
      <Champ label="Adresse e-mail">
        {(a) => (
        <input {...a} type="email" autoComplete="email" inputMode="email" required
          value={email} onChange={(e) => setEmail(e.target.value)} />
        )}
      </Champ>
      <ChampMotDePasse label="Mot de passe" autoComplete="current-password"
        value={motDePasse} onChange={setMotDePasse} />

      {erreur && <p className="erreur" role="alert">{erreur}</p>}

      <button type="submit" className="bouton" disabled={envoi}>
        {envoi ? 'Connexion…' : 'Se connecter'}
      </button>
      <button type="button" className="lien" onClick={motDePasseOublie}>
        Mot de passe oublié ?
      </button>
    </form>
  );
}

function FormInscription({ utilisateurSansProfil, setInscriptionEnCours }) {
  const [f, setF] = useState({
    prenom: '',
    nom: '',
    email: utilisateurSansProfil?.email || '',
    motDePasse: '',
    confirmation: '',
    codeEntreprise: '',
    statut: '',
    agence: '',
  });
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const maj = (cle) => (valeur) => setF((p) => ({ ...p, [cle]: valeur }));

  function verifier() {
    if (!f.prenom.trim() || !f.nom.trim()) return 'Indiquez votre prénom et votre nom.';
    if (!utilisateurSansProfil) {
      if (!f.email.trim()) return 'Indiquez votre adresse e-mail.';
      if (f.motDePasse.length < 6) return 'Le mot de passe doit contenir au moins 6 caractères.';
      if (f.motDePasse !== f.confirmation) return 'Les deux mots de passe ne correspondent pas.';
    }
    if (!f.statut) return 'Indiquez si vous êtes salarié ou intérimaire.';
    if (f.statut === 'interimaire' && !f.agence) return "Choisissez votre agence d'intérim.";
    if (!f.codeEntreprise.trim()) return "Indiquez le code d'entreprise.";
    return '';
  }

  async function valider(e) {
    e.preventDefault();
    const probleme = verifier();
    setErreur(probleme);
    if (probleme) return;

    setEnvoi(true);
    setInscriptionEnCours(true);
    let compteCree = null;
    try {
      let compte = utilisateurSansProfil;
      if (!compte) {
        compte = (await createUserWithEmailAndPassword(auth, f.email.trim(), f.motDePasse)).user;
        compteCree = compte;
      }
      // Le code d'entreprise est vérifié par les règles Firestore, qui ne le
      // dévoilent pas : on tente le rôle compagnon (code compagnon), puis admin
      // (code directeur), puis secrétaire. Si tous sont refusés, le code est faux.
      const profil = {
        prenom: f.prenom.trim(),
        nom: f.nom.trim().toUpperCase(),
        email: compte.email,
        statut: f.statut,
        agence: f.statut === 'interimaire' ? f.agence : null,
        chantiers: [],
        codeEntreprise: f.codeEntreprise.trim(),
      };
      const ref = doc(db, 'utilisateurs', compte.uid);
      const roles = ['ouvrier', 'admin', 'secretaire'];
      for (const [i, role] of roles.entries()) {
        try {
          await setDoc(ref, { ...profil, role, creeLe: serverTimestamp() });
          break;
        } catch (err) {
          if (err.code !== 'permission-denied' || i === roles.length - 1) throw err;
        }
      }
    } catch (err) {
      if (err.code === 'permission-denied') {
        // Code refusé : on supprime le compte tout juste créé pour que la
        // personne puisse recommencer avec la même adresse e-mail.
        if (compteCree) await compteCree.delete().catch(() => {});
        setErreur("Code d'entreprise incorrect. Demandez-le à votre responsable.");
      } else {
        setErreur(messageErreur(err));
      }
      setEnvoi(false);
    } finally {
      setInscriptionEnCours(false);
    }
  }

  return (
    <form onSubmit={valider} noValidate>
      {utilisateurSansProfil && (
        <p className="info">
          Votre inscription n'est pas terminée. Complétez les informations ci-dessous.{' '}
          <button type="button" className="lien en-ligne" onClick={() => signOut(auth)}>
            Utiliser un autre compte
          </button>
        </p>
      )}

      <div className="rangee">
        <Champ label="Prénom">
          {(a) => (
          <input {...a} autoComplete="given-name" value={f.prenom}
            onChange={(e) => maj('prenom')(e.target.value)} />
          )}
        </Champ>
        <Champ label="Nom">
          {(a) => (
          <input {...a} autoComplete="family-name" value={f.nom}
            onChange={(e) => maj('nom')(e.target.value)} />
          )}
        </Champ>
      </div>

      {!utilisateurSansProfil && (
        <>
          <Champ label="Adresse e-mail">
            {(a) => (
            <input {...a} type="email" autoComplete="email" inputMode="email" value={f.email}
              onChange={(e) => maj('email')(e.target.value)} />
            )}
          </Champ>
          <ChampMotDePasse label="Mot de passe" aide="6 caractères minimum"
            autoComplete="new-password" value={f.motDePasse} onChange={maj('motDePasse')} />
          <ChampMotDePasse label="Confirmer le mot de passe"
            autoComplete="new-password" value={f.confirmation} onChange={maj('confirmation')} />
        </>
      )}

      <fieldset className="champ">
        <legend>Vous êtes</legend>
        <div className="choix-statut">
          {Object.entries(STATUTS).map(([cle, libelle]) => (
            <label key={cle} className={f.statut === cle ? 'actif' : ''}>
              <input type="radio" name="statut" value={cle} checked={f.statut === cle}
                onChange={() => maj('statut')(cle)} />
              {libelle}
            </label>
          ))}
        </div>
      </fieldset>

      {f.statut === 'interimaire' && (
        <Champ label="Agence d'intérim">
          {(a) => (
          <select {...a} value={f.agence} onChange={(e) => maj('agence')(e.target.value)}>
            <option value="">Choisir une agence…</option>
            {AGENCES.map((nom) => <option key={nom} value={nom}>{nom}</option>)}
          </select>
          )}
        </Champ>
      )}

      <Champ label="Code d'entreprise" aide="Fourni par votre responsable. Le code directeur ouvre un compte directeur.">
        {(a) => (
        <input {...a} autoComplete="off" autoCapitalize="characters" value={f.codeEntreprise}
          onChange={(e) => maj('codeEntreprise')(e.target.value)} />
        )}
      </Champ>

      {erreur && <p className="erreur" role="alert">{erreur}</p>}

      <button type="submit" className="bouton" disabled={envoi}>
        {envoi ? 'Création du compte…' : 'Créer mon compte'}
      </button>
    </form>
  );
}

function MotDePasseOublie({ retour }) {
  const [email, setEmail] = useState('');
  const [etat, setEtat] = useState('');
  const [erreur, setErreur] = useState('');

  async function valider(e) {
    e.preventDefault();
    setErreur('');
    if (!email.trim()) return setErreur('Indiquez votre adresse e-mail.');
    setEtat('envoi');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setEtat('envoye');
    } catch (err) {
      // On ne révèle pas si l'adresse a un compte.
      if (err.code === 'auth/user-not-found') setEtat('envoye');
      else { setErreur(messageErreur(err)); setEtat(''); }
    }
  }

  return (
    <form onSubmit={valider} noValidate>
      <h2>Mot de passe oublié</h2>
      {etat === 'envoye' ? (
        <p className="info">
          Si un compte existe pour cette adresse, vous allez recevoir un e-mail pour choisir
          un nouveau mot de passe. Pensez à vérifier vos courriers indésirables.
        </p>
      ) : (
        <>
          <p className="aide-texte">Indiquez votre adresse e-mail : vous recevrez un lien pour
            choisir un nouveau mot de passe.</p>
          <Champ label="Adresse e-mail">
            {(a) => (
            <input {...a} type="email" autoComplete="email" inputMode="email" value={email}
              onChange={(e) => setEmail(e.target.value)} />
            )}
          </Champ>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          <button type="submit" className="bouton" disabled={etat === 'envoi'}>
            {etat === 'envoi' ? 'Envoi…' : 'Recevoir le lien'}
          </button>
        </>
      )}
      <button type="button" className="lien" onClick={retour}>← Retour à la connexion</button>
    </form>
  );
}

function Champ({ label, aide, children }) {
  const id = useId();
  const idAide = aide ? `${id}-aide` : undefined;
  return (
    <div className="champ">
      <label className="champ-label" htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': idAide })}
      {aide && <span className="champ-aide" id={idAide}>{aide}</span>}
    </div>
  );
}

function ChampMotDePasse({ label, aide, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <Champ label={label} aide={aide}>
      {(attrs) => (
        <span className="mdp">
          <input {...attrs} type={visible ? 'text' : 'password'} autoComplete={autoComplete}
            value={value} onChange={(e) => onChange(e.target.value)} />
          <button type="button" className="mdp-voir" onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
            {visible ? 'Masquer' : 'Afficher'}
          </button>
        </span>
      )}
    </Champ>
  );
}
