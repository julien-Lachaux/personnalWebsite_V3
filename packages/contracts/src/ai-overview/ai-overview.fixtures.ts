// Contenu FR de la tuile et de la page IA (BF-19), recopié mot pour mot du brief back-007
// (section « Contenu FR »), espaces insécables compris. Partagé par le paquet pour le front et les
// tests de l'API ; validé par AiOverviewTileSchema et AiOverviewPageSchema (ai-overview.fixtures.spec.ts).
import { type AiOverviewPage } from './ai-overview.page.js';
import { type AiOverviewTile } from './ai-overview.tile.js';

export const aiOverviewTileFrExample: AiOverviewTile = {
  tags: ['méthode · outils', 'orchestration multi-agents'],
  hook: {
    lead: 'J’intègre l’IA dans les produits, ',
    emphasis: 'et je code avec une équipe d’agents.',
    tail: '',
  },
  text: 'Ma méthode, mes garde-fous et un exemple concret : ce site, construit avec une équipe d’agents.',
  button: 'Explorer ma méthode IA',
};

export const aiOverviewPageFrExample: AiOverviewPage = {
  title: {
    lead: 'L’IA, ',
    emphasis: 'dans le produit',
    tail: ' et au quotidien',
  },
  intro:
    'J’intègre l’IA dans des produits, et je développe au quotidien avec une équipe d’agents IA : je cadre, je délègue, je vérifie. L’IA accélère ; je décide, et je reste responsable de ce qui part en production.',
  method: {
    navLabel: 'Ma méthode',
    label: 'ma méthode',
    title: 'Cinq étapes, et je garde la main',
    steps: [
      {
        title: 'Cadrer',
        text: 'Le besoin, le public, les contraintes. Chaque décision est numérotée et datée.',
      },
      {
        title: 'Spécifier',
        text: 'Maquettes validées, contrat d’API, critères vérifiables pour chaque lot.',
      },
      {
        title: 'Déléguer',
        text: 'Un lot, un agent spécialisé, un dossier de travail isolé.',
      },
      {
        title: 'Vérifier',
        text: 'Tests, contrôles automatiques, relecture par une autre IA, recette.',
      },
      {
        title: 'Décider',
        text: 'Fusion quand tout est vert. Mise en production sur mon accord.',
      },
    ],
    note: 'Une question nouvelle m’est posée avant d’être codée, pas après.',
  },
  team: {
    navLabel: 'Mon équipe d’agents',
    label: 'mon équipe d’agents',
    title: 'Quinze rôles, une session qui coordonne, et moi qui décide',
    diagramLabel:
      'Schéma de mon organisation : je cadre, je tranche et je donne l’accord ; la session principale lance les lots et les agents, et gère les demandes de fusion ; quinze agents spécialisés conçoivent, développent, testent, relisent et corrigent ; avant chaque fusion, des contrôles automatiques, une relecture par une autre IA et une recette ; la mise en production attend mon accord.',
    lead: {
      title: 'moi',
      text: 'je cadre, je tranche, je donne l’accord',
    },
    coordinator: {
      title: 'session principale',
      text: 'lance les lots et les agents, gère les demandes de fusion',
    },
    agents: {
      title: '15 agents spécialisés',
      families: [
        {
          name: 'concevoir et piloter',
          roles: ['architecte', 'chef de projet'],
        },
        {
          name: 'développer',
          roles: ['base de données', 'contrats d’API', 'API', 'interface', 'exploitation'],
        },
        {
          name: 'tester',
          roles: ['tests', 'tests de l’interface'],
        },
        {
          name: 'relire',
          roles: ['code', 'sécurité', 'accessibilité', 'chaque demande de fusion'],
        },
        {
          name: 'trier et corriger',
          roles: ['tri des constats', 'correcteur'],
        },
      ],
    },
    checks: {
      title: 'avant chaque fusion',
      items: [
        'tests et contrôles automatiques',
        'relecture par une autre IA',
        'recette sur les critères',
      ],
      conclusion: {
        lead: 'Puis la fusion. La mise en production attend ',
        emphasis: 'mon accord',
        tail: '.',
      },
    },
    principles: [
      {
        title: 'Chaque rôle est un fichier versionné :',
        text: 'sa mission, ce qu’il a le droit d’écrire, son modèle.',
      },
      {
        title: 'Le modèle monte avec le jugement demandé :',
        text: 'rapide pour développer et tester, plus puissant pour l’architecture et les revues.',
      },
      {
        title: 'Chaque agent travaille dans un onglet que je vois :',
        text: 'je peux le lire, lui écrire ou reprendre la main.',
      },
      {
        title: 'Les revues sont indépendantes :',
        text: 'code, sécurité, accessibilité. Chaque défaut est reproduit avant d’être signalé.',
      },
    ],
  },
  guardrails: {
    navLabel: 'Garde-fous',
    label: 'garde-fous',
    title: 'Ce que l’IA ne fait pas sans moi',
    items: [
      {
        title: 'Mettre en production',
        text: 'Seulement après mon accord explicite. Aucun agent ne déploie.',
      },
      {
        title: 'Publier du code',
        text: 'Seule la session que je pilote pousse vers GitHub. Les agents, jamais.',
      },
      {
        title: 'Arranger les tests',
        text: 'Un agent ne modifie pas un test existant pour le faire passer. Des contrôles automatiques le bloquent.',
      },
      {
        title: 'Deviner',
        text: 'Devant une consigne impossible ou un test qui semble faux, l’agent s’arrête et le signale. C’est une issue normale.',
      },
      {
        title: 'Ouvrir une faille de sécurité',
        text: 'Aucune clé d’API, aucun mot de passe, aucune donnée personnelle dans le code. Une revue de sécurité indépendante traque les secrets et les failles.',
      },
      {
        title: 'Gaspiller des tokens',
        text: 'J’optimise la consommation de tokens, les unités de texte que l’IA facture : chaque rôle a le modèle adapté à sa tâche, et je suis l’usage avant chaque lancement.',
      },
    ],
    note: 'Le compte rendu d’un agent est une déclaration, pas une preuve : ce qui compte, ce sont les tests et le code.',
  },
  tools: {
    navLabel: 'Outils',
    label: 'outils',
    title: 'Ce que j’utilise, et pour quoi',
    groups: [
      {
        name: 'cadrer et concevoir',
        tools: [
          {
            title: 'Claude, en projets',
            text: 'cadrage, maquettes, audits, briefs',
          },
        ],
      },
      {
        name: 'développer',
        tools: [
          {
            title: 'Claude Code',
            text: 'la session qui coordonne et les agents par rôle',
          },
          {
            title: 'OpenCode',
            text: 'les petites tâches bien bornées',
          },
          {
            title: 'herdr',
            text: 'un onglet visible par agent',
          },
          {
            title: 'Git worktrees',
            text: 'un dossier isolé par lot',
          },
        ],
      },
      {
        name: 'contrôler',
        tools: [
          {
            title: 'GitHub Actions',
            text: 'tests et revue automatique à chaque demande de fusion',
          },
          {
            title: 'Vitest, Playwright, axe',
            text: 'tests, parcours, accessibilité',
          },
          {
            title: 'Stryker',
            text: 'test par mutation : le code est abîmé exprès pour vérifier que les tests le voient',
          },
        ],
      },
      {
        name: 'suivre',
        tools: [
          {
            title: 'Trello',
            text: 'une carte par tâche : constat, attendu, critères',
          },
          {
            title: 'GitHub',
            text: 'une demande de fusion par lot',
          },
        ],
      },
      {
        name: 'modèles',
        tools: [
          {
            title: 'Claude Sonnet',
            text: 'développer et tester',
          },
          {
            title: 'Claude Opus et Fable',
            text: 'architecture, revues, coordination',
          },
          {
            title: 'Modèles open source',
            text: 'Mistral, DeepSeek ou un modèle local pour les tâches simples, sans dépendre d’un seul fournisseur',
          },
        ],
      },
      {
        name: 'dans le produit',
        tools: [
          {
            title: 'Mastra',
            text: 'des agents en TypeScript',
          },
          {
            title: 'OCR',
            text: 'la lecture automatique de documents',
          },
        ],
      },
    ],
  },
  example: {
    navLabel: 'Exemple : ce site',
    label: 'exemple concret',
    title: 'Ce site, construit avec cette méthode',
    figures: [
      {
        value: '13',
        text: 'jours, du premier commit au 30 nov. 2026 ; version 3.0.0 publiée le 8e jour',
      },
      {
        value: '941',
        text: 'commits, presque tous co-signés par l’agent qui les a écrits',
      },
      {
        value: '43',
        text: 'demandes de fusion, chacune testée et relue avant d’être acceptée',
      },
      {
        value: '100 %',
        text: 'de couverture de tests exigée, sur l’API comme sur l’interface',
      },
    ],
    highlights: [
      {
        title: '51 décisions',
        text: 'numérotées et datées pour l’interface : on sait pourquoi chaque choix a été fait.',
      },
      {
        title: 'Accessibilité :',
        text: 'chaque page est contrôlée automatiquement à 7 largeurs d’écran, en thème clair et sombre, en contraste renforcé, en français et en anglais.',
      },
    ],
    source: {
      note: 'relevé du 30 nov. 2026 sur le dépôt public',
      linkLabel: 'voir le dépôt sur GitHub',
      url: 'https://github.com/julien-Lachaux/personnalWebsite_V3',
    },
  },
  level: {
    navLabel: 'Où j’en suis',
    label: 'où j’en suis',
    title: 'Mon niveau aujourd’hui, et la suite',
    scaleLabel: 'Cinq niveaux d’usage de l’IA en développement',
    levels: [
      {
        title: 'Poser des questions',
        text: 'L’IA répond, je trie ce qui m’aide.',
      },
      {
        title: 'Coder avec un assistant',
        text: 'L’IA complète mon code dans l’éditeur.',
      },
      {
        title: 'Confier une tâche à un agent',
        text: 'Un agent réalise la tâche entière, je relis.',
      },
      {
        title: 'Diriger une équipe d’agents',
        text: 'Plusieurs agents spécialisés en parallèle, avec des règles, des contrôles et des revues.',
      },
      {
        title: 'Faire tourner une chaîne en continu',
        text: 'Des agents au travail aussi sans moi devant l’écran, avec un coût et une qualité mesurés.',
      },
    ],
    currentLevel: 4,
    currentLabel: 'j’en suis là',
    nextLabel: 'la suite',
    nextTitle: 'ce que je mets en place ensuite',
    nextSteps: [
      {
        title: 'Optimiser la boucle de rétroaction :',
        text: 'chaque lot m’apprend ce qui a marché ou coincé, et j’en tire une règle pour le suivant.',
      },
      {
        title: 'Reprendre régulièrement les consignes :',
        text: 'je réécris les prompts de Claude et des agents à partir de ce que j’observe.',
      },
      {
        title: 'Améliorer la chaîne en continu :',
        text: 'chaque amélioration de ma « factory » d’agents lui permet de travailler avec plus d’autonomie.',
      },
    ],
    note: 'échelle personnelle, pour situer ma pratique : ce n’est pas une norme',
  },
  product: {
    navLabel: 'Dans le produit',
    label: 'dans le produit',
    title: 'Ce que j’ai développé chez Nopillo',
    items: [
      {
        meta: 'Nopillo · 2026',
        title: 'Lecture automatique des tickets et factures',
        text: 'Un système d’OCR (reconnaissance de texte) pour les tickets de caisse et les factures.',
      },
      {
        meta: 'Nopillo · 2026',
        title: 'Déclarations fiscales pré-remplies',
        text: 'Le remplissage automatique des déclarations fiscales.',
      },
      {
        meta: 'Nopillo · 2026',
        title: 'Agent de recommandation fiscale',
        text: 'Participation au cadrage et aux premiers développements d’une IA agentique : elle enchaîne elle-même plusieurs étapes pour proposer une recommandation.',
      },
    ],
    note: 'De janvier à mai 2026. Dans la stack : TypeScript et Mastra, un outil pour construire des agents.',
  },
  closingQuestion: 'Un projet où l’IA peut aider, sans perdre la main ?',
};
