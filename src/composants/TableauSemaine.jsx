import { ACCESSOIRES, NOM_PHASE } from '../constantes.js';
import { afficherHeures, afficherQuantite, tableauSemaine, texteCase } from '../feuille.js';

const JOURS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

// Relevé de la semaine présenté comme le modèle Excel.
export default function TableauSemaine({ feuille, dates }) {
  const t = tableauSemaine(feuille);
  const q = afficherQuantite;
  const accessoires = ACCESSOIRES.filter((a) => t.accessoires[a.cle]);

  return (
    <>
    <p className="indice-defilement" aria-hidden="true">Faites glisser le tableau →</p>
    <div className="tableau-defilant">
      <table className="tableau-semaine">
        <thead>
          <tr>
            <th scope="col" className="col-chantier">Chantier</th>
            <th scope="col" className="col-phases">Phases</th>
            {JOURS_COURTS.map((j, i) => (
              <th scope="col" key={j} className="col-jour">{j}<small>{dates?.[i]}</small></th>
            ))}
            <th scope="col" className="col-total">Total</th>
          </tr>
        </thead>
        <tbody>
          {t.chantiers.length === 0 && (
            <tr><td colSpan={10} className="vide">Aucune heure saisie.</td></tr>
          )}
          {t.chantiers.map((c) => (
            <tr key={c.chantier}>
              <th scope="row" className="col-chantier">{c.chantier}</th>
              <td className="col-phases">
                {c.precisions?.length > 0 && <span className="phase-precision">{c.precisions.join(', ')}</span>}
                {c.phases.map((p) => (
                  <div key={p.code}>
                    <strong>{p.code}</strong> {NOM_PHASE[p.code] || ''}
                    {p.textes.length > 0 && <span className="phase-precision"> : {p.textes.join(', ')}</span>}
                  </div>
                ))}
              </td>
              {c.valeurs.map((v, i) => <td key={i} className="col-jour">{q(v)}</td>)}
              <td className="col-total">{q(c.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="ligne-total">
            <th scope="row" className="col-chantier">Total</th>
            <td className="col-phases" />
            {t.totauxJours.map((v, i) => <td key={i} className="col-jour">{q(v)}</td>)}
            <td className="col-total">{q(t.total) || '0'}</td>
          </tr>
          {t.absences.map((a) => (
            <tr key={a.cle} className="ligne-absence">
              <th scope="row" className="col-chantier">{a.nom}<small>hors total</small></th>
              <td className="col-phases" />
              {a.jours.map((v, i) => (
                <td key={i} className="col-jour">{texteCase(v, a.nom)}</td>
              ))}
              <td className="col-total">{a.enJours ? `${a.total} j` : q(a.total)}</td>
            </tr>
          ))}
          {t.trajet && (
            <tr className="ligne-absence">
              <th scope="row" className="col-chantier">Temps de trajet<small>hors total</small></th>
              <td className="col-phases" />
              {t.trajet.jours.map((n, i) => <td key={i} className="col-jour">{n ? `${afficherHeures(n)} h` : ''}</td>)}
              <td className="col-total">{afficherHeures(t.trajet.total)} h</td>
            </tr>
          )}
          {accessoires.map((a) => {
            const jours = t.accessoires[a.cle];
            return (
              <tr key={a.cle} className="ligne-accessoire">
                <th scope="row" className="col-chantier">{a.nom}</th>
                <td className="col-phases" />
                {jours.map((n, i) => <td key={i} className="col-jour">{n || ''}</td>)}
                <td className="col-total">{jours.reduce((x, y) => x + y, 0)}</td>
              </tr>
            );
          })}
        </tfoot>
      </table>
    </div>
    </>
  );
}
