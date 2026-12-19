# Brief back-007 : données des sections Statut et IA (handoff v7)

Demandeur : lead-architecte, lot 101 (L101-01), 10 décembre 2026, sur les décisions de Julien du même
jour (carte « réponses de Julien », https://trello.com/c/bo6XKJUU). Destinataire : session back
(dev-contrats, dev-sql, dev-api, qa) puis session front (cartes « Section Statut » et « Section IA »).

Décisions de Julien appliquées ici (10 déc. 2026) :

1. le contenu de la page IA (sept parties) vit dans l'API et la base (modèle, contrat, seeds), pas
   dans les fichiers de langue du front ;
2. la ligne courte de la tuile Statut vient d'un nouveau champ servi par l'API ;
3. résultat Nopillo (partie 07) : la page sort **sans cette phrase**, rien d'inventé ;
4. chiffres de la partie 05 : gardés tels quels, **datés du 30 nov. 2026**.

Sources du contenu : planches `apps/web/design/handoff-v7/design/reference/C-desktop-statut.dc.html`,
`C-desktop-mosaique.dc.html`, `C-desktop-ia-clair.dc.html` et `C-mobile-390-ia-clair.dc.html` (textes
identiques au bureau et sur mobile), `SPEC.md` § 5 et 6. Règles inchangées : SQL manuel source de
vérité, seeds idempotents, soft delete, repli par ligne, contrat OpenAPI 3.2.0, couverture 100 %,
mutation, traductions EN marquées « à relire » et listées dans `docs/traductions-a-relire.md`.

## Ordre : le contrat d'abord, dans un seul lot back

Les e2e de l'API valident chaque réponse contre le contrat : un contrat fusionné seul dans `develop`
rendrait la CI rouge tant que l'API ne le sert pas. D'où :

1. **Lot back (un lot, une pull request)**, commits dans cet ordre : contrats (BF-18 partie contrat,
   BF-19, BF-22), puis SQL (BF-18 partie SQL, BF-20), puis API (BF-18 partie API, BF-21). La session
   front peut partir du dernier commit de contrats (worktree sur ce commit, branche `--no-track`) et
   travailler sur fixtures avant la fusion.
2. **Changement additif** : `Profile.seekingFormatShort`, `AiOverview.tile` et `AiOverview.page`
   s'ajoutent ; les champs actuels d'`AiOverview` restent servis. Le front actuel et ses tests
   continuent de passer ; seules ses fixtures reçoivent les nouveaux champs (BF-22).
3. **Lot front** (cartes Statut et IA) : sur fixtures, puis sur l'API réelle une fois le lot back
   fusionné ; il cesse de lire `title`, `inProduct*`, `daily*` et `skills`.
4. **Lot de nettoyage back (BF-23)**, après le lot front : retrait des anciens champs, colonnes et de
   `ai_overview_skills`.

Chaque commit cite son ticket (`feat(contracts): … (BF-19)`) ; suivi : `git log develop --grep BF-`.
`info.version` **reste 1.0.0** : précédent du 18 nov. 2026 (BF-1 a retiré des champs sans changer la
version), le seul client du contrat est le front du même commit et l'API de production répond 410 ;
la version se fige avec le portage Rust.

## Choix du modèle de la page IA

- **Retenu** : les textes simples (tuile, titre, chapeau, appel final) en colonnes de
  `ai_overview_translations`, et les sept parties en **une colonne `page_parts jsonb` de la même
  ligne de traduction**, dont la forme est le schéma Zod `AiOverviewPagePartsSchema` : le dépôt la
  valide à chaque lecture, un e2e valide les seeds fr et en ; texte brut partout, ni HTML ni Markdown.
- **Pourquoi** : contenu lu d'un bloc par une seule page, sans requête ni tri propre ; le repli par
  ligne et le soft delete restent ceux de la ligne unique, et une partie qui change de forme ne
  coûte qu'un schéma et un seed, sans migration.
- **Écartée** : une table par sorte d'élément (étapes, rôles, garde-fous, outils, chiffres, niveaux,
  réalisations, environ douze tables et leurs traductions) ou une table générique d'environ 80 lignes
  à slug : soft delete, convergence et repli à tenir par élément, pour un contenu jamais filtré.

Le JSON stocké a exactement la forme du contrat (clés camelCase) : le dépôt le valide puis le sert
sans transformation. Une `page_parts` invalide fait échouer la lecture (500, donc `nuxt generate`) :
jamais de partie servie à moitié.

## Tickets

### BF-18 Statut : ligne courte

- **Contrat** `Profile` (et donc `Cv.profile`) : `seekingFormatShort: string` non vide (description :
  « Format recherché, version courte de la tuile Statut »).
- **SQL** `0019_profile_seeking_format_short.sql` : `profile_translations.seeking_format_short text`,
  rempli depuis `seeking_format` pour les lignes existantes, puis `not null` et
  `check (seeking_format_short <> '')`. Pas de nouvelle entité : soft delete et repli par ligne du profil.
- **Lieu de la ligne** : **dérivé de `seekingLocation`**, aucun champ. La planche écrit le même texte
  dans la tuile et dans le bloc « lieu » (« Paris, Île-de-France · hybride ou à distance ») ; le
  « · » qui précède le lieu est de la présentation (front).
- **Seed FR** (`0001_profile.sql`), mot pour mot des planches :
  - `seeking_format_short` = « Temps partiel ou freelance court » ;
  - `seeking_availability` : « Immédiate » devient « immédiatement » (pastille « disponible ·
    immédiatement », « disponible · » étant un libellé du front ; écart signalé par docs/04) ;
  - `current_activity` : point final ajouté, « … en milieu psychiatrique. » (planches).
- **Seed EN** (à relire) : `seeking_format_short` « Part-time or short freelance »,
  `seeking_availability` « immediately », `current_activity` avec un point final.
- **API** : dépôt, domaine et cas d'usage du profil servent le champ.

### BF-19 Contrat de la section IA (additif)

Dans `packages/contracts/src/ai-overview/`. Tous les objets sont stricts ; toute chaîne est non vide
(`min(1)`) sauf `tail` ; tout tableau compte au moins un élément.

- `AiHighlightedText` (schéma nommé) : `{ lead, emphasis, tail }`. Le front affiche
  `lead + emphasis + tail` **concaténés tels quels** (espaces compris), `emphasis` dans la couleur de
  la section ; `tail` peut être vide.
- `AiEntry` (schéma nommé) : `{ title, text }`, un élément titré (rendu « **titre** texte »).
- `AiOverview` reçoit deux clés, à côté des champs actuels :
  - `tile` (`AiOverviewTile`) : `tags: string[]` (lignes de l'étiquette), `hook: AiHighlightedText`
    (accroche en deux moitiés), `text` (phrase d'appui), `button` (libellé du bouton ; la flèche est
    décorative, front) ;
  - `page` (`AiOverviewPage`) : `title: AiHighlightedText`, `intro` (chapeau), les sept parties
    ci-dessous, `closingQuestion` (appel final ; le bouton « Lancer l'entretien » reste le libellé et
    le `mailto:` du front).
- Chaque partie porte `navLabel` (pastille du sommaire), `label` (étiquette, sans numéro : « 01 »
  vient de la position) et `title` (`<h3>`), puis :
  - `method` : `steps: AiEntry[]`, `note` ;
  - `team` : `diagramLabel` (nom accessible du schéma), `lead: AiEntry`, `coordinator: AiEntry`,
    `agents: { title, families: { name, roles: string[] }[] }`,
    `checks: { title, items: string[], conclusion: AiHighlightedText }`, `principles: AiEntry[]` ;
  - `guardrails` : `items: AiEntry[]`, `note` ;
  - `tools` : `groups: { name, tools: AiEntry[] }[]` ;
  - `example` : `figures: { value, text }[]`, `highlights: AiEntry[]`,
    `source: { note, linkLabel, url }` (`url` : `HttpUrlSchema`) ;
  - `level` : `scaleLabel`, `levels: AiEntry[]` (au moins 2), `currentLevel` (entier ≥ 1 et
    ≤ `levels.length`, rang du niveau marqué), `currentLabel`, `nextLabel` (marque le niveau suivant,
    absent du rendu si le niveau marqué est le dernier), `nextTitle`, `nextSteps: AiEntry[]`, `note` ;
  - `product` : `items: { meta, title, text }[]`, `note`.
- `AiOverviewPagePartsSchema` (exporté) : l'objet des sept parties seul, `{ method, team,
  guardrails, tools, example, level, product }`, que le dépôt utilise pour valider `page_parts`.
- **Résultat Nopillo : pas de champ.** Un champ nullable toujours `null` laisserait au front une
  branche d'affichage que seule une fixture inventée couvrirait ; quand Julien fournira la phrase,
  un ticket ajoutera `product.result` (contrat et seed, sans migration grâce au `jsonb`).
- **Chiffres datés** : la date vit dans les textes (« jours, du premier commit au 30 nov. 2026 … »,
  `source.note` « relevé du 30 nov. 2026 … ») ; aucune mise à jour automatique (décision 4).

### BF-20 SQL de la section IA

- `0020_ai_overview_v7.sql`, sur `ai_overview_translations` :
  - `delete from ai_overview_translations` en tête, commenté : ce contenu appartient au seed 0007,
    rejoué par `db:seed` juste après (`db:seed` refuse une migration en attente) ; sans cela, des
    colonnes `not null` ne s'ajoutent pas à une base de développement déjà seedée ;
  - colonnes `not null` : `tile_tags text[]` (au moins un élément, aucun vide ni nul, même motif que
    `taglines`), `tile_hook_lead`, `tile_hook_emphasis`, `tile_text`, `tile_button`,
    `page_title_lead`, `page_title_emphasis`, `page_intro`, `page_closing_question` (non vides),
    `tile_hook_tail`, `page_title_tail` (vides permis), `page_parts jsonb` avec
    `check (jsonb_typeof(page_parts) = 'object' and page_parts ?& array['method', 'team',
    'guardrails', 'tools', 'example', 'level', 'product'])` ;
  - anciennes colonnes et `ai_overview_skills` **gardées** jusqu'à BF-23.
- Pas de nouvelle table : `ai_overview` garde son `deleted_at`, les traductions suivent leur entité,
  repli par ligne entier (tuile, page et parties viennent de la même ligne). `seeds-convergence.ts`
  inchangé.
- **Seed** `0007_ai_overview.sql` : FR ci-dessous, champs actuels inchangés ; EN produite par
  dev-sql, même structure et mêmes nombres d'éléments, chiffres et URL identiques, dates au format
  anglais (« Nov 30, 2026 »), commentaire `-- EN : à relire` sur chaque colonne et au-dessus du
  littéral `page_parts`, une ligne de `docs/traductions-a-relire.md` par chaîne (champ = chemin JSON,
  ex. `page_parts.method.steps[0].title`). Le littéral `jsonb` s'écrit `$json$…$json$::jsonb`.

### BF-21 API de la section IA

- Domaine, dépôt Drizzle (`jsonb`), cas d'usage et contrôleur servent `tile` et `page` dans
  `GET /ai-overview` et `GET /cv` (`aiOverview`). Le dépôt valide `page_parts` par
  `AiOverviewPagePartsSchema.parse` ; un échec lève une erreur (500, détail générique).
- e2e : réponses fr et en validées par le contrat, repli par ligne (sans ligne `en`, la ligne `fr`
  entière, parties comprises), `page_parts` invalide → 500, contraintes SQL de 0020.

### BF-22 OpenAPI et fixtures

- `document.ts` : schémas nommés `AiHighlightedText`, `AiEntry`, `AiOverviewTile`, `AiOverviewPage`.
- `cv.fixtures.ts` des contrats et fixtures du front `apps/web/app/data/fixtures/cv.{fr,en}.ts`
  (zone du lead-architecte, autorisation) : nouveaux champs ajoutés, valeurs actuelles inchangées ;
  le front FR reprend le contenu ci-dessous.
- Instantané `packages/contracts/src/openapi/__snapshots__/openapi.json` : régénéré, sous
  autorisation et `Justification-test: BF-22`.

### BF-23 Nettoyage (lot suivant, après le lot front)

`0021` : retrait de `title`, `in_product_label`, `in_product_items`, `daily_label`, `daily_text` et
de la table `ai_overview_skills` ; contrat : `AiOverview = { tile, page }`. Motifs : la v7 n'affiche
plus « dans le produit » sous cette forme (partie 07 la remplace, `product.items`), ni « au
quotidien » (son propos est dans le titre et les parties 01 à 04), ni les étiquettes de compétences
(Mastra est cité par `tools` et `product.note`). Retirer aussi `ai_overview_skills` de
`seeds-convergence.ts` (liaisons et contrôle des références supprimées).

## Contenu FR (seed, mot pour mot des planches)

Espaces insécables (U+00A0) des planches conservés : devant « : ; ? % » et dans « ». Apostrophe
typographique ’.

```json
{
  "tile": {
    "tags": ["méthode · outils", "orchestration multi-agents"],
    "hook": {
      "lead": "J’intègre l’IA dans les produits, ",
      "emphasis": "et je code avec une équipe d’agents.",
      "tail": ""
    },
    "text": "Ma méthode, mes garde-fous et un exemple concret : ce site, construit avec une équipe d’agents.",
    "button": "Explorer ma méthode IA"
  },
  "page": {
    "title": { "lead": "L’IA, ", "emphasis": "dans le produit", "tail": " et au quotidien" },
    "intro": "J’intègre l’IA dans des produits, et je développe au quotidien avec une équipe d’agents IA : je cadre, je délègue, je vérifie. L’IA accélère ; je décide, et je reste responsable de ce qui part en production.",
    "method": {
      "navLabel": "Ma méthode",
      "label": "ma méthode",
      "title": "Cinq étapes, et je garde la main",
      "steps": [
        { "title": "Cadrer", "text": "Le besoin, le public, les contraintes. Chaque décision est numérotée et datée." },
        { "title": "Spécifier", "text": "Maquettes validées, contrat d’API, critères vérifiables pour chaque lot." },
        { "title": "Déléguer", "text": "Un lot, un agent spécialisé, un dossier de travail isolé." },
        { "title": "Vérifier", "text": "Tests, contrôles automatiques, relecture par une autre IA, recette." },
        { "title": "Décider", "text": "Fusion quand tout est vert. Mise en production sur mon accord." }
      ],
      "note": "Une question nouvelle m’est posée avant d’être codée, pas après."
    },
    "team": {
      "navLabel": "Mon équipe d’agents",
      "label": "mon équipe d’agents",
      "title": "Quinze rôles, une session qui coordonne, et moi qui décide",
      "diagramLabel": "Schéma de mon organisation : je cadre, je tranche et je donne l’accord ; la session principale lance les lots et les agents, et gère les demandes de fusion ; quinze agents spécialisés conçoivent, développent, testent, relisent et corrigent ; avant chaque fusion, des contrôles automatiques, une relecture par une autre IA et une recette ; la mise en production attend mon accord.",
      "lead": { "title": "moi", "text": "je cadre, je tranche, je donne l’accord" },
      "coordinator": {
        "title": "session principale",
        "text": "lance les lots et les agents, gère les demandes de fusion"
      },
      "agents": {
        "title": "15 agents spécialisés",
        "families": [
          { "name": "concevoir et piloter", "roles": ["architecte", "chef de projet"] },
          {
            "name": "développer",
            "roles": ["base de données", "contrats d’API", "API", "interface", "exploitation"]
          },
          { "name": "tester", "roles": ["tests", "tests de l’interface"] },
          {
            "name": "relire",
            "roles": ["code", "sécurité", "accessibilité", "chaque demande de fusion"]
          },
          { "name": "trier et corriger", "roles": ["tri des constats", "correcteur"] }
        ]
      },
      "checks": {
        "title": "avant chaque fusion",
        "items": [
          "tests et contrôles automatiques",
          "relecture par une autre IA",
          "recette sur les critères"
        ],
        "conclusion": {
          "lead": "Puis la fusion. La mise en production attend ",
          "emphasis": "mon accord",
          "tail": "."
        }
      },
      "principles": [
        {
          "title": "Chaque rôle est un fichier versionné :",
          "text": "sa mission, ce qu’il a le droit d’écrire, son modèle."
        },
        {
          "title": "Le modèle monte avec le jugement demandé :",
          "text": "rapide pour développer et tester, plus puissant pour l’architecture et les revues."
        },
        {
          "title": "Chaque agent travaille dans un onglet que je vois :",
          "text": "je peux le lire, lui écrire ou reprendre la main."
        },
        {
          "title": "Les revues sont indépendantes :",
          "text": "code, sécurité, accessibilité. Chaque défaut est reproduit avant d’être signalé."
        }
      ]
    },
    "guardrails": {
      "navLabel": "Garde-fous",
      "label": "garde-fous",
      "title": "Ce que l’IA ne fait pas sans moi",
      "items": [
        {
          "title": "Mettre en production",
          "text": "Seulement après mon accord explicite. Aucun agent ne déploie."
        },
        {
          "title": "Publier du code",
          "text": "Seule la session que je pilote pousse vers GitHub. Les agents, jamais."
        },
        {
          "title": "Arranger les tests",
          "text": "Un agent ne modifie pas un test existant pour le faire passer. Des contrôles automatiques le bloquent."
        },
        {
          "title": "Deviner",
          "text": "Devant une consigne impossible ou un test qui semble faux, l’agent s’arrête et le signale. C’est une issue normale."
        },
        {
          "title": "Ouvrir une faille de sécurité",
          "text": "Aucune clé d’API, aucun mot de passe, aucune donnée personnelle dans le code. Une revue de sécurité indépendante traque les secrets et les failles."
        },
        {
          "title": "Gaspiller des tokens",
          "text": "J’optimise la consommation de tokens, les unités de texte que l’IA facture : chaque rôle a le modèle adapté à sa tâche, et je suis l’usage avant chaque lancement."
        }
      ],
      "note": "Le compte rendu d’un agent est une déclaration, pas une preuve : ce qui compte, ce sont les tests et le code."
    },
    "tools": {
      "navLabel": "Outils",
      "label": "outils",
      "title": "Ce que j’utilise, et pour quoi",
      "groups": [
        {
          "name": "cadrer et concevoir",
          "tools": [{ "title": "Claude, en projets", "text": "cadrage, maquettes, audits, briefs" }]
        },
        {
          "name": "développer",
          "tools": [
            { "title": "Claude Code", "text": "la session qui coordonne et les agents par rôle" },
            { "title": "OpenCode", "text": "les petites tâches bien bornées" },
            { "title": "herdr", "text": "un onglet visible par agent" },
            { "title": "Git worktrees", "text": "un dossier isolé par lot" }
          ]
        },
        {
          "name": "contrôler",
          "tools": [
            {
              "title": "GitHub Actions",
              "text": "tests et revue automatique à chaque demande de fusion"
            },
            { "title": "Vitest, Playwright, axe", "text": "tests, parcours, accessibilité" },
            {
              "title": "Stryker",
              "text": "test par mutation : le code est abîmé exprès pour vérifier que les tests le voient"
            }
          ]
        },
        {
          "name": "suivre",
          "tools": [
            { "title": "Trello", "text": "une carte par tâche : constat, attendu, critères" },
            { "title": "GitHub", "text": "une demande de fusion par lot" }
          ]
        },
        {
          "name": "modèles",
          "tools": [
            { "title": "Claude Sonnet", "text": "développer et tester" },
            { "title": "Claude Opus et Fable", "text": "architecture, revues, coordination" },
            {
              "title": "Modèles open source",
              "text": "Mistral, DeepSeek ou un modèle local pour les tâches simples, sans dépendre d’un seul fournisseur"
            }
          ]
        },
        {
          "name": "dans le produit",
          "tools": [
            { "title": "Mastra", "text": "des agents en TypeScript" },
            { "title": "OCR", "text": "la lecture automatique de documents" }
          ]
        }
      ]
    },
    "example": {
      "navLabel": "Exemple : ce site",
      "label": "exemple concret",
      "title": "Ce site, construit avec cette méthode",
      "figures": [
        {
          "value": "13",
          "text": "jours, du premier commit au 30 nov. 2026 ; version 3.0.0 publiée le 8e jour"
        },
        { "value": "941", "text": "commits, presque tous co-signés par l’agent qui les a écrits" },
        {
          "value": "43",
          "text": "demandes de fusion, chacune testée et relue avant d’être acceptée"
        },
        {
          "value": "100 %",
          "text": "de couverture de tests exigée, sur l’API comme sur l’interface"
        }
      ],
      "highlights": [
        {
          "title": "51 décisions",
          "text": "numérotées et datées pour l’interface : on sait pourquoi chaque choix a été fait."
        },
        {
          "title": "Accessibilité :",
          "text": "chaque page est contrôlée automatiquement à 7 largeurs d’écran, en thème clair et sombre, en contraste renforcé, en français et en anglais."
        }
      ],
      "source": {
        "note": "relevé du 30 nov. 2026 sur le dépôt public",
        "linkLabel": "voir le dépôt sur GitHub",
        "url": "https://github.com/julien-Lachaux/personnalWebsite_V3"
      }
    },
    "level": {
      "navLabel": "Où j’en suis",
      "label": "où j’en suis",
      "title": "Mon niveau aujourd’hui, et la suite",
      "scaleLabel": "Cinq niveaux d’usage de l’IA en développement",
      "levels": [
        { "title": "Poser des questions", "text": "L’IA répond, je trie ce qui m’aide." },
        { "title": "Coder avec un assistant", "text": "L’IA complète mon code dans l’éditeur." },
        {
          "title": "Confier une tâche à un agent",
          "text": "Un agent réalise la tâche entière, je relis."
        },
        {
          "title": "Diriger une équipe d’agents",
          "text": "Plusieurs agents spécialisés en parallèle, avec des règles, des contrôles et des revues."
        },
        {
          "title": "Faire tourner une chaîne en continu",
          "text": "Des agents au travail aussi sans moi devant l’écran, avec un coût et une qualité mesurés."
        }
      ],
      "currentLevel": 4,
      "currentLabel": "j’en suis là",
      "nextLabel": "la suite",
      "nextTitle": "ce que je mets en place ensuite",
      "nextSteps": [
        {
          "title": "Optimiser la boucle de rétroaction :",
          "text": "chaque lot m’apprend ce qui a marché ou coincé, et j’en tire une règle pour le suivant."
        },
        {
          "title": "Reprendre régulièrement les consignes :",
          "text": "je réécris les prompts de Claude et des agents à partir de ce que j’observe."
        },
        {
          "title": "Améliorer la chaîne en continu :",
          "text": "chaque amélioration de ma « factory » d’agents lui permet de travailler avec plus d’autonomie."
        }
      ],
      "note": "échelle personnelle, pour situer ma pratique : ce n’est pas une norme"
    },
    "product": {
      "navLabel": "Dans le produit",
      "label": "dans le produit",
      "title": "Ce que j’ai développé chez Nopillo",
      "items": [
        {
          "meta": "Nopillo · 2026",
          "title": "Lecture automatique des tickets et factures",
          "text": "Un système d’OCR (reconnaissance de texte) pour les tickets de caisse et les factures."
        },
        {
          "meta": "Nopillo · 2026",
          "title": "Déclarations fiscales pré-remplies",
          "text": "Le remplissage automatique des déclarations fiscales."
        },
        {
          "meta": "Nopillo · 2026",
          "title": "Agent de recommandation fiscale",
          "text": "Participation au cadrage et aux premiers développements d’une IA agentique : elle enchaîne elle-même plusieurs étapes pour proposer une recommandation."
        }
      ],
      "note": "De janvier à mai 2026. Dans la stack : TypeScript et Mastra, un outil pour construire des agents."
    },
    "closingQuestion": "Un projet où l’IA peut aider, sans perdre la main ?"
  }
}
```

Correspondance avec les colonnes : `tile.tags` → `tile_tags`, `tile.hook.*` → `tile_hook_*`,
`tile.text` → `tile_text`, `tile.button` → `tile_button`, `page.title.*` → `page_title_*`,
`page.intro` → `page_intro`, `page.closingQuestion` → `page_closing_question`, les sept parties
→ `page_parts`. La phrase `[À COMPLÉTER …]` de la partie 07 n'est pas seedée (décision 3).

## Ce qui reste au front (libellés i18n)

Numéros « 01 » à « 07 », nom du sommaire « Sommaire de la page IA », bouton « Lancer l'entretien » et
son `mailto:`, flèche du bouton, noms de fichiers (`statut.md`, `ia.md`), « disponible · », « ce que
je recherche », « format », « lieu », « en ce moment », titre d'onglet « Statut », séparateurs « · ».

## Tests existants rendus obsolètes (autorisation « tests », `Justification-test: BF-n`)

Liste à confirmer à la compilation et à l'exécution ; un test non listé qui échoue remonte à
l'orchestrateur.

- BF-18 (nouveau champ requis, textes alignés) : `packages/contracts/src/profile/profile.spec.ts`,
  `profile.fields.spec.ts`, `profile.cv-path.spec.ts` ; `apps/api/src/infrastructure/http/controllers.spec.ts`,
  `application/profile/get-profile.use-case.spec.ts`, `get-profile.front-fields.spec.ts`,
  `infrastructure/db/profile/drizzle-profile.repository.spec.ts`, `application/cv/get-cv.use-case.spec.ts`
  (littéraux `Profile` complets) ; `apps/api/test/profile-front.e2e-spec.ts` (« Immédiate »,
  « Immediate ») et `apps/api/test/db/front-profile.e2e-spec.ts` (« Immédiate »).
- BF-19 à BF-21 (nouvelles clés requises, colonnes `not null`) :
  `packages/contracts/src/ai-overview/ai-overview.spec.ts`, `ai-overview.cv.spec.ts`,
  `openapi/document.spec.ts` et son instantané ; `apps/api/src/application/ai-overview/ai-overview.use-cases.spec.ts`,
  `infrastructure/db/ai-overview/drizzle-ai-overview.repository.spec.ts`,
  `infrastructure/http/ai-overview/ai-overview.controller.spec.ts`, `application/cv/get-cv.use-case.spec.ts` ;
  `apps/api/test/ai-overview.e2e-spec.ts`, `apps/api/test/db/front-ai-overview.e2e-spec.ts`
  (insertions avec les seules anciennes colonnes).
- BF-23 : les mêmes fichiers IA, plus ceux du front qui lisent encore les anciens champs s'il en
  reste après le lot front, et les tests de convergence des seeds qui citent `ai_overview_skills`.

## Hors périmètre

Pas de route dédiée à la page IA (elle s'ouvre en agrandissant le bloc, SPEC § 6.2), pas de mise à
jour automatique des chiffres, aucun changement sur les autres ressources. Aucune donnée de contact.

## Questions

À Julien, qui tranche ; une réponse technique se note dans le compte rendu du lot avec le numéro BF.

Point ouvert, hors des décisions du 10 déc. : dans le bloc agrandi du Statut, la planche met la
précision « (3 jours par semaine) » de `seekingFormat` en `--muted`. Aucun champ ne la sépare
aujourd'hui ; ce brief n'en ajoute pas (texte servi entier, sans mise en relief) tant que Julien n'a
pas choisi entre un champ `seekingFormatDetail` et un rendu uniforme.
