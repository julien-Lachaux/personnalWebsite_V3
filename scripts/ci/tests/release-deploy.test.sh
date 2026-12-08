#!/usr/bin/env bash
# Tests du job « Déploiement » de .github/workflows/release.yml (L90-01) : l'épinglage de la clé d'hôte.
# Le job n'a pas de checkout, sa logique vit dans le workflow : le test extrait le `run:` de l'étape et
# l'exécute tel quel, `ssh-keyscan` rejouant une sortie enregistrée et `ssh` simulé (aucune connexion),
# `ssh-keygen` réel sur des clés jetables. Lancé par `pnpm integrity:test` et par la CI.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
workflow="$PWD/.github/workflows/release.yml"
fail=0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

is() { # description, obtenu, attendu
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (obtenu « $2 », attendu « $3 »)"; fail=1; fi
}

# Le bloc `run: |` de l'étape, désindenté.
awk '
  /^      - name: Déploiement de la version sur le VPS$/ { step = 1; next }
  step && !run && /^        run: \|$/ { run = 1; next }
  run && /^          / { print substr($0, 11); next }
  run && /^[[:space:]]*$/ { print ""; next }
  run { exit }
' "$workflow" >"$tmp/step.sh"
is 'étape extraite du workflow (appel de ssh-keyscan)' "$(grep -c '^ssh-keyscan ' "$tmp/step.sh")" 1
is 'étape extraite du workflow (appel de ssh)' "$(grep -c '^ssh -F /dev/null ' "$tmp/step.sh")" 1

# Doublures : ssh-keyscan rejoue $SCAN ; ssh note ses arguments et copie le known_hosts qu'on lui passe.
mkdir "$tmp/bin"
cat >"$tmp/bin/ssh-keyscan" <<'EOF'
#!/usr/bin/env bash
cat "$SCAN"
EOF
cat >"$tmp/bin/ssh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$@" >"$OUT/ssh-args"
for a in "$@"; do
  case "$a" in UserKnownHostsFile=*) cp "${a#UserKnownHostsFile=}" "$OUT/known_hosts" ;; esac
done
EOF
chmod +x "$tmp/bin/ssh-keyscan" "$tmp/bin/ssh"

# Clés d'hôte jetables : la clé attendue et une autre.
ssh-keygen -q -t ed25519 -N '' -C '' -f "$tmp/hote"
ssh-keygen -q -t ed25519 -N '' -C '' -f "$tmp/autre"
host=deploy.example.org
key="$host $(cut -d' ' -f1-2 "$tmp/hote.pub")"
other="$host $(cut -d' ' -f1-2 "$tmp/autre.pub")"
fingerprint="$(ssh-keygen -l -E sha256 -f "$tmp/hote.pub" | awk '{ print $2 }')"
comment="# $host:22 SSH-2.0-OpenSSH_10.0p2 Debian-7+deb13u4"

n=0
deploy() { # sortie enregistrée de ssh-keyscan : lance l'étape, renseigne $code, $out (dossier des traces)
  n=$((n + 1))
  out="$tmp/cas$n"
  mkdir "$out"
  printf '%s' "$1" >"$out/scan"
  code=0
  env PATH="$tmp/bin:$PATH" SCAN="$out/scan" OUT="$out" \
    VERSION=3.1.1 SSH_KEY=cle-privee-factice SSH_HOST="$host" SSH_PORT=22 SSH_USER=deploy \
    SSH_FINGERPRINT="$fingerprint" bash "$tmp/step.sh" >"$out/log" 2>&1 || code=$?
}
called() { [ -e "$out/ssh-args" ] && echo oui || echo non; }

deploy "$comment"$'\n'"$key"$'\n'
is 'commentaire puis clé (OpenSSH récent) : déploiement (code 0)' "$code" 0
is 'commentaire puis clé : ssh appelé' "$(called)" oui
is 'commentaire puis clé : known_hosts réduit à la ligne de clé' "$(cat "$out/known_hosts")" "$key"
is 'commentaire puis clé : vérification stricte de la clé d hôte' \
  "$(grep -c -x -e 'StrictHostKeyChecking=yes' -e 'HostKeyAlgorithms=ssh-ed25519' "$out/ssh-args")" 2
is 'commentaire puis clé : la version seule est passée au serveur' "$(tail -1 "$out/ssh-args")" 3.1.1

deploy "$key"$'\n'
is 'clé seule (OpenSSH ancien ou -q) : déploiement (code 0)' "$code" 0
is 'clé seule : known_hosts réduit à la ligne de clé' "$(cat "$out/known_hosts")" "$key"

deploy $'\n'"$comment"$'\n'$'  \n'"$key"$'\n'$'\n'
is 'lignes vides et commentaire autour de la clé : déploiement (code 0)' "$code" 0
is 'lignes vides et commentaire : known_hosts réduit à la ligne de clé' "$(cat "$out/known_hosts")" "$key"

deploy ''
is 'scan vide : échec (code 1)' "$code" 1
is 'scan vide : ssh jamais appelé' "$(called)" non
is 'scan vide : message d erreur' "$(grep -c "une clé d'hôte ed25519 attendue" "$out/log")" 1

deploy "$comment"$'\n'
is 'commentaire sans clé : échec (code 1)' "$code" 1
is 'commentaire sans clé : ssh jamais appelé' "$(called)" non
is 'commentaire sans clé : message d erreur' "$(grep -c "une clé d'hôte ed25519 attendue" "$out/log")" 1

deploy "$comment"$'\n'"$key"$'\n'"$other"$'\n'
is 'deux clés : échec (code 1)' "$code" 1
is 'deux clés : ssh jamais appelé' "$(called)" non
is 'deux clés : message d erreur' "$(grep -c "une clé d'hôte ed25519 attendue" "$out/log")" 1

deploy "$comment"$'\n'"$other"$'\n'"$key"$'\n'
is 'deux clés, l attendue en second : échec (code 1)' "$code" 1
is 'deux clés, l attendue en second : ssh jamais appelé' "$(called)" non

deploy "$comment"$'\n'"$other"$'\n'
is 'empreinte différente : échec (code 1)' "$code" 1
is 'empreinte différente : ssh jamais appelé' "$(called)" non
is 'empreinte différente : message d erreur' \
  "$(grep -c 'empreinte de la clé d.hôte différente de DEPLOY_SSH_HOST_FINGERPRINT' "$out/log")" 1

exit "$fail"
