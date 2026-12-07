#!/usr/bin/env bash
# Conteneurs orphelins : projets compose `siteperso-v3-*` dont le worktree n'existe plus (fin de lot sans
# `pnpm db:down` ni `pnpm stack:down`, décision du 25 nov. 2026). Chaque projet laisse sinon son PostgreSQL de
# test et son serveur Playwright, avec un healthcheck toutes les 2 s.
#   env-orphans.sh             simulation : liste les projets orphelins, n'arrête rien
#   env-orphans.sh --confirm   arrête (stop) puis supprime (rm) les conteneurs de ces projets ; aucun volume
# Un projet appartient à un worktree si le COMPOSE_PROJECT_NAME de son `.env` racine, de
# `docker/.env.local` (pile locale) ou de `docker/.env.vps-test` (pile d'essai VPS) le nomme ; sans `.env`, le nom par défaut est `siteperso-v3`
# (docker-compose.yml). Les projets de déploiement (`siteperso-v3-prod`, `siteperso-v3-static`) ne sont
# jamais touchés. Moteur : scripts/container-engine.sh (podman ou docker).
# Code de sortie : 0 (rien à faire, simulation ou nettoyage réussi), 1 (erreur), 2 (usage).
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/container-engine.sh
source "${root}/scripts/container-engine.sh"

usage() {
  echo "Usage : $(basename "$0") [--confirm]" >&2
  exit 2
}

confirm=0
if [ "$#" -gt 1 ]; then
  usage
fi
case "${1:-}" in
'') ;;
--confirm) confirm=1 ;;
*) usage ;;
esac

engine="$(container_engine "${root}/.env")"

# Noms de projet portés par un worktree (un par ligne).
known_projects() {
  local dir file name found
  while IFS= read -r dir; do
    [ -d "${dir}" ] || continue
    found=0
    for file in "${dir}/.env" "${dir}/docker/.env.local" "${dir}/docker/.env.vps-test"; do
      if [ -f "${file}" ]; then
        name="$(read_compose_project_name "${file}")"
        if [ -n "${name}" ]; then
          echo "${name}"
          found=1
        fi
      fi
    done
    if [ "${found}" -eq 0 ]; then
      echo 'siteperso-v3'
    fi
  done < <(git -C "${root}" worktree list --porcelain | sed -n 's/^worktree //p')
}

# Projets compose présents (conteneurs arrêtés compris), un par ligne, sans doublon.
present_projects() {
  "${engine}" ps -a --format '{{.Labels}}' |
    sed -n 's/.*com\.docker\.compose\.project=\([^,]*\).*/\1/p' |
    sort -u
}

known="$(known_projects)"
orphans=()
while IFS= read -r project; do
  case "${project}" in
  siteperso-v3-prod | siteperso-v3-static) continue ;;
  siteperso-v3-*) ;;
  *) continue ;;
  esac
  if ! grep -qxF -- "${project}" <<<"${known}"; then
    orphans+=("${project}")
  fi
done < <(present_projects)

if [ "${#orphans[@]}" -eq 0 ]; then
  echo "Aucun projet compose orphelin."
  exit 0
fi

for project in "${orphans[@]}"; do
  mapfile -t ids < <("${engine}" ps -a --filter "label=com.docker.compose.project=${project}" --format '{{.ID}}')
  if [ "${confirm}" -eq 0 ]; then
    echo "Orphelin (simulation) : ${project} (${#ids[@]} conteneur(s))"
    continue
  fi
  if [ "${#ids[@]}" -eq 0 ]; then
    echo "Projet déjà disparu, rien à arrêter : ${project}"
    continue
  fi
  echo "Arrêt de ${project}…"
  "${engine}" stop "${ids[@]}"
  "${engine}" rm "${ids[@]}"
done

if [ "${confirm}" -eq 0 ]; then
  echo "Simulation : rien n'a été arrêté. Relancer avec --confirm pour arrêter ces projets."
fi
