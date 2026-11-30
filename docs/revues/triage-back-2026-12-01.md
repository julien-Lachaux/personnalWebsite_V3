# Triage des revues finales du back, 1er décembre 2026 (lot 64)

## Ordre de correction (à exécuter par le correcteur, dans cet ordre)

Cette nuit, hors fichiers protégés. Les entrées 3 et 4 touchent le même fichier (`scripts/deploy/deploy-static.sh`) :
les faire à la suite. Vérification de chaque entrée : `pnpm --filter @siteperso/api exec vitest run --project e2e <fichier>`
(ou `--project unit`), puis `pnpm --filter @siteperso/api test:coverage` (100 %) et `pnpm integrity`.

| Ordre | Id | Gravité | Correction | Fichiers (aucun protégé) | Critère |
| ----- | -- | ------- | ---------- | ------------------------ | ------- |
| 1 | RCB-1 | majeur | Migration `0018` : supprimer l'index `skills_main_stack_order_idx`, ajouter `constraint skills_main_stack_order_idx unique (main_stack_order) deferrable initially deferred` (même nom) ; `convergeToSeeds` met `main_stack_order = null` en marquant une compétence absente | `db/migrations/0018_*.sql`, `apps/api/src/infrastructure/db/seeds-convergence.ts`, schéma Drizzle si l'index y figure ; deux tests ajoutés dans `apps/api/test/db/seeds.e2e-spec.ts` (échange de rangs entre groupes ; rang d'une compétence retirée donné à une autre) | `vitest run --project e2e test/db` ; les deux cas échouent avant la migration, passent après |
| 2 | RCB-2 | majeur | Dans `runSeeds`, après `convergeToSeeds` et dans la même transaction, échouer si une ligne non marquée référence une ligne marquée (compétence active d'un groupe marqué ; liaisons `experience_skills`, `project_skills`, `ai_overview_skills` vers une compétence marquée), message qui nomme les slugs | `apps/api/src/infrastructure/db/seeds-runner.ts` (ou `seeds-convergence.ts`) ; test ajouté dans `seeds.e2e-spec.ts` | cas « groupe retiré, compétences gardées » : refus sur base seedée, comme sur base neuve |
| 3 | TRI-1 | mineur | Dans `deploy-static.sh`, élaguer **après** un rechargement réussi ; rendre l'en-tête exact (« si le rechargement échoue : sortie 1, la nouvelle version est active mais Caddy garde la CSP de l'ancienne ; relancer le même déploiement »). Pas de retour arrière automatique (voir décisions de Julien) | `scripts/deploy/deploy-static.sh` ; test ajouté dans `apps/api/test/deploy-static.e2e-spec.ts` avec un second faux moteur (passé par `run(…, { DEPLOY_COMPOSE })`, le faux moteur existant reste inchangé) dont `exec` échoue | échec du rechargement : sortie 1, aucun `releases/*` supprimé ; relance : sortie 0 |
| 4 | RSB-2 | mineur | `csp.caddy` accepté seulement s'il fait exactement une ligne de la forme `header Content-Security-Policy "…"` sans `{` ni `}` ; sinon refus, version active en place | `scripts/deploy/deploy-static.sh` ; test « deux lignes : refusée » ajouté | l'e2e du fichier passe |
| 5 | RCB-4 | mineur | Fonction commune de lecture de `COMPOSE_PROJECT_NAME` (espaces, guillemets simples ou doubles, `\r` final retirés), utilisée par `env-orphans.sh`, `local-stack.sh`, `vps-stack.sh` | `scripts/container-engine.sh` (ou nouveau fichier de `scripts/`), les trois scripts ; cas ajoutés dans `apps/api/test/env-orphans.e2e-spec.ts` (guillemets doubles, simples, CRLF) | `env-orphans`, `local-stack-script`, `vps-stack` e2e |
| 6 | RCB-5 | mineur | Dans `toProblemDetails`, table `code Fastify → detail français` pour les codes connus (`FST_ERR_CTP_BODY_TOO_LARGE`, `FST_ERR_CTP_INVALID_JSON_BODY`, `FST_ERR_CTP_EMPTY_JSON_BODY`, `FST_ERR_CTP_INVALID_MEDIA_TYPE`…) ; **le repli actuel (message de l'erreur) reste** pour un code absent de la table | `apps/api/src/infrastructure/http/problem/problem-details.ts` ; tests ajoutés (413 avec code) | `vitest run --project unit` du dossier `problem/` ; e2e du 413 : `detail` en français |

Contraintes de correction (existant lu, aucun test n'est établi faux) :

- **RCB-1** : `apps/api/test/db/front-skills-main-stack.e2e-spec.ts:49-54` attend, pour une insertion en
  autocommit, une erreur qui contient `skills_main_stack_order_idx`. Vérifié : une contrainte différable de ce
  nom lève bien à la fin de l'instruction en autocommit, avec ce nom (`ERROR: duplicate key value violates
  unique constraint "t_idx"` sur une table d'essai). Le test est juste (son titre dit « index », il vérifie le
  nom) ; il ne se modifie pas. Les seeds tournent dans UNE transaction (`seeds-runner.ts:54`) : la
  vérification au `commit` convient.
- **RCB-5** : `problem-details.statuses.spec.ts:53-58` (« erreur Fastify 413 garde son statut », `detail` =
  message recopié) et `to-problem-details.spec.ts:121` (« Body is not valid JSON ») figent le repli actuel.
  Ces tests sont justes pour une erreur sans code connu : d'où le repli conservé. Le repli « `title` seul »
  proposé par la revue est écarté, il les casserait.
- **RCB-2** : aucun test de `seeds.e2e-spec.ts` ne retire un parent en gardant ses enfants ou ses liaisons
  (lus : `:205-340`) ; le nouveau contrôle n'en casse aucun.
- **TRI-1, RSB-2** : `deploy-static.e2e-spec.ts` (`:174-190`, `:242`, `:299`, `:317-325`) ne fige ni l'ordre
  élagage/rechargement ni un `csp.caddy` à plusieurs lignes ; le faux moteur (`:96-100`) réussit toujours.
- Toute correction ajoute des tests, aucune n'en modifie. « Test faux établi » : aucun.

## Hors de la nuit

**Décision de Julien**

- **RSB-1** (moyen) : dossier `/srv/site-perso-errors` écrit par le compte de l'appli et lu par le Caddy de
  l'hôte, qui suit les liens symboliques. Constat sur le VPS d'abord (`stat -c '%U:%G %a'`, `systemctl show
  caddy -p User`, `findmnt`). Question : « Le compte de l'appli peut-il écrire dans `/srv/site-perso-errors`, et
  préfères-tu `nosymfollow`, une copie par root, ou un Caddy dédié ? »
- **TRI-1, retour arrière automatique** : si le rechargement échoue, remettre `current` sur la version
  précédente puis recharger. Choix d'exploitation (cas du premier déploiement sans version précédente :
  rien à restaurer). Question : « Veux-tu un retour arrière automatique, ou la relance manuelle suffit-elle ? »
- **RCB-3, volet 405 et 413** : les déclarer dans le contrat, ou les inscrire hors contrat dans `docs/01`
  (DEC-2 a laissé la question ouverte). Question : « Le contrat OpenAPI déclare-t-il 405 et 413 ? »
- **RSB-3** (mineur) : `ci.yml` exécute les scripts de verdict et de modèle depuis la PR ; les prendre dans
  `consignes-base/`. Fichier protégé, autorisation nominative requise. Question : « Corrige-t-on maintenant,
  ou accepte-t-on l'écart (une PR peut déjà modifier `ci.yml`) ? »
- **Écarts d'intégrité** : question : « Les laisse-t-on tels quels, la vérification par PR portant sur une base
  proche, et ajuste-t-on le script pour le faux positif de CLAUDE.md (fichier protégé) ? »

**Reporté**

- **RCB-3, volet 503** (mineur, certain) : déclarer `503` dans `contentRoute`
  (`packages/contracts/src/openapi/document.ts:186-203`, fichier partagé). Reporté : le snapshot existant
  (`document.snapshot.spec.ts`, `__snapshots__`) changerait ; ce test n'est pas faux, il décrit l'ancien
  contrat, et le régénérer demande une autorisation « tests » nominative de l'orchestrateur (précédent DEC-2).
  À faire avec cette autorisation, plus l'extension de `openapi-conformance.e2e-spec.ts`.
- **RSB-4** (info) : digest de `postgres:16-alpine` dans `release.yml:99` (et `ci.yml:107,484`), repris de
  `docker/compose.prod.yml:141`. Fichier protégé : autorisation nominative.
- **Revue de PR, outil `Read`** (point à vérifier de la sécurité) : se vérifie sur un run réel, `ci.yml:637`
  protégé.
- **Délais de lecture du Caddy de l'hôte** : hors dépôt, à relever sur le serveur.
- **RCB-2, volet purge** (`deleted-entities.ts` : refuser un groupe encore référencé avec un message clair au
  lieu d'annuler toute la purge) : confort ; le contrôle de l'entrée 2 supprime la cause.

## En-tête

- **Entrées** : `docs/revues/code-back-2026-12-01.md` (RCB-1 à RCB-5, 2 points ouverts),
  `docs/revues/securite-back-2026-12-01.md` (RSB-1 à RSB-4, 2 points à vérifier), antérieurs
  `triage-2026-11-18.md` et `decisions-2026-11-19.md`. Commit examiné : `da7e997`.
- **Méthode** : chaque finding rejoué par commande, ou par lecture quand l'environnement l'interdit (précisé à
  chaque ligne). Aucun code ni test modifié.
- **Isolation** : PostgreSQL de test du worktree (`siteperso-v3-lot64`, port 5643), bases jetables `tri_a`,
  `tri_g`, `tri_n` ; copies de seeds, banc et scripts dans le dossier temporaire de session ; aucune pile
  complète, aucun `pnpm check`.
- **Nettoyage** : bases supprimées (aucune base `tri_%` ensuite), dossiers de banc du scratchpad supprimés,
  conteneur de test laissé démarré (consigne du brief) ; `git status` ne montre que ce rapport.
- **Résultat global** : 10 findings retenus, 0 faux positif, 0 test faux établi. 6 corrections cette nuit,
  5 décisions de Julien, 5 reports.

## Reproductions rejouables (le banc n'est pas conservé)

- **RCB-1, RCB-2** : base jetable sur le PostgreSQL de test, `migrate.ts` (avec `CORS_ORIGIN` et `DATABASE_URL`),
  puis un script hors dépôt qui appelle `runSeeds({ databaseUrl, directory, migrationsDirectory, log })`
  (`apps/api/src/infrastructure/db/seeds-runner.ts`) sur une copie de `db/seeds` : seed du dépôt, puis seed de
  la copie. Copies utilisées : (a) `0003_skills.sql` ligne 141 `('nodejs', 'nodejs', 3, 5)` et ligne 164
  `('postgresql', 'postgresql', 1, 2)` ; (b) sans la ligne `kafka` de `0003` (`:167`, `:285`, `:327`) ni ses
  deux liaisons de `0004` (`:325`, `:341`), puis `mysql` au rang 6 ; (c) sans `('practices', 7, true)`
  (`0003:14`, virgule de la ligne précédente retirée) ni ses deux traductions (`0003:119-135`), compétences
  gardées, rejouée sur base seedée puis sur base neuve.
- **RCB-4** : `printf 'COMPOSE_PROJECT_NAME="siteperso-v3-b"\n' > .env` ;
  `sed -n 's/^COMPOSE_PROJECT_NAME=//p' .env` ; `docker-compose --project-directory . -f c.yml config`.
- **RSB-2** : `csp.caddy` de deux lignes ; l'expression `sed` de `csp_value` (`deploy-static.sh:107-110`).
- **Intégrité** : `pnpm integrity 5ca8dea`.

## Tableau

| Id(s) | Gravité | Statut | Justification |
| ----- | ------- | ------ | ------------- |
| RCB-1 | majeur | confirmé | Rejoué : échange `nodejs` 2→5 et `postgresql` 5→2 : `ERREUR duplicate key value violates unique constraint "skills_main_stack_order_idx"`. Rang libéré : `kafka` retiré, marqué mais rang 6 conservé (`kafka\|6\|t`), puis rang 6 donné à `mysql` : même erreur. Gravité gardée : le site publié vient d'une base neuve, mais la base de dev et la pile complète rejouent les seeds |
| RCB-2 | majeur | confirmé | Rejoué : groupe `practices` retiré, compétences gardées. Base seedée : `OK`, groupe marqué, `agile`, `git`, `production-operations` non marquées (donc écartées de l'API). Base neuve : `ERREUR 0003_skills : une instruction n'a touché aucune ligne (slug inconnu ?)`. Cas « liaison vers une compétence marquée » et purge annulée non rejoués (même jointure ; cause établie) |
| TRI-1 | mineur (reclassé : le défaut est de contrat, pas de sécurité) | confirmé par lecture, effet non observé | Banc refusé par les garde-fous, non retenté. Lu : `deploy-static.sh:239-242` enchaîne `switch_current`, `prune_releases`, `reload_caddy`, `copy_error_pages` sous `set -euo pipefail` (`:26`) ; échec du rechargement : sortie 1, nouveau `current` actif, anciennes versions élaguées, contre l'en-tête `:25` (« la version active reste en place »). `Caddyfile.vps-static:108,140` importe `csp.*` à la lecture de la configuration : sans rechargement réussi, Caddy garde la CSP de l'ancienne version ; l'effet (scripts en ligne du nouveau site bloqués) n'a pas été observé. Mineur : l'échec est visible (sortie 1) et une relance du même déploiement le répare (version déjà active, bascule et rechargement rejoués) ; aucun test ne le couvre aujourd'hui |
| RCB-3 | mineur | confirmé | Lu : `contentRoute` déclare `200,400,404,429,500` (`document.ts:186-203`) ; `problem-details.ts:77-79` produit le 503 (`FST_ERR_HANDLER_TIMEOUT`), `create-app.ts` le 405 et le 413 ; `openapi-conformance.e2e-spec.ts:164` ne contrôle le jeu de réponses que pour `/health`. 503 non rejoué par `curl` (verrou de table) |
| RCB-4 | mineur | confirmé | Rejoué : `sed` donne `"siteperso-v3-b"` (guillemets compris), `docker-compose config` donne `name: siteperso-v3-b` : les noms diffèrent, le projet vivant est classé orphelin (`env-orphans.sh:43`). Arrêt effectif par `--confirm` non rejoué (moteur factice de la revue). Gravité gardée : déclencheur hors de la convention |
| RCB-5 | mineur | confirmé | `problem-details.ts:82-84` recopie `exception.message` pour toute erreur Fastify de statut < 500. Correction réduite : des tests figent ce repli (voir contraintes) |
| RSB-1 | moyen | confirmé par lecture, effet à vérifier sur le serveur | `host-errors.caddy:14,32` (`root *`), `:38` (`{file./srv/…/csp.txt}`) ; `deploy-static.sh:185-201` écrit ce dossier. Droits réels et suivi des liens par Caddy non observables ici |
| RSB-2 | mineur | confirmé | Rejoué : `csp.caddy` à deux lignes (CSP, puis `header X-Evil "1"`) : `csp_value` renvoie `default-src 'self'`, le script accepte. Gravité gardée : qui contrôle l'archive contrôle déjà `public/` |
| RSB-3 | mineur | confirmé par lecture | `ci.yml:568,594,643` appellent `scripts/ci/review-*.sh` depuis le checkout de la PR ; `consignes-base` (`:575`) ne contient que `revue-pr.md` et `CLAUDE.md`. Borné par les facteurs atténuants de la revue |
| RSB-4 | info | confirmé | `release.yml:99` et `ci.yml:107,484` sans digest ; `compose.prod.yml:141` avec digest `sha256:81e77a48…` |
| Écarts d'intégrité (7) | — | confirmé | `pnpm integrity 5ca8dea` rejoué : 7 écarts (section suivante) |

## Les sept écarts de `pnpm integrity 5ca8dea`

Bilan : **3 sans aucune ligne `Justification-test`, 3 avec une ligne mais sans l'identifiant exigé, 1 faux
positif.** Vérifié par `git log 5ca8dea..HEAD` sur chaque chemin :

| Écart | Commit | Ligne `Justification-test` ? |
| ----- | ------ | ---------------------------- |
| `sql-statements.spec.ts` modifié | `33ba6c8` (13 lignes ajoutées) | Aucune |
| `apps/api/vitest.e2e.config.ts` supprimé | `fa56856` | Aucune |
| `packages/contracts/vitest.config.ts` modifié | `fa56856` | Aucune |
| `env.schema.ts:76`, directive sans API-EQ-01 | `0f13da3` | Oui (`MUT-2 …`), sans l'identifiant API-EQ-01 (cité dans le corps seulement) |
| `sql-statements.ts:62`, sans API-EQ-04 | `0f13da3` | Oui (même ligne), sans API-EQ-04 |
| `sql-statements.ts:62`, sans API-EQ-05 | `0f13da3` | Oui (même ligne), sans API-EQ-05 |
| `CLAUDE.md` cite des commentaires d'ignore | `c68b0ce` | Faux positif : la ligne décrit l'interdit, elle ne l'emploie pas |

Ce sont des commits déjà fusionnés dans `develop` ; on ne réécrit pas l'historique. La vérification de la PR du
lot se fait contre une base proche (`origin/develop`) et ne les voit pas.

## Findings rejetés

Aucun : les neuf findings des deux revues et le point ouvert de `deploy-static.sh` sont retenus. Les deux refus
de garde-fous consignés par les revues (script Python, banc `deploy-static`) ne sont pas des findings du dépôt.

Pour information : le garde-fou a aussi refusé ici un script écrit puis lancé dans la même commande, une
variable de boucle comme cible d'écriture et une variable comme nom de commande. Je n'ai pas reformulé : j'ai
écrit les scripts dans un fichier à part, puis je les ai lancés seuls, comme le prévoit CLAUDE.md.

## Fait, non fait, décisions, points ouverts

**Fait**

- Rejeu de RCB-1, RCB-2, RCB-4, RSB-2 et des écarts d'intégrité par commande ; lecture contrôlée de RCB-3,
  RCB-5, RSB-1, RSB-3, RSB-4 et du point `deploy-static.sh` (dont `Caddyfile.vps-static`).
- Tests existants concernés lus avant de fixer les corrections (RCB-1, RCB-2, RCB-5, TRI-1, RSB-2).

**Non fait**

- TRI-1 non rejoué ; 503 de RCB-3, arrêt effectif de RCB-4 et purge de RCB-2 non rejoués ; RSB-1 et le point
  `Read` de la revue de PR non constatés (serveur et run réels).
- `pnpm check`, pile complète : hors périmètre.

**Décisions**

- Gravités gardées (RCB-1, RCB-2 majeurs ; RCB-4 mineur) ; TRI-1 reclassé mineur.
- Aucun test déclaré faux ; correcteur : ajouts de tests seulement ; RCB-5 réduit pour ne pas casser les tests
  existants.
- RCB-3 scindé : 503 reporté (snapshot), 405 et 413 à Julien.

**Points ouverts**

- Constat VPS pour RSB-1 ; réponses de Julien aux cinq questions ; autorisation « tests » pour le snapshot du
  contrat ; autorisations nominatives pour `ci.yml` et `release.yml`.
