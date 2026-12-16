import { useState } from 'react';
import Recherche, { filtresParDefaut } from './directeur/Recherche.jsx';
import FeuilleDirecteur from './directeur/FeuilleDirecteur.jsx';
import Conges, { filtresCongesParDefaut } from './directeur/Conges.jsx';

const ONGLETS = [
  { cle: 'feuilles', nom: "Feuilles d'heures" },
  { cle: 'conges', nom: 'Congés' },
];

// Espace secrétariat : retrouver n'importe quelle feuille avec les filtres,
// la consulter, corriger les heures si besoin et la télécharger en PDF ;
// consulter et télécharger les demandes de congé (sans y répondre).
export default function EspaceSecretaire({ profil }) {
  const [onglet, setOnglet] = useState('feuilles');
  const [filtres, setFiltres] = useState(filtresParDefaut);
  const [filtresConges, setFiltresConges] = useState(() => filtresCongesParDefaut());
  const [feuilleOuverte, setFeuilleOuverte] = useState(null);
  if (feuilleOuverte) {
    return <FeuilleDirecteur id={feuilleOuverte} profil={profil} onRetour={() => setFeuilleOuverte(null)} />;
  }
  return (
    <div>
      <nav className="onglets-app" role="tablist">
        {ONGLETS.map((o) => (
          <button key={o.cle} role="tab" aria-selected={onglet === o.cle}
            className={onglet === o.cle ? 'actif' : ''} onClick={() => setOnglet(o.cle)}>
            {o.nom}
          </button>
        ))}
      </nav>
      {onglet === 'feuilles' && <Recherche filtres={filtres} setFiltres={setFiltres} onOuvrir={setFeuilleOuverte} />}
      {onglet === 'conges' && <Conges profil={profil} filtres={filtresConges} setFiltres={setFiltresConges} />}
    </div>
  );
}
