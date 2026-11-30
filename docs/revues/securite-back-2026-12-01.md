# Revue de sécurité finale du back (lot 64, 1er décembre 2026)

## En-tête

- **Périmètre** : `apps/api`, `packages/contracts`, `db/`, `scripts/` (deploy, compose, container-engine,
  env-orphans, `scripts/ci` pour la chaîne), `docker/`, `docker-compose.yml`, `.github/workflows/`, à
  `develop` 78c0b20 (branche `lot/64-revues-finales-back`). Accent sur ce qui a changé depuis les revues du
  18 et du 19 nov. (`git log 5ca8dea..HEAD` sur ces chemins : 182 commits, dont la production tout statique du
  lot 33, le workflow de release, la revue de PR automatisée, les variantes VPS et les pages d'erreur de l'hôte).
  Le front (`apps/web`) est hors périmètre.
- **Revues relues pour ne rien refaire** : `securite-2026-11-18.md` (RS-1 à RS-12), `triage-2026-11-18.md`,
  `decisions-2026-11-19.md`, `securite-pre-publication-2026-11-19.md` (RSP-1 à RSP-8). Les findings déjà
  tranchés (RS-10 métadonnées de commit, RSP-5 avis de développement, RSP-6 images de dev et de CI non
  épinglées) ne sont pas repris, sauf changement de contexte signalé.
- **Méthode** : lecture seule du code et de la configuration, commandes de constat locales sans conteneur
  (aucune pile, aucun PostgreSQL de test lancé : aucune preuve ne l'exigeait). Rappel du contexte : la
  production ne sert plus que le site généré (lot 33, Caddy seul, `/api/*` en 410) ; l'API ne tourne qu'en CI
  de release, en développement et dans la pile locale de test.
- **Commandes exécutées** (sorties dans les findings et dans « Fait ») :
  - `pnpm --version` ; `pnpm audit --prod --audit-level=high` (code de sortie lu sans tube) ; `pnpm audit` ;
  - API des avis GitHub pour `pnpm@12.23.0`, avec `pnpm@9.0.0` en témoin, et pour Caddy 2.11.9 (Go) ;
  - `git ls-remote --tags` pour les sept actions épinglées de `ci.yml` et `release.yml` ;
  - `git log -p --all` extrait dans le dossier temporaire de session, puis recherche d'adresses e-mail, de
    numéros de téléphone (lignes de diff seulement) et de jetons ; `git ls-files` des fichiers d'environnement ;
  - lectures ciblées (`grep -n`, `sed -n`) des fichiers cités ; relecture, sur un fichier d'essai bénin, de
    l'expression qui valide `csp.caddy` dans `deploy-static.sh` ;
  - documentation de Caddy (`file_server`) pour le comportement des liens symboliques.
- **Nettoyage** : extrait de l'historique et fichier d'essai supprimés du dossier temporaire de session ;
  aucun conteneur ni image créé ; `git status` ne montre que ce rapport.

Gravités : **majeur** (exploitable à coût faible ou aggravant fort), **moyen** (franchit une frontière de
confiance prévue, sous condition), **mineur** (durcissement, impact borné), **info** (contexte, sans
correction obligatoire).

## Tableau

| Id    | Gravité | Fichiers | Résumé |
| ----- | ------- | -------- | ------ |
| RSB-1 | moyen   | `docker/host-errors.caddy:14,32,38`, `scripts/deploy/deploy-static.sh:185-201` | Le Caddy de l'hôte sert et lit des fichiers d'un dossier écrit par le compte de l'appli ; `file_server` et `{file.…}` suivent les liens symboliques : ce compte peut faire lire au Caddy de l'hôte tout fichier lisible par lui. À vérifier sur le serveur. |
| RSB-2 | mineur  | `scripts/deploy/deploy-static.sh:107-110,156`, `docker/Caddyfile.vps-static:108,140`, `docker/wip.caddy:61` | `csp.caddy` de l'archive est importé comme configuration de Caddy ; le déploiement vérifie seulement qu'une ligne CSP y figure. La somme SHA-256 vient de la même origine que l'archive : intégrité, pas authenticité. |
| RSB-3 | mineur  | `.github/workflows/ci.yml:568,594,643` | Les consignes de la revue de PR viennent de la base, mais les scripts qui décident du modèle, de la garde et du verdict sont pris dans la PR : une PR peut fixer son propre verdict. |
| RSB-4 | info    | `.github/workflows/release.yml:99` | Image `postgres:16-alpine` sans digest dans le job qui fabrique l'artefact de production (RSP-6 acceptait ce cas pour une CI jetable ; le contexte a changé au lot 33). |

Aucun finding bloquant ni majeur. Les findings RS-1 à RS-12 du 18 nov. ont été vérifiés comme traités dans le
code actuel (voir « Fait »).

---

## RSB-1 : le Caddy de l'hôte suit les liens symboliques d'un dossier écrit par le compte de l'appli (moyen, à vérifier sur le serveur)

- **Fichiers** : `docker/host-errors.caddy:14` (`root * /srv/site-perso-errors` pour `/_nuxt/*` et
  `/fonts/*`), `:32` (même racine pour les pages 50x), `:38` (`header Content-Security-Policy
  "{file./srv/site-perso-errors/csp.txt}"`) ; `scripts/deploy/deploy-static.sh:185-201` (le compte de l'appli
  écrit ce dossier) ; `docs/deploiement.md:510` (« dossier `/srv/site-perso-errors` créé une fois en 0755 et
  appartenant à l'appli »).
- **Condition** : le compte de l'appli (qui lance `deploy-static.sh`) est compromis, ou dépose par erreur un
  lien symbolique dans ce dossier. Le dépôt pose lui-même cette frontière : « le fichier est écrit par le
  compte de l'appli, qui ne doit pas pouvoir modifier la configuration du Caddy de l'hôte »
  (`docker/host-errors.caddy:35-37`, `docs/deploiement.md:301-304`). L'erreur 5xx qui déclenche ces blocs est
  à la main de ce même compte (arrêt de sa propre pile).
- **Constat** :
  ```
  $ grep -n 'root \* /srv/site-perso-errors\|{file./srv' docker/host-errors.caddy
  14:		root * /srv/site-perso-errors
  32:		root * /srv/site-perso-errors
  38:		header Content-Security-Policy "{file./srv/site-perso-errors/csp.txt}"
  $ sed -n 187,200p scripts/deploy/deploy-static.sh   (extrait)
    if [ ! -d "${ERRORS_DIR}" ] || [ ! -w "${ERRORS_DIR}" ]; then
    ...
    cp -R "${current}/public/_nuxt" "${ERRORS_DIR}/_nuxt"
    printf '%s' "${csp}" >"${ERRORS_DIR}/csp.txt"
  ```
  Documentation de Caddy, directive `file_server`, option `root` : « symbolic links within the root can still
  allow accesses outside of the root » ; aucune option de `file_server` n'empêche de suivre un lien. Le
  placeholder `{file.…}` lit le fichier désigné par son chemin, lien compris.
  Le chemin normal du déploiement ne crée pas de lien : `check_archive_paths` refuse liens et fichiers spéciaux
  dans l'archive (`deploy-static.sh:97-104,149-154`). Le défaut ne vient que de la propriété du dossier.
- **Impact** : le compte de l'appli obtient, par le Caddy de l'hôte, la lecture de tout fichier lisible par
  l'utilisateur de ce Caddy, sur un VPS partagé avec une autre application. Le stockage de Caddy (clés privées
  TLS de tous les sites de l'hôte) en fait partie par construction. C'est exactement l'élévation que le
  commentaire de `host-errors.caddy` voulait empêcher pour `csp.caddy`.
- **Facteurs atténuants** : exige la compromission préalable du compte de l'appli ; les blocs ne servent
  qu'en cas d'erreur 5xx ; `chmod -R a+rX` ne change rien aux liens. Non constaté sur le serveur (droits
  réels, utilisateur de Caddy, emplacement de son stockage) : à vérifier.
- **À vérifier après déploiement** (procédure de constat, sans lecture de fichier sensible) : sur le VPS,
  `stat -c '%U:%G %a' /srv/site-perso-errors` (propriétaire = compte de l'appli ?), `systemctl show caddy -p
  User` puis `ls -ld` du dossier de données de Caddy (lisible par cet utilisateur, par définition) ; `findmnt
  /srv/site-perso-errors` (présence de l'option `nosymfollow`).
- **Proposition** (une au choix) : (1) monter le dossier sur lui-même avec l'option `nosymfollow`
  (`mount --bind` puis `remount,bind,nosymfollow`, entrée `fstab` ou unité systemd ; Linux 5.10 ou plus) : les
  liens n'y sont plus suivis par personne ; (2) dossier possédé par l'administrateur, alimenté par une copie
  faite par root avec refus des liens (`find -type l` vide, `cp --no-dereference`), le compte de l'appli
  n'écrivant que dans un dossier de dépôt ; (3) servir ces pages par un petit conteneur Caddy dédié, sans
  accès au stockage du Caddy de l'hôte. Documenter le choix dans `docs/deploiement.md` (« Pages d'erreur
  quand la pile est arrêtée ») et l'ajouter à la liste des pré-requis du premier déploiement.

## RSB-2 : `csp.caddy` de l'archive importé comme configuration, contrôlé sur une seule ligne (mineur)

- **Fichiers** : `scripts/deploy/deploy-static.sh:107-110` (`csp_value`), `:156` (seul contrôle du contenu),
  `:129-140` (archive et somme téléchargées depuis la même base d'URL) ; `docker/Caddyfile.vps-static:108` et
  `:140`, `docker/wip.caddy:61` (`import /srv/web/current/csp.*`) ; producteur légitime :
  `scripts/deploy/csp-hashes.mjs:103` (une seule ligne `header Content-Security-Policy "…"`).
- **Condition** : un `csp.caddy` qui contient, en plus de la ligne CSP attendue, d'autres directives. Il faut
  pour cela altérer l'artefact : dépendance compromise exécutée par le job « Site statique de la release »
  (`release.yml:91-160`, qui calcule aussi la somme), ou écriture sur les fichiers de la release.
- **Constat** : relecture de l'expression du script sur un fichier d'essai bénin à deux lignes (la CSP, puis
  un en-tête quelconque) :
  ```
  $ v="$(sed -n 's/^[[:space:]]*header Content-Security-Policy "\([^"]*\)"$/\1/p' csp-essai.caddy | tr -d '\n')"; [ -n "$v" ] && echo accepté
  accepté : csp_value non vide (default-src 'self'), seconde ligne non contrôlée
  ```
  Aucun test de `apps/api/test/deploy-static.e2e-spec.ts` ne couvre un `csp.caddy` à plusieurs lignes (les
  cas présents : CSP valide `:52`, contenu `x` `:242`, commentaire seul `:299`). La somme SHA-256 est publiée à
  côté de l'archive (`release.yml:156-160`, `deploy-static.sh:131`) : elle détecte une corruption de transport,
  pas une substitution par qui peut écrire les deux fichiers.
- **Impact** : directives arbitraires dans la configuration du Caddy de la pile statique de production.
  Gain marginal faible : qui contrôle l'archive contrôle déjà `public/` (contenu et scripts servis, empreintes
  CSP comprises). Le surplus se limite à ce que ce Caddy peut faire : lire son propre environnement (clé du mode
  travaux) et son système de fichiers, changer statuts et en-têtes.
- **Facteurs atténuants** : Caddy de la pile en `read_only`, `cap_drop: [ALL]`, `no-new-privileges`, réseau
  `internal` sans sortie (`compose.vps-static.yml:41-63`), site monté en lecture seule ; job « site » en
  `contents: read`, publication par un job séparé sans code du dépôt ; dépôt public dont seul Julien et la
  session principale écrivent les releases.
- **Proposition** : dans `download_and_extract`, refuser un `csp.caddy` qui ne fait pas exactement une ligne
  de la forme produite par `csp-hashes.mjs` (par exemple : `awk 'END{print NR}'` = 1 et ligne entière
  correspondant à `^header Content-Security-Policy "[^"{}]*"$`), avec un test e2e « deux lignes → refusée,
  version active en place ». Pour l'authenticité, à plus long terme : attestation de provenance de l'artefact
  (`actions/attest-build-provenance` dans `publier`, vérifiée par `gh attestation verify` sur le serveur) ou
  somme publiée par un autre canal que la release.

## RSB-3 : la revue de PR lit ses consignes dans la base mais son verdict dans la PR (mineur)

- **Fichiers** : `.github/workflows/ci.yml:568` (`bash scripts/ci/review-guard.sh`), `:594`
  (`bash scripts/ci/review-model.sh`), `:643` (`bash scripts/ci/review-verdict.sh`), à comparer avec
  `:570-580` (consignes extraites du SHA de base dans `consignes-base/`, « une PR ne peut pas affaiblir ses
  propres consignes »).
- **Condition** : une pull request du dépôt (pas d'un fork) qui modifie `scripts/ci/review-verdict.sh` ou
  `review-model.sh`. Le job exécute ces scripts depuis le checkout de la PR (commit de fusion), pas depuis
  `consignes-base/`.
- **Constat** :
  ```
  $ grep -n 'review-verdict\|review-model\|review-guard\|consignes-base' .github/workflows/ci.yml
  568:        run: bash scripts/ci/review-guard.sh "$HEAD_REPO" "$THIS_REPO" "$IS_DRAFT"
  575:          path: consignes-base
  594:          choix="$(git -c core.quotePath=false diff --name-only --no-renames "$BASE_SHA" HEAD | bash scripts/ci/review-model.sh)"
  643:        run: bash scripts/ci/review-verdict.sh "$EXECUTION_FILE"
  ```
  Le sparse-checkout de la base (`:576-579`) ne prend que `.claude/agents/revue-pr.md` et `CLAUDE.md`.
- **Impact** : le contrôle requis « Revue PR (Claude) » peut être rendu vert par la PR qu'il juge (verdict
  forcé, ou modèle et nombre de tours abaissés). Oracle affaibli, pas fuite de secret.
- **Facteurs atténuants** (ce qui borne l'écart) : une PR peut de toute façon modifier `ci.yml` lui-même
  (`pull_request` exécute le workflow du commit de fusion), donc l'écart ne crée pas de vecteur nouveau ;
  toute modification de `scripts/ci/` ou `.github/workflows/` exige une ligne `Justification-test`
  (`check-tests-integrity.sh:58`, job `garde-fous`) ; `review-model.sh` route ces chemins vers Opus ; seuls
  Julien et la session principale ouvrent des PR du dépôt (les forks échouent à la garde, sans secret) ; les
  agents n'écrivent pas `scripts/ci/` sans autorisation nominative.
- **Proposition** : ajouter `scripts/ci/review-guard.sh`, `review-model.sh` et `review-verdict.sh` au
  sparse-checkout de `consignes-base/` et les appeler depuis ce dossier (cohérent avec l'intention du
  commentaire `:570-571`) ; garder `ci.yml` dans la liste de relecture de `SECURITY.md`.

## RSB-4 : image PostgreSQL non épinglée dans le job qui fabrique l'artefact de production (info)

- **Fichiers** : `.github/workflows/release.yml:99` (`image: postgres:16-alpine`), à comparer avec
  `docker/compose.prod.yml:141` (même image épinglée par digest).
- **Constat** :
  ```
  $ grep -n 'image:' .github/workflows/*.yml
  .github/workflows/release.yml:99:        image: postgres:16-alpine
  .github/workflows/ci.yml:107:        image: postgres:16-alpine
  .github/workflows/ci.yml:484:        image: postgres:16-alpine
  ```
- **Impact** : RSP-6 acceptait des images non épinglées pour des bases de dev et de CI jetables. Depuis le
  lot 33, la base du job « site » alimente le contenu des pages publiées : une image altérée sous ce tag
  pourrait modifier le contenu servi en production. Probabilité très faible (image officielle).
- **Proposition** : reprendre le digest de `compose.prod.yml:141` dans `release.yml:99` (et, par cohérence,
  `ci.yml:107,484`) ; la mise à jour du digest suit la même procédure que celle de `compose.prod.yml`.

---

## Fait

Grille parcourue (constats sans finding) :

1. **Dépendances** : `pnpm --version` → `12.23.0` (RS-2 traité) ; `pnpm audit --prod --audit-level=high` →
   code de sortie 0 ; `pnpm audit --prod` → 1 avis `moderate` (`minimatch`, GHSA-g3hv-75wg-m249, chemin
   `apps__web>nuxt>@nuxt/nitro-server>nitropack>archiver>readdir-glob>minimatch`, outil de build du front,
   hors périmètre) ; `pnpm audit` → 5 `moderate` (chaîne Stryker, `qs` et `minimatch`, déjà RSP-5). API des
   avis GitHub : `pnpm@12.23.0` → HTTP 200, tableau vide (témoin `pnpm@9.0.0` → 26 avis) ; Caddy 2.11.9 → HTTP
   200, tableau vide. `allowBuilds` limité à `@swc/core` et `esbuild` (`pnpm-workspace.yaml`) ; images
   construites avec `--frozen-lockfile --ignore-scripts` ; `audit` en CI (`ci.yml:55`).
2. **Surface HTTP** (lecture) : API : `bodyLimit` 1 Kio, `requestTimeout` et `handlerTimeout`, helmet avec
   CSP `default-src 'none'` et `X-Frame-Options: DENY`, quota par IP en `onRequest` (routes inconnues et
   préflights compris, IPv6 par /64), 405 avec `Allow`, CORS limité à `GET, HEAD, OPTIONS`
   (`create-app.ts:20-137`) ; `TRUST_PROXY=true` refusé (`env.schema.ts:15-34`, RS-5 traité). Production
   statique : `/api/*` en 410 problem+json sans corps lu (`Caddyfile.vps-static:60-69`), HSTS, `nosniff`,
   `Referrer-Policy`, `Permissions-Policy`, `-Server`, `X-Frame-Options`, CSP par page ; liste blanche de `/fr`
   (BF-14). Pas de quota en production : rien de dynamique à protéger (décision, pas un finding).
3. **Erreurs** : rendu problem+json des erreurs levées avant le routage (`frameworkErrors`) ; 5xx de Caddy
   sous `/api/*` en problem+json minimal sans détail interne (`Caddyfile.vps-static:164-172`,
   `host-errors.caddy:20-29`).
4. **Entrées** : les deux nouveaux contrôleurs (`recommendations`, `ai-overview`) valident la langue par
   `parseLocaleQuery` et la réponse par `Schema.parse` ; seul `HttpUrlSchema` (`http`/`https`) produit des URL
   (`grep -rn 'z\.url(' packages/contracts/src` : une seule occurrence de code, `common/url.ts:8`, RS-8 traité) ;
   `cvPath` sans antislash (`profile.ts`, BF-16) et contraint sous `/cv/` en base (`0017_cv_path_prefix.sql`).
5. **Base** : rôle `siteperso_api` `nosuperuser nocreatedb nocreaterole noinherit noreplication`, `select`
   seul (`provision-api-role.ts:42-53`, RS-1 traité) ; `DB_STATEMENT_TIMEOUT_MS` (RS-6 traité) ; nouvelles
   tables avec contraintes de non-vide (`0014`, `0015`, `0016`) ; `sql.unsafe` limité aux migrations, seeds,
   reset et rôle (fichiers du dépôt). Sans base en production, ce volet ne concerne que la pile locale et la CI.
6. **Conteneurs** : production statique : Caddy 2.11.9 épinglé par digest, `read_only`, `cap_drop: [ALL]`,
   `no-new-privileges`, `mem_limit`, `pids_limit`, réseau `internal`, aucun port publié, site en lecture
   seule (`compose.vps-static.yml`) ; `label=disable` (SELinux) sur ce conteneur, à garder en tête mais motivé
   par le socket partagé avec l'hôte. Images Node épinglées par digest, `USER node`, `npm`, `npx`, `corepack`,
   `wget`, `nc` retirés, `reset` absent de l'image (`api.Dockerfile:28,49-52`, RS-7 et RS-11 traités).
   Ports de dev et de test liés à `127.0.0.1` (`docker-compose.yml`).
7. **CI** : `permissions: contents: read` par défaut, écritures limitées aux jobs `etiquette` et `publier`
   (sans dépendance installée) et à `pull-requests: write` pour la revue ; `persist-credentials: false`
   partout ; aucun `pull_request_target` ; expressions `github.event.*` passées par `env`. SHA des sept actions
   identiques aux étiquettes amont (`git ls-remote --tags` : checkout v7.0.1, action-setup v6.1.1, setup-node
   v7.1.0, upload-artifact v7.0.2, download-artifact v8.0.2, cache v6.1.0, claude-code-action v1.0.286 :
   tous OK, RS-9 traité). Étapes d'intégrité présentes : tests des hooks, tests du script d'intégrité,
   `check-tests-integrity.sh`, `test:coverage`, mutation, `pnpm audit`.
8. **Déploiement** : version validée (`^[0-9]+\.[0-9]+\.[0-9]+$`), dépôt et URL validés, `curl --proto
   '=https,file' --proto-redir '=https'`, somme vérifiée avant extraction, archive limitée à `public/` et
   `csp.caddy` sans lien ni fichier spécial ni `..`, bascule atomique, trois versions gardées et retour
   arrière (`deploy-static.sh`) ; branche `main` exigée (`common.sh:87-97`) ; `BACKUP_KEEP` validé et
   sauvegarde avant `update.sh` pour la pile complète (RS-11 traité) ; `WIP_*` validés au démarrage de Caddy
   (`caddy-start.sh`), clé retirée du journal d'accès.
9. **Données personnelles et secrets** : historique complet (966 commits, toutes références) : les seules
   adresses réelles sont dans les métadonnées de commit (adresse personnelle de Julien, déjà RS-10 ; adresse
   d'agent sur un domaine de Julien, décision du 30 nov.) ; aucune dans le contenu des diffs hors placeholders
   (`contact@example.org`, `a@b.org`…) et une mention de forme d'alias sans identifiant réel. Téléphones dans
   les lignes de diff : seul le placeholder `tel:+33100000000`. Aucun jeton (`ghp_`, `github_pat_`, `sk-ant-`,
   clé privée PEM…) hors des motifs de recherche documentés. Fichiers d'environnement versionnés : seulement
   les quatre exemples, à valeurs fictives (`change-me`, `__GENERE__`, `example.test`).
10. **Contournements** : aucun cas spécial lié à `NODE_ENV` hors les gardes de `reset` et de `purge` ; la
    seule directive Stryker du code de l'API cite ses équivalents déclarés (`sql-statements.ts:62`,
    `env.schema.ts:76`) ; aucun marqueur de saut ni commentaire d'ignore trouvé dans `apps/api` et
    `packages/contracts` ; le défaut d'oracle relevé est RSB-3.

## Non fait

- Aucune pile lancée (consigne du brief) : les en-têtes réels de la pile statique, les délais de Caddy et le
  comportement des 410 n'ont pas été observés par `curl` dans cette revue ; ils sont couverts par
  `prod-static.e2e-spec.ts` et le job `pile-locale` de la CI, non rejoués ici.
- E2E de sécurité de l'API (`security`, `rate-limit`, `errors`, `api-role`, `timeouts`) non rejoués : le code
  concerné n'a pas changé dans ses parties sensibles depuis leur dernier passage vert (constats de la grille 2,
  3 et 5 faits par lecture).
- Fichiers survolés seulement : `docker/Caddyfile` (même structure que la variante VPS), corps de
  `compose.prod.yml`, `web-generate.sh`, `local-stack.sh`, `vps-stack.sh` (pile d'essai locale : dossier du
  socket en 0777 dans un dossier temporaire, sans portée en production), diff complet des seeds.
- Lecture de l'environnement du processus par l'outil `Read` de l'agent de revue de PR (jeton OAuth de
  l'abonnement) : non constatable localement, voir « Points ouverts ».

## Décisions

- RSB-1 classé **moyen** et non majeur : il demande la compromission préalable du compte de l'appli, mais il
  franchit la frontière que le dépôt déclare lui-même, sur un serveur partagé.
- RSB-2 classé **mineur** : celui qui contrôle l'archive contrôle déjà les pages ; le surplus est borné par un
  Caddy sans droits.
- RSB-4 en **info** : même classe que RSP-6, signalé seulement parce que l'artefact est désormais de
  production.
- Absence de quota par IP en production statique non retenue comme finding (aucune ressource dynamique).

## Points ouverts

- RSB-1 : constat sur le VPS (procédure ci-dessus) avant de choisir la correction ; à traiter avant la
  première mise en ligne de la production statique si le dossier appartient bien au compte de l'appli.
- Revue de PR : vérifier, sur un run réel, que l'outil `Read` (sans restriction de chemin dans
  `--allowedTools`, `ci.yml:637`) ne peut pas lire l'environnement du processus ni le fichier de
  configuration de l'action ; sinon restreindre `Read` au dossier de travail. Risque borné par l'origine des
  PR (dépôt seulement, forks refusés).
- Délais de lecture du Caddy de l'hôte (clients lents) : hors dépôt, à relever sur le serveur
  (`caddy adapt` de la configuration de l'hôte, options `timeouts` du serveur).
