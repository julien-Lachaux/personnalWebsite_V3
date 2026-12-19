#!/usr/bin/env bash
# Tests de scripts/ci/mutation-packages.sh (L123) : sélection des paquets de la mutation selon les
# fichiers modifiés, l'événement, la cible et la relance manuelle ; run planifié (base lue par `gh`,
# forçage sur dépendances ou base inconnue) ; repli prudent ; fichiers GITHUB_OUTPUT et résumé.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
script="$PWD/scripts/ci/mutation-packages.sh"
fail=0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
is() { # description, obtenu, attendu
  if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (obtenu « $2 », attendu « $3 »)"; fail=1; fi
}

# Dépôt minimal : un commit de départ, puis des commits qui modifient les fichiers donnés.
repo="$tmp/repo"
mkdir -p "$repo" "$tmp/bin"
git -C "$repo" init -q
git -C "$repo" config user.email test@example.org
git -C "$repo" config user.name test
git -C "$repo" config commit.gpgsign false
echo 0 >"$repo/base.txt"
git -C "$repo" add -A
git -C "$repo" commit -q -m base
premier="$(git -C "$repo" rev-parse HEAD)"
compteur=0
modifier() { # fichiers… : un commit qui les touche (HEAD^1 = l'état précédent)
  local f
  for f in "$@"; do
    mkdir -p "$repo/$(dirname "$f")"
    compteur=$((compteur + 1))
    echo "$compteur" >"$repo/$f"
  done
  git -C "$repo" add -A
  git -C "$repo" commit -q -m change
}
# `gh` factice : rend la valeur de GH_FAKE, échoue si GH_FAKE=erreur.
cat >"$tmp/bin/gh" <<'SH'
#!/usr/bin/env bash
if [ "${GH_FAKE:-}" = erreur ]; then exit 1; fi
echo "${GH_FAKE:-}"
SH
chmod +x "$tmp/bin/gh"
run() { # variables d'environnement… -> « contrats api front un force »
  local out
  out="$(cd "$repo" && env PATH="$tmp/bin:$PATH" "$@" bash "$script" 2>/dev/null)"
  echo "$(sed -n 's/^contrats=//p' <<<"$out") $(sed -n 's/^api=//p' <<<"$out") $(sed -n 's/^front=//p' <<<"$out") $(sed -n 's/^un=//p' <<<"$out") $(sed -n 's/^force=//p' <<<"$out")"
}
pr='EVENEMENT=pull_request CIBLE=develop'

modifier docs/a.md
is 'PR vers develop, docs seules : rien' "$(run $pr)" 'false false false false false'
modifier README.md .claude/x.json
is 'PR, fichiers neutres : rien' "$(run $pr)" 'false false false false false'
modifier apps/web/app/a.ts
is 'PR, front seul' "$(run $pr)" 'false false true true false'
modifier apps/api/src/a.ts
is 'PR, API seule' "$(run $pr)" 'false true false true false'
modifier db/migrations/1.sql
is 'PR, SQL : API seule' "$(run $pr)" 'false true false true false'
modifier packages/contracts/src/a.ts
is 'PR, contrats : les trois' "$(run $pr)" 'true true true true false'
modifier docs/b.md apps/web/app/b.ts
is 'PR, docs et front : front seul' "$(run $pr)" 'false false true true false'
modifier pnpm-lock.yaml
is 'PR, fichier racine : les trois' "$(run $pr)" 'true true true true false'
is 'PR vers main : base inconnue, tout tourne' "$(run EVENEMENT=pull_request CIBLE=main)" 'true true true true false'
is 'push : base inconnue, tout tourne' "$(run EVENEMENT=push CIBLE=)" 'true true true true false'
is 'relance manuelle forcée' "$(run EVENEMENT=workflow_dispatch FORCE_MANUEL=true)" 'true true true true true'
is 'relance manuelle non forcée' "$(run EVENEMENT=workflow_dispatch FORCE_MANUEL=false)" 'true true true true false'
modifier docs/z.md
is 'PR forcée à la main' "$(run $pr FORCE_MANUEL=true)" 'false false false false true'

# Run planifié : base = dernier run réussi.
is 'planifié depuis le premier commit : fichiers divers, forçage seulement si dépendance' "$(run EVENEMENT=schedule "GH_FAKE=$premier" GH_REPO=o/r)" 'true true true true true'
base_docs="$(git -C "$repo" rev-parse HEAD)"
modifier docs/d.md
is 'planifié, docs depuis le dernier run : rien' "$(run EVENEMENT=schedule "GH_FAKE=$base_docs" GH_REPO=o/r)" 'false false false false false'
modifier apps/api/src/b.ts
is 'planifié, API seule : sans forçage' "$(run EVENEMENT=schedule "GH_FAKE=$base_docs" GH_REPO=o/r)" 'false true false true false'
is 'planifié, gh en erreur : tout rejouer et forcer' "$(run EVENEMENT=schedule GH_FAKE=erreur GH_REPO=o/r)" 'true true true true true'
is 'planifié, aucun run réussi (vide) : tout rejouer et forcer' "$(run EVENEMENT=schedule GH_FAKE= GH_REPO=o/r)" 'true true true true true'
is 'planifié, base introuvable : tout rejouer et forcer' "$(run EVENEMENT=schedule GH_FAKE=0000000000000000000000000000000000000000 GH_REPO=o/r)" 'true true true true true'
for dep in .github/workflows/ci.yml package.json .nvmrc apps/web/vitest.config.ts packages/contracts/stryker.config.mjs; do
  modifier "$dep"
  is "planifié, dépendance $dep : forçage" "$(run EVENEMENT=schedule "GH_FAKE=$(git -C "$repo" rev-parse HEAD^1)" GH_REPO=o/r | awk '{print $5}')" 'true'
done

# Fichiers de sortie et de résumé.
(cd "$repo" && env EVENEMENT=pull_request CIBLE=develop GITHUB_OUTPUT="$tmp/out" GITHUB_STEP_SUMMARY="$tmp/sum" bash "$script" >/dev/null)
is 'GITHUB_OUTPUT reçoit les cinq sorties' "$(wc -l <"$tmp/out" | tr -d ' ')" '5'
is 'le résumé nomme les paquets' "$(grep -c 'contrats : ' "$tmp/sum")" '1'

exit "$fail"
