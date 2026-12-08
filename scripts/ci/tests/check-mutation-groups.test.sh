#!/usr/bin/env bash
# Tests de scripts/ci/check-mutation-groups.mjs (L75-03) : fichiers réels cohérents ; groupe oublié,
# doublon, fichier hors du mutate, groupe vide ou sans motifs refusés ; motifs « ! » résolus dans
# l'ordre, comme Stryker.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
script=scripts/ci/check-mutation-groups.mjs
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

# Paquet minimal : quatre fichiers à muter, un fichier de test exclu par la configuration.
mkdir -p "$tmp/api/src/db/schema"
for f in a.ts b.ts db/c.ts db/schema/d.ts db/schema/d.spec.ts; do echo 'export {};' >"$tmp/api/src/$f"; done
cat >"$tmp/api/stryker.config.mjs" <<'JS'
export default {
  mutate: ['src/**/*.ts', '!src/**/*.spec.ts'],
};
JS
workflow() { # motifs... : une entrée API par argument (vide : sans champ mutate), plus une entrée contrats
  {
    printf 'jobs:\n  autre:\n    steps: []\n  mutation:\n    strategy:\n      matrix:\n        include:\n'
    printf '          - name: contrats\n            filter: %s\n            cache: contracts\n' "'@siteperso/contracts'"
    local n=0
    for m in "$@"; do
      n=$((n + 1))
      printf '          - name: API %s\n            filter: %s\n            cache: api-%s\n' "$n" "'@siteperso/api'" "$n"
      [ -z "$m" ] || printf "            mutate: '%s'\n" "$m"
    done
    printf '    steps: []\n  fin:\n    steps: []\n'
  } >"$tmp/ci.yml"
}
run() { code node "$script" "$tmp/api/stryker.config.mjs" "$tmp/ci.yml"; }

is 'fichiers réels du dépôt : cohérents' "$(code node "$script")" 0
workflow 'src/a.ts,src/b.ts' 'src/db/**/*.ts,!src/**/*.spec.ts'
is 'couverture exacte : code 0' "$(run)" 0
is 'message de succès' "$(node "$script" "$tmp/api/stryker.config.mjs" "$tmp/ci.yml")" \
  'Groupes de mutation de l'"'"'API cohérents (2 groupes, 4 fichiers).'
workflow 'src/a.ts,src/db/c.ts' 'src/**/*.ts,!src/a.ts,!src/db/c.ts,!src/**/*.spec.ts'
is 'reste par négation : code 0' "$(run)" 0
workflow 'src/a.ts,src/b.ts' 'src/db/c.ts'
is 'fichier dans aucun groupe : code 1' "$(run)" 1
workflow 'src/a.ts,src/b.ts,src/db/c.ts' 'src/db/**/*.ts,!src/**/*.spec.ts'
is 'fichier dans deux groupes : code 1' "$(run)" 1
workflow 'src/a.ts,src/b.ts' 'src/db/**/*.ts'
is 'fichier hors du mutate (test) : code 1' "$(run)" 1
workflow 'src/**/*.ts,!src/**/*.spec.ts' 'src/inconnu/*.ts'
is 'groupe vide : code 1' "$(run)" 1
workflow 'src/**/*.ts,!src/**/*.spec.ts' ''
is 'groupe sans motifs : code 1' "$(run)" 1
workflow '!src/**/*.spec.ts,src/**/*.ts'
is 'négation placée avant le motif qu’elle vise : sans effet, code 1' "$(run)" 1
workflow
is 'aucune entrée API : code 1' "$(run)" 1
printf 'jobs:\n  autre:\n    steps: []\n' >"$tmp/sans-job.yml"
is 'job mutation absent : code 1' "$(code node "$script" "$tmp/api/stryker.config.mjs" "$tmp/sans-job.yml")" 1
workflow 'src/**/*.ts,!src/**/*.spec.ts'
echo 'export default {};' >"$tmp/api/stryker.config.mjs"
is 'mutate absent de la configuration : code 1' "$(run)" 1

exit "$fail"
