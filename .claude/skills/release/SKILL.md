---
name: release
description: Release de develop vers main par la session principale, après l'accord explicite de Julien - branche release/X.Y.Z, version et changelog, pull request vers main, fusion par commit de merge.
---

# Release vers `main` (session principale)

La fusion dans `main` passe par une pull request, **après l'accord explicite de Julien, demandé pour
chaque release**. Les hooks ne peuvent pas vérifier cet accord : c'est une règle de l'orchestrateur ;
ils permettent ces commandes à la session principale seule, jamais aux agents.

1. Créer `release/<X.Y.Z>` depuis `develop` : `pnpm release:next` donne la version (semver d'après
   les Conventional Commits depuis la dernière étiquette `v*`).
2. `pnpm release:prepare --commit` : `CHANGELOG.md` et version du `package.json` racine, commit
   `chore(release)`.
3. `git push -u origin release/<version>`, puis
   `gh pr create --base main --head release/<version>` ; le contrôle « Contrôle de la release »
   vérifie la concordance sur la PR, dont la section du CHANGELOG, qu'il régénère et compare : après
   un commit tardif, relancer `pnpm release:prepare --commit` et pousser.
4. Fusion : `gh pr merge --merge release/<version>` (mêmes refus que pour `develop` : `--squash`,
   `--rebase`, `--admin`, `--delete-branch`, `--auto`).
5. À la fusion dans `main`, `release.yml` pose l'étiquette `vX.Y.Z` et la release GitHub : aucune
   session ne crée d'étiquette. Les cartes Trello passent dans « Released ».
6. Reporter `main` dans `develop` par fusion, jamais par cherry-pick : branche
   `lot/report-release-<version>` partie de `develop`, `git merge origin/main`, pull request vers
   `develop` (`docs/deploiement.md`, « Procédure », étape 7).

La fusion de la release dans `main` déclenche aussi le déploiement automatique (job « Déploiement »
de `release.yml`) : l'accord de Julien pour fusionner vaut mise en ligne. Réglages à poser avant la
première release : `docs/deploiement.md`, « Gestes de Julien et première release, dans l'ordre ».

Procédure complète : `docs/deploiement.md`, sections « Version et changelog » et « Déploiement
automatique ». Restent réservés à Julien : le push direct de `main` (correctif urgent), les étiquettes
de version et les gestes sur le serveur (mise à jour du clone, retour arrière).
