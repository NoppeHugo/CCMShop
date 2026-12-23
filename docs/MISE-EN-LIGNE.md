# Mettre la boutique en ligne

Dans l'ordre, du serveur vide à la première vraie commande. Comptez une soirée, sans l'attente des vérifications chez Stripe et Sendcloud.

La boutique tient dans un seul conteneur. Il écoute sur `127.0.0.1`, derrière le nginx du serveur, et range tout ce qui compte dans un volume, `colliers-donnees` : la base SQLite, les photos, les étiquettes et les copies de sécurité.

## Ce qu'il faut

- Le domaine `collierscolliersmaison.be`, actif. Il est imprimé dans les QR codes : **aucune carte de visite avant que le site réponde à cette adresse.**
- [Docker avec son module Compose](https://docs.docker.com/engine/install/), nginx et certbot sur le serveur.
- 2 Go de mémoire libre pendant la construction de l'image (avec 1 Go elle échoue, avec 1,5 Go elle passe). Une fois lancée, la boutique tourne avec moins de 200 Mo.
- Une boîte mail avec un accès SMTP, par exemple `bonjour@collierscolliersmaison.be`.
- Un compte Stripe au nom de l'entreprise, et plus tard un compte Sendcloud.

Si la mémoire manque pour construire, un fichier d'échange suffit :

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 1. Le domaine

Chez le registraire, deux enregistrements `A` vers l'adresse IP du serveur : `collierscolliersmaison.be` et `www`.

## 2. Le code et les réglages

```bash
sudo install -d -o "$USER" /opt/colliers && git clone https://github.com/NoppeHugo/CCMShop.git /opt/colliers && cd /opt/colliers
```

Cette adresse suffit tant que le dépôt est public. S'il devient privé, donnez au serveur une clé de déploiement en lecture seule (dépôt GitHub, Settings, Deploy keys), et clonez `git@github.com:NoppeHugo/CCMShop.git`.

```bash
cp .env.example .env && chmod 600 .env && nano .env
```

Pour une première visite, `SITE_URL` et `PAIEMENT_DEMO=1` suffisent. Les paiements sont alors imités, un bandeau le dit sur chaque page, et les mails deviennent des fichiers dans le volume.

## 3. Lancer

```bash
docker compose up -d --build
```

```bash
docker compose ps
```

Au bout de quelques secondes, l'état doit être `healthy`. Si le port 3010 est déjà pris sur le serveur, changez `PORT_LOCAL` dans `.env` et le port dans la configuration nginx.

## 4. nginx et HTTPS

```bash
sudo cp deploiement/nginx.conf /etc/nginx/sites-available/collierscolliersmaison.be && sudo ln -s /etc/nginx/sites-available/collierscolliersmaison.be /etc/nginx/sites-enabled/
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

```bash
sudo certbot --nginx -d collierscolliersmaison.be -d www.collierscolliersmaison.be
```

Certbot ajoute la partie HTTPS et renouvelle le certificat tout seul. Sans HTTPS, ni la connexion à la gestion, ni les notifications, ni la caisse hors réseau ne marchent.

## 5. Les premiers accès

```bash
docker compose exec boutique node inviter.js adresse@exemple.be "Sylvie"
```

La commande affiche un lien pour choisir son mot de passe. Il est valable une semaine et ne sert qu'une fois. Relancée avec la même adresse, elle en donne un nouveau : c'est aussi le dépannage en cas de mot de passe perdu. Les accès suivants se donnent depuis **Réglages, Qui a accès**.

La page **Aujourd'hui** montre alors la liste « Avant d'ouvrir ». Chaque point se coche tout seul dès qu'il est fait.

## 6. Les mails

Remplissez `SMTP_HOTE`, `SMTP_PORT`, `SMTP_UTILISATEUR` et `SMTP_MOT_DE_PASSE` dans `.env`, puis :

```bash
docker compose up -d
```

Dans la gestion, **Réglages, Branchements**, touchez « M'envoyer un mail d'essai ». Mettez aussi en place, chez le registraire, les enregistrements SPF et DKIM que donne l'hébergeur des mails : sans eux, les confirmations risquent de finir dans les indésirables.

Un mail qui ne part pas n'est jamais perdu. Il est retenté pendant une dizaine de jours, et la page Branchements dit pourquoi il coince.

## 7. Les paiements

D'abord en mode test, sans argent.

1. Dans le tableau de bord Stripe, **Moyens de paiement**, activez **Bancontact** en plus des cartes. C'est là que se décident les moyens proposés : le code n'en impose aucun.
2. Copiez la clé secrète de test (`sk_test_…`) dans `STRIPE_CLE_SECRETE`.
3. Dans **Développeurs, Webhooks**, ajoutez l'adresse `https://collierscolliersmaison.be/api/stripe` avec ces cinq événements :
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `charge.refunded`
4. Copiez son secret (`whsec_…`) dans `STRIPE_SECRET_WEBHOOK`, puis `docker compose up -d`.
5. Passez une commande avec la carte `4242 4242 4242 4242`. Elle doit arriver dans la gestion, par mail et sur le téléphone. Remboursez-la pour essayer aussi ce chemin.

La page Branchements dit quand Stripe a donné des nouvelles pour la dernière fois. « Jamais » après un paiement veut dire que l'adresse ou le secret n'est pas bon.

**Pour ouvrir** : remplacez la clé par `sk_live_…`, créez le même webhook en mode réel (son secret est différent), relancez, puis effacez les commandes d'essai depuis **Réglages, Exemples et copies de sécurité**. Elles ont leur propre suite de factures (`ESSAI-0001`), donc la première vraie facture porte le numéro 1.

## 8. Les envois

Sans Sendcloud, tout marche déjà : Sylvie poste son colis et recopie le numéro de suivi.

Avec Sendcloud :

1. Créez une intégration « Sendcloud API » et copiez ses deux clés dans `SENDCLOUD_CLE_PUBLIQUE` et `SENDCLOUD_CLE_SECRETE`.
2. Dans la même intégration, activez les webhooks vers `https://collierscolliersmaison.be/api/sendcloud`. C'est ce qui fait passer une commande « En route » puis « Arrivée » toute seule.
3. Relancez avec `docker compose up -d`, puis « Vérifier que Sendcloud répond » dans Branchements.
4. Dans **Réglages, Livraison**, choisissez un transporteur par pays, à domicile et en point relais. Tant qu'aucun n'est choisi pour les points relais, le site n'en propose pas.

Pour un premier essai sans frais, choisissez l'option `sendcloud:letter`, une lettre non affranchie.

## 9. Le téléphone de Sylvie

Dans la gestion, **Plus, Sur le téléphone** : la page guide pas à pas. Sur iPhone, il faut iOS 16.4 au moins, et la boutique doit être posée sur l'écran d'accueil pour recevoir les notifications. Rien à régler sur le serveur : les clés de notification se créent toutes seules.

## Les copies de sécurité

Chaque nuit après 3 h, la boutique copie sa base dans son volume : les quatorze derniers jours, puis une par mois pendant un an. Cela protège d'une fausse manœuvre, pas d'une panne du disque. Pour cela, il faut une copie **ailleurs**.

Ce script met la base de la nuit, les photos et les étiquettes dans un seul fichier, et garde les quatorze derniers :

```bash
sudo deploiement/copie.sh /var/backups/colliers
```

À lancer chaque nuit avec `sudo crontab -e`, puis à recopier sur une autre machine (`rsync`, `rclone`…) :

```
15 4 * * * /opt/colliers/deploiement/copie.sh /var/backups/colliers
```

Ces fichiers contiennent les adresses des clients : gardez-les dans un endroit fermé.

### Tout remettre

Sur le même serveur, ou sur un neuf après les étapes 1 à 4. La base actuelle est remplacée par celle de la copie : ce qui s'est passé depuis est perdu.

```bash
docker compose stop
```

```bash
sudo cat /var/backups/colliers/colliers-2026-12-23.tar.gz | docker compose run --rm -T --no-deps boutique sh -c 'cd /donnees && tar -xz && cp "$(ls sauvegardes/boutique-*.db | tail -1)" boutique.db && rm -f boutique.db-wal boutique.db-shm'
```

```bash
docker compose up -d
```

## Mettre à jour

```bash
git pull && docker compose up -d --build
```

L'ancienne version sert les visiteurs pendant la construction, puis la nouvelle prend sa place en quelques secondes. La base évolue toute seule au démarrage. Faites une copie juste avant une grosse mise à jour.

De temps en temps, `docker image prune -f` rend la place des anciennes images.

## L'ancienne boutique

Elle était chez Vercel, et ce dépôt y est toujours relié. `vercel.json` empêche Vercel de déployer la nouvelle, qui a besoin d'un disque qui dure pour sa base et ses photos. Une fois la nouvelle en ligne, supprimez le projet chez Vercel, puis ce fichier.

## Quand ça coince

| Ce qu'on voit | Où regarder |
| --- | --- |
| Page « 502 Bad Gateway » | Le conteneur est arrêté, ou nginx vise un autre port : `docker compose ps`, puis `docker compose logs --tail 100` |
| La construction s'arrête sur « heap out of memory » | Pas assez de mémoire : ajoutez un fichier d'échange, voir plus haut |
| Une photo est refusée avec l'erreur 413 | `client_max_body_size` manque dans la configuration nginx |
| Aucun bouton de la gestion ne répond | nginx ne transmet pas le nom du site : vérifiez `proxy_set_header Host $host` |
| Une commande payée reste invisible | Le webhook Stripe : page Branchements, puis le journal des webhooks chez Stripe |
| Les clients ne reçoivent rien | Page Branchements : les mails bloqués y sont, avec la raison |
| Le téléphone ne sonne plus | **Plus, Sur le téléphone, Faire un essai**, puis les réglages de notifications du téléphone |

## Avant d'annoncer l'ouverture

- Les numéros d'entreprise et de TVA, l'adresse et le mail dans **Réglages, Vos coordonnées** : la loi les demande sur le site et les factures.
- Les prix de livraison, la main-d'œuvre d'un collier composé et le prix de l'emballage cadeau : ceux du départ sont des exemples.
- Les conditions de vente, la page « Vie privée » et les mentions légales : elles sont écrites pour une petite boutique belge, mais personne du métier ne les a relues.
- Un vrai achat, avec une vraie carte, puis son remboursement.
