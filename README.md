# Feuille d'heure

Application web (mobile d'abord) pour la saisie des relevés d'heures de l'Atelier Jean-Loup Bouvier :
les compagnons saisissent leurs heures, les directeurs les consultent, les corrigent, les valident
et téléchargent chaque feuille en PDF.

- Site : https://bouvier-84.github.io/Feuille-d-heure/
- Interface : React + Vite, police Lato, couleurs du site atelierbouvier.com
- Base de données et comptes : Firebase (Firestore + Authentication, plan gratuit Spark)
- Hébergement : GitHub Pages, publié automatiquement à chaque push sur `main`

## Mise en route de Firebase (une seule fois)

1. **Règles de sécurité** : copier le contenu de [`firestore.rules`](firestore.rules) dans la console
   Firebase, *Firestore Database → Règles*, puis **Publier**. À refaire à chaque modification du fichier.
2. **Codes d'entreprise** : dans *Firestore Database → Données*, collection `config`,
   document `inscription`, champs de type *string* :
   - `code` : le code à donner aux compagnons (crée un compte compagnon) ;
   - `codeAdmin` : le code réservé aux directeurs (crée un compte directeur) ;
   - `codeSecretaire` (facultatif) : le code du secrétariat. Il se règle aussi depuis
     l'onglet **Codes** de l'espace directeur.

   Majuscules et chiffres uniquement, et des codes tous différents. Pour changer un code, il suffit
   de modifier le champ : les comptes déjà créés ne sont pas touchés.
3. **Domaine autorisé** : *Authentication → Paramètres → Domaines autorisés*, ajouter
   `bouvier-84.github.io`.

## Comptes directeurs

Un directeur crée son compte depuis le site en saisissant le **code directeur** (`codeAdmin`).
Ce code donne accès à toutes les feuilles d'heure : il ne doit circuler qu'entre directeurs,
et il faut le changer s'il a pu être divulgué.

Il reste possible de passer un compte existant en directeur à la main : dans
*Firestore Database → Données → utilisateurs → (son document)*, champ `role` : `ouvrier` → `admin`.

## Espace secrétariat

La secrétaire crée son compte avec le **code secrétariat**. Elle a deux onglets :

- **Feuilles d'heures** : la recherche (personne, période du … au …, chantier). Elle peut ouvrir
  une feuille, la télécharger en PDF et **corriger les heures** (le compagnon voit la correction
  en vert), mais pas valider ni renvoyer une feuille.
- **Congés** : toutes les demandes, filtrables par personne, type, état et période, avec le
  total de jours et le PDF (une demande, ou toutes celles affichées en un seul PDF). Elle ne
  peut pas accepter ni refuser une demande.

Elle ne voit ni les codes, ni les chantiers, ni la gestion des compagnons.

## Saisie : heures, journée ou demi-journée

Sur chaque ligne de chantier et pour chaque absence, le compagnon choisit **En heures**,
**Journée** ou **Demi-journée**. Les journées ne sont pas converties en heures : les totaux
s'affichent par exemple « 32 h + 1 j ».

Le **temps de trajet** se saisit en heures pour chaque jour ; il est affiché à part
(« hors total ») dans le récapitulatif, le tableau et le PDF.

## Absences et formation

Chaque jour peut porter une absence ou une formation (une au plus) :

| Type | Durée saisie | Dans le total de la semaine |
|---|---|---|
| Férié | non | non (compté en jours) |
| Congé payé | oui | non |
| RTT | oui | non |
| Congé sans solde | oui | non |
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
assignés au compagnon. Si la semaine contient déjà une saisie, une confirmation est demandée.

## Espace compagnon

- **Saisie** : la semaine en cours (voir plus haut).
- **Mes feuilles** : toutes ses feuilles, par semaine. Une feuille **validée** par la direction
  peut être téléchargée en PDF pour l'imprimer.
- **Congés** : demande de congé payé, RTT ou congé sans solde du … au … (premier jour
  l'après-midi, dernier jour le matin possibles). Le nombre de jours ouvrés est calculé
  (week-ends et jours fériés exclus). La demande reste en attente jusqu'à la réponse de la
  direction ; elle n'est **pas** inscrite sur la feuille d'heures. Une fois acceptée, elle se
  télécharge en PDF (document à part, avec cases de signature).

## Espace directeur

- **Feuilles** : « À traiter » (feuilles envoyées, toutes semaines) ou « Par semaine »
  (avec la liste des compagnons qui n'ont pas encore envoyé), filtre par chantier. Une feuille
  s'affiche comme le relevé Excel ; le directeur peut la valider, la corriger lui-même
  (le compagnon voit les corrections en vert) ou la renvoyer pour correction avec un message.
- **PDF** : bouton « Télécharger le PDF » sur chaque feuille, et « Télécharger les feuilles
  en PDF » dans la vue par semaine (une page par compagnon, filtrable par chantier). Format A4
  paysage repris du relevé Excel ; en-tête Atelier Bouvier pour les salariés, nom de l'agence
  pour les intérimaires ; seuls les phases et accessoires cochés y figurent. Le PDF est créé
  dans le navigateur, rien n'est stocké.
- **Recherche** : retrouver les feuilles d'une personne, d'une date à une autre, sur un
  chantier (chaque filtre est facultatif), avec le total sur la période et un PDF des
  feuilles trouvées.
- **Congés** : les demandes filtrables par personne, type, état (en attente par défaut) et
  période ; accepter ou refuser avec un commentaire ; PDF d'une demande ou de toute la liste.
- **Chantiers** : création, modification, archivage.
- **Compagnons** : choix des chantiers de chaque compagnon.
- **Codes** : codes d'inscription compagnon, directeur et secrétariat.

## Données

- `config/inscription` : `{ code, codeAdmin, codeSecretaire }`, lisible uniquement par les directeurs.
- `utilisateurs/{uid}` : `prenom`, `nom`, `email`, `statut` (`salarie` | `interimaire`), `agence`
  (agence d'intérim ou `null`), `role` (`ouvrier` = compagnon | `admin` = directeur | `secretaire`), `chantiers` (ID des chantiers assignés), `creeLe`.
- `chantiers/{id}` : `nom`, `numero`, `actif`.
- `feuilles/{uid}_{année}-S{semaine}` : une feuille par compagnon et par semaine.
  - en-tête copiée du profil : `ouvrierId`, `prenom`, `nom`, `statut`, `agence` ; `annee`, `semaine`, `lundi` ;
  - `etat` : `brouillon` → `envoyee` → (`a_corriger` → `envoyee`) → `validee` ;
  - `jours` : 7 jours (lundi → dimanche), chacun `{ lignes: [{ chantierId, chantierNom, duree, heures, phases: { code: texte } }], accessoires: [...], absence: null | { type, duree, heures, precision }, trajet }`
    (`duree` : `h` en heures, `j` journée, `dj` demi-journée ; `trajet` en heures ou `null`) ;
  - `remarques`, `messageCorrection` (écrit par le directeur), `envoyeeLe`, `majLe` ;
  - `versionOuvrier` (copie de la saisie au moment de l'envoi) et `versionCorrigee` (copie après
    correction par un directeur) : leurs différences sont affichées en vert au compagnon ;
  - `corrigeePar`, `corrigeeLe`, `validePar`, `valideeLe`.

- `demandes/{id}` : demandes de congé. `ouvrierId`, `prenom`, `nom`, `statut`, `agence`,
  `type` (`conge` | `rtt` | `sansSolde`), `du`, `au` (AAAA-MM-JJ), `debut` (`matin` | `apres-midi`),
  `fin` (`midi` | `soir`), `nbJours`, `motif`, `etat` (`en_attente` | `acceptee` | `refusee`),
  `creeLe`, puis `reponsePar`, `reponseLe`, `messageReponse`.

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
