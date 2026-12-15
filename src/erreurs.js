// Traduit les erreurs Firebase en messages compréhensibles.
const MESSAGES = {
  'auth/invalid-email': "L'adresse e-mail n'est pas valide.",
  'auth/missing-email': 'Indiquez votre adresse e-mail.',
  'auth/missing-password': 'Indiquez votre mot de passe.',
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
  'auth/wrong-password': 'E-mail ou mot de passe incorrect.',
  'auth/user-not-found': 'E-mail ou mot de passe incorrect.',
  'auth/user-disabled': 'Ce compte a été désactivé.',
  'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse e-mail.',
  'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
  'auth/too-many-requests': 'Trop de tentatives. Réessayez dans quelques minutes.',
  'auth/network-request-failed': 'Connexion internet indisponible. Réessayez.',
  'auth/unauthorized-domain': "Ce site n'est pas encore autorisé dans Firebase (domaines autorisés).",
  'permission-denied': "Vous n'avez pas l'autorisation d'effectuer cette action.",
  unavailable: 'Connexion internet indisponible. Réessayez.',
};

export function messageErreur(err) {
  return MESSAGES[err?.code] || 'Une erreur est survenue. Réessayez.';
}
