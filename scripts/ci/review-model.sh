#!/usr/bin/env bash
# Choix du modèle et du nombre de tours de la revue de PR (L60-01, job « Revue PR (Claude) »).
#   review-model.sh < liste-des-fichiers-modifies   (un chemin par ligne, entrée standard)
# Écrit sur la sortie standard `model=<modèle>` et `max_turns=<tours>` (format de $GITHUB_OUTPUT) :
#   - un chemin sensible touché (.claude/, .github/, scripts/ci/, scripts/deploy/, docker/,
#     packages/contracts/, et les consignes des agents : AGENTS.md ou CLAUDE.md, à la racine ou
#     dans un dossier, L66-02) : claude-opus-5-5, 40 tours ;
#   - sinon diff limité à docs/ : claude-sonnet-5-5, 10 tours ;
#   - sinon : claude-sonnet-5-5, 40 tours ;
#   - liste vide : choix prudent (claude-opus-5-5, 40 tours), message sur la sortie d'erreur.
#   - une ligne qui commence par un guillemet (chemin cité par git) compte comme chemin sensible.
# Seuls des préfixes de la racine du dépôt comptent (`apps/docker/` n'est pas `docker/`).
set -euo pipefail

if [ "$#" -ne 0 ]; then
  echo "usage : review-model.sh < liste des fichiers modifiés (un chemin par ligne)" >&2
  exit 2
fi

opus='claude-opus-5-5'
sonnet='claude-sonnet-5-5'

mapfile -t paths

count=0
sensitive=0
docs_only=1
for path in "${paths[@]}"; do
  [ -n "$path" ] || continue
  count=$((count + 1))
  case "$path" in
    .claude/* | .github/* | scripts/ci/* | scripts/deploy/* | docker/* | packages/contracts/*) sensitive=1 ;;
    # Consignes chargées par Claude Code et OpenCode (un CLAUDE.md ou AGENTS.md de dossier aussi).
    AGENTS.md | CLAUDE.md | */AGENTS.md | */CLAUDE.md) sensitive=1 ;;
    # Chemin cité par git (caractères non ASCII, guillemet) : préfixe illisible, choix prudent.
    '"'*) sensitive=1 ;;
  esac
  case "$path" in
    docs/*) ;;
    *) docs_only=0 ;;
  esac
done

if [ "$count" -eq 0 ]; then
  echo "Liste des fichiers vide : choix prudent (Opus, 40 tours)." >&2
  printf 'model=%s\nmax_turns=40\n' "$opus"
elif [ "$sensitive" -eq 1 ]; then
  printf 'model=%s\nmax_turns=40\n' "$opus"
elif [ "$docs_only" -eq 1 ]; then
  printf 'model=%s\nmax_turns=10\n' "$sonnet"
else
  printf 'model=%s\nmax_turns=40\n' "$sonnet"
fi
