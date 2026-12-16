import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { ABSENCE, ACCESSOIRES, ETATS, JOURS } from '../constantes.js';
import { messageErreur } from '../erreurs.js';
import {
  afficherHeures, afficherQuantite, corrections as calculerCorrections, datesSemaine, idFeuille, totalSemaine,
  joursPourAfficher, jourRempli,
  joursPourEnregistrer, nouvelleFeuille, problemes, totaux,
} from '../feuille.js';
import {
  ajouterJours, dateISO, depuisISO, jourCourt, libelleSemaine, lundiDe, semaineISO,
} from '../semaines.js';
import Jour from '../composants/Jour.jsx';

const DELAI_ENREGISTREMENT = 800; // ms après la dernière frappe

export default function SaisieSemaine({ profil, lundi, setLundi }) {
  const [chantiers, setChantiers] = useState(null);
  const [feuille, setFeuille] = useState(null); // version affichée (avec la saisie en cours)
  const [enregistrement, setEnregistrement] = useState('');
  const [erreur, setErreur] = useState('');
  const [aCorriger, setACorriger] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  const [problemesEnvoi, setProblemesEnvoi] = useState([]);
  const [precedente, setPrecedente] = useState(null); // jours de la semaine d'avant
  const [reprise, setReprise] = useState('');

  const id = idFeuille(profil.id, lundi);
  const ref = useMemo(() => doc(db, 'feuilles', id), [id]);
  const modifie = useRef(false); // saisie locale pas encore enregistrée
  const version = useRef(0); // augmente à chaque modification locale
  const existe = useRef(false); // la feuille existe-t-elle déjà en base ?
  const minuteur = useRef(null);
  const derniere = useRef(null); // dernière version locale, pour l'enregistrement différé

  // Chantiers assignés au compagnon.
  useEffect(() => {
    let actif = true;
    Promise.all((profil.chantiers || []).map((c) => getDoc(doc(db, 'chantiers', c))))
      .then((snaps) => {
        if (!actif) return;
        setChantiers(
          snaps
            .filter((s) => s.exists() && s.data().actif !== false)
            .map((s) => ({ id: s.id, ...s.data() }))
            .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
        );
      })
      .catch(() => actif && setChantiers([]));
    return () => { actif = false; };
  }, [profil.chantiers]);

  // Feuille de la semaine affichée, mise à jour en direct (ex. renvoyée par un directeur).
  useEffect(() => {
    setFeuille(null);
    setErreur('');
    setProblemesEnvoi([]);
    modifie.current = false;
    return onSnapshot(
      ref,
      (snap) => {
        if (modifie.current || snap.metadata.hasPendingWrites) return;
        existe.current = snap.exists();
        const donnees = snap.exists() ? snap.data() : nouvelleFeuille(profil, lundi);
        setFeuille({ ...donnees, jours: joursPourAfficher(donnees.jours) });
      },
      (err) => setErreur(messageErreur(err))
    );
  }, [ref]); // eslint-disable-line react-hooks/exhaustive-deps

  // Semaine précédente, pour pouvoir la reprendre en un clic.
  useEffect(() => {
    let actif = true;
    setPrecedente(null);
    setReprise('');
    getDoc(doc(db, 'feuilles', idFeuille(profil.id, ajouterJours(lundi, -7))))
      .then((snap) => {
        if (!actif || !snap.exists()) return;
        const jours = joursPourAfficher(snap.data().jours);
        if (jours.some((j) => j.lignes.some((l) => l.chantierId) || j.accessoires.length)) {
          setPrecedente(snap.data().jours);
        }
      })
      .catch(() => {});
    return () => { actif = false; };
  }, [ref]); // eslint-disable-line react-hooks/exhaustive-deps

  // Feuilles renvoyées pour correction, toutes semaines confondues.
  useEffect(() => {
    const q = query(collection(db, 'feuilles'),
      where('ouvrierId', '==', profil.id), where('etat', '==', 'a_corriger'));
    return onSnapshot(q, (s) => setACorriger(s.docs.map((d) => d.data())), () => {});
  }, [profil.id]);

  // Enregistre avant de quitter la semaine ou la page.
  useEffect(() => () => { if (modifie.current) enregistrer(); }, [ref]); // eslint-disable-line react-hooks/exhaustive-deps

  const modifiable = feuille && (feuille.etat === 'brouillon' || feuille.etat === 'a_corriger');

  async function enregistrer() {
    clearTimeout(minuteur.current);
    const f = derniere.current;
    if (!f || !modifie.current) return;
    const versionEnregistree = version.current;
    const cible = doc(db, 'feuilles', idFeuille(profil.id, depuisISO(f.lundi)));
    setEnregistrement('enregistrement');
    try {
      const jours = joursPourEnregistrer(f.jours);
      if (f.existe) {
        await updateDoc(cible, { jours, remarques: f.remarques, majLe: serverTimestamp() });
      } else {
        const { jours: _j, existe: _e, ...meta } = f;
        await setDoc(cible, { ...meta, jours, majLe: serverTimestamp() });
        if (cible.id === ref.id) existe.current = true;
      }
      // Si le compagnon a continué à taper pendant l'enregistrement, il reste
      // des modifications à enregistrer : le minuteur suivant s'en charge.
      if (version.current === versionEnregistree) {
        modifie.current = false;
        setEnregistrement('ok');
      }
    } catch (err) {
      setEnregistrement('');
      setErreur(`Enregistrement impossible : ${messageErreur(err)}`);
    }
  }

  function modifier(transformer) {
    setFeuille((precedente) => {
      const suivante = transformer(precedente);
      derniere.current = { ...suivante, existe: existe.current };
      return suivante;
    });
    modifie.current = true;
    version.current += 1;
    setErreur('');
    setProblemesEnvoi([]);
    setEnregistrement('a_enregistrer');
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(enregistrer, DELAI_ENREGISTREMENT);
  }

  // Recopie chantiers, heures, phases et accessoires de la semaine précédente.
  // Les absences (férié, congé…) et les remarques ne sont pas reprises.
  function reprendreSemainePrecedente() {
    if (feuille.jours.some(jourRempli)
      && !window.confirm('Remplacer ce que vous avez déjà saisi cette semaine par la semaine précédente ?')) return;
    const assignes = new Set(chantiers.map((c) => c.id));
    let ignorees = 0;
    const copie = precedente.map((j) => ({
      lignes: (j.lignes || []).filter((l) => {
        if (!l.chantierId) return false;
        if (assignes.has(l.chantierId)) return true;
        ignorees += 1;
        return false;
      }),
      accessoires: [...(j.accessoires || [])],
      absence: null,
      trajet: j.trajet ?? null,
    }));
    modifier((f) => ({ ...f, jours: joursPourAfficher(copie) }));
    setReprise(ignorees
      ? `Semaine précédente reprise. ${ignorees} ligne${ignorees > 1 ? 's' : ''} sur un chantier qui ne vous est plus assigné n'${ignorees > 1 ? 'ont' : 'a'} pas été reprise${ignorees > 1 ? 's' : ''}. Vérifiez puis envoyez.`
      : 'Semaine précédente reprise : vérifiez les heures (jours fériés, absences…) puis envoyez.');
  }

  const majJour = (i) => (nouveauJour) =>
    modifier((f) => ({ ...f, jours: f.jours.map((j, k) => (k === i ? nouveauJour : j)) }));

  async function envoyer() {
    const liste = problemes(feuille, JOURS);
    setProblemesEnvoi(liste);
    if (liste.length) return;
    const message = feuille.etat === 'a_corriger'
      ? 'Renvoyer la feuille corrigée à votre responsable ?'
      : 'Envoyer la feuille à votre responsable ? Vous ne pourrez plus la modifier, sauf s’il vous la renvoie.';
    if (!window.confirm(message)) return;

    setEnvoi(true);
    try {
      await enregistrer();
      // La feuille doit exister avant d'être envoyée.
      if (!(await getDoc(ref)).exists()) {
        derniere.current = { ...feuille, existe: false };
        modifie.current = true;
        await enregistrer();
      }
      const jours = joursPourEnregistrer(feuille.jours);
      modifie.current = true; // ignore l'écho local, on recharge après
      await updateDoc(ref, {
        jours,
        remarques: feuille.remarques,
        etat: 'envoyee',
        versionOuvrier: { jours, remarques: feuille.remarques },
        envoyeeLe: serverTimestamp(),
        majLe: serverTimestamp(),
      });
      modifie.current = false;
      const snap = await getDoc(ref);
      setFeuille({ ...snap.data(), jours: joursPourAfficher(snap.data().jours) });
    } catch (err) {
      modifie.current = false;
      setErreur(`Envoi impossible : ${messageErreur(err)}`);
    }
    setEnvoi(false);
  }

  const allerA = (nouveauLundi) => {
    if (modifie.current) enregistrer();
    setLundi(nouveauLundi);
  };

  const corr = feuille ? calculerCorrections(feuille) : null;
  const { semaine } = semaineISO(lundi);
  const dates = datesSemaine(lundi);
  const aujourdhui = dateISO(new Date());
  const cetteSemaine = dateISO(lundiDe(new Date())) === dateISO(lundi);

  return (
    <div className="saisie">
      {aCorriger.filter((f) => f.lundi !== dateISO(lundi)).map((f) => (
        <button key={f.lundi} className="bandeau bandeau-corriger"
          onClick={() => allerA(depuisISO(f.lundi))}>
          La feuille de la semaine {f.semaine} vous a été renvoyée pour correction. Ouvrir →
        </button>
      ))}

      <nav className="semaine-nav" aria-label="Choix de la semaine">
        <button className="semaine-fleche" onClick={() => allerA(ajouterJours(lundi, -7))} aria-label="Semaine précédente">‹</button>
        <div className="semaine-titre">
          <strong>Semaine {semaine}</strong>
          <span>{libelleSemaine(lundi)}</span>
        </div>
        <button className="semaine-fleche" onClick={() => allerA(ajouterJours(lundi, 7))} aria-label="Semaine suivante">›</button>
      </nav>
      {!cetteSemaine && (
        <button className="lien retour-semaine" onClick={() => allerA(lundiDe(new Date()))}>
          Revenir à cette semaine
        </button>
      )}

      {!feuille || chantiers === null ? (
        erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" aria-label="Chargement" />
      ) : (
        <>
          <div className="etat-ligne">
            <span className={`badge badge-${feuille.etat}`}>{ETATS[feuille.etat]}</span>
            {modifiable && <IndicateurEnregistrement etat={enregistrement} />}
          </div>

          {modifiable && precedente && chantiers.length > 0 && (
            <button className="bouton-reprise" onClick={reprendreSemainePrecedente}>
              ↺ Reprendre la semaine précédente
            </button>
          )}
          {reprise && <p className="info info-reprise" role="status">{reprise}</p>}

          {feuille.etat === 'a_corriger' && (
            <div className="info">
              <strong>Votre responsable vous demande des modifications.</strong>
              {feuille.messageCorrection && <p className="message-correction">« {feuille.messageCorrection} »</p>}
              Corrigez puis renvoyez la feuille.
            </div>
          )}
          {feuille.etat === 'envoyee' && (
            <p className="info">Feuille envoyée : elle est en attente de validation par votre responsable.</p>
          )}
          {feuille.etat === 'validee' && (
            <div className="info info-validee">
              <span>Feuille validée par votre responsable.</span>
              <BoutonPDF feuille={feuille} />
            </div>
          )}

          {corr?.auMoinsUne && (
            <p className="legende-corrige">
              <span className="pastille-corrige">En vert</span> ce que votre responsable a corrigé.
            </p>
          )}

          {modifiable && chantiers.length === 0 && (
            <p className="erreur">
              Aucun chantier ne vous est encore assigné : vous ne pouvez pas saisir d'heures.
              Contactez votre responsable.
            </p>
          )}

          <div className="jours">
            {feuille.jours.map((jour, i) => (
              <Jour
                key={`${id}-${i}`}
                nom={JOURS[i]}
                date={jourCourt(dates[i])}
                jour={jour}
                veille={i > 0 ? feuille.jours[i - 1] : null}
                chantiers={chantiers}
                modifiable={modifiable && chantiers.length > 0}
                ouvertParDefaut={dateISO(dates[i]) === aujourdhui || (!cetteSemaine && i === 0)}
                onChange={majJour(i)}
                corrections={corr?.jours[i]}
              />
            ))}
          </div>

          <Recapitulatif feuille={feuille} />

          <label className="champ remarques">
            <span className="champ-label">Remarques particulières</span>
            <textarea rows={3} value={feuille.remarques} disabled={!modifiable}
              className={corr?.remarques ? 'corrige' : ''}
              onChange={(e) => { const v = e.target.value; modifier((f) => ({ ...f, remarques: v })); }} />
          </label>

          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          {problemesEnvoi.length > 0 && (
            <div className="erreur" role="alert">
              <strong>Impossible d'envoyer la feuille :</strong>
              <ul>{problemesEnvoi.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}

          {modifiable && (
            <div className="barre-envoi">
              <div>
                <span className="barre-envoi-label">Total semaine</span>
                <strong>{totalSemaine(feuille)}</strong>
              </div>
              <button className="bouton" onClick={envoyer} disabled={envoi || chantiers.length === 0}>
                {envoi ? 'Envoi…' : feuille.etat === 'a_corriger' ? 'Renvoyer' : 'Envoyer la feuille'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Téléchargement (pour impression) de la feuille validée.
export function BoutonPDF({ feuille, petit }) {
  const [etat, setEtat] = useState('');
  async function telecharger() {
    setEtat('creation');
    try {
      const { telechargerPDF, nomFichier } = await import('../pdf.js');
      await telechargerPDF([feuille], nomFichier(feuille));
      setEtat('');
    } catch {
      setEtat('erreur');
    }
  }
  return (
    <>
      <button className={petit ? 'bouton-secondaire bouton-pdf-petit' : 'bouton-secondaire'} onClick={telecharger}
        disabled={etat === 'creation'}>
        {etat === 'creation' ? 'Création…' : petit ? 'PDF' : 'Télécharger / imprimer (PDF)'}
      </button>
      {etat === 'erreur' && <span className="erreur-texte">Le PDF n’a pas pu être créé.</span>}
    </>
  );
}

function IndicateurEnregistrement({ etat }) {
  const textes = { a_enregistrer: 'Modifications en cours…', enregistrement: 'Enregistrement…', ok: 'Enregistré' };
  return <span className="enregistrement" aria-live="polite">{textes[etat] || ''}</span>;
}

function Recapitulatif({ feuille }) {
  const { chantiers, accessoires, absences, trajet } = totaux(feuille);
  if (!chantiers.length && !Object.keys(accessoires).length && !Object.keys(absences).length && !trajet) return null;
  return (
    <section className="carte recap" aria-label="Récapitulatif de la semaine">
      <h2>Récapitulatif</h2>
      <dl>
        {chantiers.map(([nom, q]) => (
          <div key={nom}><dt>{nom}</dt><dd>{afficherQuantite(q)}</dd></div>
        ))}
        <div className="recap-total"><dt>Total</dt><dd>{totalSemaine(feuille)}</dd></div>
        {Object.entries(absences).map(([type, t]) => (
          <div key={type} className="recap-absence">
            <dt>{ABSENCE[type].nom} <small>(hors total)</small></dt>
            <dd>{ABSENCE[type].heures ? afficherQuantite(t.q) || '0 h' : `${t.jours} jour${t.jours > 1 ? 's' : ''}`}</dd>
          </div>
        ))}
        {trajet > 0 && (
          <div className="recap-absence"><dt>Temps de trajet <small>(hors total)</small></dt><dd>{afficherHeures(trajet)} h</dd></div>
        )}
        {ACCESSOIRES.filter((a) => accessoires[a.cle]).map((a) => (
          <div key={a.cle}><dt>{a.nom}</dt><dd>{accessoires[a.cle]}</dd></div>
        ))}
      </dl>
    </section>
  );
}
