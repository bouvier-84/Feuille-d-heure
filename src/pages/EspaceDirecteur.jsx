import { useState } from 'react';
import { lundiDe } from '../semaines.js';
import ListeFeuilles from './directeur/ListeFeuilles.jsx';
import FeuilleDirecteur from './directeur/FeuilleDirecteur.jsx';
import Chantiers from './directeur/Chantiers.jsx';
import Ouvriers from './directeur/Ouvriers.jsx';
import Codes from './directeur/Codes.jsx';

const ONGLETS = [
  { cle: 'feuilles', nom: 'Feuilles' },
  { cle: 'chantiers', nom: 'Chantiers' },
  { cle: 'ouvriers', nom: 'Ouvriers' },
  { cle: 'codes', nom: 'Codes' },
];

export default function EspaceDirecteur({ profil }) {
  const [onglet, setOnglet] = useState('feuilles');
  const [feuilleOuverte, setFeuilleOuverte] = useState(null);
  // Gardés ici pour retrouver la même liste en revenant d'une feuille.
  const [vue, setVue] = useState('a_traiter');
  const [lundi, setLundi] = useState(() => lundiDe(new Date()));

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
      {onglet === 'feuilles' && (
        <ListeFeuilles vue={vue} setVue={setVue} lundi={lundi} setLundi={setLundi} onOuvrir={setFeuilleOuverte} />
      )}
      {onglet === 'chantiers' && <Chantiers />}
      {onglet === 'ouvriers' && <Ouvriers />}
      {onglet === 'codes' && <Codes />}
    </div>
  );
}
