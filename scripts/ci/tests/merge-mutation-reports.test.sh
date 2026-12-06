#!/usr/bin/env bash
# Tests de scripts/ci/merge-mutation-reports.mjs (L75-03) : score total des rapports fusionnés comparé
# à thresholds.break (seuil atteint, manqué, absent), statuts comptés comme Stryker, entrées
# incohérentes refusées, rapport fusionné écrit.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
script=scripts/ci/merge-mutation-reports.mjs
fail=0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
is() { # description, obtenu, attendu
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (obtenu « $2 », attendu « $3 »)"; fail=1; fi
}
code() { # code de sortie de la commande
  local s=0
  "$@" >/dev/null 2>&1 || s=$?
  echo "$s"
}
config() { # valeur de thresholds.break (texte JS)
  printf 'export default { thresholds: { high: 100, low: 50, break: %s } };\n' "$1" >"$tmp/stryker.config.mjs"
}

# Deux groupes : 3 détectés (2 Killed, 1 Timeout), 2 non détectés (Survived, NoCoverage), et trois
# statuts hors du compte (CompileError, RuntimeError, Ignored) : score 60 %.
cat >"$tmp/g1.json" <<'JSON'
{"schemaVersion":"2","thresholds":{"high":100,"low":50},"projectRoot":"/p","files":{"src/a.ts":{"language":"typescript","source":"","mutants":[
{"id":"0","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"Killed"},
{"id":"1","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"Survived"},
{"id":"2","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"CompileError"}]}}}
JSON
cat >"$tmp/g2.json" <<'JSON'
{"schemaVersion":"2","thresholds":{"high":100,"low":50},"files":{"src/b.ts":{"language":"typescript","source":"","mutants":[
{"id":"0","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"Killed"},
{"id":"1","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"Timeout"},
{"id":"2","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"NoCoverage"},
{"id":"3","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"RuntimeError"},
{"id":"4","mutatorName":"M","location":{"start":{"line":1,"column":1},"end":{"line":1,"column":2}},"status":"Ignored"}]}}}
JSON
out="$tmp/fusion.json"
merge() { code node "$script" "$tmp/stryker.config.mjs" "$out" "$@"; }

config 60
is 'score égal au seuil : code 0' "$(merge "$tmp/g1.json" "$tmp/g2.json")" 0
is 'résumé : statuts et score total' "$(node "$script" "$tmp/stryker.config.mjs" "$out" "$tmp/g1.json" "$tmp/g2.json")" \
  "$(printf '%s\n' '2 rapport(s), 2 fichiers : CompileError 1, Ignored 1, Killed 2, NoCoverage 1, RuntimeError 1, Survived 1, Timeout 1' \
    'Score total : 60.00 % (3 détectés sur 5)' 'Seuil de rupture 60 atteint.')"
is 'rapport fusionné : deux fichiers' "$(grep -o '"src/[ab].ts"' "$out" | tr '\n' ' ')" '"src/a.ts" "src/b.ts" '
is 'rapport fusionné : identifiants préfixés du rang du rapport' \
  "$(grep -o '"id":"[0-9]-[0-9]"' "$out" | tr '\n' ' ')" \
  '"id":"1-0" "id":"1-1" "id":"1-2" "id":"2-0" "id":"2-1" "id":"2-2" "id":"2-3" "id":"2-4" '
config 60.01
is 'score sous le seuil (non arrondi) : code 1' "$(merge "$tmp/g1.json" "$tmp/g2.json")" 1
is 'un seul rapport (66,67 %) au-dessus du seuil : code 0' "$(merge "$tmp/g2.json")" 0
config null
is 'break null : pas de seuil, code 0' "$(merge "$tmp/g1.json" "$tmp/g2.json")" 0
config "process.env.MUTATION_GROUP === undefined ? 61 : null"
is 'MUTATION_GROUP ignoré : le seuil du total s’applique' \
  "$(MUTATION_GROUP=1/3 code node "$script" "$tmp/stryker.config.mjs" "$out" "$tmp/g1.json" "$tmp/g2.json")" 1
config undefined
is 'break absent de la configuration : code 2' "$(merge "$tmp/g1.json")" 2
config 60
is 'même fichier dans deux rapports : code 2' "$(merge "$tmp/g1.json" "$tmp/g1.json")" 2
echo '{' >"$tmp/casse.json"
is 'rapport illisible : code 2' "$(merge "$tmp/g1.json" "$tmp/casse.json")" 2
echo '{"schemaVersion":"2"}' >"$tmp/sans-files.json"
is 'rapport sans files : code 2' "$(merge "$tmp/sans-files.json")" 2
echo '{"files":{"src/c.ts":{"mutants":[{"id":"0","status":"Ignored"}]}}}' >"$tmp/ignores.json"
is 'aucun mutant valide : code 2' "$(merge "$tmp/ignores.json")" 2
is 'sans rapport : code 2' "$(code node "$script" "$tmp/stryker.config.mjs" "$out")" 2
is 'configuration introuvable : code 2' "$(code node "$script" "$tmp/absente.mjs" "$out" "$tmp/g1.json")" 2

exit "$fail"
