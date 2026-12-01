#!/usr/bin/env bash
# Tests de scripts/ci/review-model.sh (L60-01, L66-02) : docs seules, chemins sensibles (dont les consignes
# des agents AGENTS.md et CLAUDE.md), cas général, mélanges, liste vide, chemins qui ressemblent sans
# l'être, paramètre invalide.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
script=scripts/ci/review-model.sh
fail=0
is() { # description, obtenu, attendu
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (obtenu « $2 », attendu « $3 »)"; fail=1; fi
}
choice() { # liste de chemins (un par ligne) -> « modèle tours »
  local out
  out="$(printf '%s' "$1" | bash "$script" 2>/dev/null)"
  echo "$(sed -n 's/^model=//p' <<<"$out") $(sed -n 's/^max_turns=//p' <<<"$out")"
}
opus='claude-opus-5-5 40'
sonnet_docs='claude-sonnet-5-5 10'
sonnet='claude-sonnet-5-5 40'

is 'docs seules' "$(choice $'docs/deploiement.md\ndocs/comptes-rendus/lot-1.md\n')" "$sonnet_docs"
is 'un seul fichier de docs, sans retour à la ligne final' "$(choice 'docs/trello.md')" "$sonnet_docs"
for p in .claude/agents/dev-api.md .github/workflows/ci.yml scripts/ci/review-model.sh scripts/deploy/common.sh docker/Caddyfile packages/contracts/src/index.ts; do
  is "chemin sensible : $p" "$(choice "$p"$'\n')" "$opus"
done
is 'cas général (code applicatif)' "$(choice $'apps/api/src/main.ts\n')" "$sonnet"
is 'cas général avec docs' "$(choice $'apps/web/app/app.vue\ndocs/trello.md\n')" "$sonnet"
is 'docs et sensible' "$(choice $'docs/trello.md\nscripts/deploy/deploy.sh\n')" "$opus"
is 'code, docs et sensible' "$(choice $'apps/api/src/main.ts\ndocs/trello.md\n.github/workflows/ci.yml\n')" "$opus"
is 'chemin cité par git (guillemet) : prudence' "$(choice $'"docs/caf\\303\\251.md"\n')" "$opus"
is 'chemin cité parmi des docs : prudence' "$(choice $'docs/a.md\n"apps/caf\\303\\251.ts"\n')" "$opus"
is 'liste vide' "$(choice '')" "$opus"
is 'lignes vides seules' "$(choice $'\n\n')" "$opus"
is 'docsx/ n est pas docs/' "$(choice $'docsx/a.md\n')" "$sonnet"
is 'apps/docker/ n est pas docker/' "$(choice $'apps/docker/a.md\n')" "$sonnet"
is 'apps/docs/ n est pas docs/' "$(choice $'apps/docs/a.md\n')" "$sonnet"
is 'x/.github/ n est pas .github/' "$(choice $'x/.github/a.yml\n')" "$sonnet"
is 'scripts/cix/ n est pas scripts/ci/' "$(choice $'scripts/cix/a.sh\n')" "$sonnet"
is 'chemin sensible sous un dossier docs reste sensible' "$(choice $'.claude/docs/a.md\n')" "$opus"
# L66-02 : consignes des agents (AGENTS.md, CLAUDE.md), règles et skills de .claude/.
for p in AGENTS.md CLAUDE.md .claude/rules/api.md .claude/skills/release/SKILL.md; do
  is "consignes des agents : $p" "$(choice "$p"$'\n')" "$opus"
done
is 'AGENTS.md parmi du code et des docs' "$(choice $'apps/api/src/main.ts\ndocs/trello.md\nAGENTS.md\n')" "$opus"
is 'apps/web/CLAUDE.md n est pas la racine' "$(choice $'apps/web/CLAUDE.md\n')" "$sonnet"
is 'xAGENTS.md n est pas AGENTS.md' "$(choice $'xAGENTS.md\n')" "$sonnet"
is 'CLAUDE.md.bak n est pas CLAUDE.md' "$(choice $'CLAUDE.md.bak\n')" "$sonnet"
is 'docs/CLAUDE-notes.md reste une doc' "$(choice $'docs/CLAUDE-notes.md\n')" "$sonnet_docs"

out="$(printf '' | bash "$script" 2>&1 >/dev/null)"
is 'liste vide : message sur la sortie d erreur' "$([ -n "$out" ] && echo oui || echo non)" oui
is 'format de sortie' "$(printf 'docs/a.md\n' | bash "$script")" $'model=claude-sonnet-5-5\nmax_turns=10'
s=0
bash "$script" extra </dev/null >/dev/null 2>&1 || s=$?
is 'argument : code 2' "$s" 2

exit "$fail"
