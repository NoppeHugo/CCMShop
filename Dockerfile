# La boutique tient dans une seule image. Les données (base, photos, copies) vivent à part, dans /donnees.

# Image complète : elle a de quoi compiler SQLite si aucune version toute faite n'existe pour ce serveur.
FROM node:22-bookworm AS construction
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# La clé des boutons reste la même d'une construction à l'autre : une page ouverte pendant
# une mise à jour continue de marcher. Le cache de Next raccourcit les constructions suivantes.
RUN --mount=type=cache,id=colliers-cle,target=/cle --mount=type=cache,id=colliers-next,target=/app/.next/cache \
    [ -s /cle/actions ] || node -p "require('crypto').randomBytes(32).toString('base64')" > /cle/actions; \
    NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(cat /cle/actions)" npm run build && npm run outils

FROM node:22-bookworm-slim AS boutique
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 DONNEES=/donnees
COPY --from=construction /app/.next/standalone ./
COPY --from=construction /app/.next/static ./.next/static
COPY --from=construction /app/public ./public
# La boutique n'a pas besoin des droits d'administrateur : elle n'écrit que dans /donnees.
RUN mkdir /donnees && chown node:node /donnees
USER node
VOLUME /donnees
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/sante').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
