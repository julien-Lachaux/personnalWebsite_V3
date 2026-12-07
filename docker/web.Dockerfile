# Image de GÉNÉRATION du front (BF-13) : elle ne sert rien. Au lancement (`compose run web-build`),
# elle lance `nuxt generate` contre l'API de la pile (déjà migrée, seedée et saine), relève les
# empreintes CSP des pages et publie le résultat dans le volume du site (scripts/deploy/web-generate.sh).
# Caddy sert ce volume en lecture seule : aucun serveur Node du front en production (docs/05, D2).
# Même image de base que l'API (épinglée par digest ; elle doit rester celle de `devEngines.runtime`,
# d'où `--no-runtime` : pnpm ne télécharge pas Node, déjà fourni par l'image).
ARG NODE_IMAGE=docker.io/library/node:26.14.0-alpine@sha256:454d0b047f8c94058fee4e5c4c05c6ff84eb61989321c334cbb6f343f295a9eb

# --- deps : dépendances du front et des contrats (lockfile figé) --------------------------
FROM ${NODE_IMAGE} AS deps
ENV CI=true
WORKDIR /repo
RUN npm install --global pnpm@12.26.0 --no-fund --no-audit
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
# `--ignore-scripts` : pas de `nuxt prepare` ici (les sources n'y sont pas encore) ; la génération le fait.
RUN pnpm install --frozen-lockfile --ignore-scripts --no-runtime --filter @siteperso/web...

# --- build : contrats compilés (le front les lit dans leur dist/) -------------------------
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/contracts packages/contracts
RUN pnpm --filter @siteperso/contracts build
COPY apps/web apps/web

# --- runtime : sources et outils de génération, utilisateur non root ----------------------
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    CI=true \
    SITE_DIR=/site
WORKDIR /repo
COPY --from=build /repo /repo
COPY scripts/deploy/web-generate.sh scripts/deploy/csp-hashes.mjs /opt/deploy/
# /site : volume du site. Créé et possédé par `node` ici pour que Docker initialise le volume avec ces
# droits (le conteneur tourne sans privilège et en lecture seule, sauf ce volume et des tmpfs).
# `apps/web` appartient à `node` (Nuxt y écrit .nuxt, .output et ses caches).
RUN mkdir -p /site && chown node:node /site && chown -R node:node /repo/apps/web \
    && chmod 755 /opt/deploy/web-generate.sh
USER node
WORKDIR /repo/apps/web
CMD ["/opt/deploy/web-generate.sh"]
