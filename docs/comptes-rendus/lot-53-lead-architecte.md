# Lot 53, lead-architecte : `hc` et `claude` interdits aux agents

Reprise d'un travail commencé sur un autre serveur (fichiers indexés, non commités).

## Fait

- `.claude/hooks/lib/shell.mjs` : pour tout rôle autre que `main`, refus de toute commande `claude`
  et de toute commande `hc` / `herdr-core` hors lectures sans effet ; formes indirectes comprises
  (enveloppes, chemins, `bash -c`, `eval`, `find -exec`, lanceurs comme `systemd-run`, `ssh`,
  `tmux`, `strace`, `script`, paquet `@anthropic-ai/claude-code`, binaire versionné).
- `.claude/hooks/tests/agent-forbidden-commands.test.mjs` (nouveau) : permis à `main`, refusé aux
  quinze rôles, forme par forme ; lectures permises ; passage par `guard.mjs`.
- `.claude/hooks/README.md` : règle, lectures permises, limites.
- À la reprise, une sonde de `analyzeCommand` sur le travail indexé a montré des formes encore
  permises, corrigées et ajoutées aux tests : `hc --on ls run bash`, `hc --on get send t1 x`,
  `npx @anthropic-ai/claude-code`, `pnpm dlx …@latest`, `~/.local/share/claude/versions/<n>`,
  `find -exec claude|hc`, `strace claude`, `script -qfc "claude"`.
- `policy.mjs` et `guard.mjs` : aucun changement nécessaire. Aucun test existant modifié.

## Vérifications

- `pnpm hooks:test` : 1540 tests, 1540 réussis, 0 échec, 0 saut.
- `pnpm exec prettier --check .claude/hooks` : conforme.
- `pnpm exec eslint` sur `shell.mjs` et le nouveau test : 6 erreurs (`no-undef` sur `process`,
  `no-useless-assignment` sur `written`). Les erreurs de `shell.mjs` portent sur des lignes que ce
  lot ne modifie pas ; celles du test sont l'usage normal de `process` sous Node, la configuration
  ESLint racine ne déclarant pas les globales Node pour ces fichiers. Non corrigé.
- `pnpm integrity` après le commit `9da8dd2` : OK.
- Pre-commit : au premier essai, échec sur des délais dépassés dans `apps/web` (non touché par ce
  lot : `Hook timed out in 10000ms`, `Test timed out in 5000ms` ; `playwright-workers.spec.ts`,
  `tokens.spec.ts`, `TechFilter.spec.ts`), machine chargée (`TEST_MAX_WORKERS=2` déjà posé).
  Second essai, charge retombée, sans aucun changement : vert (contrats 228, API 447, front 1252).
- La première exécution de `pnpm hooks:test` a été interrompue par la fin de session ; relancée.

## Non fait

- Ni `pnpm check`, ni conteneur, ni push (consignes du lot).

## Décisions

- Lectures permises aux agents : `hc ls`, `hc get`, `hc templates`, `hc schema`, `--help`,
  `--version`, `--licenses` : elles ne lancent et ne pilotent rien. Écarté : tout refuser (prive un
  agent d'un état sans effet). `hc read`, `wait`, `events`, `file read` restent refusés : ils lisent
  l'écran d'un autre terminal ou les fichiers d'une machine.
- `claude --version` et `claude --help` refusés aussi : « toute commande claude » (carte).
- Option de `hc` placée avant la commande refusée (hors `--json`, `--help`, `--version`,
  `--licenses`) : sa valeur éventuelle ferait lire une autre commande. Écarté : tenir la liste des
  options à valeur de `hc`, qui vieillirait sans signal.

## Refus des garde-fous rencontrés pendant le lot

- Sonde écrite puis exécutée dans la même commande (`cat > …/probe.mjs <<'EOF' … ; node …/probe.mjs`) :
  « script écrit par la même commande […] illisible, donc refusé ». Refaite en here-document protégé
  (`node --input-type=module <<'EOF'`), forme admise par CLAUDE.md, « Illisible donc refusé » ; elle
  ne fait qu'appeler `analyzeCommand`.
- `node --test .claude/hooks/tests/agent-forbidden-commands.test.mjs` : « les scripts des
  garde-fous ne se lancent que depuis la session principale ». Non relancé sous cette forme ; les
  tests ont été lancés par `pnpm hooks:test`, la vérification prévue par le brief.

## Points ouverts

- Limite de l'analyse : un binaire copié ou lié sous un autre nom, un interpréteur qui lance
  `claude` par une forme que l'analyseur ne lit pas, ou un programme qui parle directement au socket
  de herdr-core, ne sont pas garantis refusés. Une barrière complète relèverait du système (compte
  ou droits distincts), pas des hooks. Le critère de la carte est tenu pour les formes listées.
- La section « Git et garde-fous » des fichiers `.claude/agents/` et CLAUDE.md ne mentionnent pas
  encore ce refus : hors des chemins autorisés. À décider par l'orchestrateur.
- La branche est en retard sur `origin/develop` (20 commits au début de la reprise) : à mettre à
  jour avant la fusion.

## Suite par la session principale (2 déc. 2026)

- Branche mise à jour depuis `origin/develop` (`ee86251`).
- Revue de la PR 61, premier passage (`09ad7a8`) : `herdr-app` (fenêtre de herdr Desktop, qui lance
  des agents par `herdr-app do tab.new`) refusé aux agents hors lectures (`ls`, `commands`,
  `status`, `--help`, `--version`, `--skill`) ; un cas de test par lanceur de `LAUNCHERS`.
- Revue de la PR 61, second passage :
  - [bloquant] `find -exec` n'examinait que le premier mot : `find . -exec bash -c 'claude -p x' \;`,
    `find . -exec ssh localhost claude \;` et `find . -exec systemd-run --user claude \;` passaient.
    Les mots de `-exec` sont désormais analysés comme une commande imbriquée ; `find . -exec grep -l
    claude {} +` reste permis.
  - `at`, `batch`, `ssh` : le code lu sur l'entrée standard (here-document, here-string, fichier,
    `at -f`) est examiné ; un tube, un fichier illisible ou une expansion est refusé aux agents. Le
    cas irréaliste `at now claude` est complété par `echo 'claude -p x' | at now`,
    `batch <<< claude`, `ssh localhost sh <<< 'claude -p x'`.
  - `pnpm claude`, `pnpm hc run bash`, `yarn claude` : traités comme `pnpm exec`.
  - `pnpm hooks:test` : 1681 sur 1681.
- Reste ouvert : CLAUDE.md et la section « Git et garde-fous » des agents ne mentionnent pas ce
  refus ; un lancement depuis le code d'un interpréteur (`node -e`) n'est pas reconnu (limite
  documentée dans le README des hooks).
- Revue de la PR 61, troisième passage (`8ddfe8c`) :
  - [bloquant] `bash x.sh` (ou `sh`, `zsh`) dont le script lance `claude` ou `hc` passait : le script
    n'était examiné que pour `git push`. Le script d'un shell qui nomme un de ces programmes hors
    commentaire est désormais refusé aux agents (même refus que `bash -c`). Aucun script shell du
    dépôt ne les nomme.
  - Guillemets et barres obliques inverses retirés avant la recherche (`ssh hôte 'cl""aude'`,
    `'c\laude'`) ; lanceurs ajoutés à `LAUNCHERS` : `xvfb-run`, `dbus-run-session`, `bwrap`,
    `firejail`, `fakeroot`, `prlimit`, `numactl`, `sg`, `pkexec`. `LAUNCHERS` reste une liste
    fermée : un lanceur absent n'est pas reconnu (limite de l'analyse, déjà citée).
- Revue de la PR 61, quatrième passage (`4b27a9b`) :
  - [bloquant] `source x.sh`, `. x.sh`, `./x.sh` et l'enchaînement `bash a.sh` (qui lance `./b.sh`)
    échappaient au contrôle du script. Désormais `source` et `.` suivent la règle de `bash`, un
    script shell exécuté directement (shebang d'un shell ou aucun) aussi, et les scripts shell
    appelés par un chemin littéral sont examinés sur quatre niveaux.
  - Limites citées au README : script node ou python exécuté directement, chemin calculé
    (`"$DIR/b.sh"`), lanceur absent de `LAUNCHERS`.
- Revue de la PR 61, cinquième passage (`52539ef`) :
  - [bloquant] `./x.sh` passait sans examen quand le script était absent, écrit par la même commande
    (`printf … > x.sh && chmod +x x.sh && ./x.sh`) ou de plus de 512 Ko. Ces trois cas sont
    désormais refusés aux agents, comme pour `bash x.sh` ; un binaire (`/bin/ls`) reste permis.
  - Limite ajoutée au README : sous-script illisible ou écrit à l'exécution par le script appelant.
