#!/usr/bin/env bash
# L73-01 : scripts/ci/check-tests-integrity.sh reconnaît comme configurations protégées les mêmes
# garde-fous de .claude/ que les hooks (GUARD_PATTERNS de .claude/hooks/lib/policy.mjs) : agents,
# règles, skills et réglages par rôle. Même harnais que check-tests-integrity.test.sh. Lancé par
# `pnpm integrity:test` et par la CI.

set -euo pipefail

SCRIPT="$(cd "$(dirname "$0")/.." && pwd)/check-tests-integrity.sh"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/integrite-garde-fous-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

GUARD_FILES=(
  '.claude/agents/dev-api.md'
  '.claude/rules/api.md'
  '.claude/skills/worktree/SKILL.md'
  '.claude/role-settings/base.json'
)
# Témoin : un fichier de .claude/ hors des garde-fous.
OTHER_FILE='.claude/notes.md'
JUSTIFIED="$(printf 'chore: change un garde-fou\n\nJustification-test: L73-01 changement demandé par un brief')"

passed=0
failed=0
repo=""

new_repo() {
  repo="$WORK/$1"
  mkdir -p "$repo"
  cd "$repo"
  git init -q -b develop
  git config user.name 'Test'
  git config user.email 'ci@noreply.invalid'
  git config commit.gpgsign false
  local f
  for f in "${GUARD_FILES[@]}" "$OTHER_FILE"; do
    mkdir -p "$(dirname "$f")"
    printf 'base\n' >"$f"
  done
  git add -A
  git commit -q -m 'base'
  git checkout -q -b lot/essai
}

commit() {
  git add -A
  git commit -q -m "$1"
}

expect() {
  local expected="$1" name="$2" code=0
  bash "$SCRIPT" develop >"$WORK/out.txt" 2>&1 || code=$?
  if [ "$code" -eq "$expected" ]; then
    passed=$((passed + 1))
    printf 'ok      %s\n' "$name"
  else
    failed=$((failed + 1))
    printf 'ÉCHEC   %s (code %s, attendu %s)\n' "$name" "$code" "$expected"
    sed 's/^/        /' "$WORK/out.txt"
  fi
}

case_number=0
for file in "${GUARD_FILES[@]}"; do
  case_number=$((case_number + 1))

  new_repo "sans-justification-$case_number"
  printf 'changé\n' >"$file"
  commit 'chore: change un garde-fou'
  expect 1 "$file modifié sans justification"

  new_repo "avec-justification-$case_number"
  printf 'changé\n' >"$file"
  commit "$JUSTIFIED"
  expect 0 "$file modifié avec justification"
done

new_repo temoin
printf 'changé\n' >"$OTHER_FILE"
commit 'docs: note'
expect 0 "$OTHER_FILE (hors garde-fous) modifié sans justification"

printf '\n%s réussi(s), %s échoué(s)\n' "$passed" "$failed"
[ "$failed" -eq 0 ]
