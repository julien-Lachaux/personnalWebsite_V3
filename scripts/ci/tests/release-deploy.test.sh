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

# DT-2 (lot 142) : le job rejoint le tailnet par un nœud éphémère (fédération d'identité), puis attend la
# joignabilité du serveur. L'étape du tailnet ne s'exécute que sur GitHub : ses réglages sont lus dans le workflow.
job_block="$(awk '
  /^  deploiement:$/ { job = 1; print; next }
  job && /^  [^ #]/ { exit }
  job { print }
' "$workflow")"
permissions_block="$(awk '
  /^    permissions:/ { p = 1; print; next }
  p && /^      / { if ($0 !~ /^[[:space:]]*#/) print; next }
  p { exit }
' <<<"$job_block")"
is 'job deploiement : permissions réduites à id-token: write' \
  "$permissions_block" $'    permissions:\n      id-token: write'

tailnet_block="$(awk '
  /^      - name: Nœud éphémère du tailnet$/ { step = 1; print; next }
  step && /^      - / { exit }
  step { print }
' <<<"$job_block")"
line_of() { # nom d'étape : numéro de sa ligne dans le job, vide si absente
  awk -v want="      - name: $1" '$0 == want { print NR; exit }' <<<"$job_block"
}
tailnet_line="$(line_of 'Nœud éphémère du tailnet')"
deploy_line="$(line_of 'Déploiement de la version sur le VPS')"
is 'étape du tailnet présente dans le job deploiement' "${tailnet_line:+oui}" oui
is 'étape du tailnet avant celle du déploiement' \
  "$([ -n "$tailnet_line" ] && [ "$tailnet_line" -lt "${deploy_line:-0}" ] && echo oui || echo non)" oui
is 'action du tailnet épinglée par SHA de commit, version en commentaire' \
  "$(grep -c -E '^        uses: tailscale/github-action@[0-9a-f]{40} # v[0-9]+\.[0-9]+\.[0-9]+$' <<<"$tailnet_block" || true)" 1
for pair in oauth-client-id:TS_OAUTH_CLIENT_ID audience:TS_AUDIENCE; do
  is "réglage ${pair#*:} lu comme secret" \
    "$(grep -c -x -F "          ${pair%%:*}: \${{ secrets.${pair#*:} }}" <<<"$tailnet_block" || true)" 1
done
is 'aucun réglage TS_ lu comme variable dans le workflow' "$(grep -c 'vars\.TS_' "$workflow" || true)" 0
is 'étape du tailnet : tag de la CI' \
  "$(grep -c -x -F '          tags: tag:spillway-ci' <<<"$tailnet_block" || true)" 1
for input in ping authkey oauth-secret; do
  is "étape du tailnet : pas d entrée $input" \
    "$(grep -c -E "^[[:space:]]*$input:" <<<"$tailnet_block" || true)" 0
done
is 'étape du tailnet : journal de l action muet' \
  "$(grep -c -x -F '          log-mode: quiet' <<<"$tailnet_block" || true)" 1
is 'étape du tailnet : pas de binaires pris du cache (somme non vérifiée)' \
  "$(grep -c -x -E "          use-cache: '?false'?" <<<"$tailnet_block" || true)" 1
is 'étape du tailnet : version du client épinglée' \
  "$(grep -c -x -E "          version: '?[0-9]+\.[0-9]+\.[0-9]+'?" <<<"$tailnet_block" || true)" 1
is 'étape du tailnet : somme SHA-256 du client fixée' \
  "$(grep -c -x -E "          sha256sum: '?[0-9a-f]{64}'?" <<<"$tailnet_block" || true)" 1

# Attente de joignabilité. Doublures : ssh-keyscan bavard comme au cas L91, muet (code 1, rien sur stdout) pour
# ses $MUTE premiers appels ; sleep note sa durée sans attendre ; ssh note ses arguments.
mkdir "$tmp/bin-dt2"
cat >"$tmp/bin-dt2/ssh-keyscan" <<'EOF'
#!/usr/bin/env bash
echo appel >>"$OUT/keyscan-calls"
host="${!#}"
echo "# $host:$PORT_SEEN SSH-2.0-OpenSSH_9.6p1 Ubuntu-3ubuntu13" >&2
if [ "$(grep -c . "$OUT/keyscan-calls")" -le "$MUTE" ]; then
  echo "connect to host $host port $PORT_SEEN: Connection timed out" >&2
  exit 1
fi
cat "$SCAN"
EOF
cat >"$tmp/bin-dt2/sleep" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$OUT/sleeps"
EOF
cp "$tmp/bin-l91/ssh" "$tmp/bin-dt2/ssh"
chmod +x "$tmp/bin-dt2/ssh-keyscan" "$tmp/bin-dt2/sleep" "$tmp/bin-dt2/ssh"

deploy_after() { # nombre d'essais muets de ssh-keyscan : lance l'étape, renseigne $code, $out
  n=$((n + 1))
  out="$tmp/cas$n"
  mkdir "$out"
  printf '%s\n' "$secret_key" >"$out/scan"
  : >"$out/keyscan-calls"
  : >"$out/sleeps"
  code=0
  env PATH="$tmp/bin-dt2:$PATH" SCAN="$out/scan" OUT="$out" PORT_SEEN=2222 MUTE="$1" \
    VERSION=3.1.1 SSH_KEY=cle-privee-factice-l91 SSH_HOST="$secret_host" SSH_PORT=2222 SSH_USER=compte-factice-l91 \
    SSH_FINGERPRINT="$fingerprint" bash "$tmp/step.sh" >"$out/log" 2>&1 || code=$?
}
calls() { grep -c . "$out/keyscan-calls" || true; }
sleeps() { paste -s -d ' ' "$out/sleeps"; }

deploy_after 2
is 'muet deux fois puis répondant : déploiement (code 0)' "$code" 0
is 'muet deux fois puis répondant : ssh appelé' "$(called)" oui
is 'muet deux fois puis répondant : trois sondes puis le scan qui fait foi' "$(calls)" 4
is 'muet deux fois puis répondant : essais espacés de 3 s' "$(sleeps)" '3 3'
is 'muet deux fois puis répondant : aucune valeur dans le journal' "$(leaks)" 0

deploy_after 4
is 'répondant au cinquième essai : déploiement (code 0)' "$code" 0
is 'répondant au cinquième essai : ssh appelé' "$(called)" oui
is 'répondant au cinquième essai : cinq appels de ssh-keyscan' "$(calls)" 5
is 'répondant au cinquième essai : aucune valeur dans le journal' "$(leaks)" 0

deploy_after 99
is 'muet à tous les essais : échec (code 1)' "$code" 1
is 'muet à tous les essais : ssh jamais appelé' "$(called)" non
is 'muet à tous les essais : attente bornée à cinq essais' "$(calls)" 5
is 'muet à tous les essais : quatre attentes de 3 s' "$(sleeps)" '3 3 3 3'
is 'muet à tous les essais : message d erreur' "$(grep -c "une clé d'hôte ed25519 attendue" "$out/log")" 1
is 'muet à tous les essais : aucune valeur dans le journal' "$(leaks)" 0

exit "$fail"
