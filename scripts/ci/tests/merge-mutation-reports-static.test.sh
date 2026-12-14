#!/usr/bin/env bash
# Tests de scripts/ci/merge-mutation-reports.mjs en mode « hors statiques » (L118-04) : avec
# MUTATION_IGNORE_STATIC=true (PR vers develop), les mutants `static`, purs et mixtes, sortent du
# score ; sinon ils comptent. Le rapport fusionné reste complet.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
script=scripts/ci/merge-mutation-reports.mjs
fail=0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
unset MUTATION_IGNORE_STATIC
is() { # description, obtenu, attendu
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (obtenu « $2 », attendu « $3 »)"; fail=1; fi
}
code() { # code de sortie de la commande
  local s=0
  "$@" >/dev/null 2>&1 || s=$?
  echo "$s"
}
printf 'export default { thresholds: { high: 100, low: 50, break: 99 } };\n' >"$tmp/stryker.config.mjs"

# Deux mutants non statiques tués, un statique pur ignoré par Stryker, un statique mixte survivant
# (rejoué sans recharger le module) et un statique tué : 3 détectés sur 4 avec les statiques.
cat >"$tmp/g1.json" <<'JSON'
{"schemaVersion":"2","files":{"src/a.ts":{"mutants":[
{"id":"0","status":"Killed","static":false,"coveredBy":["t1"]},
{"id":"1","status":"Killed","coveredBy":["t1"]},
{"id":"2","status":"Ignored","static":true},
{"id":"3","status":"Survived","static":true,"coveredBy":["t1"]},
{"id":"4","status":"Killed","static":true,"coveredBy":[]}]}}}
JSON
out="$tmp/fusion.json"
merge() { node "$script" "$tmp/stryker.config.mjs" "$out" "$@"; }

is 'mode inactif : statiques comptés, seuil manqué (code 1)' "$(code merge "$tmp/g1.json")" 1
is 'mode inactif : résumé inchangé' "$(merge "$tmp/g1.json" 2>/dev/null || true)" \
  "$(printf '%s\n' '1 rapport(s), 1 fichiers : Ignored 1, Killed 3, Survived 1' \
    'Score total : 75.00 % (3 détectés sur 4)')"
is 'valeur autre que « true » : inactif (code 1)' \
  "$(MUTATION_IGNORE_STATIC=1 code merge "$tmp/g1.json")" 1
is 'valeur « false » : inactif (code 1)' \
  "$(MUTATION_IGNORE_STATIC=false code merge "$tmp/g1.json")" 1
rm -f "$out"
is 'mode actif : statiques purs et mixtes écartés, seuil atteint' \
  "$(MUTATION_IGNORE_STATIC=true merge "$tmp/g1.json")" \
  "$(printf '%s\n' '1 rapport(s), 1 fichiers : Ignored 1, Killed 3, Survived 1' \
    'Score hors statiques : 3 mutants statiques écartés.' \
    'Score total hors statiques : 100.00 % (2 détectés sur 2)' 'Seuil de rupture 99 atteint.')"
is 'mode actif : rapport écrit complet' \
  "$(grep -o '"id":"1-[0-9]"' "$out" | tr '\n' ' ')" \
  '"id":"1-0" "id":"1-1" "id":"1-2" "id":"1-3" "id":"1-4" '
is 'mode actif : statuts du rapport écrit inchangés' \
  "$(grep -o '"status":"[A-Za-z]*"' "$out" | tr '\n' ' ')" \
  '"status":"Killed" "status":"Killed" "status":"Ignored" "status":"Survived" "status":"Killed" '

# Un survivant non statique manque toujours le seuil en mode actif.
echo '{"files":{"src/b.ts":{"mutants":[{"id":"0","status":"Survived","static":false}]}}}' >"$tmp/g2.json"
is 'mode actif : survivant non statique compté (code 1)' \
  "$(MUTATION_IGNORE_STATIC=true code merge "$tmp/g1.json" "$tmp/g2.json")" 1

echo '{"files":{"src/c.ts":{"mutants":[{"id":"0","status":"Survived","static":true}]}}}' >"$tmp/statiques.json"
is 'mode actif : aucun mutant valide après exclusion, code 2' \
  "$(MUTATION_IGNORE_STATIC=true code merge "$tmp/statiques.json")" 2

exit "$fail"
