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
- `apps/api/test/spillway-env.e2e-spec.ts` (nouveau, 23 tests) : surcharge résolue par compose, Caddyfile
  (corps identique), crochet en simulation (refus des entrées invalides, commandes de `up` et `down`, fichier
  d'environnement 600 et stable).
- `docs/deploiement.md` (section « Environnements Spillway ») et `CLAUDE.md` (structure).

## Vérifications
- Essai réel sous Podman sur le poste : réseau `edge` jetable, `env.sh up` complet (API saine, front généré et
  publié). Depuis un conteneur du réseau `edge` : `/` 200, `/en` 200, `/api/v1/health` 200, route inconnue 404,
  CSP et HSTS présentes ; `api:3000` et `postgres:5432` injoignables. `env.sh down` : aucun conteneur, volume,
  réseau, image ni fichier d'environnement restant.
- `vitest --project e2e` sur `spillway-env`, `prod-vps`, `local-stack-script` : 40/40 ; ESLint, typecheck de
  l'API, Prettier, `pnpm lint:shell`, `pnpm integrity` : verts.

## Décisions
- Caddy croit les `X-Forwarded-*` des pairs privés (`trusted_proxies static private_ranges`) : Traefik est sur
  `edge`, réseau privé ; sans cela l'API compterait le quota de tout l'environnement sous l'adresse de Traefik.
- Volumes et réseaux de compose nommés `env-<slug>_…` (trait bas) : le filet de sécurité de l'outil cherche
  `env-<slug>-…` et ne les voit pas ; `down` les supprime donc lui-même (`--volumes`).
- Pas de second environnement simultané lancé sur le poste (une seule pile complète à la fois sous Podman) :
  l'indépendance des bases tient aux projets compose distincts, déjà démontrée par `verify-envs.sh` du serveur.

## Points ouverts
- **Bloquant pour l'essai sur le serveur** : le fournisseur compose installé sur `vps-dev-1` est
  `podman-compose` 1.3.0, qui refuse la surcharge. Démonstration (copie de `compose.prod.yml` et
  `compose.spillway.yml` dans un dossier temporaire du serveur, chemins absolus) :
  `podman-compose -p env-demo -f …/compose.prod.yml -f …/compose.spillway.yml config` →
  `yaml.constructor.ConstructorError: could not determine a constructor for the tag '!reset'`
  (`compose.spillway.yml`, ligne 15). Il faut `docker-compose` 2.24 ou plus comme fournisseur (installé par
  root, hors du dossier de l'agent ; c'est déjà celui de la production sous Podman, `compose.vps.yml`) et le
  socket Podman de l'utilisateur des agents (`systemctl --user enable --now podman.socket`, inactif
  aujourd'hui). Décision de Julien attendue.
- Redémarrage du serveur : les conteneurs rootless ne reviennent que si `podman-restart.service` (utilisateur)
  est actif ; à décider côté serveur.
- Ensuite : `spillway-env up` d'une branche réelle sur le serveur, vérification visuelle et parcours e2e sur
  son URL.
