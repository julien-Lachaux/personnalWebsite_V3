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
set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "usage : test-lock.sh <commande…>" >&2
  exit 2
fi

if [ "${TEST_LOCK:-1}" = "0" ] || [ "${TEST_LOCK_HELD:-}" = "1" ]; then
  exec "$@"
fi

slots="${TEST_LOCK_SLOTS-}"
env_file="$(dirname "${BASH_SOURCE[0]}")/../.env"
if [ -z "${TEST_LOCK_SLOTS+x}" ] && [ -f "$env_file" ]; then
  # Dernière affectation du .env, guillemets et espaces de bord retirés.
  slots="$(sed -n 's/^[[:space:]]*TEST_LOCK_SLOTS[[:space:]]*=[[:space:]]*//p' "$env_file" | tail -n 1)"
  slots="${slots%"${slots##*[![:space:]]}"}"
  slots="${slots#[\"\']}"
  slots="${slots%[\"\']}"
fi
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
