#!/usr/bin/env bash
# Crochet du contrat `spillway-env` (une branche = un environnement sur le serveur de dev), lancé depuis le
# worktree de la branche : `.spillway/env.sh up|down`. Toute la logique est dans
# scripts/deploy/spillway-env.sh, analysé par shellcheck avec les autres scripts du dépôt.
set -euo pipefail
exec bash "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/scripts/deploy/spillway-env.sh" "$@"
