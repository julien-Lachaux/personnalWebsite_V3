# Lancer les agents du dépôt dans herdr

Décision de Julien (26 et 27 nov. 2026) : la session principale (orchestrateur) ne délègue plus à
des sous-agents invisibles. Chaque agent spécialisé (`.claude/agents/<rôle>.md`) tourne dans **un onglet de
herdr Desktop**, où Julien le voit dans le panneau des agents, peut le lire, lui écrire ou le reprendre.
Ce document est écrit pour être repris tel quel dans le boilerplate des futurs projets : il ne dépend ni de
ce dépôt ni d'une machine (chemins à adapter, entre chevrons).

## herdr en bref

- **herdr-core** (`hc`) : serveur de terminaux qui survivent à la session qui les lance. Lecture, envoi de
  texte, attente, attache : `hc ls`, `hc get tN`, `hc read tN`, `hc send tN "<texte>"`, `hc keys tN enter`,
  `hc wait tN`, `hc attach tN`.
- **herdr Desktop** (`herdr-app`) : l'application. Elle range les terminaux en **espaces** (un par dépôt) et
  en **onglets** (un par tâche). `herdr-app ls` liste les espaces et onglets avec leurs identifiants,
  `herdr-app commands` liste les commandes et leurs arguments, `herdr-app do <commande> '<json>'` en exécute
  une.
- **Documentation en ligne, à relire plutôt que de se fier à sa mémoire** (l'outil change vite) :
  - guide de l'application : https://github.com/herdrdev/herdr-app/blob/master/defaults/AGENTS.md
    (sections « The model: spaces, tabs, terminals » et « Sub-agents ») ;
  - référence de `hc` : https://herdr.dev/core/ ;
  - localement : `herdr-app commands`, `hc --help`, `hc <commande> --help`, `hc schema`.

## Règle d'affichage (pourquoi `hc run` ne suffit pas)

L'application n'affiche que les terminaux qui portent les étiquettes `herdr.space=<id>` et
`herdr.tab=<id>` ; les autres « restent hors de ses écrans ». Un terminal lancé par `hc run` sans ces
étiquettes tourne bien (visible par `hc ls`), mais n'apparaît pas dans l'application. Un enfant lancé par un
agent (`hc run` depuis son terminal, enregistré comme `parent`) appartient à l'onglet du parent, sans volet.

La façon la plus simple est donc de créer l'onglet par l'application elle-même : `tab.new`.

## Recette

### 1. Préparer

- **Un espace (space) par lot** (règle de Julien du 14 déc. 2026) : la session principale crée
  l'espace du lot avant d'y lancer le premier agent, nommé d'après le lot, dossier = worktree du
  lot, sur la machine du lot (poste, ou une machine distante comme vps-dev-1, nom donné par
  `hc machine ls`) :

  ```sh
  herdr-app do space.new '{"name":"lot<N> · <sujet>","folder":"<worktree du lot>",
                           "machine":"<machine, omis ou vide pour ce poste>","focus":false}'
  ```

  Exemple de nom : « lot117 · cache et pre-commit ». Tous les agents du lot y vont en onglets
  (`tab.new` avec ce `space`) ; jamais deux lots dans le même espace. Vaut aussi pour un lancement
  par SSH sur vps-dev-1 : un espace par lot, pas un espace unique pour toute la session SSH.
  Identifiant de l'espace : réponse de `space.new`, ou `herdr-app ls` (champ `id`, `sp…`).
- Écrire la consigne de l'agent dans un fichier (le **brief**) hors du dépôt, dans le dossier temporaire de
  la session : cadre (worktree, branche, ports, isolation), contexte, tâches, vérifications, et la fin
  attendue (« termine par un message court dans ta session : commits, vérifications, points ouverts, puis
  arrête-toi »).
- Si l'agent doit toucher un oracle (test existant, configuration protégée), créer d'abord son autorisation
  (voir « Garde-fous » plus bas).

### 2. Lancer

```sh
herdr-app do tab.new '{
  "name": "<lot>-<rôle>-<sujet>",
  "space": "<id de l espace du lot>",
  "folder": "<chemin absolu du worktree : voir le skill worktree, .claude/skills/worktree/SKILL.md>",
  "argv": ["/bin/sh", "-c",
           "GH_TOKEN=$(cat <fichier du jeton>) && [ -n \"$GH_TOKEN\" ] || exit 1; export GH_TOKEN; exec env -u SSH_AUTH_SOCK PATH=<claude>:<pnpm>:<node>:/usr/local/bin:/usr/bin:/bin:<worktree>/node_modules/.bin TURBO_CACHE_DIR=<dossier absolu du cache Turborepo commun> claude --agent <rôle> --permission-mode auto --settings <worktree>/.claude/role-settings/<fichier du rôle>.json"],
  "task": "Lis et applique le brief <chemin absolu du brief>",
  "focus": false
}'
```

Sur vps-dev-1, même `argv` : `<fichier du jeton>` y est le fichier du jeton à grain fin de la
machine, et `env -u SSH_AUTH_SOCK` reste (une session SSH avec transfert d'agent exposerait les
clés du poste). Voir « Accès GitHub des agents » ci-dessous.

La réponse donne `space`, `tab` et `terminal` (`tN`) : les garder pour la suite. L'onglet apparaît aussitôt
et le panneau reconnaît l'agent (`agent: claude-code` dans `hc ls`).

- **Accès GitHub des agents : lecture seule** (décision de Julien du 14 déc. 2026). Seule la session
  principale écrit sur GitHub, avec le jeton classique de Julien ; un agent n'a qu'un jeton `gh` à
  grain fin en lecture seule et aucune clé SSH.
  - Poste : le jeton à grain fin vit dans un fichier hors dépôt, droits 600 (`<fichier du jeton>`,
    chemin absolu). L'`argv` de `tab.new` n'est lu par aucun shell (`$(cat …)` n'y serait pas
    développé) : il lance donc `/bin/sh -c` avec un code fixe, qui lit le fichier au démarrage de
    l'onglet, s'arrête si la lecture échoue ou si le jeton est vide (sinon `gh` retomberait sur les
    identifiants enregistrés de Julien), exporte `GH_TOKEN` (prioritaire sur les identifiants
    enregistrés, `gh help environment`), puis lance par `exec env -u SSH_AUTH_SOCK` la commande
    écrite en clair (pas de `"$@"` : les garde-fous refusent un nom de commande calculé). Chemins
    sans espace ni guillemet. Le jeton n'apparaît ainsi ni dans la commande de la session
    principale (journalisée, lue par les garde-fous : code fixe, chemin du fichier en clair), ni
    dans l'`argv` que montrent `hc ls` et `hc get`. Forme essayée le 14 déc. 2026 avec un faux
    jeton, **hors herdr** : jeton exporté et `SSH_AUTH_SOCK` absente pour la commande ; fichier
    vide ou absent : code 1, commande non lancée. À sonder dans herdr au premier lancement (premier
    mot de l'`argv` devenu `/bin/sh`) : `hc ls` montre `agent: claude-code`, la consigne (`task`)
    arrive, `status.state` passe à `done` ; dans l'agent, `gh auth status` montre le jeton à grain
    fin et `ssh-add -l` échoue. Si herdr ne reconnaît plus l'agent, revenir à `env` en tête et
    trancher avec Julien. Écarté : la session principale qui lirait le jeton pour l'écrire
    dans l'`argv` (jeton en clair dans une commande journalisée et dans la liste des processus) ; un
    script lanceur hors dépôt (code que ni Julien ni les garde-fous ne voient dans la commande).
  - Effet de `SSH_AUTH_SOCK` vidé : plus d'agent SSH, donc ni push ni fetch par SSH depuis la session
    de l'agent (son travail est local ; la session principale fait les fetch et les push). Une clé
    privée sans phrase de passe dans `~/.ssh` passerait outre : les clés du poste doivent en avoir une.
  - Limite : l'agent tourne sous le même compte que la session principale ; les identifiants
    enregistrés de `gh` (trousseau ou `hosts.yml`) lui restent lisibles s'il retire `GH_TOKEN`. Les
    garde-fous (écritures `gh` et `git push` refusées aux agents) restent la barrière principale ; le
    jeton en lecture seule est une seconde ligne.
  - vps-dev-1 : jeton `gh` à grain fin en lecture seule, le seul de la machine (fichier 600, même
    `argv` que sur le poste), git en HTTPS (`origin` en
    `https://github.com/<propriétaire>/<dépôt>.git`, identifiants par `gh auth setup-git`, qui
    reprend `GH_TOKEN`) : fetch possible, push refusé par GitHub. La livraison d'un lot du VPS se
    fait depuis le poste, par la session principale (`docs/trello.md`, « Cycle d'un lot », PR).
- **`PATH=…` (dans `env`) est indispensable** : les terminaux de herdr héritent du PATH du serveur herdr, souvent sans
  node ni pnpm (installés par nvm, pnpm ou mise). Sans node, les hooks des garde-fous ne peuvent pas tourner
  et refusent toute action (« node introuvable, action refusée par prudence »). Relever les deux dossiers
  (`<node>`, `<pnpm>`) avec `command -v node` et `command -v pnpm` dans la session principale, et
  les écrire en clair. `<claude>` est le dossier de `claude`, `~/.local/bin` écrit en chemin absolu
  (`/home/<utilisateur>/.local/bin` : `env` ne développe pas `~`). `<worktree>/node_modules/.bin`
  (chemin absolu du worktree, en dernier : ce dossier contient aussi un `node`, celui de
  `devEngines.runtime`, qui ne doit pas masquer `<node>`) donne au plugin
  `typescript-lsp@claude-plugins-official` le serveur de langage `typescript-language-server`,
  devDependency racine : aucune installation globale (vérifier par
  `pnpm exec typescript-language-server --version` dans le worktree).
- **`TURBO_CACHE_DIR=…`** : cache local de Turborepo commun à tous les worktrees de la machine (un
  worktree neuf rejoue les tâches déjà faites ailleurs au lieu de tout relancer). Chemin absolu en
  clair, jamais `~` (`env` ne le développe pas) ni lien symbolique, dossier en droits 700, le même
  pour tous les agents de la machine ; Turbo ne lit pas le `.env` du worktree. Il l'emporte sur
  `cacheDir` de `turbo.json`, qui reste le repli par worktree. Le terminal de Julien et l'outil de
  lancement des machines distantes (ex. `spillway-env`) doivent poser la même variable. Détail, purge et
  risques : skill `worktree`, « Cache Turborepo ».
- **Journaux rejoués** : une tâche marquée `cache hit, replaying logs` n'a pas tourné, son
  résultat est repris d'une exécution sur le même contenu, peut-être dans un autre worktree ; les
  chemins, durées et heures de son journal peuvent donc être ceux de cet autre worktree. Le résultat
  est juste (l'empreinte couvre entrées, dépendances et environnement déclaré) : un agent ne conclut
  pas qu'il s'est trompé de dossier et ne cite pas ces durées comme les siennes. `test:coverage` est
  en `cache: false` (de même `test:e2e`, `test:mutation`) : sa mesure est toujours fraîche. Le
  pre-commit et le pre-push n'affichent que les journaux des tâches en échec
  (`--output-logs=errors-only`), complets (un échec n'est jamais en cache).
- **`--agent <rôle>`** : le rôle est le `name` du frontmatter de `.claude/agents/<rôle>.md`. Claude Code le
  transmet aux hooks (`agent_type`) : les garde-fous appliquent les droits de ce rôle, pas ceux de la session
  principale. Vérifié par une sonde : un `correcteur` sans autorisation reçoit « Aucune autorisation « tests »
  de l'orchestrateur pour l'agent correcteur ».
- **`--settings <worktree>/.claude/role-settings/<fichier>.json`** : le jeu de plugins du rôle (le
  frontmatter d'un agent ne sait pas activer un plugin). Fichiers :

  - `revue-securite.json` (`typescript-lsp`, `claude-security`) : revue-securite ;
  - `base.json` (`typescript-lsp`) : tous les autres rôles (dev-\*, lead-architecte, chef-de-projet,
    qa, qa-front, revue-code, revue-a11y, triage, correcteur).

  `revue-pr` tourne dans le workflow de pull request, pas dans herdr : il n'a pas de fichier. Les
  plugins viennent du marketplace `claude-plugins-official` ; context7 est abandonné (décision de
  Julien du 3 déc. 2026) et coupé dans chaque fichier, sous ses deux identifiants.
  - Fusion (documentation `plugins/loading`, « Find where a plugin is enabled ») : les sources
    d'`enabledPlugins` se fusionnent clé par clé, et `--settings` (source `flag`) l'emporte sur les
    réglages utilisateur, projet et local ; un `false` du fichier coupe donc un plugin activé
    ailleurs. Chaque fichier cite tous les plugins visés en `true` ou `false` : un plugin qu'il ne
    cite pas garde la valeur des autres sources.
  - Pas de `--setting-sources` : retirer `project` couperait les hooks des garde-fous, retirer
    `user` les réglages utilisateur ; son effet sur les skills utilisateur (dont `doc-a-jour`) n'est
    pas essayé, d'où le choix de ne rien retirer.
  - Prérequis, une fois par poste, par la session principale : les plugins installés en portée
    utilisateur (`claude plugin install <plugin>@claude-plugins-official --scope user`). Un plugin
    installé en portée projet n'est lié qu'au chemin du clone où il a été installé, pas aux worktrees.
  - Vérification : `/plugin` dans la session de l'agent, ou `claude plugin list` lancé par la
    session principale.
- **Vérification de documentation** (versions, options, signatures) : skill utilisateur `doc-a-jour`
  (`~/.claude/skills/doc-a-jour/SKILL.md`, hors dépôt, commun aux projets du poste), puis
  recherche web.
- **`--model`** : ne pas le passer, le modèle vient du frontmatter du rôle.
- **Mode interactif obligatoire** : `claude -p` n'affiche rien dans un terminal herdr.

### 3. Au démarrage

Claude Code peut ouvrir un dialogue (par exemple « Claude in Chrome extension detected ») qui attend
Entrée avant de traiter la consigne. Le lire et y répondre par l'option la plus prudente (garder les outils
du navigateur désactivés) :

```sh
hc read tN | grep -q "Enter to confirm" && hc keys tN enter
```

### 4. Suivre

- État : `hc get tN`, objet `status` de l'agent (`"status":{"app":"claude-code","msg":…,
  "state":"working"}`), dont `state` passe à `done` ou `idle` à la fin d'un tour ; le
  `"state":"live"` de premier niveau est celui du terminal, pas celui de l'agent.
- Écran : `hc read tN` (le message de fin de l'agent est en bas ; la session principale en tire la
  description de la PR, skill `livrer-un-lot`).
- Répondre à un agent arrêté (sortie honorable, question) : `hc send tN "<texte>"`. Le message est une
  consigne de l'orchestrateur : jamais un moyen de faire faire à l'agent ce que les garde-fous ou le
  classifieur ont refusé (voir « Ce qu'il ne faut pas faire »).
- Attente en arrière-plan : la boucle teste le `state` de l'objet `status` et **sort si le terminal
  n'existe plus** (`hc get` en échec : code 3, `"kind":"not_found"`). Le 26 nov. 2026, six boucles
  ont tourné 13 heures à vide après la fermeture de leurs terminaux. Arrêter ses boucles avant de
  fermer un onglet.

  ```sh
  while out=$(hc get tN); do
    printf '%s' "$out" | grep -qE '"status":\{[^}]*"state":"(done|idle)"' && break
    sleep 30
  done
  ```

  Motif vérifié le 2 déc. 2026 : faux sur un agent `working`, vrai sur `done` et `idle` ; l'ancien
  `'"status":"(done|idle)"'` ne reconnaissait jamais la fin (`status` est un objet).

### 5. Relire, puis fermer

- Relire le travail de l'agent (diff, commits, tests) : son compte rendu est une déclaration, pas une preuve.
- Fermer l'onglet : `herdr-app do tab.close '{"id":"<tab>","confirmed":true}'` (ferme aussi ses terminaux).
- Révoquer ses autorisations.
- Fin du lot (après la fusion et le nettoyage du worktree) : fermer l'espace du lot,
  `herdr-app do space.close '{"id":"<id de l espace du lot>","confirmed":true}'`, boucles
  d'attente arrêtées avant.

## Garde-fous

- **Autorisations depuis un worktree** : `authorize.mjs` range l'état dans `CLAUDE_PROJECT_DIR` s'il est posé,
  sinon dans le dépôt du dossier courant (worktree compris), et annonce l'état visé sur la sortie
  d'erreur (`état des garde-fous de <dossier> (…)`) : le relire. Une variable héritée qui désigne le checkout
  principal l'emporte sur le dossier courant ; le plus sûr reste de nommer le worktree :

  ```sh
  CLAUDE_PROJECT_DIR=<worktree> node .claude/hooks/authorize.mjs grant --agent <rôle> --scope <portée> \
    --ticket <id> --reason "<raison>" --path <fichier> [--path <fichier> …]
  CLAUDE_PROJECT_DIR=<worktree> node .claude/hooks/authorize.mjs list
  ```

  Une autorisation vise des fichiers, pas un dossier (`scripts/ci` est refusé ; ses fichiers sont protégés
  un par un).
- **Commandes illisibles refusées** : écrire puis exécuter un script dans la même commande, du code `node -e`
  ou `python3 -m` calculé, un `sed` trop complexe, un script qui mentionne un oracle (par exemple un dossier
  de fixtures) sont refusés, à la session principale comme aux agents. Écrire par les outils d'édition ;
  lancer les tests de `scripts/ci/` par `pnpm integrity:test`.
- **Parcours Playwright** : `pnpm --filter <paquet> test:e2e -- <args>` ignore ses arguments (et lance tout,
  sur tous les cœurs). Générer le site, puis depuis la racine, sous le verrou des tests :
  `bash scripts/test-lock.sh pnpm --filter <paquet> exec playwright test --workers=2 <fichiers>`
  (chemins relatifs au paquet). `PLAYWRIGHT_PORT` et `WEB_E2E_PORT` viennent du `.env` racine, lu par
  `apps/web/playwright.config.ts` : aucune variable de port en préfixe ; d'abord
  `pnpm e2e:browsers:up`, qui doit rendre la main « Healthy ».
- **Conteneurs (Podman)** : ne jamais tuer un processus podman ni l'envelopper dans `timeout` (verrou
  orphelin, Podman bloqué jusqu'au redémarrage). Un agent qui lance `pnpm db:down` arrête aussi les
  navigateurs Playwright du même projet compose. Sur une machine qui a le client `docker` sans démon
  (vps-dev-1), `CONTAINER_ENGINE=podman` va dans le `.env` racine du worktree, lu par
  `scripts/container-engine.sh` (l'environnement l'emporte) : aucune variable en préfixe des commandes.

- **Un agent ne lance ni `claude` ni `hc`** : une session lancée sans `--agent` a le rôle de la session
  principale (`main`) et ses droits (push, écritures `gh`, autorisations). Seule la session principale lance
  et pilote des terminaux. Les hooks des garde-fous le refusent : `claude` sous toute forme, `hc` hors
  lectures (`ls`, `get`, `templates`, `schema`, `--help`), `herdr-app` hors lectures (`ls`, `commands`,
  `status`, `--help`).

## Charge de la machine

Le 26 nov. 2026, la machine a planté avec deux lots, leurs agents, une pile d'essai et des parcours
Playwright en même temps. Donc :

- au plus **deux lots** en cours en même temps, et dans chaque worktree **un seul agent lourd** à la fois
  (tests e2e, Playwright, génération, mutation) ; un agent de revue ou de doc peut s'y ajouter ;
- **un seul lot sur Podman** à la fois, désigné par la session principale ; les autres se limitent aux tests
  sans conteneurs jusqu'à ce qu'elle le libère ;
- fin de lot : `pnpm db:down` (et `pnpm stack:down` après une pile d'essai) dans le worktree avant son retrait ;
  `pnpm env:orphans` retrouve les projets compose d'un worktree déjà retiré ;
  jamais de processus podman tué ni de `timeout` autour de podman ;
- `TEST_MAX_WORKERS=2` dans le `.env` racine de chaque worktree, Playwright avec `--workers=2` ;
- parcours Playwright en échec par délai dépassé (`apps/web/test/support/e2e-run.mjs`, code de
  sortie **75**, D70) : l'agent s'arrête et pose la question à Julien dans sa session (état « en attente de votre
  action ») ; il relance avec la commande proposée (`TEST_MAX_TEST_TIMEOUT` + 30 s) après sa
  réponse, jamais au-delà de `TEST_MAX_TIMEOUT_RETRIES` relances. La notification n'atteint le poste
  et le téléphone de Julien que si la session est reliée par Remote Control (`claude
  --remote-control`, `/remote-control`, ou « Enable Remote Control for all sessions ») et que
  « Push when actions required » est activé dans `/config` (doc Claude Code, « Mobile push
  notifications ») ; sinon, la question n'est visible que dans l'onglet herdr. Le journal des
  passes est `apps/web/e2e-runs.log` (une ligne JSON par passe) ;
- une pile d'essai sous `systemd-run --user --scope` avec `MemoryMax` et `TasksMax`.

## Ce qu'il ne faut pas faire

- Contourner un refus des garde-fous ou du classifieur par un détour (script `pnpm` ajouté pour lancer une
  commande refusée, autre syntaxe, autre agent) : c'est refusé, et à juste titre. L'agent s'arrête (sortie
  honorable), l'orchestrateur décide ou demande à Julien.
- Lancer plusieurs agents lourds en même temps dans le même worktree : leurs commits passent le hook
  pre-commit (typecheck et tests des paquets touchés, sur l'arbre de travail) sur les fichiers des
  autres.

## Pilotage de l'usage

Consigne de Julien (26 nov. 2026) : **à 90 % de la limite hebdomadaire d'usage, tout se met en pause.**
L'orchestrateur lit l'usage avant chaque lancement et à chaque compte rendu, et surveille le pied des
terminaux (« You've used N% of your weekly limit »). À 90 % : ne plus rien lancer ; demander aux agents en
cours (`hc send`) de finir leur commande, de ne rien commiter de partiel et de s'arrêter, sans jamais les
interrompre au milieu d'une commande podman ; puis faire le point avec Julien.

Une session d'orchestration par lot (décision de Julien du 28 nov. 2026) : la session principale
démarre neuve pour chaque lot, ou fait `/clear` entre deux lots. Rien n'est perdu : l'état du chantier est
dans Trello (cartes, listes), sur GitHub (descriptions de pull request) et dans le dépôt (branches). Elle tourne
sur Opus 5.5 par défaut et compacte automatiquement à 250 000 tokens (`model` et `autoCompactWindow` de
`.claude/settings.json`, valeurs à ajuster après mesure) ; Fable seulement sur demande de Julien, pour un
arbitrage (`/model fable`). Voir `docs/03-organisation-agents.md`, « Modèles et efforts par rôle ».
