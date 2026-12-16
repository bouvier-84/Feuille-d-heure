import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { ETATS, JOURS, STATUTS } from '../../constantes.js';
import { messageErreur } from '../../erreurs.js';
import {
  datesSemaine, joursPourAfficher, joursPourEnregistrer, problemes, totalSemaine,
} from '../../feuille.js';
import { depuisISO, jourCourt, libelleSemaine } from '../../semaines.js';
import Jour from '../../composants/Jour.jsx';
import TableauSemaine from '../../composants/TableauSemaine.jsx';
import { nomFichier, telechargerPDF } from '../../pdf.js';

export default function FeuilleDirecteur({ id, profil, onRetour }) {
  // Le secrétariat peut corriger les heures et télécharger le PDF, mais ni
  // valider ni renvoyer une feuille.
  const directeur = profil.role === 'admin';
  const [feuille, setFeuille] = useState(null);
  const [chantiers, setChantiers] = useState([]);
  const [edition, setEdition] = useState(null); // copie modifiable pendant la correction
  const [renvoi, setRenvoi] = useState(null); // message de demande de correction
  const [erreur, setErreur] = useState('');
  const [problemesEdition, setProblemesEdition] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  const [pdf, setPdf] = useState(false);
  const ref = doc(db, 'feuilles', id);

  useEffect(() => onSnapshot(ref,
    (s) => setFeuille(s.exists() ? { id: s.id, ...s.data() } : false),
    (err) => setErreur(messageErreur(err))), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onSnapshot(collection(db, 'chantiers'), (s) =>
    setChantiers(s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter((c) => c.actif !== false)
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')))), []);

  if (feuille === null) return erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" />;
  if (feuille === false) return <p className="erreur">Cette feuille n'existe pas.</p>;

  const dates = datesSemaine(depuisISO(feuille.lundi));
  const signature = `${profil.prenom} ${profil.nom}`;

  async function action(champs, apres) {
    setErreur('');
    setEnvoi(true);
    try {
      await updateDoc(ref, { ...champs, majLe: serverTimestamp() });
      apres?.();
    } catch (err) {
      setErreur(messageErreur(err));
    }
    setEnvoi(false);
  }

  async function pdfFeuille() {
    setPdf(true);
    setErreur('');
    try {
      await telechargerPDF([feuille], nomFichier(feuille));
    } catch {
      setErreur('Le PDF n’a pas pu être créé. Réessayez.');
    }
    setPdf(false);
  }

  const commencerEdition = () => {
    setRenvoi(null);
    setProblemesEdition([]);
    setEdition({ jours: joursPourAfficher(feuille.jours), remarques: feuille.remarques || '' });
  };

  function enregistrerCorrections() {
    const liste = problemes({ jours: edition.jours }, JOURS).filter((p) => !p.startsWith('Aucune heure'));
    setProblemesEdition(liste);
    if (liste.length) return;
    const jours = joursPourEnregistrer(edition.jours);
    action({
      jours,
      remarques: edition.remarques,
      // Sert à montrer en vert au compagnon ce que le directeur a corrigé.
      versionCorrigee: { jours, remarques: edition.remarques },
      corrigeeLe: serverTimestamp(),
      corrigeePar: signature,
    }, () => setEdition(null));
  }

  const majJourEdition = (i) => (jour) =>
    setEdition((e) => ({ ...e, jours: e.jours.map((j, k) => (k === i ? jour : j)) }));

  return (
    <div className="feuille-directeur">
      <button className="lien lien-gauche retour" onClick={onRetour}>← Retour à la liste</button>

      <header className="feuille-entete">
        <div>
          <h1>{feuille.prenom} {feuille.nom}</h1>
          <p className="aide-texte">
            {STATUTS[feuille.statut]}{feuille.agence ? ` · ${feuille.agence}` : ''} ·
            Semaine {feuille.semaine} ({libelleSemaine(dates[0])} {feuille.annee})
          </p>
        </div>
        <div className="feuille-entete-droite">
          <span className={`badge badge-${feuille.etat}`}>{ETATS[feuille.etat]}</span>
          {!edition && (
            <button className="bouton-secondaire bouton-pdf" onClick={pdfFeuille} disabled={pdf}>
              {pdf ? 'Création…' : 'Télécharger le PDF'}
            </button>
          )}
        </div>
      </header>

      {feuille.etat === 'brouillon' && (
        <p className="info">Le compagnon n'a pas encore envoyé cette feuille : elle peut encore changer.</p>
      )}
      {feuille.etat === 'a_corriger' && (
        <p className="info">Renvoyée au compagnon pour correction : « {feuille.messageCorrection} »</p>
      )}
      {feuille.etat === 'validee' && feuille.validePar && (
        <p className="info">Validée par {feuille.validePar}.</p>
      )}
      {feuille.corrigeePar && !edition && (
        <p className="aide-texte">Dernière correction par {feuille.corrigeePar}.</p>
      )}

      {edition ? (
        <>
          <p className="info">Mode correction : modifiez la feuille puis enregistrez. Le compagnon verra vos corrections en vert.</p>
          <div className="jours">
            {edition.jours.map((jour, i) => (
              <Jour key={i} nom={JOURS[i]} date={jourCourt(dates[i])} jour={jour}
                veille={i > 0 ? edition.jours[i - 1] : null} chantiers={chantiers} modifiable
                ouvertParDefaut={false} onChange={majJourEdition(i)} />
            ))}
          </div>
          <label className="champ remarques">
            <span className="champ-label">Remarques particulières</span>
            <textarea rows={3} value={edition.remarques}
              onChange={(e) => { const v = e.target.value; setEdition((x) => ({ ...x, remarques: v })); }} />
          </label>
          {problemesEdition.length > 0 && (
            <div className="erreur" role="alert"><ul>{problemesEdition.map((p) => <li key={p}>{p}</li>)}</ul></div>
          )}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          <div className="actions-feuille">
            <button className="bouton" onClick={enregistrerCorrections} disabled={envoi}>
              {envoi ? 'Enregistrement…' : 'Enregistrer les corrections'}
            </button>
            <button className="bouton-secondaire" onClick={() => setEdition(null)} disabled={envoi}>Annuler</button>
          </div>
        </>
      ) : (
        <>
          <TableauSemaine feuille={feuille} dates={dates.map(jourCourt)} />
          <p className="total-feuille">Total de la semaine : <strong>{totalSemaine(feuille)}</strong></p>

          <section className="remarques-lecture">
            <h2>Remarques particulières</h2>
            <p>{feuille.remarques?.trim() || <span className="vide">Aucune</span>}</p>
          </section>

          {renvoi !== null ? (
            <div className="carte carte-large">
              <label className="champ">
                <span className="champ-label">Que doit corriger le compagnon ?</span>
                <textarea rows={3} value={renvoi} autoFocus onChange={(e) => setRenvoi(e.target.value)}
                  placeholder="Ex. : mercredi, 4 h sur Notre-Dame et non 4,5 h." />
              </label>
              {erreur && <p className="erreur" role="alert">{erreur}</p>}
              <div className="actions-feuille">
                <button className="bouton" disabled={envoi || !renvoi.trim()}
                  onClick={() => action({ etat: 'a_corriger', messageCorrection: renvoi.trim() }, () => setRenvoi(null))}>
                  Renvoyer au compagnon
                </button>
                <button className="bouton-secondaire" onClick={() => setRenvoi(null)}>Annuler</button>
              </div>
            </div>
          ) : (
            <>
              {erreur && <p className="erreur" role="alert">{erreur}</p>}
              <div className="actions-feuille">
                {directeur && feuille.etat === 'envoyee' && (
                  <button className="bouton bouton-valider" disabled={envoi}
                    onClick={() => action({ etat: 'validee', valideeLe: serverTimestamp(), validePar: signature })}>
                    Valider la feuille
                  </button>
                )}
                {feuille.etat !== 'brouillon' && (
                  <button className="bouton-secondaire" onClick={commencerEdition}>Corriger moi-même</button>
                )}
                {directeur && (feuille.etat === 'envoyee' || feuille.etat === 'validee') && (
                  <button className="bouton-secondaire" onClick={() => { setEdition(null); setRenvoi(''); }}>
                    Renvoyer pour correction
                  </button>
                )}
                {directeur && feuille.etat === 'validee' && (
                  <button className="lien" disabled={envoi}
                    onClick={() => window.confirm('Annuler la validation de cette feuille ?') &&
                      action({ etat: 'envoyee', validePar: '' })}>
                    Annuler la validation
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
