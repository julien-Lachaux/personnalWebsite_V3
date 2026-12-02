#!/usr/bin/env bash
# Verrou des tests (lot 58) : un seul jeu de tests à la fois par machine, tous worktrees confondus.
# Usage : scripts/test-lock.sh <commande…> ; rend le code de sortie de la commande.
#   TEST_LOCK_FILE  fichier de verrou (défaut ${XDG_RUNTIME_DIR:-/tmp}/siteperso-tests.lock) ;
#                   le détenteur (worktree, pid, début) est écrit dans <fichier>.info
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

lock="${TEST_LOCK_FILE:-${XDG_RUNTIME_DIR:-/tmp}/siteperso-tests.lock}"
info="$lock.info"

exec 9>>"$lock"
if ! flock -n 9; then
  holder="$(cat "$info" 2>/dev/null || true)"
  echo "test-lock : un autre jeu de tests tourne, attente… (${holder:-détenteur inconnu})" >&2
  flock 9
fi

printf 'worktree=%s pid=%s depuis=%s\n' "$PWD" "$$" "$(date '+%Y-%m-%d %H:%M:%S')" >"$info"
export TEST_LOCK_HELD=1

status=0
# Le descripteur 9 est fermé pour la commande : un processus qu'elle détache (démon turbo,
# conteneurs) ne doit pas garder le verrou après la fin du script.
"$@" 9>&- || status=$?
rm -f "$info"
exit "$status"
