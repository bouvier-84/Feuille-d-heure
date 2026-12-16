// Outils de calcul des semaines (numérotation ISO, semaine du lundi au dimanche).

export function lundiDe(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export function ajouterJours(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// Numéro de semaine ISO et année à laquelle elle appartient.
export function semaineISO(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const jour = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - jour); // jeudi de la semaine
  const debutAnnee = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const semaine = Math.ceil(((d - debutAnnee) / 86400000 + 1) / 7);
  return { annee: d.getUTCFullYear(), semaine };
}

export function dateISO(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const j = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${j}`;
}

export function depuisISO(texte) {
  const [a, m, j] = texte.split('-').map(Number);
  return new Date(a, m - 1, j);
}

const fmtJour = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });
const fmtLong = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtMois = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

export const jourCourt = (date) => fmtJour.format(date); // 16/11
export const dateLongue = (date) => fmtLong.format(date); // 16 nov. 2026
export const moisAnnee = (date) => fmtMois.format(date); // novembre 2026

export function libelleSemaine(lundi) {
  const dimanche = ajouterJours(lundi, 6);
  return `du ${jourCourt(lundi)} au ${jourCourt(dimanche)}`;
}

const fmtComplet = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const dateComplete = (date) => fmtComplet.format(date); // lundi 16 novembre 2026

// Dimanche de Pâques (algorithme de Meeus).
function paques(annee) {
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31), jour = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(annee, mois - 1, jour);
}

// Jours fériés en France métropolitaine, au format AAAA-MM-JJ.
export function joursFeries(annee) {
  const p = paques(annee);
  return new Set([
    `${annee}-01-01`, `${annee}-05-01`, `${annee}-05-08`, `${annee}-07-14`,
    `${annee}-08-15`, `${annee}-11-01`, `${annee}-11-11`, `${annee}-12-25`,
    dateISO(ajouterJours(p, 1)), dateISO(ajouterJours(p, 39)), dateISO(ajouterJours(p, 50)),
  ]);
}

// Jours ouvrés (lundi au vendredi, hors jours fériés) entre deux dates incluses,
// en retirant une demi-journée si l'absence commence l'après-midi ou finit à midi.
export function joursOuvres(du, au, debut = 'matin', fin = 'soir') {
  let n = 0;
  const feries = new Map();
  for (let d = new Date(du); d <= au; d = ajouterJours(d, 1)) {
    const a = d.getFullYear();
    if (!feries.has(a)) feries.set(a, joursFeries(a));
    const ouvre = d.getDay() !== 0 && d.getDay() !== 6 && !feries.get(a).has(dateISO(d));
    if (!ouvre) continue;
    let valeur = 1;
    if (dateISO(d) === dateISO(du) && debut === 'apres-midi') valeur -= 0.5;
    if (dateISO(d) === dateISO(au) && fin === 'midi') valeur -= 0.5;
    n += Math.max(valeur, 0);
  }
  return n;
}
