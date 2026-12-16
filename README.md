# Feuille d'heure

Application web (mobile d'abord) pour la saisie des relevés d'heures de l'Atelier Jean-Loup Bouvier :
les ouvriers saisissent leurs heures, les directeurs les consultent, les corrigent, les valident
et téléchargent chaque feuille en PDF.

- Site : https://bouvier-84.github.io/Feuille-d-heure/
- Interface : React + Vite, police Lato, couleurs du site atelierbouvier.com
- Base de données et comptes : Firebase (Firestore + Authentication, plan gratuit Spark)
- Hébergement : GitHub Pages, publié automatiquement à chaque push sur `main`

## Mise en route de Firebase (une seule fois)

1. **Règles de sécurité** : copier le contenu de [`firestore.rules`](firestore.rules) dans la console
   Firebase, *Firestore Database → Règles*, puis **Publier**. À refaire à chaque modification du fichier.
2. **Codes d'entreprise** : dans *Firestore Database → Données*, collection `config`,
   document `inscription`, deux champs de type *string* :
   - `code` : le code à donner aux ouvriers (crée un compte ouvrier) ;
   - `codeAdmin` : le code réservé aux directeurs (crée un compte directeur).

   Majuscules et chiffres uniquement, et deux codes différents. Pour changer un code, il suffit
   de modifier le champ : les comptes déjà créés ne sont pas touchés.
3. **Domaine autorisé** : *Authentication → Paramètres → Domaines autorisés*, ajouter
   `bouvier-84.github.io`.

## Comptes directeurs

Un directeur crée son compte depuis le site en saisissant le **code directeur** (`codeAdmin`).
Ce code donne accès à toutes les feuilles d'heure : il ne doit circuler qu'entre directeurs,
et il faut le changer s'il a pu être divulgué.

Il reste possible de passer un compte existant en directeur à la main : dans
*Firestore Database → Données → utilisateurs → (son document)*, champ `role` : `ouvrier` → `admin`.

## Absences et formation

Chaque jour peut porter une absence ou une formation (une au plus) :

| Type | Heures saisies | Dans le total de la semaine |
|---|---|---|
| Férié | non | non (compté en jours) |
| Congé payé | oui | non |
| Maladie | oui | non |
| École / Formation (avec une précision facultative) | oui | **oui** |

Les absences apparaissent à part, « hors total », dans le récapitulatif, le tableau du
directeur et le PDF.

La récupération d'heures sup est mise de côté : elle n'est plus proposée dans le menu
(`masque: true` dans `src/constantes.js` ; retirer cette ligne pour la remettre).

### Reprendre la semaine précédente

Le bouton orange **Reprendre la semaine précédente** recopie, jour par jour, les
chantiers, heures, phases et accessoires de la semaine d'avant. Les absences (férié,
congé…) et les remarques ne sont pas reprises, ni les chantiers qui ne sont plus
assignés à l'ouvrier. Si la semaine contient déjà une saisie, une confirmation est demandée.

## Espace directeur

- **Feuilles** : « À traiter » (feuilles envoyées, toutes semaines) ou « Par semaine »
  (avec la liste des ouvriers qui n'ont pas encore envoyé), filtre par chantier. Une feuille
  s'affiche comme le relevé Excel ; le directeur peut la valider, la corriger lui-même
  (l'ouvrier voit les corrections en vert) ou la renvoyer pour correction avec un message.
- **PDF** : bouton « Télécharger le PDF » sur chaque feuille, et « Télécharger les feuilles
  en PDF » dans la vue par semaine (une page par ouvrier, filtrable par chantier). Format A4
  paysage repris du relevé Excel ; en-tête Atelier Bouvier pour les salariés, nom de l'agence
  pour les intérimaires ; seuls les phases et accessoires cochés y figurent. Le PDF est créé
  dans le navigateur, rien n'est stocké.
- **Chantiers** : création, modification, archivage.
- **Ouvriers** : choix des chantiers de chaque ouvrier.
- **Codes** : codes d'inscription ouvrier et directeur.

## Données

- `config/inscription` : `{ code, codeAdmin }`, lisible uniquement par les directeurs.
- `utilisateurs/{uid}` : `prenom`, `nom`, `email`, `statut` (`salarie` | `interimaire`), `agence`
  (agence d'intérim ou `null`), `role` (`ouvrier` | `admin`), `chantiers` (ID des chantiers assignés), `creeLe`.
- `chantiers/{id}` : `nom`, `numero`, `actif`.
- `feuilles/{uid}_{année}-S{semaine}` : une feuille par ouvrier et par semaine.
  - en-tête copiée du profil : `ouvrierId`, `prenom`, `nom`, `statut`, `agence` ; `annee`, `semaine`, `lundi` ;
  - `etat` : `brouillon` → `envoyee` → (`a_corriger` → `envoyee`) → `validee` ;
  - `jours` : 7 jours (lundi → dimanche), chacun `{ lignes: [{ chantierId, chantierNom, heures, phases: { code: texte } }], accessoires: [...], absence: null | { type, heures, precision } }` ;
  - `remarques`, `messageCorrection` (écrit par le directeur), `envoyeeLe`, `majLe` ;
  - `versionOuvrier` (copie de la saisie au moment de l'envoi) et `versionCorrigee` (copie après
    correction par un directeur) : leurs différences sont affichées en vert à l'ouvrier ;
  - `corrigeePar`, `corrigeeLe`, `validePar`, `valideeLe`.

## Développement

```bash
npm install
npm run dev
```

Pour travailler sans toucher à la vraie base, avec les émulateurs Firebase (nécessite Java) :

```bash
npx firebase-tools emulators:start --only auth,firestore
```

```bash
VITE_EMULATEUR=1 npm run dev
```
