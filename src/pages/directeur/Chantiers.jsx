import { useEffect, useState } from 'react';
import { addDoc, collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { messageErreur } from '../../erreurs.js';

export default function Chantiers() {
  const [chantiers, setChantiers] = useState(null);
  const [erreur, setErreur] = useState('');
  const [voirArchives, setVoirArchives] = useState(false);

  useEffect(() => onSnapshot(
    collection(db, 'chantiers'),
    (s) => setChantiers(s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))),
    (err) => setErreur(messageErreur(err))
  ), []);

  if (!chantiers) return erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" />;
  const actifs = chantiers.filter((c) => c.actif !== false);
  const archives = chantiers.filter((c) => c.actif === false);

  return (
    <div>
      <NouveauChantier />
      <h2 className="titre-section">Chantiers en cours ({actifs.length})</h2>
      {actifs.length === 0 && <p className="aide-texte">Aucun chantier pour l'instant.</p>}
      <ul className="liste">
        {actifs.map((c) => <Chantier key={c.id} chantier={c} />)}
      </ul>
      {archives.length > 0 && (
        <>
          <button className="lien lien-gauche" onClick={() => setVoirArchives((v) => !v)}>
            {voirArchives ? 'Masquer' : 'Afficher'} les chantiers archivés ({archives.length})
          </button>
          {voirArchives && (
            <ul className="liste">
              {archives.map((c) => <Chantier key={c.id} chantier={c} />)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function NouveauChantier() {
  const [nom, setNom] = useState('');
  const [numero, setNumero] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function creer(e) {
    e.preventDefault();
    if (!nom.trim()) return setErreur('Indiquez le nom du chantier.');
    setEnvoi(true);
    setErreur('');
    try {
      await addDoc(collection(db, 'chantiers'), { nom: nom.trim(), numero: numero.trim(), actif: true });
      setNom('');
      setNumero('');
    } catch (err) {
      setErreur(messageErreur(err));
    }
    setEnvoi(false);
  }

  return (
    <form className="carte carte-large formulaire-ligne" onSubmit={creer}>
      <h2>Nouveau chantier</h2>
      <div className="rangee">
        <label className="champ rangee-large">
          <span className="champ-label">Nom</span>
          <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Aérogare des invalides" />
        </label>
        <label className="champ rangee-etroit">
          <span className="champ-label">Numéro</span>
          <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="1595" />
        </label>
      </div>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button className="bouton" disabled={envoi}>{envoi ? 'Création…' : 'Créer le chantier'}</button>
    </form>
  );
}

function Chantier({ chantier }) {
  const [edition, setEdition] = useState(false);
  const [nom, setNom] = useState(chantier.nom);
  const [numero, setNumero] = useState(chantier.numero || '');
  const [erreur, setErreur] = useState('');
  const archive = chantier.actif === false;

  async function maj(champs) {
    setErreur('');
    try {
      await updateDoc(doc(db, 'chantiers', chantier.id), champs);
      return true;
    } catch (err) {
      setErreur(messageErreur(err));
      return false;
    }
  }

  async function enregistrer(e) {
    e.preventDefault();
    if (!nom.trim()) return setErreur('Le nom ne peut pas être vide.');
    if (await maj({ nom: nom.trim(), numero: numero.trim() })) setEdition(false);
  }

  return (
    <li className={`element ${archive ? 'archive' : ''}`}>
      {edition ? (
        <form onSubmit={enregistrer}>
          <div className="rangee">
            <label className="champ rangee-large">
              <span className="champ-label">Nom</span>
              <input value={nom} onChange={(e) => setNom(e.target.value)} />
            </label>
            <label className="champ rangee-etroit">
              <span className="champ-label">Numéro</span>
              <input value={numero} onChange={(e) => setNumero(e.target.value)} />
            </label>
          </div>
          <div className="actions">
            <button className="bouton bouton-petit">Enregistrer</button>
            <button type="button" className="lien en-ligne" onClick={() => setEdition(false)}>Annuler</button>
          </div>
        </form>
      ) : (
        <div className="element-ligne">
          <div className="element-texte">
            <strong>{chantier.nom}</strong>
            {chantier.numero && <span className="numero">n° {chantier.numero}</span>}
          </div>
          <div className="actions">
            {!archive && <button className="lien en-ligne" onClick={() => setEdition(true)}>Modifier</button>}
            <button className="lien en-ligne" onClick={() => maj({ actif: archive })}>
              {archive ? 'Réactiver' : 'Archiver'}
            </button>
          </div>
        </div>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
    </li>
  );
}
