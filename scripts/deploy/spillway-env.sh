#!/usr/bin/env bash
# Crochet des environnements Spillway (une branche = un environnement sur le serveur de dev), appelé par
# .spillway/env.sh, lui-même lancé par l'outil `spillway-env` du serveur depuis le worktree de la branche.
# Même pile que la production et la pile locale (docker/compose.prod.yml, images de l'API et du front,
# publication du front par site.sh), plus docker/compose.spillway.yml : aucun port publié, Caddy en HTTP
# simple derrière Traefik (docker/Caddyfile.spillway), base jetable propre à l'environnement.
#
# Usage : spillway-env.sh up | down
#   up    construit et démarre l'environnement, attend la santé de l'API, génère et publie le front ;
#         idempotent (reconstruit et republie) ; l'outil du serveur attend ensuite l'URL publique.
#   down  supprime conteneurs, réseaux, volumes (base comprise), images de l'environnement et son
#         fichier d'environnement.
#
# Variables posées par `spillway-env` (contrat du serveur) :
#   SPILLWAY_ENV_SLUG      étiquette DNS de l'environnement (minuscules, chiffres, tirets)
#   SPILLWAY_ENV_NAME      env-<slug> : nom du projet compose, préfixe des conteneurs et alias du web
#   SPILLWAY_ENV_HOST      nom d'hôte public de l'environnement
#   SPILLWAY_ENV_URL       https://<hôte> : origine CORS de l'API, URL canonique des pages générées
#   SPILLWAY_EDGE_NETWORK  réseau partagé avec Traefik (externe à la pile)
# Variables reconnues :
#   SPILLWAY_ENV_FILE   fichier d'environnement (défaut .spillway/.env.local, ignoré par git, droits 600)
#   DRY_RUN=1           affiche les commandes de compose et du moteur au lieu de les exécuter ; le fichier
#                       d'environnement est quand même écrit (compose le lit, les tests le vérifient)
#   CONTAINER_ENGINE    podman ou docker (scripts/container-engine.sh) ; absent, podman quand le client
#                       docker n'a pas de démon (serveur Spillway : client installé avec docker-compose)
#   SPILLWAY_WAIT_SECONDS  délai d'attente de la santé de l'API (défaut 300)
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${SPILLWAY_ENV_FILE:-${REPO_DIR}/.spillway/.env.local}"
DRY_RUN="${DRY_RUN:-0}"
WAIT_SECONDS="${SPILLWAY_WAIT_SECONDS:-300}"
# shellcheck source=scripts/container-engine.sh
source "${REPO_DIR}/scripts/container-engine.sh"

log() { printf '[spillway] %s\n' "$*"; }
die() {
  printf '[spillway] ERREUR : %s\n' "$*" >&2
  exit 1
}
usage() {
  printf 'Usage : %s up | down\n' "$(basename "$0")" >&2
}

run() {
  if [ "${DRY_RUN}" = "1" ]; then
    log "(dry-run) $*"
  else
    "$@"
  fi
}

# Les valeurs reçues finissent dans le fichier d'environnement et dans des noms de conteneurs et d'images :
# chacune est vérifiée contre une forme stricte, rien d'autre n'est accepté.
validate_input() {
  local slug="${SPILLWAY_ENV_SLUG:-}" name="${SPILLWAY_ENV_NAME:-}" host="${SPILLWAY_ENV_HOST:-}"
  local url="${SPILLWAY_ENV_URL:-}" edge="${SPILLWAY_EDGE_NETWORK:-}"
  [[ "${slug}" =~ ^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$ ]] ||
    die "SPILLWAY_ENV_SLUG invalide : « ${slug} » (minuscules, chiffres et tirets, 63 caractères au plus)"
  [ "${name}" = "env-${slug}" ] || die "SPILLWAY_ENV_NAME vaut « ${name} » : attendu env-${slug}"
  [[ "${host}" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || die "SPILLWAY_ENV_HOST invalide : « ${host} »"
  [ "${host%%.*}" = "${slug}" ] || die "SPILLWAY_ENV_HOST (« ${host} ») ne commence pas par ${slug}."
  [ "${url}" = "https://${host}" ] || die "SPILLWAY_ENV_URL vaut « ${url} » : attendu https://${host}"
  [[ "${edge}" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*$ ]] || die "SPILLWAY_EDGE_NETWORK invalide : « ${edge} »"
}

random_secret() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 24
  else
    head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n'
  fi
}

# Mot de passe déjà présent dans le fichier d'environnement (conservé d'un `up` à l'autre : la base de
# l'environnement a été initialisée avec lui), sinon une nouvelle valeur.
existing_or_new_secret() {
  local value=""
  if [ -f "${ENV_FILE}" ]; then
    value="$(sed -n "s/^$1=\([0-9a-f]\{48\}\)$/\1/p" "${ENV_FILE}" | tail -n 1)"
  fi
  if [ -z "${value}" ]; then
    value="$(random_secret)"
  fi
  printf '%s' "${value}"
}

# (Ré)écrit le fichier d'environnement de la pile : valeurs reçues du serveur, mots de passe propres à
# l'environnement, adresse de contact placeholder (jamais une vraie adresse : la page est un essai).
# Aussi avant `down` : compose.prod.yml exige ces variables même pour arrêter la pile.
write_env_file() {
  local owner_password api_password
  owner_password="$(existing_or_new_secret POSTGRES_PASSWORD)"
  api_password="$(existing_or_new_secret API_DB_PASSWORD)"
  mkdir -p "$(dirname "${ENV_FILE}")"
  (
    umask 077
    cat >"${ENV_FILE}.tmp" <<EOF
# Généré par scripts/deploy/spillway-env.sh pour ${SPILLWAY_ENV_NAME} : ne pas modifier, jamais commité.
COMPOSE_PROJECT_NAME=${SPILLWAY_ENV_NAME}
SPILLWAY_ENV_NAME=${SPILLWAY_ENV_NAME}
SPILLWAY_EDGE_NETWORK=${SPILLWAY_EDGE_NETWORK}
SITE_DOMAIN=${SPILLWAY_ENV_HOST}
CORS_ORIGIN=${SPILLWAY_ENV_URL}
PUBLIC_SITE_URL=${SPILLWAY_ENV_URL}
WEB_CONTACT_EMAIL=contact@example.org
WEB_CONTACT_PHONE="+33 6 00 00 00 00"
POSTGRES_PASSWORD=${owner_password}
API_DB_PASSWORD=${api_password}
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW_MS=60000
WIP_MODE=off
EOF
    mv "${ENV_FILE}.tmp" "${ENV_FILE}"
  )
}

COMPOSE=()
init_compose() {
  COMPOSE=("${ENGINE}" compose -p "${SPILLWAY_ENV_NAME}"
    -f "${REPO_DIR}/docker/compose.prod.yml"
    -f "${REPO_DIR}/docker/compose.spillway.yml"
    --env-file "${ENV_FILE}")
}

api_image() { printf 'localhost/siteperso-api:%s' "${SPILLWAY_ENV_NAME}"; }
web_image() { printf 'localhost/siteperso-web-build:%s' "${SPILLWAY_ENV_NAME}"; }

# Fonction attendue par site.sh. Sous podman, docker-compose construit sans BuildKit et ignorerait
# docker/web.Dockerfile.dockerignore : l'image du front est construite par `podman build`, avec son
# fichier d'exclusion et l'étiquette de l'environnement (comme scripts/deploy/local-stack.sh).
compose() {
  if [ "${ENGINE}" = podman ] && [ "$*" = "build web-build" ]; then
    podman build \
      --file "${REPO_DIR}/docker/web.Dockerfile" \
      --ignorefile "${REPO_DIR}/docker/web.Dockerfile.dockerignore" \
      --tag "$(web_image)" \
      "${REPO_DIR}"
    return
  fi
  "${COMPOSE[@]}" "$@"
}

# Santé de l'API lue par le moteur (healthcheck de compose.prod.yml) : aucun port n'est publié sur l'hôte.
wait_for_api() {
  local id status deadline
  deadline=$((SECONDS + WAIT_SECONDS))
  log "attente de la santé de l'API (${WAIT_SECONDS} s au plus)"
  while :; do
    id="$("${COMPOSE[@]}" ps -q api 2>/dev/null || true)"
    status=""
    if [ -n "${id}" ]; then
      status="$("${ENGINE}" inspect --format '{{.State.Health.Status}}' "${id}" 2>/dev/null || true)"
    fi
    if [ "${status}" = healthy ]; then
      break
    fi
    if [ "${SECONDS}" -ge "${deadline}" ]; then
      "${COMPOSE[@]}" ps --all >&2 || true
      die "l'API n'est pas saine après ${WAIT_SECONDS} s (état : ${status:-absent})"
    fi
    sleep 3
  done
  log "API saine"
}

command="${1:-}"
case "${command}" in
up | down) ;;
*)
  usage
  exit 2
  ;;
esac
[ "$#" -le 1 ] || {
  usage
  exit 2
}

validate_input
# Moteur : CONTAINER_ENGINE s'il est posé, sinon celui de container-engine.sh (docker s'il est installé),
# sauf quand la commande `docker` n'a aucun démon joignable et que podman est là. C'est le serveur Spillway
# (Podman sans privilèges) : son paquet docker-compose installe aussi le client docker, sans démon, et
# Traefik comme le réseau partagé vivent sous Podman.
if [ -z "${CONTAINER_ENGINE:-}" ] && command -v podman >/dev/null 2>&1 &&
  command -v docker >/dev/null 2>&1 && ! docker info >/dev/null 2>&1; then
  export CONTAINER_ENGINE=podman
fi
ENGINE="$(container_engine)" || die "aucun moteur de conteneurs utilisable"
if [ "${ENGINE}" = podman ]; then
  # Bandeau « Executing external compose provider » de `podman compose` coupé.
  export PODMAN_COMPOSE_WARNING_LOGS=false
fi
"${ENGINE}" compose version >/dev/null 2>&1 ||
  die "« ${ENGINE} compose » est introuvable (fournisseur docker-compose 2.24 ou plus requis : !reset, !override)"

write_env_file
init_compose

# shellcheck source=scripts/deploy/site.sh
. "${REPO_DIR}/scripts/deploy/site.sh"

case "${command}" in
up)
  if [ "${DRY_RUN}" != "1" ]; then
    "${ENGINE}" network inspect "${SPILLWAY_EDGE_NETWORK}" >/dev/null 2>&1 ||
      die "réseau ${SPILLWAY_EDGE_NETWORK} introuvable : il est créé par l'outillage du serveur (Traefik)"
  fi
  log "démarrage de ${SPILLWAY_ENV_NAME} (${SPILLWAY_ENV_URL})"
  run "${COMPOSE[@]}" up -d --build --remove-orphans
  if [ "${DRY_RUN}" = "1" ]; then
    log "(dry-run) attendrait la santé de l'API"
  else
    wait_for_api
  fi
  publish_site
  log "${SPILLWAY_ENV_NAME} prêt : ${SPILLWAY_ENV_URL}"
  ;;
down)
  log "suppression de ${SPILLWAY_ENV_NAME} (conteneurs, réseaux, volumes, images)"
  run "${COMPOSE[@]}" down --volumes --remove-orphans
  # Une image déjà absente (environnement jamais construit) ne bloque pas la suppression du reste.
  run "${ENGINE}" image rm --force "$(api_image)" "$(web_image)" || log "images déjà absentes"
  run rm -f "${ENV_FILE}"
  ;;
esac
