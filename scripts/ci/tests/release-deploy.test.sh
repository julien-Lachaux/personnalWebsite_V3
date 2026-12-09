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

# L91-01 : les cinq réglages du job sont des secrets de l'environnement, plus aucun n'est une variable.
env_block="$(awk '
  /^      - name: Déploiement de la version sur le VPS$/ { step = 1; next }
  step && /^        run: \|$/ { exit }
  step { print }
' "$workflow")"
for pair in SSH_KEY:DEPLOY_SSH_KEY SSH_HOST:DEPLOY_SSH_HOST SSH_PORT:DEPLOY_SSH_PORT SSH_USER:DEPLOY_SSH_USER \
  SSH_FINGERPRINT:DEPLOY_SSH_HOST_FINGERPRINT; do
  is "réglage ${pair#*:} lu comme secret" \
    "$(grep -c -x -F "          ${pair%%:*}: \${{ secrets.${pair#*:} }}" <<<"$env_block")" 1
done
is 'aucun réglage DEPLOY_ lu comme variable dans le workflow' "$(grep -c 'vars\.DEPLOY_' "$workflow" || true)" 0
is 'aucune trace des commandes (set -x) dans l étape' "$(grep -c -E 'set -[a-wyz]*x|set -o xtrace' "$tmp/step.sh" || true)" 0

# Doublures bavardes : ssh-keyscan note ses arguments et écrit sur sa sortie d'erreur, comme OpenSSH 9.6,
# le commentaire qui cite l'hôte et le port ; ssh note ses arguments.
mkdir "$tmp/bin-l91"
cat >"$tmp/bin-l91/ssh-keyscan" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$@" >"$OUT/keyscan-args"
host="${!#}"
echo "# $host:$PORT_SEEN SSH-2.0-OpenSSH_9.6p1 Ubuntu-3ubuntu13" >&2
cat "$SCAN"
EOF
cat >"$tmp/bin-l91/ssh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$@" >"$OUT/ssh-args"
EOF
chmod +x "$tmp/bin-l91/ssh-keyscan" "$tmp/bin-l91/ssh"

secret_host=hote-secret.example.org
secret_key="$secret_host $(cut -d' ' -f1-2 "$tmp/hote.pub")"
deploy_with() { # réglages VAR=valeur… (par-dessus des valeurs complètes) : lance l'étape, renseigne $code, $out
  n=$((n + 1))
  out="$tmp/cas$n"
  mkdir "$out"
  printf '%s\n' "$secret_key" >"$out/scan"
  code=0
  env PATH="$tmp/bin-l91:$PATH" SCAN="$out/scan" OUT="$out" PORT_SEEN=2222 \
    VERSION=3.1.1 SSH_KEY=cle-privee-factice-l91 SSH_HOST="$secret_host" SSH_PORT=2222 SSH_USER=compte-factice-l91 \
    SSH_FINGERPRINT="$fingerprint" "$@" bash "$tmp/step.sh" >"$out/log" 2>&1 || code=$?
}
scanned() { [ -e "$out/keyscan-args" ] && echo oui || echo non; }
missing='secrets DEPLOY_SSH_KEY, DEPLOY_SSH_HOST, DEPLOY_SSH_USER et DEPLOY_SSH_HOST_FINGERPRINT requis'

for name in SSH_KEY SSH_HOST SSH_USER SSH_FINGERPRINT; do
  deploy_with "$name="
  is "$name vide : échec (code 1)" "$code" 1
  is "$name vide : ni ssh-keyscan ni ssh appelés" "$(scanned)/$(called)" non/non
  is "$name vide : message des secrets requis" "$(grep -c -F "::error::$missing" "$out/log")" 1
done

deploy_with SSH_PORT=
is 'port vide : déploiement (code 0)' "$code" 0
is 'port vide : ssh-keyscan sur le port 22' "$(grep -A1 -x -e '-p' "$out/keyscan-args" | tail -1)" 22
is 'port vide : ssh sur le port 22' "$(grep -A1 -x -e '-p' "$out/ssh-args" | tail -1)" 22

# Aucune valeur des réglages dans le journal, ni en succès, ni en échec (le masquage de GitHub n'est qu'un filet).
leaks() { grep -c -F -e "$secret_host" -e 2222 -e compte-factice-l91 -e cle-privee-factice-l91 -e "$fingerprint" \
  "$out/log" || true; }
deploy_with
is 'réglages complets : déploiement (code 0)' "$code" 0
is 'réglages complets : port du secret passé à ssh' "$(grep -A1 -x -e '-p' "$out/ssh-args" | tail -1)" 2222
is 'réglages complets : aucune valeur dans le journal' "$(leaks)" 0
deploy_with SSH_HOST=
is 'hôte vide : aucune valeur dans le journal' "$(leaks)" 0
printf '%s\n' "$secret_host $(cut -d' ' -f1-2 "$tmp/autre.pub")" >"$tmp/scan-autre"
deploy_with SCAN="$tmp/scan-autre"
is 'empreinte différente (secrets) : échec (code 1)' "$code" 1
is 'empreinte différente (secrets) : aucune valeur dans le journal' "$(leaks)" 0
: >"$tmp/scan-vide"
deploy_with SCAN="$tmp/scan-vide"
is 'scan vide (secrets) : échec (code 1)' "$code" 1
is 'scan vide (secrets) : message d erreur' "$(grep -c "une clé d'hôte ed25519 attendue" "$out/log")" 1
is 'scan vide (secrets) : aucune valeur dans le journal' "$(leaks)" 0

exit "$fail"
