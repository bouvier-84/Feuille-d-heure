import { ajouterJours, dateISO, semaineISO } from './semaines.js';

// Une feuille d'heure = une semaine d'un ouvrier.
// Identifiant du document : « <uid>_<année>-S<semaine> », ex. abc123_2026-S47.
export function idFeuille(uid, lundi) {
  const { annee, semaine } = semaineISO(lundi);
  return `${uid}_${annee}-S${String(semaine).padStart(2, '0')}`;
}

// À l'écran, les heures sont gardées telles que tapées (« saisie », ex. « 8,75 ») ;
// en base, elles sont enregistrées en nombre (« heures », ex. 8.75).
export const ligneVide = () => ({ chantierId: '', chantierNom: '', saisie: '', phases: {} });
export const heuresLigne = (l) => (l.saisie !== undefined ? lireHeures(l.saisie) : l.heures ?? null);
export const jourVide = () => ({ lignes: [ligneVide()], accessoires: [] });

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

export const heuresJour = (jour) =>
  jour.lignes.reduce((s, l) => {
    const h = heuresLigne(l);
    return s + (Number.isFinite(h) ? h : 0);
  }, 0);

export const heuresSemaine = (feuille) => feuille.jours.reduce((s, j) => s + heuresJour(j), 0);

export function jourRempli(jour) {
  return jour.accessoires.length > 0 ||
    jour.lignes.some((l) => l.chantierId || heuresLigne(l) != null || Object.keys(l.phases).length);
}

// Totaux par chantier (heures) et par accessoire (nombre de jours cochés).
export function totaux(feuille) {
  const chantiers = new Map();
  const accessoires = {};
  feuille.jours.forEach((jour) => {
    jour.lignes.forEach((l) => {
      const h = heuresLigne(l);
      if (!l.chantierId || !Number.isFinite(h)) return;
      chantiers.set(l.chantierNom, (chantiers.get(l.chantierNom) || 0) + h);
    });
    jour.accessoires.forEach((a) => { accessoires[a] = (accessoires[a] || 0) + 1; });
  });
  return { chantiers: [...chantiers.entries()], accessoires };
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
      else if (l.chantierId && !h) liste.push(`${nomJour} : indiquez les heures.`);
    });
    if (heuresJour(jour) > 24) liste.push(`${nomJour} : plus de 24 heures dans la journée.`);
  });
  if (!liste.length && heuresSemaine(feuille) === 0) liste.push('Aucune heure saisie cette semaine.');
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
          heures: Number.isFinite(h) ? h : null,
          phases: l.phases,
        };
      }),
    accessoires: jour.accessoires,
  }));
}

// Version affichée : chaque jour a au moins une ligne à remplir.
export function joursPourAfficher(jours) {
  return jours.map((jour) => ({
    lignes: jour.lignes?.length
      ? jour.lignes.map((l) => ({
          chantierId: l.chantierId || '',
          chantierNom: l.chantierNom || '',
          saisie: afficherHeures(l.heures),
          phases: l.phases || {},
        }))
      : [ligneVide()],
    accessoires: jour.accessoires || [],
  }));
}

export const datesSemaine = (lundi) => Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));

// Tableau de la semaine au format du relevé Excel : une ligne par chantier
// (heures par jour, phases cochées avec leurs précisions), puis les accessoires.
export function tableauSemaine(feuille) {
  const lignes = new Map();
  feuille.jours.forEach((jour, i) => {
    jour.lignes.forEach((l) => {
      const h = heuresLigne(l);
      if (!l.chantierId && !Number.isFinite(h)) return;
      const cle = l.chantierId || '?';
      if (!lignes.has(cle)) {
        lignes.set(cle, { chantier: l.chantierNom || '(chantier non choisi)', heures: Array(7).fill(0), phases: new Map() });
      }
      const ligne = lignes.get(cle);
      if (Number.isFinite(h)) ligne.heures[i] += h;
      Object.entries(l.phases || {}).forEach(([code, texte]) => {
        if (!ligne.phases.has(code)) ligne.phases.set(code, new Set());
        if (texte?.trim()) ligne.phases.get(code).add(texte.trim());
      });
    });
  });
  const chantiers = [...lignes.values()].map((l) => ({
    chantier: l.chantier,
    heures: l.heures,
    total: l.heures.reduce((a, b) => a + b, 0),
    phases: [...l.phases.entries()]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([code, textes]) => ({ code, textes: [...textes] })),
  }));
  const totauxJours = Array.from({ length: 7 }, (_, i) => chantiers.reduce((s, c) => s + c.heures[i], 0));
  const accessoires = {};
  feuille.jours.forEach((jour, i) => (jour.accessoires || []).forEach((a) => {
    if (!accessoires[a]) accessoires[a] = Array(7).fill(0);
    accessoires[a][i] = 1;
  }));
  return {
    chantiers,
    totauxJours,
    total: totauxJours.reduce((a, b) => a + b, 0),
    accessoires,
  };
}

// Corrections du directeur, pour les montrer en vert à l'ouvrier.
// Une valeur est « corrigée » si le directeur l'a changée par rapport à ce que
// l'ouvrier avait envoyé (versionOuvrier) et qu'elle n'a pas été retouchée depuis.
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
        heures: lc.heures !== (lo?.heures ?? null) && heuresLigne(a) === lc.heures,
        phases,
      };
    });
    const accessoires = {};
    (c.accessoires || []).forEach((cle) => {
      if (!(o.accessoires || []).includes(cle) && actuel.accessoires.includes(cle)) accessoires[cle] = true;
    });
    // Ce que le directeur a retiré (et qui n'a pas été remis depuis).
    const retraits = [];
    o.lignes.forEach((lo, k) => {
      const lc = c.lignes[k];
      if (!lc) {
        if (!actuel.lignes[k]?.chantierId) retraits.push(`${lo.chantierNom} (${afficherHeures(lo.heures)} h)`);
        return;
      }
      Object.keys(lo.phases || {}).forEach((code) => {
        if (!(code in (lc.phases || {})) && !(code in (actuel.lignes[k]?.phases || {}))) retraits.push(`phase ${code}`);
      });
    });
    (o.accessoires || []).forEach((cle) => {
      if (!(c.accessoires || []).includes(cle) && !actuel.accessoires.includes(cle)) retraits.push(NOMS_ACC[cle] || cle);
    });
    const modifie = retraits.length > 0 || Object.keys(accessoires).length > 0 ||
      lignes.some((l) => l && (l.chantier || l.heures || Object.keys(l.phases).length));
    return { lignes, accessoires, retraits, modifie };
  });

  return {
    jours,
    remarques: cor.remarques !== ouv.remarques && feuille.remarques === cor.remarques,
    auMoinsUne: jours.some((j) => j.modifie) || (cor.remarques !== ouv.remarques && feuille.remarques === cor.remarques),
  };
}
