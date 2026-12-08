---
name: lancer-un-lot
description: Lancement d'un lot par la session principale - numéro, branche et worktree depuis develop, identité et isolation, carte Trello en cours, brief, autorisations, agent lancé dans herdr.
---

# Lancer un lot (session principale)

1. **Numéro** : le suivant libre (vérifier les branches `lot/*` existantes, locales et distantes).
2. **Branche et worktree** depuis `develop` à jour :
   `git worktree add -b lot/N-nom $HOME/Projets/WorkTrees/personnalWebsite_V3/lotN develop`, puis
   identité git du worktree (`config --worktree`) : skill `worktree`
   (`.claude/skills/worktree/SKILL.md`). Seule la session principale crée une branche suivie ; une
   branche de lot part de `develop` sans suivi (`--no-track` permis à tous).
3. **Isolation** : `.env` racine du worktree (`COMPOSE_PROJECT_NAME`, ports) et `apps/api/.env`,
   valeurs propres au lot (skill `worktree`) ; `pnpm install` dans le worktree.
4. **Trello** (`docs/trello.md`) : la carte passe **aussitôt** dans « En cours », avec branche,
   worktree, projet compose et ports dans sa description ou un commentaire.
5. **Brief** hors du dépôt, dans le dossier temporaire de la session : cadre (worktree, branche,
   ports, isolation), tickets et critères d'acceptation, date, descriptions de PR utiles (archive :
   `docs/comptes-rendus/`), vérifications attendues, fin attendue (message de 30 lignes au plus,
   `AGENTS.md` « Compte rendu » : fait avec les commits, non fait, décisions, points ouverts,
   commandes de preuve, puis arrêt ; aucun fichier de compte rendu).
6. **Autorisations** si l'agent touche un oracle (test existant, configuration protégée) :
   `CLAUDE_PROJECT_DIR=<worktree> node .claude/hooks/authorize.mjs grant --agent <rôle> --scope <portée> …`
   (`.claude/hooks/README.md`) ; l'identifiant donné va au brief, pour la ligne
   `Justification-test` des commits.
7. **Lancement** dans un onglet de herdr Desktop (`herdr-app do tab.new`,
   `claude --agent <rôle> --settings <worktree>/.claude/role-settings/<fichier>.json`, PATH avec
   node et pnpm), recette complète, fichier de plugins de chaque rôle et pièges dans
   `docs/agents-herdr.md`. Une tâche atomique peut aller à OpenCode (répartition :
   `docs/trello.md`).
8. Une question pour Julien passe par lui avant d'implémenter ; une carte qui attend Julien porte
   l'étiquette `Julien`.
