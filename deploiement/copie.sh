#!/bin/sh
# Copie complète de la boutique (base de la nuit, photos, étiquettes) dans un seul fichier daté.
# Garde les quatorze plus récents. À lancer chaque nuit, après la copie que la boutique fait vers 3 h.
#
#   deploiement/copie.sh /var/backups/colliers
set -eu

dossier=${1:?Indiquez où ranger la copie, par exemple /var/backups/colliers}
umask 077
mkdir -p "$dossier"
dossier=$(cd "$dossier" && pwd)
cd "$(dirname "$0")/.."

copie="$dossier/colliers-$(date +%F).tar.gz"
# La base ouverte change pendant qu'on la lit : on prend les copies faites par la boutique, pas l'original.
docker compose exec -T boutique tar -C /donnees --exclude='./boutique.db*' -cz . > "$copie.partiel"
gzip -t "$copie.partiel"
mv "$copie.partiel" "$copie"

ls -1 "$dossier"/colliers-????-??-??.tar.gz | sort -r | tail -n +15 | while read -r ancienne; do rm -- "$ancienne"; done
echo "$copie"
