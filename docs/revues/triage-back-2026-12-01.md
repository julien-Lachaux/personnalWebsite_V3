# Triage des revues finales du back, 1er décembre 2026 (lot 64)

## Ordre de correction (à exécuter par le correcteur, dans cet ordre)

Cette nuit, hors fichiers protégés. Les entrées 3 et 4 touchent le même fichier (`scripts/deploy/deploy-static.sh`) :
les faire à la suite.

| Ordre | Id | Gravité | Correction | Fichiers (aucun protégé) | Critère |
| ----- | -- | ------- | ---------- | ------------------------ | ------- |
| 1 | RCB-1 | majeur | Migration `0018` : retirer l'index partiel, ajouter `constraint skills_main_stack_order_idx unique (main_stack_order) deferrable initially deferred` (même nom) ; `convergeToSeeds` met `main_stack_order = null` en marquant une compétence absente | `db/migrations/0018_*.sql`, `apps/api/src/infrastructure/db/seeds-convergence.ts`, schéma Drizzle si l'index y figure ; tests ajoutés dans `apps/api/test/db/seeds.e2e-spec.ts` | `pnpm --filter @siteperso/api test:e2e -- test/db` ; `test:coverage` du paquet |
| 2 | RCB-2 | majeur | Dans `runSeeds`, après `convergeToSeeds` et dans la même transaction, échouer si une ligne non marquée référence une ligne marquée (compétence active d'un groupe marqué ; liaisons `experience_skills`, `project_skills`, `ai_overview_skills` vers une compétence marquée), avec un message qui nomme les slugs | `apps/api/src/infrastructure/db/seeds-runner.ts` (ou `seeds-convergence.ts`) ; tests ajoutés | e2e « groupe retiré, compétences gardées » : refus sur base seedée comme sur base neuve |
| 3 | TRI-1 (point ouvert « deploy-static ») | majeur | Dans `deploy-static.sh`, élaguer après un rechargement réussi ; si `reload_caddy` échoue, remettre le lien `current` sur la version précédente, relancer le rechargement, puis sortir en 1 ; aligner l'en-tête sur ce comportement | `scripts/deploy/deploy-static.sh` ; test ajouté dans `apps/api/test/deploy-static.e2e-spec.ts` (faux moteur dont `exec` échoue) | l'e2e du fichier passe ; version précédente toujours active et présente après l'échec |
| 4 | RSB-2 | mineur | `csp.caddy` accepté seulement s'il fait exactement une ligne de la forme `header Content-Security-Policy "…"` (sans `{` ni `}`) ; sinon refus, version active en place | `scripts/deploy/deploy-static.sh` ; test « deux lignes : refusée » ajouté | l'e2e du fichier passe |
| 5 | RCB-4 | mineur | Fonction commune de lecture de `COMPOSE_PROJECT_NAME` (espaces, guillemets simples ou doubles, `\r` final retirés), utilisée par `env-orphans.sh`, `local-stack.sh`, `vps-stack.sh` | `scripts/container-engine.sh` (ou nouveau fichier de `scripts/`), les trois scripts ; cas ajoutés dans `apps/api/test/env-orphans.e2e-spec.ts` (guillemets doubles, simples, CRLF) | `test/env-orphans.e2e-spec.ts`, `local-stack-script`, `vps-stack` e2e |
| 6 | RCB-5 | mineur | Dans `toProblemDetails`, table `code Fastify → detail français` (413 au moins) ; pour un code inconnu, `title` seul, sans recopier le message | `apps/api/src/infrastructure/http/problem/problem-details.ts` ; tests ajoutés (413) | aucun test ne fige le texte anglais (`grep` : aucun résultat) ; `test:coverage` à 100 % |

Contraintes de correction à respecter :

- RCB-1 : `apps/api/test/db/front-skills-main-stack.e2e-spec.ts:54` attend une erreur qui contient
  `skills_main_stack_order_idx`. Ce test est **juste** : la contrainte différable doit garder ce nom
  (en autocommit, l'erreur reste levée à la fin de l'instruction). Le test ne se modifie pas. Les seeds
  tournent dans UNE transaction (`seeds-runner.ts:54`), donc la vérification au `commit` convient.
- Aucun test existant n'est établi faux dans ce triage : « test faux établi » n'apparaît nulle part.
  Toute correction ajoute des tests, aucune n'en modifie.

## Hors de la nuit

**Décision de Julien**

- **RSB-1** (moyen) : dossier `/srv/site-perso-errors` écrit par le compte de l'appli et lu par le Caddy de
  l'hôte, qui suit les liens symboliques. Constat sur le VPS d'abord (`stat`, `systemctl show caddy -p User`,
  `findmnt`). Choix d'exploitation ensuite : `nosymfollow`, dossier possédé par l'administrateur, ou Caddy
  dédié. Question : « Le compte de l'appli peut-il écrire dans `/srv/site-perso-errors`, et préfères-tu
  `nosymfollow` (1 ligne `fstab`), une copie par root, ou un Caddy dédié ? »
- **RCB-3, volet 405 et 413** : les déclarer dans le contrat, ou les inscrire hors contrat dans `docs/01`
  (DEC-2 a laissé la question ouverte). Question : « Le contrat OpenAPI déclare-t-il 405 et 413 ? »
- **RSB-3** (mineur) : `ci.yml` exécute les scripts de verdict et de modèle depuis la PR ; les prendre dans
  `consignes-base/`. Fichier protégé (`.github/workflows/`), autorisation nominative requise. Question :
  « Fait-on la correction maintenant, ou accepte-t-on l'écart (une PR peut déjà modifier `ci.yml`) ? »
- **Écarts d'intégrité** : voir la section dédiée. Question : « Accepte-t-on de les laisser tels quels, la
  vérification par PR portant sur une base proche ? »

**Reporté**

- **RCB-3, volet 503** (mineur, certain) : déclarer `503` dans `contentRoute`
  (`packages/contracts/src/openapi/document.ts:186-203`, fichier partagé). Reporté parce que le snapshot
  existant (`document.snapshot.spec.ts`, `__snapshots__`) changerait : ce test n'est pas faux, il décrit
  l'ancien contrat, et le régénérer demande une autorisation « tests » nominative de l'orchestrateur
  (précédent DEC-2). À faire dès que cette autorisation existe, avec l'extension de
  `openapi-conformance.e2e-spec.ts` proposée par la revue.
- **RSB-4** (info) : digest de `postgres:16-alpine` dans `release.yml:99` (et `ci.yml:107,484`), à reprendre de
  `docker/compose.prod.yml:141`. Fichier protégé : autorisation nominative.
- **Revue de PR, outil `Read`** (point à vérifier de la sécurité) : se vérifie sur un run réel, `ci.yml:637`
  protégé.
- **Délais de lecture du Caddy de l'hôte** : hors dépôt, à relever sur le serveur.
- **RCB-2, volet purge** (`deleted-entities.ts` : refuser un groupe encore référencé avec un message clair au
  lieu d'annuler toute la purge) : confort. Le contrôle de l'entrée 2 supprime la cause ; à reprendre si Julien
  le veut.

## En-tête

- **Entrées** : `docs/revues/code-back-2026-12-01.md` (RCB-1 à RCB-5, 2 points ouverts),
  `docs/revues/securite-back-2026-12-01.md` (RSB-1 à RSB-4, 2 points à vérifier), antérieurs
  `triage-2026-11-18.md` et `decisions-2026-11-19.md`. Commit examiné : `da7e997`.
- **Méthode** : chaque finding rejoué par commande, ou par lecture quand l'environnement l'interdit (précisé
  à chaque ligne). Aucun code ni test modifié.
- **Isolation** : PostgreSQL de test du worktree (`siteperso-v3-lot64`, port 5643), bases jetables `tri_a`,
  `tri_g`, `tri_n` ; copies de seeds et scripts dans le dossier temporaire de session ; aucune pile complète,
  aucun `pnpm check`.
- **Nettoyage** : les trois bases supprimées (aucune base `tri_%` ensuite) ; conteneur de test laissé
  démarré (consigne du brief) ; `git status` ne montre que ce rapport.
- **Résultat global** : 10 findings retenus, 0 faux positif, 0 test faux établi. 6 corrections cette nuit,
  4 décisions de Julien, 5 reports.

## Tableau

| Id(s) | Gravité | Statut | Justification |
| ----- | ------- | ------ | ------------- |
| RCB-1 | majeur | confirmé | Rejoué : échange `nodejs` 2→5 et `postgresql` 5→2 : `ERREUR duplicate key … skills_main_stack_order_idx`. Rang libéré : `kafka` retiré, marqué mais rang 6 conservé (`kafka\|6\|t`), puis rang 6 donné à `mysql` : même erreur. Base neuve acceptée selon la revue. Gravité gardée : le site publié vient d'une base neuve |
| RCB-2 | majeur | confirmé | Rejoué : groupe `practices` retiré avec ses compétences gardées. Base seedée : `OK`, groupe marqué, compétences `agile`, `git`, `production-operations` non marquées (donc écartées de l'API). Base neuve : `ERREUR 0003_skills : une instruction n'a touché aucune ligne (slug inconnu ?)`. Le cas « liaison vers une compétence marquée » suit la même jointure, non rejoué ; la purge annulée n'a pas été rejouée non plus (cause établie) |
| TRI-1 | majeur | non reproduit, confirmé par lecture | Banc refusé par les garde-fous (revue de code) ; je ne l'ai pas retenté. Lecture : `deploy-static.sh:239-242` enchaîne `switch_current`, `prune_releases`, `reload_caddy`, `copy_error_pages` sous `set -euo pipefail` (`:26`) ; si `reload_caddy` échoue, le script sort en 1 avec le nouveau `current` actif, les anciennes versions élaguées et la CSP de l'ancienne version chargée, contre l'en-tête `:25` « la version active reste en place ». Le test de l'entrée 3 le reproduira (rouge puis vert). Classé majeur : défaut actif sur le chemin de production, une CSP stricte bloque les scripts du nouveau site ; rare (échec de rechargement) |
| RCB-3 | mineur | confirmé | Lu : `contentRoute` déclare `200,400,404,429,500` (`document.ts:186-203`) ; `create-app.ts:61-65` produit un 503 (`FST_ERR_HANDLER_TIMEOUT`, `problem-details.ts:77-79`), le 405 et le 413 ; `openapi-conformance.e2e-spec.ts:164` ne contrôle les réponses que pour `/health`. Le 503 non rejoué par `curl` (verrou de table) : le code est univoque |
| RCB-4 | mineur | confirmé | Rejoué : `.env` avec `COMPOSE_PROJECT_NAME="siteperso-v3-b"` : `sed -n 's/^COMPOSE_PROJECT_NAME=//p'` donne `"siteperso-v3-b"` (guillemets compris) ; `docker-compose config` donne `name: siteperso-v3-b`. Les deux noms diffèrent donc, le projet vivant est classé orphelin (`env-orphans.sh:43`). L'arrêt effectif par `--confirm` n'est pas rejoué (moteur factice de la revue) ; il suit de la lecture. Gravité gardée : déclencheur hors de la convention |
| RCB-5 | mineur | confirmé | `problem-details.ts:82-84` recopie `exception.message` pour toute erreur Fastify de statut < 500 ; aucun test ne fige le texte (`grep -rn "Request body\|is too large"` dans `apps/api/test` et `src` : aucun résultat). `security.e2e-spec.ts:292-315` ne contrôle que le statut et le format |
| RSB-1 | moyen | confirmé par lecture, effet à vérifier sur le serveur | `grep` : `host-errors.caddy:14,32` (`root *`) et `:38` (`{file./srv/…/csp.txt}`) ; `deploy-static.sh:185-201` écrit ce dossier avec `cp -R` et `printf`. Le comportement de Caddy face aux liens et les droits réels ne sont pas observables ici ; décision après constat sur le VPS |
| RSB-2 | mineur | confirmé | Rejoué : `csp.caddy` à deux lignes (CSP, puis `header X-Evil "1"`) : `csp_value` renvoie `default-src 'self'` et le script accepte (`accepté: default-src 'self'`). Gravité gardée : qui contrôle l'archive contrôle déjà `public/` |
| RSB-3 | mineur | confirmé par lecture | `ci.yml:568,594,643` appellent `scripts/ci/review-*.sh` depuis le checkout de la PR ; `consignes-base` (`:575`) ne contient que `revue-pr.md` et `CLAUDE.md`. Borné par les facteurs atténuants de la revue (une PR peut déjà modifier `ci.yml`) |
| RSB-4 | info | confirmé | `grep` : `release.yml:99` et `ci.yml:107,484` sans digest ; `compose.prod.yml:141` avec digest `sha256:81e77a48…` |
| Écarts d'intégrité (7) | — | confirmé | `pnpm integrity 5ca8dea` rejoué : 7 écarts, aucun couvert (section suivante) |

## Les sept écarts de `pnpm integrity 5ca8dea`

Aucun n'est couvert par une ligne `Justification-test` de l'historique fusionné. Vérifié par `git log 5ca8dea..HEAD`
sur chaque chemin :

| Écart | Commit(s) de la plage | Couvert ? |
| ----- | --------------------- | --------- |
| `sql-statements.spec.ts` modifié | `33ba6c8` (tests ajoutés : 13 lignes) | Non : pas de `Justification-test` dans son message |
| `apps/api/vitest.e2e.config.ts` supprimé | `fa56856` (couverture fusionnée) | Non : message sans `Justification-test` |
| `packages/contracts/vitest.config.ts` modifié | `fa56856` | Non : même commit |
| `CLAUDE.md` cite des commentaires d'ignore | ajouté par `c68b0ce` (documentation de la règle) | Non, mais faux positif : la ligne décrit l'interdit, elle ne l'emploie pas (CLAUDE.md demande de citer sans parenthèse ; la formulation du script est la seule en cause) |
| `env.schema.ts:76`, directive sans API-EQ-01 | `0f13da3` | Non : sa ligne `Justification-test: MUT-2 …` ne cite pas l'identifiant ; le corps du message le cite |
| `sql-statements.ts:62`, directive sans API-EQ-04 | `0f13da3` | Non : même ligne |
| `sql-statements.ts:62`, directive sans API-EQ-05 | `0f13da3` | Non : même ligne |

Ce sont des commits déjà fusionnés dans `develop` ; on ne réécrit pas l'historique. La vérification de la PR du
lot se fait contre une base proche (`origin/develop`) et ne les voit pas. Décision de Julien : les laisser, ou
ajuster le script pour le faux positif de CLAUDE.md (fichier protégé).

## Findings rejetés

Aucun : les neuf findings des deux revues et le point ouvert de `deploy-static.sh` sont retenus. Les deux
refus de garde-fous consignés par les revues (script Python, banc `deploy-static`) ne sont pas des findings du
dépôt.

Un point de cette session, pour information : le garde-fou a aussi refusé ici un script écrit puis lancé dans
la même commande, une variable de boucle comme cible d'écriture et une variable comme nom de commande. Je n'ai
pas reformulé : j'ai écrit les scripts dans un fichier à part, puis je les ai lancés seuls, comme le prévoit
CLAUDE.md (« Illisible donc refusé »).

## Fait, non fait, décisions, points ouverts

**Fait**

- Rejeu de RCB-1, RCB-2, RCB-4, RSB-2 et des écarts d'intégrité par commande ; lecture contrôlée de RCB-3,
  RCB-5, RSB-1, RSB-3, RSB-4 et du point `deploy-static.sh`.
- Liste ordonnée avec fichiers, critères, et la contrainte de nom `skills_main_stack_order_idx` pour ne pas
  toucher un test juste.

**Non fait**

- TRI-1 non rejoué (banc refusé) ; 503 de RCB-3, arrêt effectif de RCB-4 et purge de RCB-2 non rejoués ;
  RSB-1 et le point `Read` de la revue de PR non constatés (serveur et run réels).
- `pnpm check`, pile complète : hors périmètre.

**Décisions**

- Gravités gardées (RCB-1, RCB-2 majeurs ; RCB-4 mineur) ; TRI-1 classé majeur.
- Aucun test déclaré faux ; correcteur : ajouts de tests seulement.
- RCB-3 scindé : 503 reporté (snapshot), 405 et 413 à Julien.

**Points ouverts**

- Constat VPS pour RSB-1 ; réponses de Julien aux quatre questions ci-dessus ; autorisation « tests » pour le
  snapshot du contrat ; autorisations nominatives pour `ci.yml` et `release.yml`.
