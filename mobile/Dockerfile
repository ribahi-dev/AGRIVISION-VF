# Version de l'application pour navigateur. Contexte de construction : la racine du dépôt.
FROM node:22-slim AS construction
WORKDIR /projet/mobile
COPY mobile/package.json mobile/package-lock.json ./
COPY mobile/modules modules
# Connexion instable : on recommence, et le cache garde ce qui est déjà téléchargé.
RUN --mount=type=cache,target=/root/.npm \
    for essai in 1 2 3 4 5; do \
      npm ci --no-audit --no-fund --prefer-offline --maxsockets=5 && exit 0; \
      echo "Téléchargement interrompu, reprise ($essai/5)"; sleep 5; \
    done; exit 1
COPY ml/modele/modele.json ../ml/modele/
COPY mobile ./
# L'API répond à la même adresse que la page : pas d'adresse IP à écrire.
ENV EXPO_PUBLIC_API_URL=/api CI=1 EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1
RUN npx expo export --platform web --output-dir /site

FROM caddy:2-alpine
COPY infra/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=construction /site /srv
