# Tableau Trello : usage et flux de travail

Le suivi du chantier se fait sur le tableau Trello « Personal Website V3 » (espace de travail de
Julien). Ce document dit comment le tenir : il s'applique à la session principale (orchestrateur),
aux sessions de lot, aux agents et à OpenCode. Les tâches vivent dans Trello, les décisions durables
dans `docs/`, le détail d'un lot dans la description de sa pull request (son compte rendu) : une carte
résume et renvoie, elle ne remplace pas la doc. `docs/backlog.md` (gelé le 2 déc. 2026) et
`docs/comptes-rendus/` sont des archives (décision de Julien du 28 nov. 2026).

Décisions de Julien du 25 et du 26 nov. 2026.

## Listes

| Liste | Contenu | Entrée | Sortie |
|---|---|---|---|
| Backlog | Travail à faire, pas encore lancé. | Toute nouvelle tâche (bug, suite de revue, idée validée). | Vers « En cours » au lancement du lot. |
| À faire (Julien) | Actions réservées à Julien : décision à prendre, accord, fichier ou valeur à fournir, réglage GitHub, geste sur le serveur. | Quand une tâche attend Julien. | Archivée ou déplacée une fois faite. |
| En cours | Lots lancés (worktree et session ouverts). | Au lancement, aussitôt. | Vers « Fusionné dans develop » à la fusion de la PR. |
| Release et déploiement | Préparation de la release, accord de fusion vers `main`, déploiement. | Tâches de release. | Vers « Released ». |
| Fusionné dans develop (attend la release) | Lots fusionnés dans `develop`, pas encore sur `main`. | À la fusion de la PR vers `develop`. | Vers « Released » à la fusion de la release dans `main`. |
| Released | Livré sur `main` (étiquette `vX.Y.Z`). | À la release. | — |

Une carte qui n'est plus d'actualité (faite ailleurs, découpée, abandonnée) est **archivée**, jamais
supprimée : elle reste retrouvable.

## Étiquettes

- **Domaine** : `Front`, `Back`, `DevOps`. Elles indiquent le ou les agents pressentis
  (`.claude/agents/`) : `dev-front`, `qa-front`, `revue-a11y` pour le front ; `dev-api`,
  `dev-contrats`, `dev-sql` pour le back ; `dev-devops` pour la CI, les conteneurs, Caddy et le
  déploiement ; `lead-architecte` pour un fichier partagé ou une configuration protégée.
- **Exécutant** : `Claude` ou `OpenCode` (voir « Répartition » plus bas). Toute carte du Backlog en
  porte une, dès sa création.
- **`Julien`** : la carte attend une action de Julien. Une automatisation du tableau l'ajoute alors
  comme membre : il suffit de poser l'étiquette.
- **`Décision`** : une décision de Julien est attendue (avec `Julien`).
- **`Release`** : tâche du flux de release.

## Titre et contenu d'une carte

- Titre préfixé par le domaine ou le destinataire : `[Front]`, `[Back]`, `[DevOps]`, `[Julien]`,
  `[Bug]`, puis une phrase courte. Un lot lancé garde son numéro dans la description, pas dans le
  titre (les numéros se décident au lancement, voir plus bas).
- Description : **constat** (fichier et ligne, comportement observé), **attendu** ou **à faire**,
  **critères** de fin (tests, doc, CI verte). Une décision de Julien est datée.
- Chemins et identifiants entre accents graves. Aucune donnée personnelle (adresse, téléphone) :
  mêmes règles que le dépôt (`AGENTS.md`).
- Une carte issue d'une autre (découpage, suite de revue) cite sa carte d'origine.

## Répartition entre Claude et OpenCode

- **OpenCode** : uniquement des tâches **atomiques**, courtes et bien bornées (un ou deux fichiers,
  critère vérifiable). Une carte à plusieurs points se découpe en une carte par point avant de lui être
  confiée ; la carte d'origine est archivée.
- **Claude** : conception et travail transverse, fichiers partagés, garde-fous (`.claude/hooks/`),
  modification d'un test existant ou d'une configuration protégée (OpenCode ne passe pas par les hooks
  de Claude Code, donc pas par les autorisations nominatives ni par `Justification-test`), sécurité et
  secrets, orchestration d'agents (revues, triage, recette).
- **Toujours Claude, session principale** : toute la gestion GitHub (push, pull request, suivi de la
  CI, lecture de la revue `revue-pr`, fusion) et le suivi du tableau.

## Cycle d'un lot

1. **Lancement** (session principale) : numéro de lot = le suivant libre (vérifier les branches
   `lot/*` existantes) ; worktree et branche `lot/N-nom` depuis `develop` à jour ; emplacement du
   worktree et `.env` d'isolation : skill `worktree` (`.claude/skills/worktree/SKILL.md`) ; espace herdr du lot
   créé (`docs/agents-herdr.md`, « Préparer »). La carte passe **aussitôt** dans « En cours »
   avec, dans sa description ou un commentaire : branche, worktree, projet compose et ports.
2. **Travail** (agents lancés dans herdr, `docs/agents-herdr.md`, ou OpenCode) : commits sur la branche,
   vérifications ciblées (D26), message de fin de session (`AGENTS.md`, « Compte rendu »). Une question
   pour Julien passe par lui avant d'implémenter.
3. **PR** (session principale) : push, `gh pr create --base develop --head lot/N-nom`, avec pour
   description le compte rendu du lot (30 lignes au plus, skill `livrer-un-lot`), suivi de la CI et de
   la revue. Le numéro de PR est noté sur la carte. Les agents n'ont qu'un accès GitHub en lecture
   (jeton `gh` à grain fin, ni clé SSH ni push : `docs/agents-herdr.md`, « Accès GitHub des
   agents ») ; seule la session principale du poste pousse. Lot fait sur vps-dev-1, livré depuis le
   poste : `git fetch ssh://vps-dev-1/<clone> <branche>:<branche>`, puis
   `git push -u origin <branche>`, puis `gh pr create --base develop --head <branche>`.
4. **Fusion** (session principale) : aux trois conditions du skill `livrer-un-lot` (« Fusionner »)
   — CI verte, revue `revue-pr` sans point bloquant (`VERDICT: OK`), recette
   acceptée. Puis `gh pr merge --merge`, et la carte passe dans « Fusionné dans develop » avec le
   commit de merge. Ensuite, nettoyage : conteneurs du worktree arrêtés (`pnpm db:down`,
   `pnpm stack:down`), onglets herdr du lot fermés puis espace (space) herdr du lot fermé
   (`space.close`, `docs/agents-herdr.md`), worktree retiré (`git worktree remove`) et branche
   locale supprimée (`git branch -d` ; la branche distante reste, sa suppression est réservée à Julien).
5. **Release** : la PR `release/<version>` vers `main` n'est fusionnée qu'après l'accord explicite de
   Julien (skill `release`) ; à cette fusion, les cartes passent dans
   « Released ».

## Relecture du tableau

Quand Julien demande de « repasser sur le Trello », la session principale vérifie chaque carte
contre le dépôt et GitHub (branches, PR, commits, fichiers, rulesets) plutôt que de se fier à la
carte, corrige les descriptions périmées, déplace les cartes mal rangées, et signale ce qu'elle ne peut
pas trancher. Aucune carte n'est modifiée ni archivée sur la seule foi de son texte.

## Outils

- Connecteur Trello (MCP) : lecture, création, modification, déplacement, archivage, commentaires,
  pose et retrait d'étiquettes.
- Il ne sait ni créer une étiquette ni ajouter un membre : la création d'une étiquette passe par le
  navigateur (menu du tableau, « Étiquettes ») ; l'ajout de Julien passe par l'étiquette `Julien`.
