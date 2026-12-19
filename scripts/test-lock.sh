#!/usr/bin/env bash
# Verrou des tests (lot 58, places multiples L114-03) : N jeux de tests au plus à la fois par machine,
# tous worktrees confondus (sémaphore à N places, une place = un fichier verrouillé par flock).
# Usage : scripts/test-lock.sh <commande…> ; rend le code de sortie de la commande.
#   TEST_LOCK_SLOTS nombre de places, entier positif (défaut 2) ou `auto`, lu dans l'environnement puis
#                   dans le `.env` racine du worktree (comme TEST_MAX_WORKERS) ; valeur invalide : arrêt
#                   (code 2). `auto` (lot 117) : min(cœurs / 4, Go de mémoire / 8), au moins 1 (cœurs :
#                   `nproc`, mémoire : `getconf _PHYS_PAGES` × `PAGESIZE`) ; 16 cœurs et 31 Go : 3.
#   TEST_LOCK_FILE  fichier de la place 1 (défaut ${XDG_RUNTIME_DIR:-/tmp}/siteperso-tests.lock, celui
#                   de l'ancien verrou à une place : un worktree resté sur l'ancien script occupe la
#                   place 1) ; place n > 1 : <fichier>.<n> ; le détenteur (worktree, pid, début) de
#                   chaque place est écrit dans <fichier de la place>.info
#   TEST_LOCK=0     désactive le verrou (CI si besoin)
#   TEST_LOCK_HELD  posée à 1 par le verrou : un appel imbriqué (ex. check -> hooks:test) passe directement
#   TEST_RUNNER     déport sur le runner (lot 146), environnement puis `.env` : absent, vide ou `off`,
#                   exécution locale sous le verrou ; `runq`, `runq-remote --project siteperso -- pnpm exec
#                   <commande…>` (file du runner, une tâche à la fois), son code rendu ; autre valeur : arrêt (code 2).
#                   Jamais de déport sous TEST_LOCK=0 ni TEST_LOCK_HELD=1.
#   TEST_RUNNER_FALLBACK  runner indisponible (code 69 de runq-remote, rien n'a tourné, ou runq-remote
#                   absent du PATH) : `local` (défaut, message puis exécution sur place sous le verrou)
#                   ou `fail` (code 69) ; autre valeur : arrêt (code 2). Tout autre code est rendu tel quel.
set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "usage : test-lock.sh <commande…>" >&2
  exit 2
fi

if [ "${TEST_LOCK:-1}" = "0" ] || [ "${TEST_LOCK_HELD:-}" = "1" ]; then
  exec "$@"
fi

env_file="$(dirname "${BASH_SOURCE[0]}")/../.env"

# Valeur d'un réglage : l'environnement s'il la définit, sinon la dernière affectation du `.env`
# racine, guillemets et espaces de bord retirés ; vide sinon.
setting() {
  local name="$1" value
  if [ -n "${!name+x}" ]; then
    printf '%s' "${!name}"
    return
  fi
  [ -f "$env_file" ] || return 0
  value="$(sed -n "s/^[[:space:]]*${name}[[:space:]]*=[[:space:]]*//p" "$env_file" | tail -n 1)"
  value="${value%"${value##*[![:space:]]}"}"
  value="${value#[\"\']}"
  value="${value%[\"\']}"
  printf '%s' "$value"
}

runner="$(setting TEST_RUNNER)"
case "$runner" in
  "" | off) ;;
  runq)
    fallback="$(setting TEST_RUNNER_FALLBACK)"
    fallback="${fallback:-local}"
    if [ "$fallback" != "local" ] && [ "$fallback" != "fail" ]; then
      echo "test-lock : TEST_RUNNER_FALLBACK invalide (« $fallback ») : local ou fail." >&2
      exit 2
    fi
    status=0
    if command -v runq-remote >/dev/null 2>&1; then
      # Sans exec : le code de runq-remote doit être lu (69 : rien n'a tourné sur le runner).
      # `pnpm exec` : sur le runner, la commande n'a pas node_modules/.bin dans son PATH (un
      # `sh -c 'turbo …'` y rend 127) ; pnpm exec l'y ajoute, comme un script pnpm en local.
      runq-remote --project siteperso -- pnpm exec "$@" || status=$?
    else
      echo "test-lock : runq-remote absent du PATH." >&2
      status=69
    fi
    if [ "$status" -ne 69 ]; then
      exit "$status"
    fi
    if [ "$fallback" = "fail" ]; then
      echo "test-lock : runner indisponible, rien n'a tourné (TEST_RUNNER_FALLBACK=fail)." >&2
      exit 69
    fi
    echo "test-lock : runner indisponible, exécution locale sous le verrou." >&2
    # La commande tourne ici : un test-lock.sh qu'elle lance sans TEST_LOCK_HELD (tests du verrou)
    # ne doit pas repartir vers le runner.
    export TEST_RUNNER=off
    ;;
  *)
    echo "test-lock : TEST_RUNNER invalide (« $runner ») : off ou runq." >&2
    exit 2
    ;;
esac

slots="$(setting TEST_LOCK_SLOTS)"
slots="${slots:-2}"
if [ "$slots" = "auto" ]; then
  # Un jeu de tests (TEST_MAX_WORKERS=2 processus Vitest, plus vue-tsc ou tsc et turbo) occupe environ
  # 4 cœurs et jusqu'à 8 Go : la plus petite des deux bornes, au moins une place.
  cores="$(nproc)"
  memory_gb=$(($(getconf _PHYS_PAGES) * $(getconf PAGESIZE) / 1024 / 1024 / 1024))
  slots=$((cores / 4))
  if [ $((memory_gb / 8)) -lt "$slots" ]; then
    slots=$((memory_gb / 8))
  fi
  if [ "$slots" -lt 1 ]; then
    slots=1
  fi
fi
if ! [[ "$slots" =~ ^[1-9][0-9]*$ ]]; then
  echo "test-lock : TEST_LOCK_SLOTS invalide (« $slots ») : un entier positif, ex. 2, ou auto." >&2
  exit 2
fi

lock="${TEST_LOCK_FILE:-${XDG_RUNTIME_DIR:-/tmp}/siteperso-tests.lock}"

slot_file() {
  if [ "$1" -eq 1 ]; then
    printf '%s' "$lock"
  else
    printf '%s.%s' "$lock" "$1"
  fi
}

# Prend la première place libre sur le descripteur 9 ; échec si toutes sont prises.
take_slot() {
  local n
  for ((n = 1; n <= slots; n++)); do
    file="$(slot_file "$n")"
    exec 9>>"$file"
    if flock -n 9; then
      return 0
    fi
    exec 9>&-
  done
  return 1
}

if ! take_slot; then
  holders=""
  for ((n = 1; n <= slots; n++)); do
    holder="$(cat "$(slot_file "$n").info" 2>/dev/null || true)"
    holders="${holders:+$holders ; }${holder:-détenteur inconnu}"
  done
  echo "test-lock : $slots jeu(x) de tests en cours, attente… ($holders)" >&2
  until take_slot; do
    sleep 0.5
  done
fi

info="$file.info"
printf 'worktree=%s pid=%s depuis=%s\n' "$PWD" "$$" "$(date '+%Y-%m-%d %H:%M:%S')" >"$info"
export TEST_LOCK_HELD=1

status=0
# Le descripteur 9 est fermé pour la commande : un processus qu'elle détache (démon turbo,
# conteneurs) ne doit pas garder le verrou après la fin du script.
"$@" 9>&- || status=$?
rm -f "$info"
exit "$status"
