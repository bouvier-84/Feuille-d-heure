import { useEffect, useState } from 'react';
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, where,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { ETATS_DEMANDE, TYPE_DEMANDE, TYPES_DEMANDE } from '../constantes.js';
import { messageErreur } from '../erreurs.js';
import { afficherHeures } from '../feuille.js';
import { dateISO, dateLongue, depuisISO, joursOuvres } from '../semaines.js';
import { telechargerDemande } from '../pdf.js';

const formulaireVide = () => ({
  type: 'conge', du: '', au: '', debut: 'matin', fin: 'soir', motif: '',
});

export const nbJoursTexte = (n) => `${afficherHeures(n)} jour${n > 1 ? 's' : ''} ouvré${n > 1 ? 's' : ''}`;
export const periodeTexte = (d) =>
  d.du === d.au
    ? `le ${dateLongue(depuisISO(d.du))}${d.debut === 'apres-midi' ? ' (après-midi)' : d.fin === 'midi' ? ' (matin)' : ''}`
    : `du ${dateLongue(depuisISO(d.du))}${d.debut === 'apres-midi' ? ' (après-midi)' : ''} au ${dateLongue(depuisISO(d.au))}${d.fin === 'midi' ? ' (matin)' : ''}`;

// Demandes de congé payé, RTT ou congé sans solde de l'ouvrier.
export default function DemandesConge({ profil }) {
  const [demandes, setDemandes] = useState(null);
  const [f, setF] = useState(formulaireVide);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'demandes'), where('ouvrierId', '==', profil.id));
    return onSnapshot(q,
      (s) => setDemandes(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.du.localeCompare(a.du))),
      (err) => setErreur(messageErreur(err)));
  }, [profil.id]);

  const maj = (cle) => (e) => { const v = e.target.value; setF((x) => ({ ...x, [cle]: v })); setMessage(''); };
  const unSeulJour = f.du && f.du === f.au;
  const nbJours = f.du && f.au && f.du <= f.au
    ? joursOuvres(depuisISO(f.du), depuisISO(f.au), f.debut, unSeulJour && f.debut === 'apres-midi' ? 'soir' : f.fin)
    : 0;

  async function envoyer(e) {
    e.preventDefault();
    setMessage('');
    if (!f.du || !f.au) return setErreur('Indiquez la date de début et la date de fin.');
    if (f.du > f.au) return setErreur('La date de fin doit être après la date de début.');
    if (nbJours <= 0) return setErreur('Aucun jour ouvré sur cette période (week-end ou jour férié).');
    if (!window.confirm(`Envoyer la demande de ${TYPE_DEMANDE[f.type]} ${periodeTexte(f)} (${nbJoursTexte(nbJours)}) ?`)) return;
    setErreur('');
    setEnvoi(true);
    try {
      await addDoc(collection(db, 'demandes'), {
        ouvrierId: profil.id,
        prenom: profil.prenom,
        nom: profil.nom,
        statut: profil.statut,
        agence: profil.agence ?? null,
        type: f.type,
        du: f.du,
        au: f.au,
        debut: f.debut,
        fin: unSeulJour && f.debut === 'apres-midi' ? 'soir' : f.fin,
        nbJours,
        motif: f.motif.trim(),
        etat: 'en_attente',
        creeLe: serverTimestamp(),
      });
      setF(formulaireVide());
      setMessage('Demande envoyée. Vous serez fixé ici dès que la direction aura répondu.');
    } catch (err) {
      setErreur(messageErreur(err));
    }
    setEnvoi(false);
  }

  async function retirer(d) {
    if (!window.confirm('Retirer cette demande ?')) return;
    try {
      await deleteDoc(doc(db, 'demandes', d.id));
    } catch (err) {
      setErreur(messageErreur(err));
    }
  }

  return (
    <div className="conges">
      <form className="carte carte-large" onSubmit={envoyer}>
        <h2>Demande de congé</h2>
        <fieldset className="champ">
          <legend className="champ-label">Type</legend>
          <div className="choix-duree">
            {TYPES_DEMANDE.map((t) => (
              <label key={t.cle} className={f.type === t.cle ? 'actif' : ''}>
                <input type="radio" name="type-demande" checked={f.type === t.cle}
                  onChange={() => setF((x) => ({ ...x, type: t.cle }))} />
                {t.nom}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="filtres-grille">
          <div>
            <label className="champ">
              <span className="champ-label">Du</span>
              <input type="date" value={f.du} min={dateISO(new Date(new Date().getFullYear() - 1, 0, 1))}
                onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, du: v, au: !x.au || x.au < v ? v : x.au })); }} />
            </label>
            <label className="champ">
              <span className="champ-label">Le premier jour</span>
              <select value={f.debut} onChange={maj('debut')}>
                <option value="matin">Journée entière</option>
                <option value="apres-midi">L'après-midi seulement</option>
              </select>
            </label>
          </div>
          <div>
            <label className="champ">
              <span className="champ-label">Au (inclus)</span>
              <input type="date" value={f.au} min={f.du || undefined} onChange={maj('au')} />
            </label>
            {!unSeulJour && (
              <label className="champ">
                <span className="champ-label">Le dernier jour</span>
                <select value={f.fin} onChange={maj('fin')}>
                  <option value="soir">Journée entière</option>
                  <option value="midi">Le matin seulement</option>
                </select>
              </label>
            )}
            {unSeulJour && f.debut === 'matin' && (
              <label className="champ">
                <span className="champ-label">Ce jour-là</span>
                <select value={f.fin} onChange={maj('fin')}>
                  <option value="soir">Journée entière</option>
                  <option value="midi">Le matin seulement</option>
                </select>
              </label>
            )}
          </div>
        </div>
        <label className="champ">
          <span className="champ-label">Motif (facultatif)</span>
          <textarea rows={2} value={f.motif} maxLength={500} onChange={maj('motif')} />
        </label>
        {nbJours > 0 && (
          <p className="info">Soit <strong>{nbJoursTexte(nbJours)}</strong> (week-ends et jours fériés non comptés).</p>
        )}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        {message && <p className="info" role="status">{message}</p>}
        <button className="bouton" disabled={envoi}>{envoi ? 'Envoi…' : 'Envoyer la demande'}</button>
      </form>

      <h2 className="titre-section">Mes demandes</h2>
      {!demandes ? <div className="chargement-local" /> : demandes.length === 0 ? (
        <p className="aide-texte">Aucune demande pour l'instant.</p>
      ) : (
        <ul className="liste">
          {demandes.map((d) => (
            <li key={d.id} className="element">
              <div className="element-bouton element-statique">
                <span className="element-texte">
                  <strong>{TYPE_DEMANDE[d.type]}</strong>
                  <span className="numero">{periodeTexte(d)} · {nbJoursTexte(d.nbJours)}</span>
                  {d.messageReponse && <span className="sous-texte">« {d.messageReponse} »</span>}
                </span>
                <span className="element-droite">
                  <span className={`badge badge-${d.etat}`}>{ETATS_DEMANDE[d.etat]}</span>
                  {d.etat === 'en_attente' && <button className="lien" onClick={() => retirer(d)}>Retirer</button>}
                  {d.etat === 'acceptee' && (
                    <button className="bouton-secondaire bouton-pdf-petit" onClick={() => telechargerDemande(d)}>PDF</button>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
