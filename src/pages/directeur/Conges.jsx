import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { ETATS_DEMANDE, STATUTS, TYPE_DEMANDE } from '../../constantes.js';
import { messageErreur } from '../../erreurs.js';
import { dateISO } from '../../semaines.js';
import { telechargerDemande } from '../../pdf.js';
import { nbJoursTexte, periodeTexte } from '../DemandesConge.jsx';

// Demandes de congé des compagnons : en attente d'abord, puis l'historique.
export default function Conges({ profil }) {
  const [demandes, setDemandes] = useState(null);
  const [vue, setVue] = useState('en_attente');
  const [erreur, setErreur] = useState('');

  useEffect(() => onSnapshot(collection(db, 'demandes'),
    (s) => setDemandes(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => setErreur(messageErreur(err))), []);

  if (!demandes) return erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" />;

  const enAttente = demandes.filter((d) => d.etat === 'en_attente').sort((a, b) => a.du.localeCompare(b.du));
  const aujourdhui = dateISO(new Date());
  const traitees = demandes.filter((d) => d.etat !== 'en_attente')
    .sort((a, b) => b.du.localeCompare(a.du));
  const liste = vue === 'en_attente' ? enAttente : traitees;

  return (
    <div>
      <div className="segmente" role="tablist">
        <button role="tab" aria-selected={vue === 'en_attente'} className={vue === 'en_attente' ? 'actif' : ''}
          onClick={() => setVue('en_attente')}>En attente{enAttente.length ? ` (${enAttente.length})` : ''}</button>
        <button role="tab" aria-selected={vue === 'traitees'} className={vue === 'traitees' ? 'actif' : ''}
          onClick={() => setVue('traitees')}>Traitées</button>
      </div>
      {erreur && <p className="erreur">{erreur}</p>}
      {liste.length === 0 && (
        <p className="info">{vue === 'en_attente' ? 'Aucune demande en attente.' : 'Aucune demande traitée.'}</p>
      )}
      <ul className="liste">
        {liste.map((d) => (
          <Demande key={d.id} demande={d} signature={`${profil.prenom} ${profil.nom}`} passee={d.au < aujourdhui} />
        ))}
      </ul>
    </div>
  );
}

function Demande({ demande: d, signature, passee }) {
  const [reponse, setReponse] = useState(null); // null, ou { etat, message }
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  async function repondre(etat, message) {
    setEnvoi(true);
    setErreur('');
    try {
      await updateDoc(doc(db, 'demandes', d.id), {
        etat,
        messageReponse: (message || '').trim(),
        reponsePar: etat === 'en_attente' ? '' : signature,
        reponseLe: serverTimestamp(),
      });
      setReponse(null);
    } catch (err) {
      setErreur(messageErreur(err));
    }
    setEnvoi(false);
  }

  return (
    <li className="element">
      <div className="element-bouton element-statique">
        <span className="element-texte">
          <strong>{d.prenom} {d.nom}</strong>
          <span className="numero">
            {STATUTS[d.statut]}{d.agence ? ` · ${d.agence}` : ''}
          </span>
          <span className="sous-texte">
            <strong>{TYPE_DEMANDE[d.type]}</strong> {periodeTexte(d)} · {nbJoursTexte(d.nbJours)}{passee ? ' (passée)' : ''}
          </span>
          {d.motif && <span className="sous-texte">Motif : {d.motif}</span>}
          {d.reponsePar && <span className="sous-texte">{ETATS_DEMANDE[d.etat]} par {d.reponsePar}{d.messageReponse ? ` : « ${d.messageReponse} »` : ''}</span>}
        </span>
        <span className="element-droite">
          <span className={`badge badge-${d.etat}`}>{ETATS_DEMANDE[d.etat]}</span>
          <button className="bouton-secondaire bouton-pdf-petit" onClick={() => telechargerDemande(d)}>PDF</button>
        </span>
      </div>
      {reponse ? (
        <div className="element-detail">
          <label className="champ">
            <span className="champ-label">
              {reponse.etat === 'refusee' ? 'Motif du refus (visible par le compagnon)' : 'Commentaire (facultatif)'}
            </span>
            <textarea rows={2} value={reponse.message} autoFocus
              onChange={(e) => { const v = e.target.value; setReponse((r) => ({ ...r, message: v })); }} />
          </label>
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          <div className="actions-feuille">
            <button className={`bouton ${reponse.etat === 'acceptee' ? 'bouton-valider' : ''}`} disabled={envoi}
              onClick={() => repondre(reponse.etat, reponse.message)}>
              {reponse.etat === 'acceptee' ? 'Confirmer l’acceptation' : 'Confirmer le refus'}
            </button>
            <button className="bouton-secondaire" onClick={() => setReponse(null)}>Annuler</button>
          </div>
        </div>
      ) : (
        <div className="actions-demande">
          {d.etat !== 'acceptee' && (
            <button className="bouton bouton-valider" onClick={() => setReponse({ etat: 'acceptee', message: '' })}>Accepter</button>
          )}
          {d.etat !== 'refusee' && (
            <button className="bouton-secondaire" onClick={() => setReponse({ etat: 'refusee', message: '' })}>Refuser</button>
          )}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
        </div>
      )}
    </li>
  );
}
