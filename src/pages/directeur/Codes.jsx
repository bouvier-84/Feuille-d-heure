import { useEffect, useState } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { messageErreur } from '../../erreurs.js';

const FORMAT = /^[A-Z0-9]{4,30}$/;

export default function Codes() {
  const [codes, setCodes] = useState(null);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    getDoc(doc(db, 'config', 'inscription'))
      .then((s) => setCodes({
        code: s.data()?.code || '', codeAdmin: s.data()?.codeAdmin || '', codeSecretaire: s.data()?.codeSecretaire || '',
      }))
      .catch((err) => setErreur(messageErreur(err)));
  }, []);

  async function enregistrer(e) {
    e.preventDefault();
    setMessage('');
    const code = codes.code.trim();
    const codeAdmin = codes.codeAdmin.trim();
    const codeSecretaire = codes.codeSecretaire.trim();
    if (!FORMAT.test(code) || !FORMAT.test(codeAdmin) || (codeSecretaire && !FORMAT.test(codeSecretaire))) {
      return setErreur('Chaque code doit contenir de 4 à 30 caractères : majuscules et chiffres uniquement.');
    }
    if (code === codeAdmin || (codeSecretaire && (codeSecretaire === code || codeSecretaire === codeAdmin))) {
      return setErreur('Les codes doivent être tous différents.');
    }
    setErreur('');
    setEnvoi(true);
    try {
      await updateDoc(doc(db, 'config', 'inscription'), { code, codeAdmin, codeSecretaire });
      setMessage('Codes enregistrés. Les comptes déjà créés ne sont pas concernés.');
    } catch (err) {
      setErreur(messageErreur(err));
    }
    setEnvoi(false);
  }

  if (!codes) return erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" />;
  const maj = (cle) => (e) => setCodes((c) => ({ ...c, [cle]: e.target.value.toUpperCase() }));

  return (
    <form className="carte carte-large" onSubmit={enregistrer}>
      <h2>Codes d'inscription</h2>
      <p className="aide-texte">Le code saisi à la création du compte décide du rôle.</p>
      <label className="champ">
        <span className="champ-label">Code compagnon</span>
        <input value={codes.code} onChange={maj('code')} autoCapitalize="characters" />
        <span className="champ-aide">À donner aux salariés et intérimaires.</span>
      </label>
      <label className="champ">
        <span className="champ-label">Code directeur</span>
        <input value={codes.codeAdmin} onChange={maj('codeAdmin')} autoCapitalize="characters" />
        <span className="champ-aide">Donne accès à toutes les feuilles d'heure : à ne communiquer qu'aux directeurs.</span>
      </label>
      <label className="champ">
        <span className="champ-label">Code secrétariat</span>
        <input value={codes.codeSecretaire} onChange={maj('codeSecretaire')} autoCapitalize="characters" />
        <span className="champ-aide">
          Donne accès à l'espace secrétariat : recherche dans toutes les feuilles, correction des heures, PDF.
          Laisser vide pour ne pas l'utiliser.
        </span>
      </label>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {message && <p className="info">{message}</p>}
      <button className="bouton" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer les codes'}</button>
    </form>
  );
}
