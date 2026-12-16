import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { ETATS_DEMANDE, STATUTS, TYPE_DEMANDE, TYPES_DEMANDE } from '../../constantes.js';
import { messageErreur } from '../../erreurs.js';
import { dateISO } from '../../semaines.js';
import { telechargerDemande, telechargerDemandes } from '../../pdf.js';
import { nbJoursTexte, periodeTexte } from '../DemandesConge.jsx';

// Filtres par défaut : la direction voit d'abord les demandes en attente,
// le secrétariat toutes les demandes.
export const filtresCongesParDefaut = (etat = '') => ({ personne: '', type: '', etat, du: '', au: '' });

// Demandes de congé des compagnons, filtrables par personne, type, état et période.
// La direction peut accepter ou refuser ; le secrétariat consulte et télécharge.
export default function Conges({ profil, filtres, setFiltres }) {
  const [demandes, setDemandes] = useState(null);
  const [erreur, setErreur] = useState('');
  const [pdf, setPdf] = useState(false);
  const directeur = profil.role === 'admin';
  const { personne, type, etat, du, au } = filtres;
  const maj = (cle) => (e) => { const v = e.target.value; setFiltres((f) => ({ ...f, [cle]: v })); };

  useEffect(() => onSnapshot(collection(db, 'demandes'),
    (s) => setDemandes(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => setErreur(messageErreur(err))), []);

  if (!demandes) return erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" />;

  const aujourdhui = dateISO(new Date());
  const personnes = [...new Map(demandes.map((d) => [d.ouvrierId, d])).values()]
    .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'));
  const nbEnAttente = demandes.filter((d) => d.etat === 'en_attente').length;
  const liste = demandes
    .filter((d) => !personne || d.ouvrierId === personne)
    .filter((d) => !type || d.type === type)
    .filter((d) => !etat || d.etat === etat)
    // Période : la demande chevauche l'intervalle choisi.
    .filter((d) => (!du || d.au >= du) && (!au || d.du <= au))
    .sort((a, b) => (etat === 'en_attente' ? a.du.localeCompare(b.du) : b.du.localeCompare(a.du)));
  const totalJours = liste.filter((d) => d.etat !== 'refusee').reduce((t, d) => t + (d.nbJours || 0), 0);

  async function pdfListe() {
    setPdf(true);
    setErreur('');
    try {
      const p = personnes.find((x) => x.ouvrierId === personne);
      const nom = ['conges', p ? `${p.nom}_${p.prenom}` : '', TYPE_DEMANDE[type] || '', du, au].filter(Boolean).join('_');
      await telechargerDemandes(liste, `${nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-')}.pdf`);
    } catch {
      setErreur('Le PDF n’a pas pu être créé. Réessayez.');
    }
    setPdf(false);
  }

  return (
    <div>
      <div className="carte carte-large filtres">
        <h2>Demandes de congé</h2>
        <div className="filtres-grille">
          <label className="champ">
            <span className="champ-label">Personne</span>
            <select value={personne} onChange={maj('personne')}>
              <option value="">Tout le monde</option>
              {personnes.map((p) => (
                <option key={p.ouvrierId} value={p.ouvrierId}>{p.nom} {p.prenom}{p.agence ? ` (${p.agence})` : ''}</option>
              ))}
            </select>
          </label>
          <label className="champ">
            <span className="champ-label">Type</span>
            <select value={type} onChange={maj('type')}>
              <option value="">Tous les types</option>
              {TYPES_DEMANDE.map((t) => <option key={t.cle} value={t.cle}>{t.nom}</option>)}
            </select>
          </label>
          <label className="champ">
            <span className="champ-label">État</span>
            <select value={etat} onChange={maj('etat')}>
              <option value="">Tous les états</option>
              {Object.entries(ETATS_DEMANDE).map(([cle, nom]) => (
                <option key={cle} value={cle}>{nom}{cle === 'en_attente' && nbEnAttente ? ` (${nbEnAttente})` : ''}</option>
              ))}
            </select>
          </label>
          <div className="filtres-dates">
            <label className="champ">
              <span className="champ-label">Du</span>
              <input type="date" value={du} max={au || undefined} onChange={maj('du')} />
            </label>
            <label className="champ">
              <span className="champ-label">Au</span>
              <input type="date" value={au} min={du || undefined} onChange={maj('au')} />
            </label>
          </div>
        </div>
        {(personne || type || etat || du || au) && (
          <button className="lien lien-gauche" onClick={() => setFiltres(filtresCongesParDefaut())}>Effacer les filtres</button>
        )}
      </div>

      {erreur && <p className="erreur">{erreur}</p>}
      <div className="resume-recherche" role="status">
        <span>
          <strong>{liste.length}</strong> demande{liste.length > 1 ? 's' : ''}
          {totalJours > 0 && <> · <strong>{nbJoursTexte(totalJours)}</strong>{etat === 'refusee' ? '' : ' (hors refusées)'}</>}
        </span>
        {liste.length > 0 && (
          <button className="bouton-secondaire bouton-pdf-recherche" onClick={pdfListe} disabled={pdf}>
            {pdf ? 'Création du PDF…' : `Télécharger ${liste.length > 1 ? `les ${liste.length} demandes` : 'la demande'} en PDF`}
          </button>
        )}
      </div>
      {liste.length === 0 && (
        <p className="info">{etat === 'en_attente' && !personne && !type && !du && !au ? 'Aucune demande en attente.' : 'Aucune demande ne correspond à ces critères.'}</p>
      )}
      <ul className="liste">
        {liste.map((d) => (
          <Demande key={d.id} demande={d} signature={`${profil.prenom} ${profil.nom}`}
            passee={d.au < aujourdhui} peutRepondre={directeur} />
        ))}
      </ul>
    </div>
  );
}

function Demande({ demande: d, signature, passee, peutRepondre }) {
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
      ) : peutRepondre && (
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
