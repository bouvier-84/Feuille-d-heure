import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../firebase.js';
import { ETATS, STATUTS } from '../../constantes.js';
import { messageErreur } from '../../erreurs.js';
import { afficherQuantite, ajouter, quantiteLigne, totalSemaine, ZERO } from '../../feuille.js';
import { ajouterJours, dateISO, depuisISO, libelleSemaine, lundiDe, semaineISO } from '../../semaines.js';
import { telechargerPDF } from '../../pdf.js';

// Liste des feuilles pour les directeurs : « à traiter » (envoyées, toutes
// semaines) ou semaine par semaine, filtrables par chantier.
export default function ListeFeuilles({ vue, setVue, lundi, setLundi, onOuvrir }) {
  const [feuilles, setFeuilles] = useState(null);
  const [ouvriers, setOuvriers] = useState([]);
  const [chantiers, setChantiers] = useState([]);
  const [chantier, setChantier] = useState('');
  const [erreur, setErreur] = useState('');
  const [pdf, setPdf] = useState(false);
  const { annee, semaine } = semaineISO(lundi);

  useEffect(() => {
    setFeuilles(null);
    const q = vue === 'a_traiter'
      ? query(collection(db, 'feuilles'), where('etat', '==', 'envoyee'))
      : query(collection(db, 'feuilles'), where('annee', '==', annee), where('semaine', '==', semaine));
    return onSnapshot(q,
      (s) => setFeuilles(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => setErreur(messageErreur(err)));
  }, [vue, annee, semaine]);

  useEffect(() => onSnapshot(collection(db, 'utilisateurs'), (s) =>
    setOuvriers(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((u) => !u.role || u.role === 'ouvrier'))), []);
  useEffect(() => onSnapshot(collection(db, 'chantiers'), (s) =>
    setChantiers(s.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')))), []);

  const surChantier = (f) => !chantier ||
    f.jours.some((j) => j.lignes.some((l) => l.chantierId === chantier));

  const liste = useMemo(() => (feuilles || [])
    .filter(surChantier)
    .sort((a, b) => (a.lundi === b.lundi
      ? `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr')
      : a.lundi.localeCompare(b.lundi))), [feuilles, chantier]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compagnons qui n'ont encore rien envoyé pour la semaine affichée.
  const sansFeuille = vue === 'semaine' && feuilles
    ? ouvriers
      .filter((o) => !chantier || (o.chantiers || []).includes(chantier))
      .filter((o) => !feuilles.some((f) => f.ouvrierId === o.id && f.etat !== 'brouillon'))
      .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'))
    : [];
  const envoyees = liste.filter((f) => f.etat !== 'brouillon');

  async function pdfSemaine() {
    setPdf(true);
    setErreur('');
    try {
      const nomChantier = chantiers.find((c) => c.id === chantier)?.nom;
      const suffixe = nomChantier ? `_${nomChantier.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9-]+/g, '-')}` : '';
      await telechargerPDF(envoyees, `heures_S${String(semaine).padStart(2, '0')}_${annee}${suffixe}.pdf`);
    } catch {
      setErreur('Le PDF n’a pas pu être créé. Réessayez.');
    }
    setPdf(false);
  }

  return (
    <div>
      <div className="segmente" role="tablist">
        <button role="tab" aria-selected={vue === 'a_traiter'} className={vue === 'a_traiter' ? 'actif' : ''}
          onClick={() => setVue('a_traiter')}>À traiter</button>
        <button role="tab" aria-selected={vue === 'semaine'} className={vue === 'semaine' ? 'actif' : ''}
          onClick={() => setVue('semaine')}>Par semaine</button>
      </div>

      {vue === 'semaine' && (
        <nav className="semaine-nav" aria-label="Choix de la semaine">
          <button className="semaine-fleche" onClick={() => setLundi(ajouterJours(lundi, -7))} aria-label="Semaine précédente">‹</button>
          <div className="semaine-titre">
            <strong>Semaine {semaine}</strong>
            <span>{libelleSemaine(lundi)} {annee}</span>
          </div>
          <button className="semaine-fleche" onClick={() => setLundi(ajouterJours(lundi, 7))} aria-label="Semaine suivante">›</button>
        </nav>
      )}
      {vue === 'semaine' && dateISO(lundi) !== dateISO(lundiDe(new Date())) && (
        <button className="lien retour-semaine" onClick={() => setLundi(lundiDe(new Date()))}>Revenir à cette semaine</button>
      )}

      <label className="champ filtre">
        <span className="champ-label">Chantier</span>
        <select value={chantier} onChange={(e) => setChantier(e.target.value)}>
          <option value="">Tous les chantiers</option>
          {chantiers.map((c) => (
            <option key={c.id} value={c.id}>{c.nom}{c.numero ? ` ${c.numero}` : ''}{c.actif === false ? ' (archivé)' : ''}</option>
          ))}
        </select>
      </label>

      {erreur && <p className="erreur">{erreur}</p>}
      {!feuilles ? <div className="chargement-local" /> : (
        <>
          {vue === 'a_traiter' && liste.length === 0 && (
            <p className="info">Aucune feuille en attente de validation.</p>
          )}
          {vue === 'semaine' && envoyees.length === 0 && (
            <p className="aide-texte">Aucune feuille envoyée pour cette semaine.</p>
          )}
          {vue === 'semaine' && envoyees.length > 0 && (
            <button className="bouton-secondaire bouton-pdf-semaine" onClick={pdfSemaine} disabled={pdf}>
              {pdf ? 'Création du PDF…' : `Télécharger les ${envoyees.length} feuille${envoyees.length > 1 ? 's' : ''} en PDF`}
            </button>
          )}
          <ul className="liste">
            {(vue === 'semaine' ? envoyees : liste).map((f) => (
              <LigneFeuille key={f.id} feuille={f} avecSemaine={vue === 'a_traiter'} chantier={chantier}
                onOuvrir={() => onOuvrir(f.id)} />
            ))}
          </ul>

          {sansFeuille.length > 0 && (
            <>
              <h2 className="titre-section">Pas encore envoyée ({sansFeuille.length})</h2>
              <ul className="liste">
                {sansFeuille.map((o) => {
                  const brouillon = feuilles.find((f) => f.ouvrierId === o.id);
                  return (
                    <li key={o.id} className="element">
                      <button className="element-bouton" disabled={!brouillon}
                        onClick={() => brouillon && onOuvrir(brouillon.id)}>
                        <span className="element-texte">
                          <strong>{o.prenom} {o.nom}</strong>
                          <span className="numero">{STATUTS[o.statut]}{o.agence ? ` · ${o.agence}` : ''}</span>
                        </span>
                        <span className="sous-texte">
                          {brouillon ? `En cours de saisie · ${totalSemaine(brouillon)}` : 'Rien saisi'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

function LigneFeuille({ feuille, avecSemaine, chantier, onOuvrir }) {
  const noms = [...new Set(feuille.jours.flatMap((j) => j.lignes.map((l) => l.chantierNom)).filter(Boolean))];
  const heuresChantier = chantier
    ? feuille.jours.reduce((t, j) => j.lignes.filter((l) => l.chantierId === chantier)
      .reduce((x, l) => ajouter(x, quantiteLigne(l)), t), ZERO)
    : null;
  return (
    <li className="element">
      <button className="element-bouton" onClick={onOuvrir}>
        <span className="element-texte">
          <strong>{feuille.prenom} {feuille.nom}</strong>
          <span className="numero">
            {avecSemaine && `Semaine ${feuille.semaine} (${libelleSemaine(depuisISO(feuille.lundi))}) · `}
            {STATUTS[feuille.statut]}{feuille.agence ? ` · ${feuille.agence}` : ''}
          </span>
          <span className="sous-texte">{noms.join(', ') || 'Aucun chantier'}</span>
        </span>
        <span className="element-droite">
          <strong>{heuresChantier ? afficherQuantite(heuresChantier) || '0 h' : totalSemaine(feuille)}</strong>
          <span className={`badge badge-${feuille.etat}`}>{ETATS[feuille.etat]}</span>
        </span>
      </button>
    </li>
  );
}
