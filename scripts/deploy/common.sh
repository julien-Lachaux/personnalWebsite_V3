#!/usr/bin/env bash
# Fonctions et variables communes aux scripts de déploiement (à sourcer, pas à exécuter).
#
# Variables d'environnement reconnues :
#   DEPLOY_DIR  dossier de déploiement qui porte .env.prod (défaut /opt/siteperso-v3)
#   DRY_RUN=1   ne modifie rien
#   DEPLOY_COMPOSE  commande compose, mots séparés par des espaces (défaut « docker compose » ; sur le VPS
#               sous Podman sans privilèges : « docker-compose », qui parle à l'API de Podman par DOCKER_HOST)

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/siteperso-v3}"
ENV_FILE="${DEPLOY_DIR}/.env.prod"
# Pile de la production tout statique (lot 33) : Caddy seul, site dans DEPLOY_DIR/site.
STATIC_COMPOSE_FILE="${REPO_DIR}/docker/compose.vps-static.yml"
DEPLOY_COMPOSE="${DEPLOY_COMPOSE:-docker compose}"
DRY_RUN="${DRY_RUN:-0}"

# Branche de production (git flow, décision de Julien du 19 nov. 2026) : la production se déploie
# depuis main, jamais depuis develop ni depuis une branche de travail. Volontairement non
# surchargeable.
DEPLOY_BRANCH=main

log() { printf '[deploy] %s\n' "$*"; }
die() {
  printf '[deploy] ERREUR : %s\n' "$*" >&2
  exit 1
}

# Commande compose de la pile statique (deploy-static.sh, wip.sh) ; l'environnement facultatif n'est lu
# que s'il existe.
static_compose() {
  local cmd files=(-f "${STATIC_COMPOSE_FILE}")
  read -r -a cmd <<<"${DEPLOY_COMPOSE}"
  if [ -f "${ENV_FILE}" ]; then
    files+=(--env-file "${ENV_FILE}")
  fi
  STATIC_SITE_DIR="${DEPLOY_DIR}/site" "${cmd[@]}" "${files[@]}" "$@"
}

# DOCKER_HOST posé s'il manque sur le socket Podman de l'utilisateur, puis vérifié (socket unix:// présent).
#   setup_docker_host ssh     seulement sous sshd (SSH_CONNECTION) : ni session de connexion ni ~/.profile
#                             (deploy-static.sh, lancé par la commande forcée)
#   setup_docker_host always  aussi hors sshd (wip.sh) : après `su` vers le compte de l'appli, DOCKER_HOST
#                             manque et XDG_RUNTIME_DIR peut rester celui du compte d'origine (ignoré s'il
#                             n'appartient pas à l'utilisateur : /run/user/<uid>) ; le socket doit être
#                             inscriptible
setup_docker_host() {
  local scope="$1" socket runtime
  if [ "${scope}" = "ssh" ] && [ -z "${SSH_CONNECTION:-}" ]; then
    return 0
  fi
  if [ -z "${DOCKER_HOST:-}" ]; then
    runtime="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
    if [ "${scope}" = "always" ] && [ ! -O "${runtime}" ]; then
      runtime="/run/user/$(id -u)"
    fi
    DOCKER_HOST="unix://${runtime}/podman/podman.sock"
  fi
  export DOCKER_HOST
  case "${DOCKER_HOST}" in
  unix://*)
    socket="${DOCKER_HOST#unix://}"
    [ -S "${socket}" ] || die "DOCKER_HOST : aucun socket à ${socket} (systemctl --user enable --now podman.socket)"
    if [ "${scope}" = "always" ] && [ ! -w "${socket}" ]; then
      die "DOCKER_HOST : socket ${socket} non inscriptible (DOCKER_HOST d'un autre compte ? unset DOCKER_HOST)"
    fi
    ;;
  esac
}

# Refuse un dépôt qui n'est pas sur la branche de production (en DRY_RUN=1 : avertit seulement,
# pour pouvoir répéter la procédure depuis n'importe quelle branche).
require_deploy_branch() {
  local current
  current="$(git -C "${REPO_DIR}" symbolic-ref --quiet --short HEAD 2>/dev/null || true)"
  [ "${current}" = "${DEPLOY_BRANCH}" ] && return 0
  current="${current:-HEAD détachée ou dépôt git absent}"
  if [ "${DRY_RUN}" = "1" ]; then
    log "(dry-run) dépôt sur « ${current} », pas sur ${DEPLOY_BRANCH} : une vraie exécution s'arrêterait ici"
    return 0
  fi
  die "dépôt sur « ${current} » : la production se déploie depuis ${DEPLOY_BRANCH} uniquement (git -C ${REPO_DIR} switch ${DEPLOY_BRANCH})"
}
