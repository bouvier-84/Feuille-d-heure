// Génération des relevés d'heures en PDF, au format du modèle Excel.
// Tout se fait dans le navigateur : rien n'est envoyé ni stocké.
import { ACCESSOIRES, ETATS, NOM_PHASE } from './constantes.js';
import { afficherHeures, tableauSemaine } from './feuille.js';
import { ajouterJours, dateLongue, depuisISO, jourCourt, moisAnnee } from './semaines.js';

const MARGE = 12;
const LARGEUR = 297; // A4 paysage
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const TEXTE = [51, 51, 51];
const GRIS = [124, 126, 126];
const ORANGE = [249, 153, 28];
const ENTREPRISE = 'Atelier Jean-Loup Bouvier';
// Largeurs des colonnes (mm) : 273 mm utiles entre les marges.
const L_CHANTIER = 58;
const L_PHASES = 62;
const L_JOUR = 19;
const L_TOTAL = 20;

let logoEnCache = null;
async function logo() {
  if (!logoEnCache) {
    logoEnCache = fetch(`${import.meta.env.BASE_URL}logo.png`)
      .then((r) => r.blob())
      .then((b) => new Promise((ok) => {
        const lecteur = new FileReader();
        lecteur.onload = () => ok(lecteur.result);
        lecteur.readAsDataURL(b);
      }))
      .catch(() => null);
  }
  return logoEnCache;
}

const enDate = (v) => (v?.toDate ? v.toDate() : v instanceof Date ? v : null);
const h = (n) => (n ? afficherHeures(n) : '');

export function nomFichier(feuille) {
  const propre = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9-]+/g, '-');
  return `heures_${propre(feuille.nom)}_${propre(feuille.prenom)}_S${String(feuille.semaine).padStart(2, '0')}_${feuille.annee}.pdf`;
}

function dessinerFeuille(doc, autoTable, feuille, imageLogo) {
  const lundi = depuisISO(feuille.lundi);
  const dates = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
  const interimaire = feuille.statut === 'interimaire';
  const t = tableauSemaine(feuille);

  // En-tête : logo de l'atelier, ou nom de l'agence pour les intérimaires.
  doc.setTextColor(...TEXTE);
  if (interimaire) {
    doc.setFont('helvetica', 'bold').setFontSize(20);
    doc.text(feuille.agence || 'Intérim', MARGE, 20);
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
    doc.text(`Entreprise utilisatrice : ${ENTREPRISE}`, MARGE, 26);
  } else if (imageLogo) {
    doc.addImage(imageLogo, 'PNG', MARGE, 8, 57, 16);
  } else {
    doc.setFont('helvetica', 'bold').setFontSize(16);
    doc.text(ENTREPRISE, MARGE, 20);
  }
  doc.setFont('helvetica', 'normal').setFontSize(18).setTextColor(...TEXTE);
  doc.text(interimaire ? "RELEVÉ D'HEURES INTÉRIMAIRES" : "RELEVÉ D'HEURES", LARGEUR - MARGE, 18, { align: 'right' });
  doc.setDrawColor(...ORANGE).setLineWidth(0.8);
  doc.line(MARGE, 30, LARGEUR - MARGE, 30);

  // Informations : nom, mois, semaine.
  const y = 38;
  const info = (libelle, valeur, x) => {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...GRIS);
    doc.text(libelle, x, y);
    doc.setFont('helvetica', 'bold').setTextColor(...TEXTE);
    doc.text(valeur, x + doc.getTextWidth(libelle) + 1.5, y);
  };
  info('Nom :', `${feuille.nom} ${feuille.prenom}`, MARGE);
  info('Mois :', moisAnnee(ajouterJours(lundi, 3)), 105);
  info('Semaine :', String(feuille.semaine), 160);
  info('', `du ${jourCourt(dates[0])} au ${jourCourt(dates[6])}/${dates[6].getFullYear()}`, 190);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRIS);
  doc.text(`État : ${ETATS[feuille.etat] || feuille.etat}`, LARGEUR - MARGE, y, { align: 'right' });

  const styleTableau = {
    theme: 'grid',
    margin: { left: MARGE, right: MARGE },
    styles: { font: 'helvetica', fontSize: 9, textColor: TEXTE, lineColor: [200, 200, 200], lineWidth: 0.2, cellPadding: 1.8, valign: 'middle' },
    headStyles: { fillColor: [242, 242, 242], textColor: TEXTE, fontStyle: 'bold', halign: 'center', fontSize: 8 },
    footStyles: { fillColor: [255, 255, 255], textColor: TEXTE, fontStyle: 'bold' },
  };
  const colonnesJours = Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => [i + 2, { cellWidth: i === 7 ? L_TOTAL : L_JOUR, halign: 'center' }])
  );

  // Tableau des heures : une ligne par chantier.
  autoTable(doc, {
    ...styleTableau,
    startY: y + 5,
    head: [['Chantier', 'Phases', ...JOURS.map((j, i) => `${j}\n${jourCourt(dates[i])}`), 'TOTAL']],
    body: t.chantiers.length
      ? t.chantiers.map((c) => [
          c.chantier,
          [
            ...(c.precisions?.length ? [c.precisions.join(', ')] : []),
            ...c.phases.map((p) => `${p.code} - ${NOM_PHASE[p.code] || ''}${p.textes.length ? ` : ${p.textes.join(', ')}` : ''}`),
          ].join('\n'),
          ...c.heures.map(h),
          h(c.total),
        ])
      : [[{ content: 'Aucune heure saisie', colSpan: 10, styles: { halign: 'center', textColor: GRIS } }]],
    foot: [['TOTAL', '', ...t.totauxJours.map(h), afficherHeures(t.total) || '0']],
    columnStyles: {
      0: { cellWidth: L_CHANTIER, fontStyle: 'bold' }, 1: { cellWidth: L_PHASES },
      ...colonnesJours, 9: { cellWidth: L_TOTAL, halign: 'center', fontStyle: 'bold' },
    },
    footStyles: { ...styleTableau.footStyles, halign: 'center', lineWidth: { top: 0.6 } },
    didParseCell: (d) => { if (d.section === 'foot' && d.column.index === 0) d.cell.styles.halign = 'left'; },
  });

  // Absences (hors total) : seulement s'il y en a.
  if (t.absences.length) {
    autoTable(doc, {
      ...styleTableau,
      startY: doc.lastAutoTable.finalY + 6,
      head: [['Absences (hors total)', ...JOURS.map(() => 'Heures'), 'TOTAL']],
      body: t.absences.map((a) => [
        a.nom,
        ...a.jours.map((v) => (v === true ? a.nom : v ? afficherHeures(v) : '')),
        a.enJours ? `${a.total} j` : afficherHeures(a.total),
      ]),
      columnStyles: {
        0: { cellWidth: L_CHANTIER + L_PHASES },
        ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, { cellWidth: i === 7 ? L_TOTAL : L_JOUR, halign: 'center' }])),
      },
    });
  }

  // Accessoires : seulement ceux qui ont été cochés.
  const accessoires = ACCESSOIRES.filter((a) => t.accessoires[a.cle]);
  autoTable(doc, {
    ...styleTableau,
    startY: doc.lastAutoTable.finalY + 6,
    head: [['Accessoires', ...JOURS.map(() => 'Quantité'), 'TOTAL']],
    body: accessoires.length
      ? accessoires.map((a) => {
          const jours = t.accessoires[a.cle];
          return [a.nom, ...jours.map((n) => (n ? String(n) : '')), String(jours.reduce((x, z) => x + z, 0))];
        })
      : [[{ content: 'Aucun accessoire', colSpan: 9, styles: { halign: 'center', textColor: GRIS } }]],
    columnStyles: {
      0: { cellWidth: L_CHANTIER + L_PHASES },
      ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, { cellWidth: i === 7 ? L_TOTAL : L_JOUR, halign: 'center' }])),
    },
  });

  // Légende des phases utilisées et remarques.
  let yTexte = doc.lastAutoTable.finalY + 8;
  const codes = [...new Set(t.chantiers.flatMap((c) => c.phases.map((p) => p.code)))].sort((a, b) => a - b);
  if (codes.length) {
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...TEXTE);
    doc.text('PHASES :', MARGE, yTexte);
    doc.setFont('helvetica', 'normal');
    const legende = doc.splitTextToSize(codes.map((c) => `${c} - ${NOM_PHASE[c]}`).join(' ; '), LARGEUR - 2 * MARGE - 18);
    doc.text(legende, MARGE + 18, yTexte);
    yTexte += legende.length * 4.5 + 4;
  }

  doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...TEXTE);
  doc.text('Remarques particulières :', MARGE, yTexte);
  const remarques = doc.splitTextToSize(feuille.remarques?.trim() || '', LARGEUR - 2 * MARGE - 6);
  const hauteur = Math.max(16, remarques.length * 4.5 + 6);
  doc.setDrawColor(200, 200, 200).setLineWidth(0.2);
  doc.rect(MARGE, yTexte + 2, LARGEUR - 2 * MARGE, hauteur);
  doc.setFont('helvetica', 'normal');
  if (remarques.length) doc.text(remarques, MARGE + 3, yTexte + 7);

  // Pied de page.
  const pied = [];
  const envoyee = enDate(feuille.envoyeeLe);
  const validee = enDate(feuille.valideeLe);
  if (envoyee) pied.push(`Envoyée le ${dateLongue(envoyee)}`);
  if (feuille.corrigeePar) pied.push(`corrigée par ${feuille.corrigeePar}`);
  if (feuille.etat === 'validee' && feuille.validePar) pied.push(`validée par ${feuille.validePar}${validee ? ` le ${dateLongue(validee)}` : ''}`);
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS);
  doc.text(pied.join(', '), MARGE, 200);
  doc.text(`Édité le ${dateLongue(new Date())}`, LARGEUR - MARGE, 200, { align: 'right' });
}

// Télécharge une ou plusieurs feuilles (une page par feuille) dans un seul PDF.
export async function telechargerPDF(feuilles, nom) {
  const [{ jsPDF }, { autoTable }, imageLogo] = await Promise.all([
    import('jspdf'), import('jspdf-autotable'), logo(),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  feuilles.forEach((f, i) => {
    if (i > 0) doc.addPage();
    dessinerFeuille(doc, autoTable, f, imageLogo);
  });
  doc.setProperties({ title: nom.replace(/\.pdf$/, ''), creator: ENTREPRISE });
  doc.save(nom);
}
