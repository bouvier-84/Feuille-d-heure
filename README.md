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

## Données

- `config/inscription` : `{ code, codeAdmin }`, lisible uniquement par les directeurs.
- `utilisateurs/{uid}` : `prenom`, `nom`, `email`, `statut` (`salarie` | `interimaire`), `agence`
  (agence d'intérim ou `null`), `role` (`ouvrier` | `admin`), `chantiers` (chantiers assignés), `creeLe`.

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
