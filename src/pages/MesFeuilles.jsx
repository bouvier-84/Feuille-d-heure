import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase.js';
import { ETATS } from '../constantes.js';
import { messageErreur } from '../erreurs.js';
import { totalSemaine } from '../feuille.js';
import { depuisISO, libelleSemaine } from '../semaines.js';
import { BoutonPDF } from './SaisieSemaine.jsx';

// Toutes les feuilles de l'ouvrier, de la plus récente à la plus ancienne.
// Une feuille validée par la direction peut être téléchargée pour l'imprimer.
export default function MesFeuilles({ profil, onOuvrir }) {
  const [feuilles, setFeuilles] = useState(null);
  const [erreur, setErreur] = useState('');
  const [annee, setAnnee] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'feuilles'), where('ouvrierId', '==', profil.id));
    return onSnapshot(q,
      (s) => setFeuilles(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.lundi.localeCompare(a.lundi))),
      (err) => setErreur(messageErreur(err)));
  }, [profil.id]);

  if (!feuilles) return erreur ? <p className="erreur">{erreur}</p> : <div className="chargement-local" />;
  const annees = [...new Set(feuilles.map((f) => f.annee))];
  const liste = feuilles.filter((f) => !annee || f.annee === Number(annee));

  return (
    <div>
      <h2 className="titre-section titre-haut">Mes feuilles d'heures</h2>
      <p className="aide-texte">Une fois validée par la direction, une feuille peut être téléchargée et imprimée.</p>
      {annees.length > 1 && (
        <label className="champ filtre">
          <span className="champ-label">Année</span>
          <select value={annee} onChange={(e) => setAnnee(e.target.value)}>
            <option value="">Toutes</option>
            {annees.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
      )}
      {liste.length === 0 && <p className="info">Aucune feuille pour l'instant.</p>}
      <ul className="liste">
        {liste.map((f) => (
          <li key={f.id} className="element">
            <div className="element-bouton element-statique">
              <button className="element-lien" onClick={() => onOuvrir(depuisISO(f.lundi))}>
                <span className="element-texte">
                  <strong>Semaine {f.semaine}</strong>
                  <span className="numero">{libelleSemaine(depuisISO(f.lundi))} {f.annee}</span>
                </span>
              </button>
              <span className="element-droite">
                <strong>{totalSemaine(f)}</strong>
                <span className={`badge badge-${f.etat}`}>{ETATS[f.etat]}</span>
                {f.etat === 'validee' && <BoutonPDF feuille={f} petit />}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
