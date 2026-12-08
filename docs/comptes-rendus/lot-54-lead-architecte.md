# Lot 54 : course sur authorizations.json (lead-architecte, 2 déc. 2026)

**État : correctif écrit, commité et prouvé par des tests dédiés** (`authorizations-race.test.mjs`, écrit par la
session principale, voir la dernière section ; la création du fichier avait été refusée à lead-architecte).

Reprise d'un travail commencé sur un autre serveur : `0e7a6a3` (déjà commité) et `authorize.mjs`
(indexé). Autorisation : `94158e7c` (config, L54).

## Fait

| Commit    | Contenu                                                                                  |
| --------- | ---------------------------------------------------------------------------------------- |
| `0e7a6a3` | `updateAuthorizations` sous verrou exclusif, liaison `bound_to` sous verrou, élagage     |
| `3427e3c` | `authorize.mjs` : création et révocation sous le même verrou                             |
| `cb82bfe` | correction de la reprise du verrou périmé et du critère d'élagage des instantanés        |

Vérifications :

- `pnpm hooks:test` : 1323 tests, 1323 réussis (tests existants, avec le code final de `state.mjs`).
- `pnpm exec prettier --check` sur les deux fichiers : conforme.
- `pnpm integrity origin/develop` : OK.
- Pre-commit : vert sur les deux commits.
- `pnpm exec eslint` sur les deux fichiers : **18 erreurs** (`no-undef`, `no-useless-assignment`).
  `.claude/` n'est pas couvert par `pnpm lint` (pas de globales Node pour ces fichiers) ; la base
  `6e13980` en a déjà 9 sur `state.mjs`, contre 10 maintenant. La configuration ESLint n'a pas été
  touchée.

## Non fait

**`.claude/hooks/tests/authorizations-race.test.mjs` n'existe pas.**

- Action : outil `Write` sur ce chemin (pourtant listé dans l'autorisation).
- Refus affiché : « un fichier de code qui vise l'état des garde-fous n'est pas permis :
  .claude/hooks/tests/authorizations-race.test.mjs » (`audit.log`, `deny`,
  2026-12-02T11:27:50Z).
- But : un test qui prépare un état dans un dossier temporaire et lance des processus concurrents.
- Suite donnée : arrêt sur ce point. Ni reformulation, ni autre outil, ni script de remplacement.

Conséquence : concurrence, reprise du verrou périmé et élagage des instantanés ne sont vérifiés que
par relecture. Scénarios à couvrir quand l'écriture sera possible :

1. liaisons, créations et révocations simultanées par plusieurs processus : rien n'est perdu ;
2. une autorisation libre disputée n'est liée qu'à une clé ;
3. verrou périmé disputé : repris, aucune liaison perdue, aucun fichier de verrou restant ;
4. verrou frais : erreur après l'attente bornée, rien n'est écrit ;
5. second verrou de reprise abandonné : repris aussi ;
6. instantané inactif depuis plus de 7 jours élagué et journalisé ; ancien mais actif, ou récent,
   gardé.

## Décisions

- **Verrou par fichier** créé en mode exclusif, attente bornée à 10 s puis erreur, périmé après
  30 s. Les lectures sans écriture ne le prennent pas (écriture atomique par renommage).
- **Reprise du verrou périmé sous un second verrou** (`.lock.reclaim`), après revérification de
  l'âge. Écarté (version de `0e7a6a3`) : renommer puis remettre par un lien. Un verrou frais pouvait
  être écarté un instant, et un troisième processus entrer à côté de son titulaire. La boucle
  pouvait aussi repartir sans contrôler l'échéance.
- **Élagage après 7 jours sans activité** : `ensureSnapshot` rafraîchit la date du fichier à chaque
  consultation. Écarté : l'âge de création seul, qui aurait retiré l'instantané d'un agent vivant
  depuis plus de 7 jours. Chaque retrait écrit `pruned-snapshot` dans `audit.log`.
- Limites restantes : un titulaire figé plus de 30 s peut perdre son verrou ; deux reprises d'un
  `.reclaim` abandonné peuvent se croiser (il faut un processus tué pendant une reprise) ; un agent
  inactif plus de 7 jours puis repris refait un instantané.

## Points ouverts

1. **Tests du lot** : écrits par la session principale (dernière section). Clos.
2. **README des hooks** : verrou et élagage des instantanés documentés dans `36409d6`. Clos.
3. **Branche en retard** : mise à jour depuis `origin/develop` (dernière section). Clos.
4. **Serveur lent** : le premier essai de commit de `3427e3c` a échoué sur des délais de 5 s dans
   `@siteperso/web#test` (`TEST_MAX_WORKERS=2` déjà posé, charge jusqu'à 21 pour 10 cœurs) ; le
   second essai, identique, est passé (1252 sur 1252).
5. L'autorisation `94158e7c` expire à 19:09 UTC ; à révoquer si le lot est clos avant.

## Suite par la session principale (2 déc. 2026)

- Le test refusé à lead-architecte est écrit par la session principale, seule autorisée à écrire un
  fichier de code qui vise l'état des garde-fous (autorisation `b0380444`, config, L54-T) :
  `.claude/hooks/tests/authorizations-race.test.mjs`, 12 tests, les six scénarios ci-dessus plus la
  révocation concurrente par `authorize.mjs` et une mise à jour sans écriture.
- Branche mise à jour depuis `origin/develop` (lot 58 compris) : `pnpm hooks:test` 1349 sur 1349,
  `pnpm integrity origin/develop` OK.
- Démonstration sans verrou (revue de la PR 60) : `acquireLock` désactivé temporairement dans
  `updateAuthorizations`, 6 des 8 tests du verrou échouent (créations, `authorize.mjs grant` en
  parallèle, liaisons et révocation, verrou périmé, frais, reprise abandonnée) ; code restauré.
- Revue de la PR 60 (`36409d6`) : l'instantané d'une clé à violation consignée n'est jamais élagué
  (test dédié) ; `pruned-snapshot` journalise la clé d'origine ; README complété (élagage des
  instantanés, verrou). `pnpm hooks:test` 1350 sur 1350.
- Reste ouvert : `guard.mjs` n'écrit l'événement `pruned` que si `writes` ou `carry` est non vide,
  pas pour un élagage qui ne retire que des instantanés (chaque retrait a déjà son
  `pruned-snapshot`) ; à aligner dans un lot ultérieur. Limites acceptées ou non par Julien :
  titulaire figé plus de 30 s, `.reclaim` abandonné repris deux fois.
