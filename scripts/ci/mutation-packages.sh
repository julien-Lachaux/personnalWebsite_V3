#!/usr/bin/env bash
# Sélection des paquets rejoués par la mutation (job `changements` de ci.yml, L118-01, extraite en L123).
# Environnement : EVENEMENT (github.event_name), CIBLE (github.base_ref), FORCE_MANUEL (inputs.force) ;
# pour un run planifié, GH_REPO et un `gh` authentifié (dernier run planifié réussi). À lancer depuis
# le dépôt. Sortie : contrats, api, front, un, force (« clé=valeur »), ajoutée à GITHUB_OUTPUT et
# résumée dans GITHUB_STEP_SUMMARY quand ils sont définis. Repli prudent : base inconnue = tout rejouer.
set -euo pipefail

evenement="${EVENEMENT:-}"
cible="${CIBLE:-}"
base=''
if [ "$evenement" = pull_request ] && [ "$cible" = develop ]; then base='HEAD^1'; fi
if [ "$evenement" = schedule ]; then
  base="$(gh api "repos/${GH_REPO:-}/actions/workflows/ci.yml/runs?event=schedule&status=success&per_page=1" \
    --jq '.workflow_runs[0].head_sha')" || base=''
fi
connu=false
fichiers=''
if [ -n "$base" ] && fichiers="$(git -c core.quotePath=false diff --name-only --no-renames "$base" HEAD)"; then
  connu=true
fi
force=false
if [ "${FORCE_MANUEL:-}" = true ]; then force=true; fi
dependances='^(pnpm-lock\.yaml|package\.json|\.nvmrc|\.github/workflows/ci\.yml|(apps/(api|web)|packages/contracts)/(stryker\.config\.mjs|vitest\.config\.ts))$'
if [ "$evenement" = schedule ]; then
  if [ "$connu" = false ] || grep -qE "$dependances" <<<"$fichiers"; then force=true; fi
fi
# $1 : motif des chemins sans effet sur le paquet.
concerne() {
  if [ "$connu" = false ] || grep -qvE "$1|^\$" <<<"$fichiers"; then echo true; else echo false; fi
}
neutres='docs/|\.claude/|[^/]*\.md$'
contrats="$(concerne "^(${neutres}|apps/web/|apps/api/|db/)")"
api="$(concerne "^(${neutres}|apps/web/)")"
front="$(concerne "^(${neutres}|apps/api/|db/)")"
un=false
case "$contrats $api $front" in *true*) un=true ;; esac
sortie="$(printf 'contrats=%s\napi=%s\nfront=%s\nun=%s\nforce=%s\n' "$contrats" "$api" "$front" "$un" "$force")"
echo "$sortie"
if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "$sortie" >>"$GITHUB_OUTPUT"; fi
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  printf '### Mutation : paquets concernés\n\ncontrats : %s, API : %s, front : %s, tout rejouer : %s\n' \
    "$contrats" "$api" "$front" "$force" >>"$GITHUB_STEP_SUMMARY"
fi
