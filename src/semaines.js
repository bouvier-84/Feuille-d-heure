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
