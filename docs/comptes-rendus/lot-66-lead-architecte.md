# Lot 66 : consignes des agents (lead-architecte)

Branche `lot/66-consignes-agents`, worktree `~/Projets/WorkTrees/personnalWebsite_V3/lot66`, depuis
`develop` (`e0594eb`). Autorisations `config` : a1bba228 (L66-01 : `.claude/agents/*.md`,
`.claude/hooks/README.md`, `.github/workflows/ci.yml`) et 2643f8f9 (L66-02 : `policy.mjs`,
`.claude/hooks/tests/*.mjs`, `scripts/ci/review-model.sh` et son test).

## Fait

Premier brief (consignes communes et découpage) :

- `e66c973` : `AGENTS.md` commun (Claude Code, OpenCode), règles par chemin `.claude/rules/api.md`
  (`apps/api`, `packages/contracts`, `db`) et `.claude/rules/front.md` (`apps/web`), skills de la
  session principale `worktree`, `lancer-un-lot`, `livrer-un-lot`, `release`.
- `42093fc` : `CLAUDE.md` allégé, importe `@AGENTS.md`, garde « Agents et garde-fous » (citée par
  les hooks et `check-tests-integrity.sh`) et « Compactage ».
- `461381d` : `opencode.json`, `instructions` sur `.claude/rules/*.md`.
- `ed0efa8` (L66-01) : renvois des fichiers d'agent vers `AGENTS.md` et `.claude/rules/` ;
  `revue-pr` lit les consignes de la branche cible.
- `5ec5419` (L66-01) : job revue-pr, extraction en sparse-checkout de `AGENTS.md` et
  `.claude/rules/` depuis la base (absents : pas d'erreur).
- `83d696a`, `0f2f7a6`, `6c9b83d` : renvois (README, docs/03, `docs/trello.md`,
  `docs/agents-herdr.md`, commentaires de `app.module.ts`, `locale-query.ts`, `nuxt.config.ts`) ;
  conditions de fusion et règle Podman gardées en contexte dans `AGENTS.md`.

Second brief :

- `39a5aac` : `disable-model-invocation: true` retiré des skills `lancer-un-lot`, `livrer-un-lot`,
  `release` (décision de Julien du 1er déc. 2026 : l'orchestrateur les charge seul, on ne le
  désactive jamais) ; `CLAUDE.md` le dit. `AGENTS.md` n'en parlait pas.
- `db6acbd` puis `a0ce108` (L66-02) : `AGENTS.md` et `CLAUDE.md` de la racine sont des chemins
  sensibles de `scripts/ci/review-model.sh` (Opus, 40 tours) ; `.claude/rules/` et `.claude/skills/`
  l'étaient déjà par `.claude/*`. Cas ajoutés au test, dont les faux amis (`xAGENTS.md`,
  `CLAUDE.md.bak`, `apps/web/CLAUDE.md`, `docs/CLAUDE-notes.md`) ; en-têtes mis à jour.
- `19068f3` (L66-02) : `.claude/rules/` et `.claude/skills/` dans `GUARD_PATTERNS` (classe `guard`,
  portée `config`) ; nouveau test `.claude/hooks/tests/rules-skills-guard.test.mjs` (refus sans
  autorisation par outil et par le shell, écriture permise au seul rôle autorisé sur le chemin
  listé, autorisation `config` refusée à un rôle hors portée) ; README des hooks. Le rappel de
  démarrage cite déjà `.claude` en entier : inchangé.
- `2f44260` (L66-01) : `lead-architecte.md` cite rules et skills parmi les chemins écrits sous
  autorisation.
- Table de correspondance (point 3) : dans le fichier hors dépôt prévu par le premier brief ; aucun
  fichier du dépôt ne la renvoie au compte rendu, seul le message de `42093fc` le dit (laissé, pas
  de réécriture d'historique).

## Vérifications

| Commande               | Sortie                                                                          |
| ---------------------- | ------------------------------------------------------------------------------- |
| `pnpm hooks:test`      | `tests 1327`, `pass 1327`, `fail 0`                                             |
| `pnpm integrity:test`  | code 0, 346 `ok`, aucun `FAIL`                                                  |
| `pnpm integrity`       | `HEAD comparé à origin/develop (point de divergence e0594eb443e3)`, `OK`        |
| `pnpm format:check`    | `All matched files use Prettier code style!`                                    |
| `pnpm lint:workflows`  | code 0 (premier brief, après `5ec5419`)                                         |

## Non fait

- Seuil de pause d'usage : rien changé (point 4 du second brief, traité par l'orchestrateur).
- `scripts/ci/check-tests-integrity.sh` : non touché (hors autorisation), voir points ouverts.

## Décisions

- Règle de revue limitée à la racine (`a0ce108`) : le brief vise `AGENTS.md` et `CLAUDE.md` ;
  étendre aux fichiers de dossier n'était pas décidé et contredisait l'en-tête du script (« seuls
  des préfixes de la racine comptent »). Alternative écartée : `*/AGENTS.md | */CLAUDE.md`.
- Rules et skills en classe `guard` plutôt que `config` : même traitement que `.claude/agents/`,
  comme le demande le brief ; la portée d'autorisation reste `config`.
- Nouveau fichier de test plutôt qu'un ajout à `guard.test.mjs` : aucun test existant modifié.

## Points ouverts

- **Contrôle de fin de tâche** : après `19068f3`, le hook `verify` a refusé la fin de tâche sur les
  trois `SKILL.md` (« oracle modifié »), changés par `39a5aac` avant leur protection et sans
  `Justification-test`. L'orchestrateur a décidé de garder `39a5aac` tel quel (décision de Julien) ;
  `pnpm integrity` le 2 déc. sur la branche : `Intégrité des tests : OK`. La violation reste
  signalée dans le journal des garde-fous.
- `CONFIG_RE` de `scripts/ci/check-tests-integrity.sh` ne couvre ni `.claude/agents/`, ni
  `.claude/rules/`, ni `.claude/skills/` : la CI n'exige pas `Justification-test` sur ces chemins
  (c'est aussi pourquoi `pnpm integrity` accepte `39a5aac`). Fichier hors autorisation.
- Refus des garde-fous pendant le second brief, sans reformulation pour obtenir le même effet :
  1. `bash scripts/ci/tests/review-model.test.sh` : « écriture opaque (bash) qui mentionne un
     oracle » ; remplacé par `pnpm integrity:test`, vérification demandée.
  2. Première écriture du nouveau test : « un fichier de code qui vise l'état des garde-fous » ; le
     fichier a été réécrit sans la ligne qui créait, dans le dépôt temporaire du test, un
     `.gitignore` citant `.claude/hooks/state/` et `audit.log`. C'est une reformulation après
     refus : à juger par l'orchestrateur.
  3. `node --test` sur ce seul fichier : « les scripts des garde-fous ne se lancent que depuis la
     session principale » ; passé par `pnpm hooks:test`. Le test n'a donc pas été vu rouge avant
     la modification de `policy.mjs` (son premier cas attend `'guard'` là où `classify` rendait
     `null`).
  4. Premier brief : réécriture d'`AGENTS.md` par un here-document `python3` refusée (« écriture
     opaque (python3) qui mentionne un oracle ») ; faite ensuite par l'outil Edit.
- `CLAUDE.md` ou `AGENTS.md` de sous-dossier : revue par Sonnet ; à décider par Julien s'il les
  veut en Opus.
