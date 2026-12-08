#!/usr/bin/env bash
# Base par défaut de scripts/ci/check-tests-integrity.sh (git flow, décision de Julien du
# 19 nov. 2026) : sans argument, le script compare à origin/develop, sinon à develop ; l'ancienne
# branche d'intégration n'est plus une base par défaut. L89-01 : base en CI (`--pull-request`).
# Chaque cas crée un dépôt git temporaire.
# Lancé par `pnpm integrity:test` (donc par pnpm check) et par la CI.

set -euo pipefail

SCRIPT="$(cd "$(dirname "$0")/.." && pwd)/check-tests-integrity.sh"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/integrite-base-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

passed=0
failed=0

# Dépôt dont la branche d'intégration s'appelle $2, avec une branche de lot qui supprime un test
# sans justification (écart que seule une comparaison à la bonne base révèle).
new_repo() {
  local repo="$WORK/$1"
  mkdir -p "$repo/apps/api/test"
  cd "$repo"
  git init -q -b "$2"
  git config user.name 'Test'
  git config user.email 'ci@noreply.invalid'
  git config commit.gpgsign false
  printf "it('e2e', () => {});\n" >apps/api/test/a.e2e-spec.ts
  git add -A
  git commit -q -m 'base'
  git checkout -q -b lot/essai
  git rm -q apps/api/test/a.e2e-spec.ts
  git commit -q -m 'test: retire un test'
}

# expect <code attendu> <motif attendu dans la sortie> <nom du cas>
expect() {
  local expected="$1" pattern="$2" name="$3" code=0
  bash "$SCRIPT" >"$WORK/out.txt" 2>&1 || code=$?
  if [ "$code" -eq "$expected" ] && grep -q -- "$pattern" "$WORK/out.txt"; then
    passed=$((passed + 1))
    printf 'ok      %s\n' "$name"
  else
    failed=$((failed + 1))
    printf 'ÉCHEC   %s (code %s, attendu %s, motif « %s »)\n' "$name" "$code" "$expected" "$pattern"
    sed 's/^/        /' "$WORK/out.txt"
  fi
}

new_repo develop-local develop
expect 1 'HEAD comparé à develop ' 'sans argument : base develop (pas de remote)'

new_repo develop-distant develop
git update-ref refs/remotes/origin/develop develop
expect 1 'HEAD comparé à origin/develop ' 'sans argument : origin/develop prime sur develop'

new_repo sans-develop integration/ancienne
expect 2 'base « origin/develop ou develop » introuvable' 'sans develop : base introuvable, code 2'

# --- L89-01 (décision de Julien du 8 déc. 2026) : base en CI, `--pull-request <cible> <tête>`. ---
# Une pull request release/* → main ne juge que ce que la release ajoute à develop (déjà jugé, lot par
# lot, sur ses pull requests) ; toute autre garde origin/<cible>. La tête jugée est, comme en CI, le
# commit de merge de la pull request dans sa cible (refs/pull/N/merge).

ROOT="$(cd "$(dirname "$SCRIPT")/../.." && pwd)"
JUSTIFIED="$(printf 'chore: change un garde-fou\n\nJustification-test: L89-01 changement demandé par un brief')"

commit_all() {
  git add -A
  git commit -q -m "$1"
}

# Historique du constat de la PR 81 : main à la release précédente ; develop y ajoute, par une pull
# request de lot fusionnée, un fichier protégé créé sans justification (jugé avec les règles de son
# jour) ; release/1.1.0 part de develop et commite `chore(release)`.
release_repo() {
  local repo="$WORK/$1"
  mkdir -p "$repo/apps/api/test"
  cd "$repo"
  git init -q -b main
  git config user.name 'Test'
  git config user.email 'ci@noreply.invalid'
  git config commit.gpgsign false
  printf "it('e2e', () => {});\n" >apps/api/test/a.e2e-spec.ts
  printf '{ "version": "1.0.0" }\n' >package.json
  commit_all 'chore(release): 1.0.0'
  git checkout -q -b develop
  git checkout -q -b lot/regles
  mkdir -p .claude/rules
  printf 'règles\n' >.claude/rules/api.md
  commit_all 'docs: règles par zone'
  git checkout -q develop
  git merge -q --no-ff -m 'Merge pull request #1 from lot/regles' lot/regles
  git checkout -q -b release/1.1.0
  printf '{ "version": "1.1.0" }\n' >package.json
  printf '# 1.1.0\n' >CHANGELOG.md
  commit_all 'chore(release): 1.1.0'
}

# Branches distantes simulées, puis tête détachée sur le merge de la pull request.
as_pull_request() { # <cible> <tête>
  git update-ref refs/remotes/origin/main main
  git update-ref refs/remotes/origin/develop develop
  git checkout -q --detach "$1"
  git merge -q --no-ff -m "Merge $2 into $1" "$2"
}

# expect_args <code attendu> <motif attendu dans la sortie> <nom du cas> <arguments du script…>
expect_args() {
  local expected="$1" pattern="$2" name="$3" code=0
  shift 3
  bash "$SCRIPT" "$@" >"$WORK/out.txt" 2>&1 || code=$?
  if [ "$code" -eq "$expected" ] && grep -q -- "$pattern" "$WORK/out.txt"; then
    passed=$((passed + 1))
    printf 'ok      %s\n' "$name"
  else
    failed=$((failed + 1))
    printf 'ÉCHEC   %s (code %s, attendu %s, motif « %s »)\n' "$name" "$code" "$expected" "$pattern"
    sed 's/^/        /' "$WORK/out.txt"
  fi
}

# (a) La release n'ajoute à develop que son commit `chore(release)` : le contrôle passe.
release_repo release-saine
as_pull_request main release/1.1.0
expect_args 0 'HEAD comparé à origin/develop ' '(a) release/* → main : jugée depuis develop, passe' \
  --pull-request main release/1.1.0
# Témoin du constat : la même tête jugée depuis main rejuge le fichier protégé de develop.
expect_args 1 'configuration protégée modifiée sans Justification-test (A) : .claude/rules/api.md' \
  'témoin : la même pull request jugée depuis main échoue' origin/main
expect_args 1 'HEAD comparé à origin/main ' 'hotfix/* → main : toujours jugée depuis main' \
  --pull-request main hotfix/1.0.1
expect_args 1 'HEAD comparé à origin/main ' 'lot/* → main : toujours jugée depuis main' \
  --pull-request main lot/regles
expect_args 1 'HEAD comparé à origin/main ' 'tête qui contient release/ sans le préfixe : depuis main' \
  --pull-request main lot/release/1.1.0
git update-ref refs/remotes/origin/main-bis main
expect_args 1 'HEAD comparé à origin/main-bis ' 'release/* → main-bis (pas main) : jugée depuis sa cible' \
  --pull-request main-bis release/1.1.0

# (b) La release modifie un test existant sans justification : échec, même jugée depuis develop.
release_repo release-test-modifie
printf "it('e2e', () => { /* vidé */ });\n" >apps/api/test/a.e2e-spec.ts
commit_all 'fix: correctif tardif'
as_pull_request main release/1.1.0
expect_args 1 'test existant modifié sans Justification-test : apps/api/test/a.e2e-spec.ts' \
  '(b) release/* → main qui modifie un test sans justification : échec' --pull-request main release/1.1.0

# La release change un fichier protégé sans justification : échec ; avec : passe.
release_repo release-garde-fou
printf 'règles assouplies\n' >.claude/rules/api.md
commit_all 'docs: assouplit les règles'
as_pull_request main release/1.1.0
expect_args 1 'configuration protégée modifiée sans Justification-test (M) : .claude/rules/api.md' \
  'release/* → main qui change un garde-fou sans justification : échec' --pull-request main release/1.1.0

release_repo release-garde-fou-justifie
printf 'règles assouplies\n' >.claude/rules/api.md
commit_all "$JUSTIFIED"
as_pull_request main release/1.1.0
expect_args 0 'Intégrité des tests : OK' \
  'release/* → main qui change un garde-fou avec justification : passe' --pull-request main release/1.1.0

# (c) Pull request de lot vers develop : inchangée, jugée depuis origin/develop.
release_repo lot
git checkout -q -b lot/essai develop
git rm -q apps/api/test/a.e2e-spec.ts
commit_all 'test: retire un test'
as_pull_request develop lot/essai
expect_args 1 'HEAD comparé à origin/develop ' '(c) lot/* → develop qui supprime un test : échec' \
  --pull-request develop lot/essai
expect_args 1 'HEAD comparé à origin/develop ' 'push de main (tête vide, cible develop par défaut)' \
  --pull-request develop ''

release_repo lot-sain
git checkout -q -b lot/sain develop
printf "it('nouveau', () => {});\n" >apps/api/test/b.e2e-spec.ts
commit_all 'test: nouveau test'
as_pull_request develop lot/sain
expect_args 0 'Intégrité des tests : OK' '(c) lot/* → develop sain : passe' --pull-request develop lot/sain

# Usage : arguments manquants, en trop ou cible vide refusés (code 2).
expect_args 2 'Usage : check-tests-integrity.sh --pull-request' 'option sans argument : code 2' --pull-request
expect_args 2 'Usage : check-tests-integrity.sh --pull-request' 'option sans tête : code 2' --pull-request main
expect_args 2 'Usage : check-tests-integrity.sh --pull-request' 'cible vide : code 2' \
  --pull-request '' release/1.1.0
expect_args 2 'Usage : check-tests-integrity.sh --pull-request' 'argument en trop : code 2' \
  --pull-request main release/1.1.0 develop
expect_args 2 'base « origin/inconnue » introuvable' 'cible absente : code 2' --pull-request inconnue lot/x

# Câblage de la CI : l'étape d'intégrité reçoit la cible et la tête par env (jamais interpolées dans
# la commande, injection) et appelle le contrôle en mode pull request.
CI="$ROOT/.github/workflows/ci.yml"
wired() { # <ligne attendue exacte, indentation comprise>
  if grep -qxF -- "$1" "$CI"; then
    passed=$((passed + 1))
    printf 'ok      ci.yml : %s\n' "${1#"${1%%[! ]*}"}"
  else
    failed=$((failed + 1))
    printf 'ÉCHEC   ci.yml sans la ligne « %s »\n' "$1"
  fi
}
# Lignes du workflow prises littéralement : `${{ … }}` et `${…}` ne sont pas à développer ici.
# shellcheck disable=SC2016
{
  wired "          BASE_REF: \${{ github.base_ref || 'develop' }}"
  wired '          HEAD_REF: ${{ github.head_ref }}'
  wired '        run: bash scripts/ci/check-tests-integrity.sh --pull-request "${BASE_REF}" "${HEAD_REF}"'
  if grep 'check-tests-integrity' "$CI" | grep -q '\${{'; then
    failed=$((failed + 1))
    printf 'ÉCHEC   ci.yml interpole une expression GitHub dans la commande du contrôle\n'
  else
    passed=$((passed + 1))
    printf 'ok      ci.yml : aucune expression GitHub dans la commande du contrôle\n'
  fi
}

printf '\n%s réussi(s), %s échoué(s)\n' "$passed" "$failed"
[ "$failed" -eq 0 ]
