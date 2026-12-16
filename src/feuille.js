import { ABSENCE, ABSENCES } from './constantes.js';
import { ajouterJours, dateISO, semaineISO } from './semaines.js';

// Une feuille d'heure = une semaine d'un compagnon.
// Identifiant du document : « <uid>_<année>-S<semaine> », ex. abc123_2026-S47.
export function idFeuille(uid, lundi) {
  const { annee, semaine } = semaineISO(lundi);
  return `${uid}_${annee}-S${String(semaine).padStart(2, '0')}`;
}

// À l'écran, les heures sont gardées telles que tapées (« saisie », ex. « 8,75 ») ;
// en base, elles sont enregistrées en nombre (« heures », ex. 8.75).
// « duree » : 'h' (en heures), 'j' (journée) ou 'dj' (demi-journée).
export const ligneVide = () => ({ chantierId: '', chantierNom: '', duree: 'h', saisie: '', phases: {} });
const enHeures = (x) => (x.duree || 'h') === 'h';
export const heuresLigne = (l) =>
  (!enHeures(l) ? null : l.saisie !== undefined ? lireHeures(l.saisie) : l.heures ?? null);
export const jourVide = () => ({ lignes: [ligneVide()], accessoires: [], absence: null, trajetSaisie: '' });

// Absence ou formation du jour : { type, duree, saisie (écran) / heures (base), precision }.
export const absenceVide = (type) => ({ type, duree: 'h', saisie: '', precision: '' });
export const heuresAbsence = (a) =>
  (!a || !ABSENCE[a.type]?.heures || !enHeures(a) ? null
    : a.saisie !== undefined ? lireHeures(a.saisie) : a.heures ?? null);
const fini = (n) => (Number.isFinite(n) ? n : 0);

// Heures d'absence du jour qui n'entrent pas dans le total (congé, maladie…).
export const heuresHorsTotal = (jour) =>
  (jour.absence && !ABSENCE[jour.absence.type]?.compte ? fini(heuresAbsence(jour.absence)) : 0);

// Temps de trajet du jour, en heures (hors total).
export const heuresTrajet = (jour) =>
  (jour.trajetSaisie !== undefined ? lireHeures(jour.trajetSaisie) : jour.trajet ?? null);

// Une durée = des heures et/ou des jours : { h, j }.
export const ZERO = { h: 0, j: 0 };
export const ajouter = (a, b) => ({ h: a.h + b.h, j: a.j + b.j });
const enJours = (x) => ((x.duree || 'h') === 'j' ? 1 : x.duree === 'dj' ? 0.5 : 0);
export const quantiteLigne = (l) => ({ h: fini(heuresLigne(l)), j: enJours(l) });
export const quantiteAbsence = (a) =>
  (!a || !ABSENCE[a.type]?.heures ? ZERO : { h: fini(heuresAbsence(a)), j: enJours(a) });
export const estVide = (q) => !q.h && !q.j;
export function afficherJours(j) {
  if (!j) return '';
  return j === 0.5 ? '½ j' : `${afficherHeures(j)} j`;
}
// « 8,75 h », « 1 j », « ½ j », « 16 h + 1,5 j » ; vide si rien.
export function afficherQuantite(q) {
  return [q.h ? `${afficherHeures(q.h)} h` : '', afficherJours(q.j)].filter(Boolean).join(' + ');
}

export function nouvelleFeuille(profil, lundi) {
  const { annee, semaine } = semaineISO(lundi);
  return {
    ouvrierId: profil.id,
    prenom: profil.prenom,
    nom: profil.nom,
    statut: profil.statut,
    agence: profil.agence ?? null,
    annee,
    semaine,
    lundi: dateISO(lundi),
    etat: 'brouillon',
    jours: Array.from({ length: 7 }, jourVide),
    remarques: '',
    messageCorrection: '',
  };
}

// « 8,75 », « 8.5 » ou « 8 » → nombre ; vide → null ; invalide → NaN.
export function lireHeures(texte) {
  const t = String(texte ?? '').trim().replace(',', '.');
  if (t === '') return null;
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return NaN;
  return Number(t);
}

export function afficherHeures(n) {
  if (n == null || Number.isNaN(n)) return '';
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

// Durée comptée du jour : chantiers + formation.
export function quantiteJour(jour) {
  let q = jour.lignes.filter((l) => l.chantierId).reduce((t, l) => ajouter(t, quantiteLigne(l)), ZERO);
  if (jour.absence && ABSENCE[jour.absence.type]?.compte) q = ajouter(q, quantiteAbsence(jour.absence));
  return q;
}
export const quantiteSemaine = (feuille) => feuille.jours.reduce((t, j) => ajouter(t, quantiteJour(j)), ZERO);
// Heures seulement (les journées ne sont pas converties).
export const heuresJour = (jour) => quantiteJour(jour).h;
export const heuresSemaine = (feuille) => quantiteSemaine(feuille).h;
// Pour l'affichage : « 39 h », « 32 h + 1 j », « 0 h ».
export const totalSemaine = (feuille) => afficherQuantite(quantiteSemaine(feuille)) || '0 h';

export function jourRempli(jour) {
  return jour.accessoires.length > 0 || !!jour.absence || heuresTrajet(jour) != null ||
    jour.lignes.some((l) => l.chantierId || heuresLigne(l) != null || Object.keys(l.phases).length);
}

// Totaux par chantier (formation comprise), par accessoire (nombre de jours
// cochés), par absence (durée, ou nombre de jours pour un férié) et trajet (heures).
export function totaux(feuille) {
  const chantiers = new Map();
  const accessoires = {};
  const absences = {};
  let trajet = 0;
  const ajouterA = (nom, q) => chantiers.set(nom, ajouter(chantiers.get(nom) || ZERO, q));
  feuille.jours.forEach((jour) => {
    jour.lignes.forEach((l) => {
      const q = quantiteLigne(l);
      if (!l.chantierId || estVide(q)) return;
      ajouterA(l.chantierNom, q);
    });
    jour.accessoires.forEach((a) => { accessoires[a] = (accessoires[a] || 0) + 1; });
    trajet += fini(heuresTrajet(jour));
    const a = jour.absence;
    if (a && ABSENCE[a.type]) {
      const def = ABSENCE[a.type];
      if (def.compte) {
        ajouterA(def.nom, quantiteAbsence(a));
      } else {
        const t = absences[a.type] || { jours: 0, q: ZERO };
        absences[a.type] = { jours: t.jours + 1, q: ajouter(t.q, quantiteAbsence(a)) };
      }
    }
  });
  return { chantiers: [...chantiers.entries()], accessoires, absences, trajet };
}

// Problèmes qui empêchent d'envoyer la feuille (liste de messages).
export function problemes(feuille, nomsJours) {
  const liste = [];
  feuille.jours.forEach((jour, i) => {
    const nomJour = nomsJours[i];
    jour.lignes.forEach((l) => {
      const h = heuresLigne(l);
      if (Number.isNaN(h)) liste.push(`${nomJour} : nombre d'heures invalide (ex. 8 ou 8,75).`);
      else if (h != null && !l.chantierId) liste.push(`${nomJour} : choisissez le chantier.`);
      else if (!enHeures(l) && !l.chantierId) liste.push(`${nomJour} : choisissez le chantier.`);
      else if (l.chantierId && enHeures(l) && !h) liste.push(`${nomJour} : indiquez les heures.`);
    });
    const a = jour.absence;
    if (a && ABSENCE[a.type]?.heures && enHeures(a)) {
      const h = heuresAbsence(a);
      if (Number.isNaN(h)) liste.push(`${nomJour} : nombre d'heures invalide pour « ${ABSENCE[a.type].nom} ».`);
      else if (!h) liste.push(`${nomJour} : indiquez les heures pour « ${ABSENCE[a.type].nom} ».`);
    }
    if (Number.isNaN(heuresTrajet(jour))) liste.push(`${nomJour} : temps de trajet invalide (ex. 1 ou 1,5).`);
    if (heuresJour(jour) + heuresHorsTotal(jour) + fini(heuresTrajet(jour)) > 24) {
      liste.push(`${nomJour} : plus de 24 heures dans la journée.`);
    }
    if (quantiteJour(jour).j + quantiteAbsence(jour.absence).j * (ABSENCE[jour.absence?.type]?.compte ? 0 : 1) > 1) {
      liste.push(`${nomJour} : plus d'une journée déclarée.`);
    }
  });
  if (!liste.length && estVide(quantiteSemaine(feuille)) && !feuille.jours.some((j) => j.absence)) {
    liste.push('Aucune heure saisie cette semaine.');
  }
  return liste;
}

// Version enregistrée en base : on retire les lignes vides.
export function joursPourEnregistrer(jours) {
  return jours.map((jour) => ({
    lignes: jour.lignes
      .filter((l) => l.chantierId || heuresLigne(l) != null || Object.keys(l.phases).length)
      .map((l) => {
        const h = heuresLigne(l);
        return {
          chantierId: l.chantierId,
          chantierNom: l.chantierNom,
          duree: l.duree || 'h',
          heures: Number.isFinite(h) ? h : null,
          phases: l.phases,
        };
      }),
    accessoires: jour.accessoires,
    absence: jour.absence?.type ? {
      type: jour.absence.type,
      duree: ABSENCE[jour.absence.type]?.heures ? jour.absence.duree || 'h' : 'h',
      heures: Number.isFinite(heuresAbsence(jour.absence)) ? heuresAbsence(jour.absence) : null,
      precision: ABSENCE[jour.absence.type]?.precision ? (jour.absence.precision || '').trim() : '',
    } : null,
    trajet: Number.isFinite(heuresTrajet(jour)) ? heuresTrajet(jour) : null,
  }));
}

// Version affichée : chaque jour a au moins une ligne à remplir.
export function joursPourAfficher(jours) {
  return jours.map((jour) => ({
    lignes: jour.lignes?.length
      ? jour.lignes.map((l) => ({
          chantierId: l.chantierId || '',
          chantierNom: l.chantierNom || '',
          duree: l.duree || 'h',
          saisie: afficherHeures(l.heures),
          phases: l.phases || {},
        }))
      : [ligneVide()],
    accessoires: jour.accessoires || [],
    absence: jour.absence?.type
      ? {
          type: jour.absence.type,
          duree: jour.absence.duree || 'h',
          saisie: afficherHeures(jour.absence.heures),
          precision: jour.absence.precision || '',
        }
      : null,
    trajetSaisie: afficherHeures(jour.trajet),
  }));
}

export const datesSemaine = (lundi) => Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));

// Tableau de la semaine au format du relevé Excel : une ligne par chantier
// (durée par jour, phases cochées avec leurs précisions), puis le hors total
// (absences, trajet) et les accessoires. Les durées sont des { h, j }.
export function tableauSemaine(feuille) {
  const lignes = new Map();
  const semaineVide = () => Array.from({ length: 7 }, () => ZERO);
  feuille.jours.forEach((jour, i) => {
    jour.lignes.forEach((l) => {
      const q = quantiteLigne(l);
      if (!l.chantierId && estVide(q)) return;
      const cle = l.chantierId || '?';
      if (!lignes.has(cle)) {
        lignes.set(cle, { chantier: l.chantierNom || '(chantier non choisi)', valeurs: semaineVide(), phases: new Map() });
      }
      const ligne = lignes.get(cle);
      ligne.valeurs[i] = ajouter(ligne.valeurs[i], q);
      Object.entries(l.phases || {}).forEach(([code, texte]) => {
        if (!ligne.phases.has(code)) ligne.phases.set(code, new Set());
        if (texte?.trim()) ligne.phases.get(code).add(texte.trim());
      });
    });
  });
  // Formation : une ligne comptée dans le total, avec ses précisions.
  const absences = {};
  feuille.jours.forEach((jour, i) => {
    const a = jour.absence;
    const def = a && ABSENCE[a.type];
    if (!def) return;
    const q = quantiteAbsence(a);
    if (def.compte) {
      if (!lignes.has(`absence:${a.type}`)) {
        lignes.set(`absence:${a.type}`, { chantier: def.nom, valeurs: semaineVide(), phases: new Map(), precisions: new Set() });
      }
      const ligne = lignes.get(`absence:${a.type}`);
      ligne.valeurs[i] = ajouter(ligne.valeurs[i], q);
      if (a.precision?.trim()) ligne.precisions.add(a.precision.trim());
    } else {
      if (!absences[a.type]) absences[a.type] = Array(7).fill(null);
      absences[a.type][i] = def.heures ? q : true; // true = jour férié
    }
  });
  const somme = (valeurs) => valeurs.reduce(ajouter, ZERO);
  const chantiers = [...lignes.values()].map((l) => ({
    chantier: l.chantier,
    valeurs: l.valeurs,
    total: somme(l.valeurs),
    phases: [...l.phases.entries()]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([code, textes]) => ({ code, textes: [...textes] })),
    precisions: [...(l.precisions || [])],
  }));
  const totauxJours = Array.from({ length: 7 }, (_, i) => chantiers.reduce((t, c) => ajouter(t, c.valeurs[i]), ZERO));
  const accessoires = {};
  feuille.jours.forEach((jour, i) => (jour.accessoires || []).forEach((a) => {
    if (!accessoires[a]) accessoires[a] = Array(7).fill(0);
    accessoires[a][i] = 1;
  }));
  const trajet = feuille.jours.map((j) => fini(heuresTrajet(j)));
  return {
    chantiers,
    totauxJours,
    total: somme(totauxJours),
    accessoires,
    // Absences hors total, dans l'ordre de la liste : valeurs par jour
    // (durée, ou true pour un férié) et total (durée, ou nombre de jours).
    absences: ABSENCES.filter((d) => absences[d.cle]).map((d) => ({
      cle: d.cle,
      nom: d.nom,
      jours: absences[d.cle],
      total: d.heures
        ? absences[d.cle].reduce((t, v) => (v && v !== true ? ajouter(t, v) : t), ZERO)
        : absences[d.cle].filter(Boolean).length,
      enJours: !d.heures,
    })),
    trajet: trajet.some(Boolean) ? { jours: trajet, total: trajet.reduce((a, b) => a + b, 0) } : null,
  };
}

// Texte d'une case du tableau : durée, nom du férié, ou vide.
export const texteCase = (v, nomFerie) =>
  (v === true ? nomFerie : v && typeof v === 'object' ? afficherQuantite(v) : v ? afficherHeures(v) : '');

// Corrections du directeur, pour les montrer en vert au compagnon.
// Une valeur est « corrigée » si le directeur l'a changée par rapport à ce que
// le compagnon avait envoyé (versionOuvrier) et qu'elle n'a pas été retouchée depuis.
export function corrections(feuille) {
  const ouv = feuille.versionOuvrier;
  const cor = feuille.versionCorrigee;
  if (!ouv || !cor) return null;
  const NOMS_ACC = { repas: 'Repas', gdHP: 'Grand Déplacement HP', gdParis: 'Gd Paris', gdAutres: 'Gd Autres z4 VP 4' };

  const jours = feuille.jours.map((actuel, i) => {
    const o = ouv.jours?.[i] || { lignes: [], accessoires: [] };
    const c = cor.jours?.[i] || { lignes: [], accessoires: [] };
    const lignes = actuel.lignes.map((a, k) => {
      const lc = c.lignes[k];
      const lo = o.lignes[k];
      if (!lc) return null;
      const phases = {};
      Object.keys(lc.phases || {}).forEach((code) => {
        if (lo?.phases?.[code] !== lc.phases[code] && a.phases?.[code] === lc.phases[code]) phases[code] = true;
      });
      return {
        chantier: lc.chantierId !== lo?.chantierId && a.chantierId === lc.chantierId,
        heures: (lc.heures !== (lo?.heures ?? null) || (lc.duree || 'h') !== (lo?.duree || 'h'))
          && heuresLigne(a) === lc.heures && (a.duree || 'h') === (lc.duree || 'h'),
        phases,
      };
    });
    const memeAbsence = (x, y) => (x?.type || null) === (y?.type || null) &&
      (x?.heures ?? null) === (y?.heures ?? null) && (x?.precision || '') === (y?.precision || '') &&
      (x?.duree || 'h') === (y?.duree || 'h');
    const absenceActuelle = actuel.absence?.type
      ? {
          type: actuel.absence.type, duree: actuel.absence.duree || 'h',
          heures: heuresAbsence(actuel.absence), precision: actuel.absence.precision || '',
        }
      : null;
    const trajetActuel = Number.isFinite(heuresTrajet(actuel)) ? heuresTrajet(actuel) : null;
    const trajet = (c.trajet ?? null) !== (o.trajet ?? null) && trajetActuel === (c.trajet ?? null);
    const absence = !!c.absence && !memeAbsence(o.absence, c.absence) && memeAbsence(absenceActuelle, c.absence);
    const accessoires = {};
    (c.accessoires || []).forEach((cle) => {
      if (!(o.accessoires || []).includes(cle) && actuel.accessoires.includes(cle)) accessoires[cle] = true;
    });
    // Ce que le directeur a retiré (et qui n'a pas été remis depuis).
    const retraits = [];
    o.lignes.forEach((lo, k) => {
      const lc = c.lignes[k];
      if (!lc) {
        if (!actuel.lignes[k]?.chantierId) retraits.push(`${lo.chantierNom} (${afficherQuantite(quantiteLigne(lo))})`);
        return;
      }
      Object.keys(lo.phases || {}).forEach((code) => {
        if (!(code in (lc.phases || {})) && !(code in (actuel.lignes[k]?.phases || {}))) retraits.push(`phase ${code}`);
      });
    });
    (o.accessoires || []).forEach((cle) => {
      if (!(c.accessoires || []).includes(cle) && !actuel.accessoires.includes(cle)) retraits.push(NOMS_ACC[cle] || cle);
    });
    if (o.absence && !c.absence && !actuel.absence) retraits.push(ABSENCE[o.absence.type]?.nom || o.absence.type);
    const modifie = retraits.length > 0 || Object.keys(accessoires).length > 0 || absence || trajet ||
      lignes.some((l) => l && (l.chantier || l.heures || Object.keys(l.phases).length));
    return { lignes, accessoires, absence, trajet, retraits, modifie };
  });

  return {
    jours,
    remarques: cor.remarques !== ouv.remarques && feuille.remarques === cor.remarques,
    auMoinsUne: jours.some((j) => j.modifie) || (cor.remarques !== ouv.remarques && feuille.remarques === cor.remarques),
  };
}
