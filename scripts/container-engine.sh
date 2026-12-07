#!/usr/bin/env bash
# Moteur de conteneurs des scripts locaux (base de dev et de test, navigateurs des e2e, pile locale,
# nettoyage du CV PDF). À sourcer : définit container_engine [fichier .env], qui affiche le moteur retenu.
#   CONTAINER_ENGINE=podman|docker   impose le moteur : l'environnement d'abord, sinon la variable du
#   fichier .env passé en argument (le `.env` racine du worktree pour les scripts locaux, lu par
#   read_env_value) ; une valeur invalide échoue de la même façon, d'où qu'elle vienne ;
#   sinon docker s'il est installé (exécuteurs de la CI GitHub, sans `.env`), sinon podman (poste de
#   Julien, sans docker). Une machine qui a le client docker sans démon (vps-dev-1) pose
#   CONTAINER_ENGINE=podman dans son `.env` racine.
# Avec podman-docker, la commande `docker` est en fait podman (`docker --version` le dit) : le moteur
# retenu est alors podman, pour que ses réglages propres s'appliquent (SELinux, propriétaire des
# fichiers, oom_score_adj de la pile locale).
# Le déploiement de production (scripts/deploy/common.sh) reste sur docker.

container_engine() {
  local engine="${CONTAINER_ENGINE:-}" env_file="${1:-}"
  if [ -z "${engine}" ] && [ -n "${env_file}" ] && [ -f "${env_file}" ]; then
    engine="$(read_env_value CONTAINER_ENGINE "${env_file}")"
  fi
  if [ -z "${engine}" ]; then
    if command -v docker >/dev/null 2>&1; then
      engine=docker
    elif command -v podman >/dev/null 2>&1; then
      engine=podman
    else
      echo "ni podman ni docker n'est installé" >&2
      return 1
    fi
  fi
  case "${engine}" in
  podman | docker) ;;
  *)
    echo "CONTAINER_ENGINE invalide : ${engine} (podman ou docker)" >&2
    return 1
    ;;
  esac
  command -v "${engine}" >/dev/null 2>&1 || {
    echo "${engine} est introuvable" >&2
    return 1
  }
  if [ "${engine}" = docker ] && command -v podman >/dev/null 2>&1 &&
    docker --version 2>/dev/null | grep -qi podman; then
    engine=podman
  fi
  echo "${engine}"
}

# Valeur d'une variable (nom en clair : majuscules, chiffres, `_`) d'un fichier d'environnement : dernière
# occurrence, comme la lit compose (espaces autour, guillemets simples ou doubles, fin de ligne Windows
# retirés). Vide si absente.
read_env_value() {
  local value
  value="$(sed -n "s/^$1=//p" "$2" | tail -n 1 | tr -d '\r')"
  value="${value#"${value%%[![:space:]]*}"}"
  value="${value%"${value##*[![:space:]]}"}"
  case "${value}" in
  \"*\")
    value="${value#\"}"
    value="${value%\"}"
    ;;
  \'*\')
    value="${value#\'}"
    value="${value%\'}"
    ;;
  esac
  printf '%s' "${value}"
}

# Nom de projet compose (COMPOSE_PROJECT_NAME) d'un fichier d'environnement (read_env_value).
read_compose_project_name() {
  read_env_value COMPOSE_PROJECT_NAME "$1"
}
