export const STATUTS = {
  salarie: 'Salarié',
  interimaire: 'Intérimaire',
};

// Agences d'intérim reprises du modèle Excel. Le nom de l'agence figure
// dans l'en-tête de la feuille d'heure des intérimaires.
export const AGENCES = ['e-keep', 'RECRUTOP', 'MARS INTERIM', 'SIM PARIS', 'PASSEREL'];

// Phases reprises du modèle Excel.
export const PHASES = [
  { code: '26', nom: 'Installation' },
  { code: '27', nom: 'Restauration' },
  { code: '28', nom: 'Biocide' },
  { code: '29', nom: 'Consolidation' },
  { code: '30', nom: 'Patine' },
  { code: '31', nom: 'Dégagement' },
  { code: '32', nom: 'Laser' },
  { code: '33', nom: 'Collage' },
  { code: '34', nom: 'Sculpture' },
  { code: '35', nom: 'Ragréage' },
  { code: '36', nom: 'Taille' },
  { code: '37', nom: 'Pose/Dépose' },
  { code: '38', nom: 'Moulage' },
  { code: '40', nom: 'Staff Pose' },
  { code: '41', nom: 'Gypserie' },
  { code: '48', nom: 'Réunion' },
  { code: '57', nom: 'Autre tâche' },
  { code: '62', nom: 'Modelage' },
  { code: '66', nom: 'Dossier' },
];
export const NOM_PHASE = Object.fromEntries(PHASES.map((p) => [p.code, p.nom]));

// Accessoires (indemnités) cochés jour par jour.
export const ACCESSOIRES = [
  { cle: 'repas', nom: 'Repas' },
  { cle: 'gdHP', nom: 'Grand Déplacement HP' },
  { cle: 'gdParis', nom: 'Gd Paris' },
  { cle: 'gdAutres', nom: 'Gd Autres z4 VP 4' },
];

export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

// États d'une feuille d'heure.
export const ETATS = {
  brouillon: 'Brouillon',
  envoyee: 'Envoyée',
  a_corriger: 'À corriger',
  validee: 'Validée',
};

// Absences et formation, une au plus par jour.
// heures : le compagnon indique une durée (heures, journée ou demi-journée) ;
// compte : elle entre dans le total de la semaine (seule la formation, assimilée à du travail).
export const ABSENCES = [
  { cle: 'ferie', nom: 'Férié', heures: false, compte: false },
  { cle: 'conge', nom: 'Congé payé', heures: true, compte: false },
  { cle: 'rtt', nom: 'RTT', heures: true, compte: false },
  { cle: 'sansSolde', nom: 'Congé sans solde', heures: true, compte: false },
  { cle: 'maladie', nom: 'Maladie', heures: true, compte: false },
  { cle: 'recup', nom: "Récupération d'heures sup", heures: true, compte: false, masque: true }, // mis de côté pour l'instant
  { cle: 'formation', nom: 'École / Formation', heures: true, compte: true, precision: true },
];
export const ABSENCE = Object.fromEntries(ABSENCES.map((a) => [a.cle, a]));

// Façons de saisir une durée : en heures, une journée ou une demi-journée.
export const DUREES = [
  { cle: 'h', nom: 'En heures' },
  { cle: 'j', nom: 'Journée' },
  { cle: 'dj', nom: 'Demi-journée' },
];

// Rôles des comptes (le code d'entreprise saisi à l'inscription décide du rôle).
export const ROLES = { ouvrier: 'Compagnon', admin: 'Directeur', secretaire: 'Secrétariat' };

// Demandes de congé.
export const TYPES_DEMANDE = [
  { cle: 'conge', nom: 'Congé payé' },
  { cle: 'rtt', nom: 'RTT' },
  { cle: 'sansSolde', nom: 'Congé sans solde' },
];
export const TYPE_DEMANDE = Object.fromEntries(TYPES_DEMANDE.map((t) => [t.cle, t.nom]));
export const ETATS_DEMANDE = { en_attente: 'En attente', acceptee: 'Acceptée', refusee: 'Refusée' };
