# Colliers-Colliers Maison

La boutique en ligne de Sylvie Catteau, colliers faits main à Luingne. Elle sert à trois personnes :

- **les clients**, qui choisissent un collier, en composent un perle par perle en 3D, paient avec Stripe et suivent leur colis ;
- **Sylvie**, qui gère tout depuis son téléphone : photos, stock, commandes, caisse du marché, cartes à QR code ;
- **Hugo**, qui branche les services et héberge le tout sur son serveur.

## Démarrer sur son ordinateur

Il faut Node 22 ou plus récent.

```bash
npm install
```

```bash
npm run exemples && npm run inviter -- moi@exemple.be "Moi"
```

```bash
PAIEMENT_DEMO=1 npm run dev
```

La boutique est sur http://localhost:3000, la gestion sur http://localhost:3000/admin. Le lien affiché par `inviter` sert à choisir son mot de passe. Les données d'essai vont dans `donnees/`, hors de git. `npm run exemples -- effacer` retire les bijoux inventés.

Pour l'essayer sur un téléphone, reliez-le au même Wi-Fi et ouvrez l'adresse « Network » affichée au démarrage. Les notifications et la caisse sans réseau demandent HTTPS : elles ne marchent que sur le vrai site.

## Mettre en ligne

Tout est dans [docs/MISE-EN-LIGNE.md](docs/MISE-EN-LIGNE.md) : serveur, nginx, Stripe, mails, Sendcloud, copies de sécurité, mises à jour.

## Ce qu'elle fait

| Pour les clients | Pour Sylvie |
| --- | --- |
| Catalogue, couleurs, pièces uniques, vue 3D d'un collier | Ajouter un bijou depuis le téléphone : photo, nom, prix |
| Atelier 3D : perles, pendentif, fil, fermoir, prix en direct, collier partageable | Encoder ses perles en les photographiant, les couleurs se lisent toutes seules |
| Paiement Stripe, livraison à domicile, en point relais, ou retrait | Mail et notification à chaque commande, recette du collier à enfiler, étiquette Sendcloud, adresse à corriger |
| Emballage cadeau, mot recopié à la main, envoi direct chez la personne gâtée | Stock qui descend tout seul, sur le site comme au marché |
| Codes et cartes à QR code, pense-bête des anniversaires | Caisse du marché, même sans réseau |
| Rétractation en ligne, factures et notes de crédit | Cartes de visite et affichette prêtes à imprimer, nouvelles par mail, chiffres et export comptable |

## Comment c'est rangé

Next.js 16, React 19, TypeScript, SQLite (drizzle), three.js. Le code et les commentaires sont en français.

```
src/
  app/(site)      les pages publiques
  app/admin       la gestion, « l'arrière-boutique »
  app/api         paiements, avis de Stripe et Sendcloud, documents
  metier/         les règles : prix, stock, commandes, factures, codes. Aucun écran, aucun réseau.
  services/       le monde extérieur : Stripe, Sendcloud, mails, notifications, PDF, photos, tâches de nuit
  actions/        ce que les formulaires déclenchent
  atelier3d/      les colliers en trois dimensions, et leur dessin à plat
  ui/             les composants, ceux de la gestion dans ui/gestion
  securite/       comptes, sessions, limites d'essais
  db/             le schéma. Les migrations sont dans drizzle/
```

Une seule base, un seul processus. Les tâches de fond (mails en attente, paiements abandonnés, rappels, copie de la nuit) tournent dans le même programme, une fois par minute.

## Commandes utiles

| | |
| --- | --- |
| `npm test` | les tests : prix, stock, commandes, paiements et envois contre de faux Stripe et Sendcloud |
| `npm run types` et `npm run lint` | les vérifications du code |
| `npm run db:generer -- --name ce_qui_change` | une migration, après une modification de `src/db/schema.ts` |
| `node scripts/marque.mjs` | refabrique le logo et les icônes dans `public/marque` |
