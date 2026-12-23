<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Colliers-Colliers Maison

La boutique de Sylvie, colliers faits main. Le README décrit ce qu'elle fait et comment le code est rangé ; `docs/MISE-EN-LIGNE.md`, son hébergement. Ici, ce qu'on ne devine pas en lisant le code.

## Pour qui on écrit

- Sylvie n'est pas à l'aise avec les outils compliqués, et elle gère tout sur un téléphone. Un seul geste principal par écran, pas de fenêtre qui s'ouvre par-dessus, la question se pose sur place, et chaque erreur dit quoi faire. On la vouvoie.
- Les textes sont simples et chaleureux, sans ton publicitaire. Ce qui est technique (Stripe, webhook, clé) ne se lit que dans Réglages, Branchements : c'est le coin de Hugo.

## Direction artistique

- Le site est le pot de confiture du logo : étiquette à coins coupés, vichy, nappe crantée, étagères, cahier d'écolier. Tout nouvel écran part de là, jamais d'un gabarit passe-partout.
- Les couleurs portent des noms de confiture et vivent dans `PARFUMS` (`src/outils/couleur.ts`) et dans `globals.css`. Du blanc sur fraise seulement en gros caractères : le contraste est trop faible pour du petit texte.
- Londrina Solid pour les titres, Andika pour lire, Playwrite pour ce que Sylvie « écrit à la main » (20 px au moins, interligne large). CSS maison : `globals.css`, modules CSS, et les classes `g-` de `gestion.css` pour la gestion.

## Typographie

- Apostrophe ronde (’) et espace insécable (`\u00a0` ou `&nbsp;`) avant `: ; ! ? %` et dans `« »`. Pas d'espace fine (U+202F) ni de signe moins (U+2212) dans les titres : les polices ne les ont pas.
- Ce que tapent Sylvie et les clients passe par `enFrancais()` dans les schémas. Pour les nombres : `pluriel`, `nommer`, `prix`, dans `src/outils/format.ts`.

## Règles du code

- Noms de fichiers, de fonctions, de tables et commentaires en français. Un commentaire dit pourquoi, pas quoi.
- L'argent est en centimes entiers, TVA comprise. Les règles vivent dans `src/metier`, avec leurs tests ; les écrans ne calculent rien.
- Le stock ne bouge que par `retirer`, `remettre` et `fixerStock`, dans la même transaction que ce qui le fait bouger.
- Chaque page privée appelle `exigerAdmin()`, aussi dans son `generateMetadata`. Chaque action de gestion passe par `gerer()`, chaque route `api/gestion` par `reserve()`. Des tests le vérifient.
- Une facture émise ne change plus : on la corrige par une note de crédit. Les commandes d'essai (`paiement = "demonstration"`) ont leur propre suite.
- On ne se fie jamais à l'adresse de retour de Stripe pour croire à un paiement : on le lui demande.
- Une photo passe par `src/services/photos.ts`, qui efface les données cachées, dont le lieu.
- Pas de service extérieur dans les pages (polices, images, mesure d'audience) : ni bandeau de cookies, ni trou dans la politique de sécurité.
- Après une modification du schéma : `npm run db:generer -- --name …`, et on committe la migration.
- Avant de committer : `npm test`, `npm run types`, `npm run lint`.
