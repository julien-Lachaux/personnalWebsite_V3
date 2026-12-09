# Journal des modifications

Fichier généré par `scripts/ci/release.mjs` (`pnpm release:prepare`) d'après les Conventional Commits :
`feat` = version mineure, `fix` et `perf` = correctif, `!` ou `BREAKING CHANGE` = version majeure.
Les commits `docs`, `chore`, `test`, `ci`, `build`, `refactor`, `style` et de fusion n'y figurent pas.

## [3.1.3] - 2026-12-09

### Corrections

- **ci** : job « Étiquette et release » rejouable après un échec de l'API (`45395aa`)

## [3.1.2] - 2026-12-09

### Corrections

- **ci** : réglages de connexion du déploiement lus comme secrets (`f060bb0`)

## [3.1.1] - 2026-12-08

### Corrections

- **ci** : épinglage de la clé d'hôte du déploiement indépendant de la version d'OpenSSH (L90-01) (`2eea4b0`)

## [3.1.0] - 2026-12-08

### Nouveautés

- **deploy** : lire CONTAINER_ENGINE dans le .env racine du worktree (`9e1acfb`)
- **deploy** : commande forcée de la clé de déploiement (X.Y.Z ou --rollback) (`a0ee310`)
- **deploy** : vérifier le moteur compose avant la bascule et poser DOCKER_HOST sous sshd (`ab0f948`)
- **hooks** : protéger les réglages par rôle .claude/role-settings/ (`04904f3`)
- **hooks** : claude et hc réservés à la session principale (`9da8dd2`)
- **deploy** : environnements Spillway, une branche = un environnement (lot 67) (`e33616f`)
- **hooks** : .claude/rules et .claude/skills protégés comme .claude/agents (`19068f3`)
- verrou des tests, un seul jeu de tests à la fois par machine (`4c1df83`)
- **contracts** : description OpenAPI de Recommendation.locale (`e9a84c7`)
- **web** : borner Playwright par TEST_MAX_WORKERS (`38afc35`)
- **web** : polices de repli ajustées dans les piles du bureau (D51 (4)) (`190ad43`)
- **web** : polices de repli ajustées aux dimensions de Space Grotesk et JetBrains Mono (`3a17bee`)
- **web** : titre et description de l'accueil tirés de la vue (`88615a9`)
- **web** : nom du titulaire dans le modèle de vue (CvView.name) (`3820f7a`)
- **web** : intitulé de poste en cours de phrase (inlineTitle) (`6eed6cb`)
- **web** : page « panne du serveur » (D48) (`9129561`)
- **deploy** : bloc d'erreurs de l'hôte en source unique, importé par le frontal d'essai (D48) (`a012a19`)
- **deploy** : erreurs de Caddy sous /api/* en problem+json minimal (D48) (`bd05a5b`)
- **deploy** : img-src 'self' dans la CSP (BF-17) (`ca907f9`)
- **web** : boutons de la page « travaux en cours » formatés comme ceux du profil (`45aacd3`)

### Corrections

- **deps** : corriger les avis de sécurité des dépendances indirectes (`9526dea`)
- **garde-fous** : protéger les fichiers de configuration git inclus (`62d65d7`)
- **web** : préchauffer l'application de test Nuxt avant les workers (`fee7a30`)
- **turbo** : transmettre MUTATION_GROUP à test:mutation (`ac8289e`)
- **garde-fous** : verify accepte un oracle apporté par des commits publiés (`1dd238b`)
- **turbo** : transmettre CONTAINER_ENGINE aux tâches de test qui lancent des conteneurs (`bc40041`)
- **ci** : écarter CHANGELOG.md de Prettier (`13f641e`)
- **ci** : comparer la section du changelog aux commits au check de release (`5d52d05`)
- **hooks** : script exécuté directement mais illisible refusé aux agents (revue PR 61) (`48e935c`)
- **hooks** : source, exécution directe et enchaînement de scripts shell (revue PR 61) (`52539ef`)
- **hooks** : script d'un shell qui lance claude ou hc refusé aux agents (revue PR 61) (`4b27a9b`)
- **hooks** : find -exec analysé comme une commande, entrée standard des lanceurs (revue PR 61) (`8ddfe8c`)
- **hooks** : herdr-app refusé aux agents hors lectures (revue PR 61) (`09ad7a8`)
- **hooks** : instantané à violation consignée jamais élagué (revue PR 60) (`36409d6`)
- **hooks** : reprise sûre du verrou périmé et élagage selon l'activité de l'agent (`cb82bfe`)
- **hooks** : authorize.mjs crée et révoque sous le verrou d'authorizations.json (`3427e3c`)
- ne pas transmettre le verrou des tests aux processus de la commande (`a3a4863`)
- **hooks** : analyser la commande passée au verrou des tests (`3403894`)
- **hooks** : verrou d'authorizations.json et élagage des instantanés orphelins (`0e7a6a3`)
- **deploy** : healthchecks Spillway attendus jusqu'à 60 s (exec lent du serveur de dev) (`f84b8a7`)
- **deps** : tar 8.0.4 imposé aux dépendances indirectes (17 failles high) (`031013e`)
- **deps** : cross-spawn 7.1.2 (GHSA-ghv9-86vm-4v8m, critique) (`31cf5a4`)
- **deploy** : le crochet Spillway choisit podman quand le client docker n'a pas de démon (`be0f8e6`)
- **ci** : consignes sensibles limitées à AGENTS.md et CLAUDE.md de la racine (`a0ce108`)
- **api** : L65-02 RCB-2 la purge refuse avant d'écrire un groupe encore référencé, avec un message clair (`7c2abfd`)
- **scripts** : L65-01 env-orphans ne lance ni stop ni rm pour un projet disparu entre-temps (`1e6de19`)
- **api** : RCB-5 détails français des erreurs Fastify de corps de requête (`98729e6`)
- **scripts** : RCB-4 lecture commune de COMPOSE_PROJECT_NAME (guillemets, CRLF, espaces) (`5f896df`)
- **deploy** : TRI-1 RSB-2 élaguer après le rechargement de Caddy, csp.caddy sur une seule ligne (`98921b7`)
- **db** : RCB-2 refuser une référence vers une ligne marquée supprimée au seed (`0e901b8`)
- **db** : RCB-1 rang de la stack principale en contrainte unique différée (`29669e2`)
- **deploy** : env:orphans reconnaît la pile d'essai VPS d'un worktree présent (`2c837f0`)
- **hooks** : git config --global trace2.eventTarget est vérifié comme écriture (`cbd20b4`)
- **hooks** : traces git lues comme des cibles d'écriture (`f919509`)
- **db** : contraindre cv_path sous /cv/ (BF-16) (`a775392`)
- **hooks** : destinations des traces de git lues comme des cibles d'écriture (`aab6a5f`)
- **contracts** : refuser l'antislash dans cvPath (BF-16) (`fb59ef1`)
- **ci** : justifier la borne de 45 min du job « Arrêt au premier échec » (`5a7765c`)
- **hooks** : authorize.mjs vise le dépôt du dossier courant sans CLAUDE_PROJECT_DIR (`037e25b`)
- **deploy** : détecte le point d'entrée de csp-smoke.mjs par fileURLToPath (`ce3830a`)
- **web** : F11-REVUE-1 les quatre sections restent dans le flux sous 1024 px avant le montage (`a22a263`)
- **ci** : test du budget du JS indépendant de GITHUB_STEP_SUMMARY (F11-06) (`440ef06`)
- **web** : plus de nom en dur dans la description SEO par défaut (RC-5) (`21e871c`)
- **web** : bouton LinkedIn à 56 px dès la page générée (`dcbb7fd`)
- **web** : boutons de la page « travaux » sans le style des liens de l'annexe (`71aadab`)

### Performances

- **web** : ne plus installer les composants globaux de vue-i18n (`f333fbd`)
- **web** : retirer le polyfill de modulepreload (`c9cb75e`)
- **web** : compiler Vue sans l'API Options (`4b6bb68`)
- **web** : mosaïque dessinée avant le montage (D49) (`53b2e9d`)
- **web** : fixtures du CV importées seulement par la source « fixtures » (`8495e07`)
- **web** : source du CV absente des scripts du site généré (`b64acd4`)

## [3.0.0] - 2026-11-25

Première version publiée de la V3 du site ; l'historique complet est dans git.
