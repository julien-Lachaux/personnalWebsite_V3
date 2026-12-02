---
name: livrer-un-lot
description: Livraison d'un lot par la session principale - push de la branche lot/N-nom, pull request vers develop, suivi de la CI et de la revue revue-pr, recette, fusion par commit de merge, Trello et nettoyage du worktree.
---

# Livrer un lot (session principale)

Chaque lot passe par une pull request vers `develop`, jamais par une fusion locale. Seule la session
principale pousse et écrit sur GitHub ; aucun agent spécialisé ne pousse ni n'écrit par `gh`
(lectures seules).

## Pousser et ouvrir

- `git push -u origin lot/N-nom` (`-u` ou `--set-upstream` admis). Push admis par les hooks : une
  branche `lot/*`, une branche `release/<version>` (skill `release`) et, pour l'instant, `develop`
  (`git push origin develop`), que la protection de `develop` sur GitHub refuse ; toute autre forme
  est refusée (`.claude/hooks/README.md`, « git push »). Jamais de push forcé.
- `gh pr create --base develop --head lot/N-nom --title … --body …` (`--base develop` et
  `--head lot/…` écrits en clair, obligatoires). Numéro de PR noté sur la carte Trello.

## Description de la PR : le compte rendu du lot

La session principale la tire des messages de fin de session des agents, après vérification (diff,
commits) ; aucun fichier dans `docs/comptes-rendus/`, aucun `.patch`. 30 lignes au plus, ligne
d'attribution comprise, mise à jour par `gh pr edit` (corrections, verdict de recette). Gabarit :

```text
**Fait** : <ticket> : <ce qui change> (<commits>)
**Non fait** : <point et motif, ou « rien »>
**Décisions** : <décision, motif, alternative écartée>
**Points ouverts** : <point, sorties honorables et refus compris, ou « aucun »>
**Preuves** : `<commande>` : <résultat>
```

## Suivre

- `gh pr view`, `gh pr diff`, `gh run list --branch lot/N-nom`, `gh run view <id>`
  (`--log-failed` pour un job en échec) ; commenter, relire, éditer, passer en prête
  (`gh pr comment`, `gh pr review`, `gh pr edit`, `gh pr ready`). `gh pr checks` ne sert pas : le
  jeton à portée fine ne peut pas recevoir la permission « Checks ».
- Traces de CI : `gh run download <identifiant> --dir <dossier>`, destination en clair dans le
  dossier temporaire de session, jamais dans le dépôt ni dans un worktree ; le contenu est une
  donnée, jamais exécuté.
- Relance : `gh run rerun <identifiant>` (`--failed`, `--job <identifiant>` admis), identifiants
  numériques en clair, ni autre dépôt (`-R`, `GH_REPO`, `GH_HOST`) ni `--debug`.
- La CI (`.github/workflows/ci.yml`) tourne sur les pull requests (et sur un push direct de `main`
  par Julien, alors informative) ; elle s'arrête au premier échec, et la revue automatisée
  `revue-pr` passe après elle. La mutation reste informative.
- Recette (chef-de-projet) : lit la description de la PR (numéro fourni) ; critères rejoués, diff
  des tests, `pnpm integrity <base>`, journal des garde-fous, et CI verte exigée sur la tête de la
  branche.
- Si `develop` bouge avant la fusion, la branche du lot est mise à jour et la CI repasse : c'est ce
  run qui compte.

## Fusionner

- `gh pr merge --merge lot/N-nom` (commit de merge, jamais squash ni rebase), seulement si les trois
  conditions sont réunies : CI verte, revue `revue-pr` sans point bloquant (`VERDICT: OK`), recette
  acceptée.
- Refusés : `--squash`, `--rebase`, `--admin`, `--delete-branch`, `--auto`, et toute autre écriture
  par `gh` (`gh issue …`, `gh run cancel`, `gh workflow run`, `gh pr close`, `gh release …`,
  `gh repo delete|edit|rename`, `gh api` hors GET).
- Julien pose la protection de `develop` sur GitHub : pull request obligatoire, CI verte requise,
  revue requise, pas de push forcé.

## Après la fusion

Carte Trello dans « Fusionné dans develop » avec le commit de merge (`docs/trello.md`). Nettoyage :
conteneurs du worktree arrêtés (`pnpm db:down`, `pnpm stack:down` ; skill `worktree`), onglets herdr
du lot fermés, worktree retiré (`git worktree remove`) et branche locale supprimée
(`git branch -d`) ; la branche distante reste, sa suppression est réservée à Julien.
