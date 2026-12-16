import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { ABSENCE, ETATS, STATUTS } from '../../constantes.js';
import { messageErreur } from '../../erreurs.js';
import {
  afficherHeures, afficherQuantite, ajouter, heuresTrajet, quantiteAbsence, quantiteLigne, ZERO,
} from '../../feuille.js';
import { ajouterJours, dateISO, depuisISO, jourCourt, libelleSemaine, lundiDe } from '../../semaines.js';
import { telechargerPDF } from '../../pdf.js';

// Filtres par défaut : le mois en cours, tout le monde, tous les chantiers.
export function filtresParDefaut() {
  const aujourdhui = new Date();
  return {
    personne: '',
    du: dateISO(new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 1)),
    au: dateISO(aujourdhui),
    chantier: '',
    brouillons: false,
  };
}

// Ce qu'une feuille contient entre deux dates, sur un chantier (ou tous) :
// durée travaillée, absences, trajet, et noms des chantiers concernés.
function contenuPeriode(feuille, du, au, chantier) {
  const lundi = depuisISO(feuille.lundi);
  let travail = ZERO;
  let trajet = 0;
  const absences = new Map();
  const chantiers = new Set();
  feuille.jours.forEach((jour, i) => {
    const date = dateISO(ajouterJours(lundi, i));
    if (date < du || date > au) return;
    jour.lignes.forEach((l) => {
      if (!l.chantierId || (chantier && l.chantierId !== chantier)) return;
      travail = ajouter(travail, quantiteLigne(l));
      chantiers.add(l.chantierNom);
    });
    if (!chantier) {
      trajet += heuresTrajet(jour) || 0;
      const a = jour.absence;
      if (a && ABSENCE[a.type]) {
        const def = ABSENCE[a.type];
        if (def.compte) {
          travail = ajouter(travail, quantiteAbsence(a));
        } else {
          // Férié : compté en jours ; autres absences : leur durée.
          const q = def.heures ? quantiteAbsence(a) : { h: 0, j: 1 };
          absences.set(def.nom, ajouter(absences.get(def.nom) || ZERO, q));
        }
      }
    }
  });
  return { travail, trajet, absences: [...absences.entries()], chantiers: [...chantiers] };
}

export default function Recherche({ filtres, setFiltres, onOuvrir }) {
  const [personnes, setPersonnes] = useState([]);
  const [chantiers, setChantiers] = useState([]);
  const [feuilles, setFeuilles] = useState(null);
  const [erreur, setErreur] = useState('');
  const [pdf, setPdf] = useState(false);
  const { personne, du, au, chantier, brouillons } = filtres;
  const maj = (cle) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFiltres((f) => ({ ...f, [cle]: v }));
  };
  const datesValides = du && au && du <= au;

  useEffect(() => onSnapshot(collection(db, 'utilisateurs'), (s) =>
    setPersonnes(s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter((u) => !u.role || u.role === 'ouvrier')
      .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'))),
  (err) => setErreur(messageErreur(err))), []);
  useEffect(() => onSnapshot(collection(db, 'chantiers'), (s) =>
    setChantiers(s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')))), []);

  // Feuilles des semaines qui touchent la période (filtre par personne et
  // chantier fait ensuite, ce qui évite d'avoir à créer des index Firestore).
  useEffect(() => {
    if (!datesValides) return;
    let actif = true;
    setFeuilles(null);
    setErreur('');
    const q = query(collection(db, 'feuilles'),
      where('lundi', '>=', dateISO(lundiDe(depuisISO(du)))),
      where('lundi', '<=', au),
      orderBy('lundi'));
    getDocs(q)
      .then((s) => actif && setFeuilles(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((err) => actif && setErreur(messageErreur(err)));
    return () => { actif = false; };
  }, [du, au, datesValides]);

  const resultats = useMemo(() => (feuilles || [])
    .filter((f) => brouillons || f.etat !== 'brouillon')
    .filter((f) => !personne || f.ouvrierId === personne)
    .map((f) => ({ feuille: f, ...contenuPeriode(f, du, au, chantier) }))
    .filter((r) => !chantier || r.chantiers.length > 0)
    .sort((a, b) => `${a.feuille.nom} ${a.feuille.prenom}`.localeCompare(`${b.feuille.nom} ${b.feuille.prenom}`, 'fr')
      || a.feuille.lundi.localeCompare(b.feuille.lundi)),
  [feuilles, personne, du, au, chantier, brouillons]);

  const total = resultats.reduce((t, r) => ajouter(t, r.travail), ZERO);
  const trajet = resultats.reduce((t, r) => t + r.trajet, 0);

  async function pdfResultats() {
    setPdf(true);
    setErreur('');
    try {
      const nomPersonne = personnes.find((p) => p.id === personne);
      const morceaux = ['heures', nomPersonne ? `${nomPersonne.nom}_${nomPersonne.prenom}` : '', du, au]
        .filter(Boolean).join('_');
      await telechargerPDF(resultats.map((r) => r.feuille),
        `${morceaux.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-')}.pdf`);
    } catch {
      setErreur('Le PDF n’a pas pu être créé. Réessayez.');
    }
    setPdf(false);
  }

  return (
    <div>
      <div className="carte carte-large filtres">
        <h2>Rechercher des feuilles</h2>
        <div className="filtres-grille">
          <label className="champ">
            <span className="champ-label">Personne</span>
            <select value={personne} onChange={maj('personne')}>
              <option value="">Tout le monde</option>
              {personnes.map((p) => (
                <option key={p.id} value={p.id}>{p.nom} {p.prenom}{p.agence ? ` (${p.agence})` : ''}</option>
              ))}
            </select>
          </label>
          <label className="champ">
            <span className="champ-label">Chantier</span>
            <select value={chantier} onChange={maj('chantier')}>
              <option value="">Tous les chantiers</option>
              {chantiers.map((c) => (
                <option key={c.id} value={c.id}>{c.nom}{c.numero ? ` ${c.numero}` : ''}{c.actif === false ? ' (archivé)' : ''}</option>
              ))}
            </select>
          </label>
          <label className="champ">
            <span className="champ-label">Du</span>
            <input type="date" value={du} max={au || undefined} onChange={maj('du')} />
          </label>
          <label className="champ">
            <span className="champ-label">Au</span>
            <input type="date" value={au} min={du || undefined} onChange={maj('au')} />
          </label>
        </div>
        <label className="case">
          <input type="checkbox" checked={brouillons} onChange={maj('brouillons')} />
          Inclure les feuilles pas encore envoyées
        </label>
        {!datesValides && <p className="erreur">Choisissez une date de début antérieure à la date de fin.</p>}
      </div>

      {erreur && <p className="erreur">{erreur}</p>}
      {datesValides && (!feuilles ? <div className="chargement-local" /> : (
        <>
          <div className="resume-recherche" role="status">
            <span>
              <strong>{resultats.length}</strong> feuille{resultats.length > 1 ? 's' : ''}
              {resultats.length > 0 && <> · <strong>{afficherQuantite(total) || '0 h'}</strong>{chantier ? ' sur ce chantier' : ' travaillées'}</>}
              {trajet > 0 && <> · trajet {afficherHeures(trajet)} h</>}
            </span>
            {resultats.length > 0 && (
              <button className="bouton-secondaire bouton-pdf-recherche" onClick={pdfResultats} disabled={pdf}>
                {pdf ? 'Création du PDF…' : `Télécharger ${resultats.length > 1 ? `les ${resultats.length} feuilles` : 'la feuille'} en PDF`}
              </button>
            )}
          </div>
          {resultats.length === 0 && <p className="aide-texte">Aucune feuille ne correspond à ces critères.</p>}
          <ul className="liste">
            {resultats.map(({ feuille: f, travail, absences, chantiers: noms }) => (
              <li key={f.id} className="element">
                <button className="element-bouton" onClick={() => onOuvrir(f.id)}>
                  <span className="element-texte">
                    <strong>{f.prenom} {f.nom}</strong>
                    <span className="numero">
                      Semaine {f.semaine} ({libelleSemaine(depuisISO(f.lundi))} {f.annee}) · {STATUTS[f.statut]}{f.agence ? ` · ${f.agence}` : ''}
                    </span>
                    <span className="sous-texte">
                      {[noms.join(', '), ...absences.map(([nom, q]) => `${nom} ${afficherQuantite(q)}`)].filter(Boolean).join(' · ') || 'Rien sur la période'}
                    </span>
                  </span>
                  <span className="element-droite">
                    <strong>{afficherQuantite(travail) || '0 h'}</strong>
                    <span className={`badge badge-${f.etat}`}>{ETATS[f.etat]}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {resultats.length > 0 && (du > dateISO(lundiDe(depuisISO(du))) || au < dateISO(ajouterJours(lundiDe(depuisISO(au)), 6))) && (
            <p className="aide-texte">
              Les durées ne comptent que les jours du {jourCourt(depuisISO(du))} au {jourCourt(depuisISO(au))} ;
              le PDF contient les semaines entières.
            </p>
          )}
        </>
      ))}
    </div>
  );
}
