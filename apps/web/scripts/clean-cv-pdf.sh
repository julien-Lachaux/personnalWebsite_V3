#!/usr/bin/env bash
# Prépare un CV PDF avant de le versionner dans apps/web/public/cv/ (D22, D67) : seules les
# métadonnées de localisation sont retirées (coordonnées GPS, ville, région, pays, lieu, dans le flux
# XMP). Tout le reste est gardé : titre, langue, auteur, dates et balisage (structure, /MarkInfo,
# /ViewerPreferences), qui font l'accessibilité du PDF (titre affiché, langue déclarée). Le PDF est
# réécrit par qpdf (les objets retirés ne restent pas dans le fichier, contrairement à une mise à jour
# incrémentale), identifiant de fichier déterministe, sans flux d'objets (dictionnaires en clair, que
# app/cv-pdf.spec.ts relit). Le contenu visible des pages n'est pas modifié.
#
# Outils en conteneur (rien d'installé sur l'hôte), par podman ou docker (scripts/container-engine.sh,
# CONTAINER_ENGINE de l'environnement ou du `.env` racine pour imposer l'un des deux) : Alpine épinglée
# par digest, qpdf et exiftool en version exacte ; exiftool affiche les métadonnées avant et après.
#
# Usage : bash apps/web/scripts/clean-cv-pdf.sh <source.pdf> <destination.pdf>
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "usage : $0 <source.pdf> <destination.pdf>" >&2
  exit 2
fi

source_file=$(realpath "$1")
destination_dir=$(realpath "$(dirname "$2")")
destination_name=$(basename "$2")

if [[ ! -f "$source_file" ]]; then
  echo "source introuvable : $1" >&2
  exit 1
fi

# shellcheck source=scripts/container-engine.sh
source "$(dirname "${BASH_SOURCE[0]}")/../../../scripts/container-engine.sh"
engine=$(container_engine "$(dirname "${BASH_SOURCE[0]}")/../../../.env")

# Propriétaire du PDF écrit : l'utilisateur courant. Podman sans privilèges associe le root du
# conteneur à cet utilisateur (0:0 dedans) ; il faut aussi lever l'étiquetage SELinux des montages,
# sans réétiqueter les dossiers de l'hôte.
owner="$(id -u):$(id -g)"
engine_options=()
if [[ $engine == podman ]]; then
  if [[ $(podman info --format '{{.Host.Security.Rootless}}') == true ]]; then
    owner='0:0'
  fi
  engine_options+=(--security-opt label=disable)
fi

image='docker.io/library/alpine:3.24.4@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf'

"$engine" run --rm "${engine_options[@]}" \
  -v "$source_file:/work/source.pdf:ro" \
  -v "$destination_dir:/work/out" \
  -e "DESTINATION=/work/out/$destination_name" \
  -e "OWNER=$owner" \
  "$image" sh -euc '
    apk add --no-cache -q qpdf=12.3.2-r0 exiftool=13.55-r0 >/dev/null
    echo "== avant (exiftool) =="
    exiftool -a -G1 -s -n /work/source.pdf
    # 1. exiftool retire les champs de localisation du flux XMP, s il en porte (sans XMP, rien à
    #    retirer : le fichier est copié tel quel) ;
    # 2. qpdf réécrit le PDF : à la réécriture, il n écrit que les objets atteignables, l ancienne
    #    version du flux XMP disparaît avec la mise à jour incrémentale d exiftool.
    cp /work/source.pdf /tmp/step.pdf
    exiftool -q -m -overwrite_original \
      "-XMP-exif:GPS*=" "-XMP-photoshop:City=" "-XMP-photoshop:State=" "-XMP-photoshop:Country=" \
      "-XMP-iptcCore:Location=" "-XMP-iptcCore:CountryCode=" \
      "-XMP-iptcExt:LocationCreated*=" "-XMP-iptcExt:LocationShown*=" /tmp/step.pdf
    qpdf --deterministic-id --object-streams=disable /tmp/step.pdf "$DESTINATION"
    qpdf --check "$DESTINATION" >/dev/null
    chown "$OWNER" "$DESTINATION"
    echo "== après (exiftool) =="
    exiftool -a -G1 -s -n "$DESTINATION"
  '
