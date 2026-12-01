# Lot 67 : environnements Spillway (une branche = un environnement sur le serveur de dev)

Écrit par la session principale (et non par un agent dev-devops dans herdr) : à signaler à Julien.

## Fait
- `.spillway/env.sh` : crochet `up|down` du contrat de l'outil `spillway-env` du serveur ; délègue à
  `scripts/deploy/spillway-env.sh`, que shellcheck analyse avec les autres scripts (`lint:shell` sans changement).
- `scripts/deploy/spillway-env.sh` : vérifie chaque variable reçue (slug DNS, `env-<slug>`, hôte qui commence par
  le slug, URL `https://<hôte>`, nom de réseau), écrit `.spillway/.env.local` (600, ignoré par git, mots de passe
  conservés d'un `up` à l'autre), puis :
  - `up` : `compose up -d --build --remove-orphans`, attente du healthcheck de l'API par le moteur (aucun port
    sur l'hôte), publication du front par `site.sh` (image du front construite par `podman build` sous Podman,
    étiquette de l'environnement, comme `local-stack.sh`) ;
  - `down` : `compose down --volumes --remove-orphans`, suppression des images `env-<slug>` et du fichier
    d'environnement.
- `docker/compose.spillway.yml` : surcharge de `compose.prod.yml` (aucun port, Caddy seul sur `edge` externe
  sous l'alias `env-<slug>-web`, images `localhost/siteperso-*:env-<slug>`, `oom_score_adj` de la variante VPS,
  `label=disable`).
- `docker/Caddyfile.spillway` : HTTP simple sur le port 80, `auto_https off`, corps du site identique à
  `docker/Caddyfile`.
- `apps/api/test/spillway-env.e2e-spec.ts` (nouveau, 25 tests) : surcharge résolue par compose, Caddyfile
  (corps identique), crochet en simulation (refus des entrées invalides, commandes de `up` et `down`, fichier
  d'environnement 600 et stable, choix du moteur).
- `docs/deploiement.md` (section « Environnements Spillway ») et `CLAUDE.md` (structure).

## Vérifications
- Essai réel sous Podman sur le poste : réseau `edge` jetable, `env.sh up` complet (API saine, front généré et
  publié). Depuis un conteneur du réseau `edge` : `/` 200, `/en` 200, `/api/v1/health` 200, route inconnue 404,
  CSP et HSTS présentes ; `api:3000` et `postgres:5432` injoignables. `env.sh down` : aucun conteneur, volume,
  réseau, image ni fichier d'environnement restant.
- `vitest --project e2e` sur `spillway-env`, `prod-vps`, `local-stack-script` : 40/40 ; ESLint, typecheck de
  l'API, Prettier, `pnpm lint:shell`, `pnpm integrity` : verts.
- Essai réel sur `vps-dev-1` (1er déc. 2026), après installation de `docker-compose` 2.26 par Julien et activation de
  `podman.socket` pour `spillway-agent` : `spillway-env up <clone> lot/67-env-spillway` (branche apportée par un
  bundle git, rien poussé) → API saine, front généré et publié, URL servie par Traefik. Depuis le poste : `/`,
  `/en`, `/accessibilite`, `/en/accessibility`, `/api/v1/health`, `/api/v1/cv?lang=en`, `sitemap.xml`,
  `robots.txt` en 200 ; route inconnue 404 (HTML), route d'API inconnue 404 `problem+json`, `POST` 405 ; CSP,
  HSTS, `nosniff`, `no-referrer` ; canonique et hreflang sur l'URL de l'environnement. Navigateur : pages FR
  et EN hydratées, thème clair conservé d'une page à l'autre, console vide (aucune violation de CSP), aucune
  ressource en erreur. Les parcours Playwright du dépôt ne visent que le site généré sur les fixtures
  (`localhost`, `page.route`) : ils ne tournent pas contre une URL distante.

## Décisions
- Caddy croit les `X-Forwarded-*` des pairs privés (`trusted_proxies static private_ranges`) : Traefik est sur
  `edge`, réseau privé ; sans cela l'API compterait le quota de tout l'environnement sous l'adresse de Traefik.
- Volumes et réseaux de compose nommés `env-<slug>_…` (trait bas) : le filet de sécurité de l'outil cherche
  `env-<slug>-…` et ne les voit pas ; `down` les supprime donc lui-même (`--volumes`).
- Pas de second environnement simultané lancé sur le poste (une seule pile complète à la fois sous Podman) :
  l'indépendance des bases tient aux projets compose distincts, déjà démontrée par `verify-envs.sh` du serveur.

## Points ouverts
- Correction faite pendant l'essai (`be0f8e6`) : le paquet docker-compose du serveur installe aussi le client
  `docker`, sans démon ; le crochet retenait docker et le réseau `edge` restait introuvable. Il prend désormais
  podman quand `docker info` échoue et que podman est là (deux tests).
- **Disque du serveur très lent** : 20 écritures synchrones de 4 Ko en 14,6 s (≈ 0,7 s chacune), pression d'E/S
  à 70 % (`/proc/pressure/io`), ≈ 16 écritures par seconde au plus, sans écriture différée en attente. Chaque
  `podman exec` écrit plusieurs fois dans la base SQLite de Podman : 11 à 16 s pour un `exec true`. Le
  healthcheck de l'API (délai 3 s) échoue donc en continu (« unhealthy ») alors que l'API répond ; un nouvel
  `up` du même environnement attendrait la santé jusqu'au délai (300 s) puis échouerait. À voir côté serveur
  (hébergeur, mesure `fio`) ; à défaut, allonger les délais des healthchecks dans `compose.spillway.yml`.
- Redémarrage du serveur : les conteneurs rootless ne reviennent que si `podman-restart.service` (utilisateur)
  est actif (inactif aujourd'hui) ; à décider côté serveur.
- L'environnement `lot-67-env-spillway` reste en place pour la relecture de Julien
  (`spillway-env down lot-67-env-spillway` pour le supprimer).
