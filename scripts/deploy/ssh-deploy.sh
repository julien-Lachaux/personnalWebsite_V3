#!/usr/bin/env bash
# Commande forcée de la clé de déploiement (lot 76) : dans authorized_keys,
#   restrict,command="<clone du dépôt>/scripts/deploy/ssh-deploy.sh" ssh-ed25519 <clé publique>
# sshd lance ce script quoi que demande le client, et range sa demande dans SSH_ORIGINAL_COMMAND. Deux formes
# seulement sont admises : « X.Y.Z » (déployer) et « --rollback » (version précédente). La demande n'est jamais
# évaluée par un shell : elle est comparée en entier, puis passée en un seul argument à deploy-static.sh.
#
# Environnement : sshd ne lit pas ~/.profile pour une commande ; les variables du serveur (DEPLOY_DIR,
# DEPLOY_COMPOSE, STATIC_RELEASE_REPO…) viennent de ~/.config/siteperso-deploy.env (chemin fixe, obligatoire).
# Codes de sortie : ceux de deploy-static.sh ; 2 demande refusée ; 1 fichier de variables absent.
set -euo pipefail
export LC_ALL=C

request="${SSH_ORIGINAL_COMMAND:-}"
if [ "$#" -ne 0 ] || ! [[ "${request}" =~ ^(--rollback|[0-9]+\.[0-9]+\.[0-9]+)$ ]]; then
  printf '[deploy] ERREUR : commande refusée (attendu : X.Y.Z ou --rollback)\n' >&2
  exit 2
fi

env_file="${HOME}/.config/siteperso-deploy.env"
if [ ! -f "${env_file}" ]; then
  printf '[deploy] ERREUR : %s absent (docs/deploiement.md, « Déploiement automatique »)\n' "${env_file}" >&2
  exit 1
fi
set -a
# shellcheck source=/dev/null
. "${env_file}"
set +a

exec bash "$(dirname "${BASH_SOURCE[0]}")/deploy-static.sh" "${request}"
