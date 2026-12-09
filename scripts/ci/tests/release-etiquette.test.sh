#!/usr/bin/env bash
# Tests du job « Étiquette et release » de .github/workflows/release.yml (L94-01) : job rejouable.
# Le test extrait le `run:` des deux étapes du job et les exécute tels quels dans un dépôt jetable, avec
# `scripts/ci/release.mjs` réel et `gh` simulé (aucun appel réseau) : les étiquettes « distantes » sont celles du
# dépôt jetable, les releases des fichiers d'un dossier d'état. La seconde étape ne tourne que si la première a
# donné une version, comme son `if:`. Lancé par `pnpm integrity:test` et par la CI.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
workflow="$PWD/.github/workflows/release.yml"
script="$PWD/scripts/ci/release.mjs"
fail=0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.org GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.org
export GIT_CONFIG_GLOBAL=/dev/null

is() { # description, obtenu, attendu
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (obtenu « $2 », attendu « $3 »)"; fail=1; fi
}

# Le `run:` d'une étape (bloc `|` désindenté, ou ligne seule).
step() {
  awk -v name="      - name: $1" '
    $0 == name { step = 1; next }
    step && !run && /^        run: \|$/ { run = 1; next }
    step && !run && /^        run: / { print substr($0, 14); exit }
    run && /^          / { print substr($0, 11); next }
    run && /^[[:space:]]*$/ { print ""; next }
    run { exit }
  ' "$workflow"
}
step 'Version à étiqueter' >"$tmp/version.sh"
step 'Étiquette vX.Y.Z et release GitHub' >"$tmp/release.sh"
is 'étape de version extraite (appel de release.mjs)' "$(grep -c 'scripts/ci/release.mjs' "$tmp/version.sh")" 1
is 'étape de version extraite (sortie version)' "$(grep -c 'GITHUB_OUTPUT' "$tmp/version.sh")" 1
is 'étape de release extraite (appel de gh release create)' "$(grep -c 'gh release create' "$tmp/release.sh")" 1
is 'étape de release conditionnée à une version' \
  "$(awk '/^      - name: Étiquette vX.Y.Z et release GitHub$/ { getline; print; exit }' "$workflow")" \
  "        if: steps.version.outputs.version != ''"
is 'sortie version du job = sortie de l étape de version' \
  "$(grep -c -x -F "      version: \${{ steps.version.outputs.version }}" "$workflow")" 1

# Doublures : `gh` note ses appels ; `release create` se comporte selon GH_CREATE (ok : crée ; fail-created :
# crée puis répond HTTP 500, cas du 9 déc. 2026 ; fail : HTTP 500 sans rien créer). `sleep` ne fait que noter.
mkdir "$tmp/bin"
cat >"$tmp/bin/gh" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$OUT/gh-calls"
case "$1 ${2:-}" in
  'release view')
    [ -e "$STATE/releases/$3" ]
    ;;
  'release create')
    tag="$3"
    shift 3
    target=''
    while [ $# -gt 0 ]; do
      case "$1" in
        --target) target="$2"; shift 2 ;;
        *) shift ;;
      esac
    done
    if [ "$GH_CREATE" != fail ]; then
      git -C "$REPO" rev-parse -q --verify "refs/tags/$tag" >/dev/null || git -C "$REPO" tag "$tag" "$target"
      touch "$STATE/releases/$tag"
    fi
    if [ "$GH_CREATE" = ok ]; then
      echo "https://github.com/proprietaire/depot/releases/tag/$tag"
    else
      echo 'HTTP 500: 500 Internal Server Error (https://api.github.com/repos/proprietaire/depot/releases)' >&2
      exit 1
    fi
    ;;
  api\ repos/*/commits/*)
    git -C "$REPO" rev-parse -q --verify "refs/tags/${2##*/commits/}^{commit}" || {
      echo 'HTTP 404: Not Found' >&2
      exit 1
    }
    ;;
  *)
    echo "gh factice : appel inattendu : $*" >&2
    exit 99
    ;;
esac
EOF
cat >"$tmp/bin/sleep" <<'EOF'
#!/usr/bin/env bash
echo "$*" >>"$OUT/sleeps"
EOF
chmod +x "$tmp/bin/gh" "$tmp/bin/sleep"

new_repo() { # nom, version du package.json, section du CHANGELOG (oui|non) : v3.0.0 sur le départ, puis la release
  REPO="$tmp/$1"
  STATE="$tmp/$1-gh"
  mkdir -p "$REPO/scripts/ci" "$STATE/releases"
  cp "$script" "$REPO/scripts/ci/release.mjs"
  cd "$REPO"
  git init -q -b main
  echo '{ "name": "x", "version": "3.0.0" }' >package.json
  git add package.json
  git commit -q -m 'chore: départ'
  git tag v3.0.0
  touch "$STATE/releases/v3.0.0"
  printf '{ "name": "x", "version": "%s" }\n' "$2" >package.json
  if [ "$3" = oui ]; then
    printf '# Journal\n\n## [%s] - 2026-01-02\n\n### Corrections\n\n- correctif (abc1234)\n' "$2" >CHANGELOG.md
  else
    printf '# Journal\n' >CHANGELOG.md
  fi
  git add package.json CHANGELOG.md
  git commit -q -m "chore(release): $2"
}

n=0
run_job() { # GH_CREATE : lance le job dans $REPO ; renseigne $code, $version, $out (traces)
  n=$((n + 1))
  out="$tmp/cas$n"
  mkdir "$out"
  : >"$out/github_output"
  : >"$out/gh-calls"
  code=0
  (cd "$REPO" && env PATH="$tmp/bin:$PATH" OUT="$out" GITHUB_OUTPUT="$out/github_output" \
    bash -e "$tmp/version.sh") >"$out/log" 2>&1 || code=$?
  version="$(sed -n 's/^version=//p' "$out/github_output")"
  if [ "$code" = 0 ] && [ -n "$version" ]; then
    (cd "$REPO" && env PATH="$tmp/bin:$PATH" OUT="$out" STATE="$STATE" REPO="$REPO" GH_CREATE="$1" \
      GH_TOKEN=jeton-factice GH_REPO=proprietaire/depot GITHUB_REPOSITORY=proprietaire/depot \
      GITHUB_SHA="$(git -C "$REPO" rev-parse HEAD)" RUNNER_TEMP="$out" VERSION="$version" \
      bash -eo pipefail "$tmp/release.sh") >>"$out/log" 2>&1 || code=$?
  fi
}
creates() { grep -c '^release create ' "$out/gh-calls" || true; }
gh_calls() { grep -c . "$out/gh-calls" || true; }
tag_of() { git -C "$REPO" rev-parse -q --verify "refs/tags/$1^{commit}" || echo aucune; }
head_sha() { git -C "$REPO" rev-parse HEAD; }
released() { [ -e "$STATE/releases/$1" ] && echo oui || echo non; }

# Cas nominal : version nouvelle, section présente, pas d'étiquette.
new_repo nominal 3.0.1 oui
run_job ok
is 'nominal : job réussi (code 0)' "$code" 0
is 'nominal : version transmise' "$version" 3.0.1
is 'nominal : une création de release' "$(creates)" 1
is 'nominal : création sur le commit en cours' \
  "$(grep -c -F -e "release create v3.0.1 --target $(head_sha) --title v3.0.1 --notes-file" "$out/gh-calls")" 1
is 'nominal : étiquette v3.0.1 sur le commit en cours' "$(tag_of v3.0.1)" "$(head_sha)"
is 'nominal : release v3.0.1 présente' "$(released v3.0.1)" oui
is 'nominal : notes de la release = section du CHANGELOG' "$(head -1 "$out/notes.md")" '## [3.0.1] - 2026-01-02'

# Échec passager de l'API (9 déc. 2026) : HTTP 500, mais release et étiquette créées sur le commit en cours.
new_repo passager 3.0.1 oui
run_job fail-created
is 'HTTP 500 mais release créée : job réussi (code 0)' "$code" 0
is 'HTTP 500 mais release créée : version transmise' "$version" 3.0.1
is 'HTTP 500 mais release créée : étiquette sur le commit en cours' "$(tag_of v3.0.1)" "$(head_sha)"
is 'HTTP 500 mais release créée : l échec est signalé dans le journal' "$(grep -c 'HTTP 500' "$out/log")" 1

# Relance du run après ce cas : étiquette et release existent déjà sur le commit en cours.
run_job fail
is 'relance, étiquette et release présentes : job réussi (code 0)' "$code" 0
is 'relance, étiquette et release présentes : version transmise' "$version" 3.0.1
is 'relance, étiquette et release présentes : aucune création' "$(creates)" 0
is 'relance, étiquette et release présentes : étiquette inchangée' "$(tag_of v3.0.1)" "$(head_sha)"

# Relance avec l'étiquette seule (release absente) : la release est créée.
rm "$STATE/releases/v3.0.1"
run_job ok
is 'relance, étiquette seule : job réussi (code 0)' "$code" 0
is 'relance, étiquette seule : version transmise' "$version" 3.0.1
is 'relance, étiquette seule : une création de release' "$(creates)" 1
is 'relance, étiquette seule : release v3.0.1 présente' "$(released v3.0.1)" oui
is 'relance, étiquette seule : étiquette inchangée' "$(tag_of v3.0.1)" "$(head_sha)"

# L'API échoue et rien n'est créé : échec, comme avant.
new_repo echec 3.0.1 oui
run_job fail
is 'HTTP 500 sans release : échec (code 1)' "$code" 1
is 'HTTP 500 sans release : release absente' "$(released v3.0.1)" non
is 'HTTP 500 sans release : aucune étiquette posée' "$(tag_of v3.0.1)" aucune

# Étiquette de la version sur un autre commit : rien n'est transmis, aucun appel à gh, rien n'est déplacé.
new_repo autre 3.0.1 oui
git tag v3.0.1 HEAD
before="$(tag_of v3.0.1)"
git commit -q --allow-empty -m 'fix: correctif direct sur main'
run_job ok
is 'étiquette sur un autre commit : job réussi (code 0)' "$code" 0
is 'étiquette sur un autre commit : rien de transmis' "$version" ''
is 'étiquette sur un autre commit : aucun appel à gh' "$(gh_calls)" 0
is 'étiquette sur un autre commit : étiquette inchangée' "$(tag_of v3.0.1)" "$before"

# Version du package.json en retard sur la dernière étiquette.
new_repo retard 3.0.1 oui
git tag v3.0.2 v3.0.0
run_job ok
is 'version en retard : rien de transmis' "$version" ''
is 'version en retard : aucun appel à gh' "$(gh_calls)" 0
git tag v3.0.1 HEAD
run_job ok
is 'version étiquetée sur le commit mais en retard sur la dernière étiquette : rien de transmis' "$version" ''

# Section du CHANGELOG absente (hotfix sans version), avec ou sans étiquette sur le commit.
new_repo sans-section 3.0.1 non
run_job ok
is 'section absente : rien de transmis' "$version" ''
is 'section absente : aucun appel à gh' "$(gh_calls)" 0
git tag v3.0.1 HEAD
run_job ok
is 'section absente, étiquette sur le commit : rien de transmis' "$version" ''

# Aucune étiquette déplacée ni supprimée, aucune release supprimée : ni par gh, ni par git, dans tout le job.
job="$(awk '/^  etiquette:$/ { job = 1; next } job && /^  [a-z]/ { exit } job { print }' "$workflow")"
is 'job : ni suppression ni déplacement (delete, --force, étiquette ou envoi par git)' \
  "$(grep -c -E 'delete|--force|-f |git +(tag|pu[s]h)|--clobber' <<<"$job" || true)" 0
is 'aucun appel gh de suppression dans les cas joués' "$(cat "$tmp"/cas*/gh-calls | grep -c -E 'delete|edit' || true)" 0

exit "$fail"
