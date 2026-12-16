import { useId, useState } from 'react';
import { ABSENCE, ABSENCES, ACCESSOIRES, PHASES } from '../constantes.js';
import {
  absenceVide, afficherHeures, heuresAbsence, heuresJour, heuresLigne, jourRempli, ligneVide,
} from '../feuille.js';

// Une journée de la feuille : une ou plusieurs lignes (chantier + heures + phases),
// une absence ou formation éventuelle, et les accessoires cochés.
export default function Jour({
  nom, date, jour, veille, chantiers, modifiable, ouvertParDefaut, onChange, corrections,
}) {
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  const idContenu = useId();
  const total = heuresJour(jour);
  const rempli = jourRempli(jour);
  const absence = jour.absence && ABSENCE[jour.absence.type];
  const hAbsence = heuresAbsence(jour.absence);
  const resume = [
    ...jour.lignes.filter((l) => l.chantierId).map((l) => l.chantierNom),
    ...(absence ? [`${absence.nom}${hAbsence ? ` ${afficherHeures(hAbsence)} h` : ''}`] : []),
  ].join(', ');

  const majLigne = (i, ligne) =>
    onChange({ ...jour, lignes: jour.lignes.map((l, k) => (k === i ? ligne : l)) });
  const supprimerLigne = (i) =>
    onChange({ ...jour, lignes: jour.lignes.filter((_, k) => k !== i) });
  const ajouterLigne = () => onChange({ ...jour, lignes: [...jour.lignes, ligneVide()] });
  const basculerAccessoire = (cle) =>
    onChange({
      ...jour,
      accessoires: jour.accessoires.includes(cle)
        ? jour.accessoires.filter((a) => a !== cle)
        : [...jour.accessoires, cle],
    });
  const copierVeille = () =>
    onChange({
      lignes: veille.lignes.map((l) => ({ ...l, phases: { ...l.phases } })),
      accessoires: [...veille.accessoires],
      absence: veille.absence ? { ...veille.absence } : null,
    });
  const majAbsence = (absenceModifiee) => onChange({ ...jour, absence: absenceModifiee });

  return (
    <section className={`jour ${ouvert ? 'ouvert' : ''} ${rempli ? 'rempli' : ''} ${corrections?.modifie ? 'jour-corrige' : ''}`}>
      <button className="jour-entete" onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert} aria-controls={idContenu}>
        <span className="jour-nom">
          <strong>{nom}</strong> <span className="jour-date">{date}</span>
          {corrections?.modifie && <span className="pastille-corrige">Corrigé</span>}
          {!ouvert && resume && <span className="jour-resume">{resume}</span>}
        </span>
        <span className="jour-total">
          {total ? `${afficherHeures(total)} h` : absence && !absence.compte ? <span className="jour-absence">{absence.nom}</span> : '–'}
        </span>
        <span className="jour-chevron" aria-hidden="true">▾</span>
      </button>

      {ouvert && (
        <div className="jour-contenu" id={idContenu}>
          {modifiable && !rempli && veille && jourRempli(veille) && (
            <button className="bouton-secondaire" onClick={copierVeille}>
              Copier la veille
            </button>
          )}

          {jour.lignes.map((ligne, i) => (
            <Ligne
              key={i}
              ligne={ligne}
              chantiers={chantiers}
              modifiable={modifiable}
              numero={jour.lignes.length > 1 ? i + 1 : null}
              onChange={(l) => majLigne(i, l)}
              onSupprimer={jour.lignes.length > 1 ? () => supprimerLigne(i) : null}
              corrections={corrections?.lignes[i]}
            />
          ))}

          {corrections?.retraits.length > 0 && (
            <p className="retraits">Retiré par votre responsable : {corrections.retraits.join(', ')}</p>
          )}

          {modifiable && chantiers.length > 1 && (
            <button className="lien lien-gauche" onClick={ajouterLigne}>
              + Ajouter un autre chantier ce jour-là
            </button>
          )}

          {(modifiable || jour.absence) && (
            <Absence absence={jour.absence} modifiable={modifiable} onChange={majAbsence}
              corrige={corrections?.absence} />
          )}

          <fieldset className="accessoires">
            <legend>Accessoires</legend>
            <div className="puces">
              {ACCESSOIRES.filter((a) => modifiable || jour.accessoires.includes(a.cle)).map((a) => (
                <label key={a.cle}
                  className={`puce ${jour.accessoires.includes(a.cle) ? 'cochee' : ''} ${corrections?.accessoires[a.cle] ? 'corrige' : ''}`}>
                  <input type="checkbox" checked={jour.accessoires.includes(a.cle)}
                    disabled={!modifiable} onChange={() => basculerAccessoire(a.cle)} />
                  {a.nom}
                </label>
              ))}
              {!modifiable && !jour.accessoires.length && <span className="vide">Aucun</span>}
            </div>
          </fieldset>
        </div>
      )}
    </section>
  );
}

function Absence({ absence, modifiable, onChange, corrige }) {
  const id = useId();
  const def = absence && ABSENCE[absence.type];
  const h = heuresAbsence(absence);
  const classe = corrige ? 'corrige' : '';
  return (
    <div className="absence">
      <div className="ligne-champs">
        <div className="champ ligne-chantier">
          <label className="champ-label" htmlFor={`${id}-t`}>Absence ou formation</label>
          <select id={`${id}-t`} value={absence?.type || ''} disabled={!modifiable} className={classe}
            onChange={(e) => onChange(e.target.value
              ? { ...absenceVide(e.target.value), saisie: absence?.saisie || '', precision: absence?.precision || '' }
              : null)}>
            <option value="">Aucune</option>
            {ABSENCES.filter((a) => !a.masque || a.cle === absence?.type).map((a) => <option key={a.cle} value={a.cle}>{a.nom}</option>)}
          </select>
        </div>
        {def?.heures && (
          <div className="champ ligne-heures">
            <label className="champ-label" htmlFor={`${id}-h`}>Heures</label>
            <input id={`${id}-h`} inputMode="decimal" placeholder="0" value={absence.saisie}
              disabled={!modifiable} aria-invalid={Number.isNaN(h) || undefined} className={classe}
              onChange={(e) => onChange({ ...absence, saisie: e.target.value })} />
          </div>
        )}
      </div>
      {Number.isNaN(h) && <p className="champ-erreur">Exemple : 7 ou 7,5</p>}
      {def?.precision && (
        <div className="champ absence-precision">
          <label className="champ-label" htmlFor={`${id}-p`}>Précision (facultatif)</label>
          <input id={`${id}-p`} value={absence.precision} disabled={!modifiable} className={classe}
            placeholder="Ex. : journée mémoire" onChange={(e) => onChange({ ...absence, precision: e.target.value })} />
        </div>
      )}
      {def && !def.compte && (
        <p className="champ-aide">{def.heures ? 'Ces heures ne comptent pas dans le total de la semaine.' : 'Jour férié : aucune heure à saisir.'}</p>
      )}
    </div>
  );
}

function Ligne({ ligne, chantiers, modifiable, numero, onChange, onSupprimer, corrections }) {
  const id = useId();
  const h = heuresLigne(ligne);
  const phasesCochees = Object.keys(ligne.phases);
  const phasesCorrigees = Object.keys(corrections?.phases || {});
  const [phasesOuvertes, setPhasesOuvertes] = useState(phasesCochees.length > 0 && phasesCorrigees.length > 0);

  // Le chantier enregistré peut ne plus être assigné : on le garde dans la liste.
  const options = ligne.chantierId && !chantiers.some((c) => c.id === ligne.chantierId)
    ? [...chantiers, { id: ligne.chantierId, nom: ligne.chantierNom }]
    : chantiers;

  const choisirChantier = (chantierId) => {
    const c = options.find((x) => x.id === chantierId);
    onChange({ ...ligne, chantierId, chantierNom: c ? libelleChantier(c) : '' });
  };
  const basculerPhase = (code) => {
    const phases = { ...ligne.phases };
    if (code in phases) delete phases[code];
    else phases[code] = '';
    onChange({ ...ligne, phases });
  };
  const textePhase = (code, texte) => onChange({ ...ligne, phases: { ...ligne.phases, [code]: texte } });

  return (
    <div className="ligne">
      {numero && (
        <div className="ligne-entete">
          <span>Chantier {numero}</span>
          {modifiable && onSupprimer && (
            <button className="lien en-ligne" onClick={onSupprimer}>Retirer</button>
          )}
        </div>
      )}
      <div className="ligne-champs">
        <div className="champ ligne-chantier">
          <label className="champ-label" htmlFor={`${id}-c`}>Chantier</label>
          <select id={`${id}-c`} value={ligne.chantierId} disabled={!modifiable}
            className={corrections?.chantier ? 'corrige' : ''}
            onChange={(e) => choisirChantier(e.target.value)}>
            <option value="">Choisir…</option>
            {options.map((c) => (
              <option key={c.id} value={c.id}>{c.numero ? libelleChantier(c) : c.nom}</option>
            ))}
          </select>
        </div>
        <div className="champ ligne-heures">
          <label className="champ-label" htmlFor={`${id}-h`}>Heures</label>
          <input id={`${id}-h`} inputMode="decimal" placeholder="0" value={ligne.saisie}
            disabled={!modifiable} aria-invalid={Number.isNaN(h) || undefined}
            className={corrections?.heures ? 'corrige' : ''}
            onChange={(e) => onChange({ ...ligne, saisie: e.target.value })} />
        </div>
      </div>
      {Number.isNaN(h) && <p className="champ-erreur">Exemple : 8 ou 8,75</p>}

      <div className="phases">
        <button className="phases-entete" onClick={() => setPhasesOuvertes((o) => !o)}
          aria-expanded={phasesOuvertes}>
          Phases{phasesCochees.length ? ` (${phasesCochees.length})` : ''}
          <span aria-hidden="true">{phasesOuvertes ? '▴' : '▾'}</span>
        </button>
        {!phasesOuvertes && phasesCochees.length > 0 && (
          <p className={`phases-resume ${phasesCorrigees.length ? 'corrige-texte' : ''}`}>
            {PHASES.filter((p) => p.code in ligne.phases)
              .map((p) => `${p.code} ${p.nom}${ligne.phases[p.code] ? ` : ${ligne.phases[p.code]}` : ''}`)
              .join(' · ')}
          </p>
        )}
        {phasesOuvertes && (
          <ul className="phases-liste">
            {PHASES.filter((p) => modifiable || p.code in ligne.phases).map((p) => {
              const cochee = p.code in ligne.phases;
              return (
                <li key={p.code} className={`${cochee ? 'cochee' : ''} ${corrections?.phases[p.code] ? 'corrige' : ''}`}>
                  <label className="case">
                    <input type="checkbox" checked={cochee} disabled={!modifiable}
                      onChange={() => basculerPhase(p.code)} />
                    <span className="phase-code">{p.code}</span> {p.nom}
                  </label>
                  {cochee && (
                    <input className="phase-texte" placeholder="Précisez la tâche (facultatif)"
                      aria-label={`Précision pour ${p.nom}`} value={ligne.phases[p.code]}
                      disabled={!modifiable} onChange={(e) => textePhase(p.code, e.target.value)} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export const libelleChantier = (c) => (c.numero ? `${c.nom} ${c.numero}` : c.nom);
