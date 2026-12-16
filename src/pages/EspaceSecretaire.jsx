import { useState } from 'react';
import Recherche, { filtresParDefaut } from './directeur/Recherche.jsx';
import FeuilleDirecteur from './directeur/FeuilleDirecteur.jsx';

// Espace secrétariat : retrouver n'importe quelle feuille avec les filtres,
// la consulter, corriger les heures si besoin et la télécharger en PDF.
export default function EspaceSecretaire({ profil }) {
  const [filtres, setFiltres] = useState(filtresParDefaut);
  const [feuilleOuverte, setFeuilleOuverte] = useState(null);
  if (feuilleOuverte) {
    return <FeuilleDirecteur id={feuilleOuverte} profil={profil} onRetour={() => setFeuilleOuverte(null)} />;
  }
  return <Recherche filtres={filtres} setFiltres={setFiltres} onOuvrir={setFeuilleOuverte} />;
}
