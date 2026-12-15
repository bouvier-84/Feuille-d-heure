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
