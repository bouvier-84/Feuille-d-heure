import { useEffect, useState } from 'react';
import { arrayRemove, arrayUnion, collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { STATUTS } from '../../constantes.js';
import { messageErreur } from '../../erreurs.js';

export default function Ouvriers() {
  const [utilisateurs, setUtilisateurs] = useState(null);
  const [chantiers, setChantiers] = useState([]);
  const [recherche, setRecherche] = useState('');
  const [erreur, setErreur] = useState('');

  useEffect(() => onSnapshot(
    collection(db, 'utilisateurs'),
    (s) => setUtilisateurs(s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'))),
    (err) => setErreur(messageErreur(err))
  ), []);
  useEffect(() => onSnapshot(collection(db, 'chantiers'), (s) =>
    setChantiers(s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')))), []);

  if (!utilisateurs) return erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" />;

  const filtre = recherche.trim().toLowerCase();
  const correspond = (u) => !filtre ||
    `${u.prenom} ${u.nom} ${u.email} ${u.agence || ''}`.toLowerCase().includes(filtre);
  const ouvriers = utilisateurs.filter((u) => (!u.role || u.role === 'ouvrier') && correspond(u));
  const directeurs = utilisateurs.filter((u) => (u.role === 'admin' || u.role === 'secretaire') && correspond(u));

  return (
    <div>
      <label className="champ">
        <span className="champ-label">Rechercher</span>
        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)}
          placeholder="Nom, e-mail, agence…" />
      </label>

      <h2 className="titre-section">Compagnons ({ouvriers.length})</h2>
      <p className="aide-texte">Touchez un compagnon pour choisir les chantiers sur lesquels il peut saisir ses heures.</p>
      <ul className="liste">
        {ouvriers.map((u) => <Ouvrier key={u.id} ouvrier={u} chantiers={chantiers} />)}
      </ul>

      {directeurs.length > 0 && (
        <>
          <h2 className="titre-section">Direction et secrétariat ({directeurs.length})</h2>
          <ul className="liste">
            {directeurs.map((u) => (
              <li key={u.id} className="element">
                <div className="element-texte">
                  <strong>{u.prenom} {u.nom}</strong>
                  <span className="numero">{u.role === 'secretaire' ? 'Secrétariat' : 'Directeur'} · {u.email}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Ouvrier({ ouvrier, chantiers }) {
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState('');
  const assignes = ouvrier.chantiers || [];
  const noms = chantiers.filter((c) => assignes.includes(c.id)).map((c) => c.nom);
  const visibles = chantiers.filter((c) => c.actif !== false || assignes.includes(c.id));

  async function basculer(id) {
    setErreur('');
    try {
      await updateDoc(doc(db, 'utilisateurs', ouvrier.id), {
        chantiers: assignes.includes(id) ? arrayRemove(id) : arrayUnion(id),
      });
    } catch (err) {
      setErreur(messageErreur(err));
    }
  }

  return (
    <li className="element">
      <button className="element-bouton" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert}>
        <span className="element-texte">
          <strong>{ouvrier.prenom} {ouvrier.nom}</strong>
          <span className="numero">
            {STATUTS[ouvrier.statut]}{ouvrier.agence ? ` · ${ouvrier.agence}` : ''} · {ouvrier.email}
          </span>
          <span className={`sous-texte ${noms.length ? '' : 'alerte'}`}>
            {noms.length ? noms.join(', ') : 'Aucun chantier assigné'}
          </span>
        </span>
        <span className="jour-chevron" aria-hidden="true">{ouvert ? '▴' : '▾'}</span>
      </button>
      {ouvert && (
        <div className="element-detail">
          {visibles.length === 0 && <p className="aide-texte">Créez d'abord un chantier dans l'onglet Chantiers.</p>}
          {visibles.map((c) => (
            <label key={c.id} className="case">
              <input type="checkbox" checked={assignes.includes(c.id)} onChange={() => basculer(c.id)} />
              {c.nom}{c.numero ? ` ${c.numero}` : ''}{c.actif === false ? ' (archivé)' : ''}
            </label>
          ))}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </div>
      )}
    </li>
  );
}
