#!/usr/bin/env bash
# Mode travaux de la production tout statique (lot 99) : une commande, lancée par le compte de l'appli, depuis
# n'importe quel dossier (le fichier compose se résout depuis l'emplacement de ce script).
#
# Usage :
#   wip.sh on       WIP_MODE=on dans DEPLOY_DIR/.env.prod, recrée le seul Caddy, vérifie le mode effectif
#   wip.sh off      WIP_MODE=off, idem
#   wip.sh status   mode écrit dans le fichier et mode effectif du conteneur, sans rien modifier
#
# Pile : docker/compose.vps-static.yml (la seule de la production depuis le lot 33 ; la pile complète
# compose.prod.yml + compose.vps.yml n'y tourne plus et garde la commande manuelle de docs/deploiement.md).
#
# `on` et `off` : la ligne WIP_MODE est remplacée (ou ajoutée), les autres lignes, les droits et le
# propriétaire du fichier sont gardés, écriture atomique (fichier temporaire voisin puis renommage). Avant toute
# écriture : fichier présent (absent : refusé, même pour `off`, voir docs/deploiement.md), dossier du site
# présent, configuration du mode validée par docker/caddy-start.sh --check (clé de 32 caractères au moins pour
# `on`, mêmes règles qu'au démarrage du conteneur), moteur compose qui répond. Les variables WIP_* du shell
# appelant sont retirées : compose les ferait passer avant le fichier. La clé n'est jamais affichée.
#
# Variables d'environnement :
#   DEPLOY_DIR, DEPLOY_COMPOSE  comme deploy-static.sh ; absentes, lues dans ~/.config/siteperso-deploy.env
#                               s'il existe (le fichier des variables du serveur, lot 76)
#   DOCKER_HOST                 posé s'il manque sur le socket Podman de l'utilisateur, sous sshd ou non (`su`)
#   CADDY_WAIT                  secondes d'attente de Caddy après sa recréation (défaut 20)
#   DRY_RUN=1                   on, off : valide et affiche le plan, ni écriture ni appel au moteur ; sans
#                               effet sur status, qui interroge le moteur (version, ps, exec) sans rien modifier
# Codes de sortie : 0 terminé (status : aucun écart) ; 1 erreur, ou écart signalé par status ; 2 usage.
set -euo pipefail

usage() {
  printf 'Usage : %s on|off|status\n' "$(basename "$0")" >&2
  exit 2
}

[ "$#" -eq 1 ] || usage
case "$1" in
on | off | status) action="$1" ;;
*) usage ;;
esac

# Variables du serveur : l'environnement d'abord, le fichier ne complète que ce qui manque.
server_env="${HOME:-}/.config/siteperso-deploy.env"
if [ -f "${server_env}" ]; then
  for name in DEPLOY_DIR DEPLOY_COMPOSE; do
    if [ -z "${!name:-}" ]; then
      value="$(
        set -a
        # shellcheck source=/dev/null
        . "${server_env}"
        printf '%s' "${!name:-}"
      )"
      if [ -n "${value}" ]; then
        export "${name}=${value}"
      fi
    fi
  done
fi
[ -n "${DEPLOY_DIR:-}" ] || unset DEPLOY_DIR
[ -n "${DEPLOY_COMPOSE:-}" ] || unset DEPLOY_COMPOSE

# shellcheck source=scripts/deploy/common.sh
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"

unset WIP_MODE WIP_KEY WIP_STATUS WIP_RETRY_AFTER WIP_API
SELF="${REPO_DIR}/scripts/deploy/wip.sh"
CADDY_WAIT="${CADDY_WAIT:-20}"
[[ "${CADDY_WAIT}" =~ ^[0-9]+$ ]] || die "CADDY_WAIT invalide : « ${CADDY_WAIT} » (nombre de secondes)"

read -r -a compose_words <<<"${DEPLOY_COMPOSE}"
[ "${#compose_words[@]}" -gt 0 ] || die "DEPLOY_COMPOSE est vide"
command -v "${compose_words[0]}" >/dev/null 2>&1 || die "${compose_words[0]} est introuvable (DEPLOY_COMPOSE)"

# Valeur d'une variable de .env.prod (dernière ligne, guillemets simples ou doubles retirés comme compose).
env_value() {
  local value
  [ -f "${ENV_FILE}" ] || return 0
  value="$(sed -n "s/^[[:space:]]*$1=//p" "${ENV_FILE}" | tail -n 1 | tr -d '\r')"
  if [[ "${value}" =~ ^\"(.*)\"$ ]] || [[ "${value}" =~ ^\'(.*)\'$ ]]; then
    value="${BASH_REMATCH[1]}"
  fi
  printf '%s' "${value}"
}

# Mode écrit dans le fichier (ligne absente ou fichier absent : off, défaut de compose.vps-static.yml).
written_mode() {
  local value
  value="$(env_value WIP_MODE)"
  if [ -z "${value}" ]; then
    printf 'off (défaut)'
  else
    printf '%s' "${value}"
  fi
}

# Mode effectif du conteneur : on, off, ou « arrêté » (absent ou pas en marche).
effective_mode() {
  local running value
  running="$(static_compose ps -q --status running caddy 2>/dev/null)" || running=''
  if [ -z "${running}" ]; then
    printf 'arrêté'
    return 0
  fi
  value="$(static_compose exec -T caddy printenv WIP_MODE 2>/dev/null | tr -d '\r')" || value=''
  printf '%s' "${value:-inconnu}"
}

describe_mode() {
  case "$1" in
  on) printf 'en marche, mode travaux actif (site fermé au public)' ;;
  off) printf 'en marche, mode travaux éteint (site ouvert)' ;;
  arrêté) printf "arrêté ou absent : le site ne répond pas (pages de secours du Caddy de l'hôte)" ;;
  *) printf 'en marche, mode inconnu (« %s »)' "$1" ;;
  esac
}

check_engine() {
  static_compose version >/dev/null || die "« ${DEPLOY_COMPOSE} » ne répond pas à « version » (DOCKER_HOST=${DOCKER_HOST:-}) : rien n'a été modifié"
  static_compose ps >/dev/null || die "le moteur compose ne répond pas à « ps » (DOCKER_HOST=${DOCKER_HOST:-}) : rien n'a été modifié"
}

# --- status ---------------------------------------------------------------------------------------
if [ "${action}" = "status" ]; then
  setup_docker_host always
  check_engine
  written="$(written_mode)"
  effective="$(effective_mode)"
  if [ -f "${ENV_FILE}" ]; then
    log "fichier : WIP_MODE=${written} (${ENV_FILE})"
  else
    log "fichier : WIP_MODE=${written} (${ENV_FILE} absent)"
  fi
  log "conteneur caddy : ${effective} ($(describe_mode "${effective}"))"
  if [ "${written%% *}" != "${effective}" ]; then
    printf '[deploy] ÉCART : le fichier dit %s, Caddy est %s. Pour appliquer le fichier : bash %s %s\n' \
      "${written%% *}" "${effective}" "${SELF}" "${written%% *}" >&2
    exit 1
  fi
  exit 0
fi

# --- on, off : vérifications avant toute écriture -------------------------------------------------
[ ! -L "${ENV_FILE}" ] || die "${ENV_FILE} est un lien symbolique : refusé (éditer le fichier réel à la main)"
[ -f "${ENV_FILE}" ] || die "${ENV_FILE} est absent (DEPLOY_DIR=${DEPLOY_DIR}) : rien n'est créé ; sans fichier, le mode travaux est éteint par défaut (docs/deploiement.md, « Mode travaux »)"
[ -w "${ENV_FILE}" ] || die "${ENV_FILE} n'est pas inscriptible par $(id -un)"
[ -d "${DEPLOY_DIR}/site" ] || die "${DEPLOY_DIR}/site est absent : aucun site déployé (scripts/deploy/deploy-static.sh d'abord)"

# Validation partagée avec le démarrage du conteneur ; la clé passe par l'environnement du sous-shell,
# jamais par la ligne de commande (visible dans ps).
if ! (
  export WIP_MODE="${action}"
  WIP_KEY="$(env_value WIP_KEY)" WIP_STATUS="$(env_value WIP_STATUS)"
  WIP_RETRY_AFTER="$(env_value WIP_RETRY_AFTER)" WIP_API="$(env_value WIP_API)"
  export WIP_KEY WIP_STATUS WIP_RETRY_AFTER WIP_API
  sh "${REPO_DIR}/docker/caddy-start.sh" --check
); then
  die "configuration du mode travaux refusée (${ENV_FILE}) : rien n'a été modifié"
fi

if [ "${DRY_RUN}" = "1" ]; then
  log "(dry-run) WIP_MODE=${action} serait écrit dans ${ENV_FILE}, puis Caddy recréé (${STATIC_COMPOSE_FILE}, up -d caddy) et son mode effectif vérifié"
  exit 0
fi

setup_docker_host always
check_engine

# --- édition atomique -----------------------------------------------------------------------------
tmp="$(mktemp "${DEPLOY_DIR}/.env.prod.XXXXXX" 2>/dev/null)" \
  || die "${DEPLOY_DIR} non inscriptible par $(id -un) (fichier temporaire voisin de .env.prod) : rien n'a été modifié"
trap 'rm -f "${tmp}"' EXIT
awk -v mode="${action}" '
  /^[[:space:]]*WIP_MODE=/ { print "WIP_MODE=" mode; found = 1; next }
  { print }
  END { if (!found) print "WIP_MODE=" mode }
' "${ENV_FILE}" >"${tmp}"
if cmp -s "${tmp}" "${ENV_FILE}"; then
  log "${ENV_FILE} : WIP_MODE=${action} (inchangé)"
else
  chmod --reference="${ENV_FILE}" "${tmp}"
  chown --reference="${ENV_FILE}" "${tmp}" 2>/dev/null \
    || die "propriétaire de ${ENV_FILE} impossible à conserver : rien n'a été modifié"
  mv -f "${tmp}" "${ENV_FILE}"
  log "${ENV_FILE} : WIP_MODE=${action} écrit"
fi
rm -f "${tmp}"
trap - EXIT

# --- recréation de Caddy et contrôle --------------------------------------------------------------
fail_after_edit() {
  local effective
  effective="$(effective_mode)"
  die "WIP_MODE=${action} est écrit dans ${ENV_FILE}, mais $1. État du serveur : Caddy $(describe_mode "${effective}"). Relancer : bash ${SELF} ${action} (journal : ${DEPLOY_COMPOSE} -f ${STATIC_COMPOSE_FILE} logs caddy, avec STATIC_SITE_DIR=${DEPLOY_DIR}/site)"
}

log "Recréation du seul Caddy (ses variables sont lues à sa création)"
static_compose up -d caddy || fail_after_edit "la recréation de Caddy a échoué"

elapsed=0
effective="$(effective_mode)"
until [ "${effective}" = "${action}" ]; do
  if [ "${elapsed}" -ge "${CADDY_WAIT}" ]; then
    fail_after_edit "Caddy n'est pas en marche avec ce mode après ${CADDY_WAIT} s"
  fi
  sleep 1
  elapsed=$((elapsed + 1))
  effective="$(effective_mode)"
done
log "Terminé : mode travaux ${action} (effectif, Caddy en marche)"
