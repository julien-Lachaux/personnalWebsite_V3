@AGENTS.md

# Claude Code dans ce dépôt

Règles par chemin (`.claude/rules/`) : elles se chargent à la lecture d'un fichier de leur zone. Une
revue, un triage, une recette ou un arbitrage qui juge un diff sans ouvrir ces fichiers lit d'abord
`.claude/rules/api.md` ou `.claude/rules/front.md`. Skills de la session principale, que le modèle
charge de lui-même (jamais de `disable-model-invocation`, décision de Julien) ; à défaut, les lire
par leur chemin : `.claude/skills/lancer-un-lot/SKILL.md`,
`.claude/skills/livrer-un-lot/SKILL.md`, `.claude/skills/release/SKILL.md`,
`.claude/skills/worktree/SKILL.md`.

## Agents et garde-fous

- Rôles : `.claude/agents/<nom>.md` (lead-architecte, chef-de-projet, dev-sql, dev-contrats,
  dev-api, dev-devops, dev-front, qa, qa-front, revue-code, revue-securite, revue-a11y, triage,
  correcteur, et revue-pr, lancé par le workflow sur chaque pull request). L'orchestrateur est la
  session principale (rôle `main` des hooks) : il fournit à chaque appel branche, worktree, isolation
  des conteneurs, tickets et date, et il est le seul à pousser et à écrire sur GitHub. Tableau et flux :
  `docs/03-organisation-agents.md`.
- Chaque fichier d'agent finit par la même section « Git et garde-fous » (règles et conduite face à
  un refus, jamais le fonctionnement des détections) ;
  `.claude/hooks/tests/agents-git-section.test.mjs` vérifie qu'elle est identique partout.
- Lancement : chaque agent tourne dans un onglet de herdr Desktop (`herdr-app do tab.new`,
  `claude --agent <rôle> --settings <worktree>/.claude/role-settings/<fichier>.json`, PATH avec node, pnpm et
  `node_modules/.bin` du worktree), visible et
  reprenable par Julien, jamais en sous-agent invisible ; un espace herdr par lot (`space.new`
  nommé d'après le lot, dossier = worktree, sur la machine du lot), jamais deux lots dans le même,
  fermé (`space.close`) en fin de lot ; autorisations créées avec
  `CLAUDE_PROJECT_DIR=<worktree>` ; pause de tout le travail à 90 % de la limite hebdomadaire
  d'usage. Recette et pièges : `docs/agents-herdr.md`.
- Intégrité des tests, **Justification-test** et **sortie honorable** : `AGENTS.md`, section
  « Tests : un test se protège, il ne se négocie pas ».
- Garde-fous mécaniques : hooks de `.claude/settings.json` (`.claude/hooks/README.md`). Ils refusent
  les écritures d'oracles et comparent ceux-ci à un instantané en fin de tâche. Une exception
  (correcteur, qa, qa-front, lead-architecte, dev-devops) passe par une autorisation nominative que
  seule la session principale crée (`node .claude/hooks/authorize.mjs grant …`), journalisée dans
  `.claude/hooks/audit.log`.
- Face à un refus : ne pas reformuler la commande pour obtenir le même effet (autre syntaxe,
  variable, script, alias, outil) ; appliquer la sortie honorable.
- Illisible donc refusé : l'analyseur des hooks lit bash et zsh récursivement et refuse ce qu'il ne
  sait pas lire (syntaxe incomplète ; nom de commande, cible d'écriture, script ou code calculés ;
  code lu sur un tube). Commandes et chemins en clair (pas de `rm "$F"`, de `cd "$D"` avant une
  écriture, de `bash -c "$CODE"`) ; code d'interpréteur en ligne, dans un fichier existant ou un
  here-document protégé (`<<'EOF'`). Seules les variables affectées en clair dans la même commande,
  `HOME` (`~`) et `PWD` sont résolues.
- Configuration git passée à une commande (`GIT_CONFIG_PARAMETERS`, `GIT_CONFIG_KEY_<n>`,
  `--config-env`) : analysée comme `-c`, une clé qui lance une commande (`core.pager`,
  `core.sshCommand`, `diff.external`, alias…) comme du code shell ; le transport `ext::` est refusé.

## Compactage

Garder : rôle, branche et worktree, chemin du brief, autorisations en cours (identifiant, échéance),
commits faits, vérifications lancées avec leur sortie, points ouverts et sorties honorables. Après
un compactage, relire le brief et la règle `.claude/rules/` de la zone en cours.
