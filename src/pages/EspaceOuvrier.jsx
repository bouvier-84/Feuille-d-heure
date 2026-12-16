import { useState } from 'react';
import { lundiDe } from '../semaines.js';
import SaisieSemaine from './SaisieSemaine.jsx';
import MesFeuilles from './MesFeuilles.jsx';
import DemandesConge from './DemandesConge.jsx';

const ONGLETS = [
  { cle: 'saisie', nom: 'Saisie' },
  { cle: 'feuilles', nom: 'Mes feuilles' },
  { cle: 'conges', nom: 'Congés' },
];

export default function EspaceOuvrier({ profil }) {
  const [onglet, setOnglet] = useState('saisie');
  const [lundi, setLundi] = useState(() => lundiDe(new Date()));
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
      {onglet === 'saisie' && <SaisieSemaine profil={profil} lundi={lundi} setLundi={setLundi} />}
      {onglet === 'feuilles' && (
        <MesFeuilles profil={profil} onOuvrir={(l) => { setLundi(l); setOnglet('saisie'); }} />
      )}
      {onglet === 'conges' && <DemandesConge profil={profil} />}
    </div>
  );
}
