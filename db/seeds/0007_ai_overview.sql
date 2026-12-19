-- Section « IA » : une seule ligne (id = 1), traduite par locale : la tuile en colonnes, la page
-- entière dans `page` (jsonb, forme de `AiOverviewPageSchema`, clés camelCase, texte brut ; en
-- français, espaces insécables devant la ponctuation double et dans les guillemets).
-- Aucune donnée de contact.

insert into ai_overview (id)
values (1)
on conflict (id) do update set id = excluded.id;

insert into ai_overview_translations (
  ai_overview_id,
  locale,
  tile_tags,
  tile_hook_lead,
  tile_hook_emphasis,
  tile_hook_tail,
  tile_text,
  tile_button,
  page
)
values (
  1,
  'fr',
  array[
    'méthode · outils',
    'orchestration multi-agents'
  ],
  'J’intègre l’IA dans les produits, ',
  'et je code avec une équipe d’agents.',
  '',
  'Ma méthode, mes deux boucles et ce que je construis avec une équipe d’agents.',
  'Explorer ma méthode IA',
  $json${
  "title": {
    "lead": "L’IA, ",
    "emphasis": "dans le produit",
    "tail": " et au quotidien"
  },
  "intro": "Je dirige une équipe d’agents IA : je cadre, ils développent en parallèle, je vérifie et je décide. J’intègre aussi l’IA dans les produits.",
  "level": {
    "label": "où j’en suis",
    "title": "Je dirige une équipe d’agents",
    "scaleLabel": "Cinq niveaux d’usage de l’IA en développement",
    "levels": [
      "Poser des questions à une IA",
      "Coder avec un assistant",
      "Confier une tâche entière à un agent",
      "Diriger une équipe d’agents en parallèle",
      "Faire tourner une chaîne d’agents en continu"
    ],
    "currentLevel": 4,
    "currentLabel": "j’en suis là",
    "nextLabel": "la suite",
    "note": "La suite, je la construis : c’est l’objet de Spillway."
  },
  "method": {
    "label": "ma méthode",
    "title": "Quatre étapes, et je garde la main",
    "steps": [
      {
        "title": "Cadrer",
        "text": "Le besoin, les contraintes, les critères de fin. Chaque décision structurante est écrite."
      },
      {
        "title": "Déléguer",
        "text": "Une tâche fermée par agent, chacun dans son espace isolé. Tout ce qui est indépendant part en parallèle."
      },
      {
        "title": "Vérifier",
        "text": "Tests, contrôles automatiques, relecture par une autre IA. Le compte rendu d’un agent est une proposition, pas une preuve."
      },
      {
        "title": "Décider",
        "text": "Je tranche les questions nouvelles et je donne l’accord de mise en production."
      }
    ]
  },
  "loops": {
    "label": "deux boucles",
    "title": "Ce qui tourne en continu",
    "development": {
      "title": "La boucle de développement",
      "frequency": "à chaque tâche",
      "stages": ["brief + tests", "code", "tests"],
      "repeatLabel": "on recommence",
      "text": "Le brief et les tests d’abord. L’agent écrit le code, les tests tournent, il corrige, jusqu’à ce que tout passe."
    },
    "improvement": {
      "title": "La boucle d’amélioration",
      "frequency": "chaque semaine",
      "items": [
        "Je teste les nouveaux modèles en conditions réelles : points forts, points faibles.",
        "Aucun modèle attitré : je refais la matrice « quel modèle pour quel type de tâche », pour le meilleur rapport entre coût et qualité.",
        "Je réécris les consignes des agents à partir de ce que j’observe.",
        "Je réduis les outils branchés aux agents (skills, MCP) : peu, mais pertinents."
      ]
    }
  },
  "team": {
    "label": "mon équipe d’agents",
    "title": "Un agent qui coordonne, des agents qui exécutent, et moi qui décide",
    "diagramLabel": "Schéma de mon organisation : je cadre et je tranche ; un agent principal découpe, lance, relit et intègre ; des agents spécialisés développent, testent et relisent en parallèle, chacun avec le modèle adapté à sa tâche.",
    "lead": { "title": "moi", "text": "je cadre, je tranche" },
    "coordinator": { "title": "agent principal", "text": "découpe, lance, relit, intègre" },
    "agents": {
      "title": "agents spécialisés",
      "text": "en parallèle, chacun avec le modèle adapté à sa tâche",
      "tags": ["développer", "tester", "relire"]
    },
    "principles": [
      { "title": "Les rôles changent selon le projet.", "text": "" },
      {
        "title": "Le modèle suit la difficulté :",
        "text": "rapide pour les tâches simples, plus puissant pour l’architecture et les relectures."
      },
      {
        "title": "Chaque agent travaille dans un onglet que je vois :",
        "text": "je peux le lire, lui écrire ou reprendre la main."
      }
    ]
  },
  "examples": {
    "label": "exemples",
    "title": "Construits avec cette méthode",
    "items": [
      { "title": "Ce site", "text": "Conçu, développé et testé par une équipe d’agents." },
      { "title": "Jarvis", "text": "Un assistant vocal, dans un langage que j’apprends." },
      { "title": "Spillway", "text": "L’usine à agents elle-même." }
    ],
    "projectsLinkLabel": "Voir tous les projets"
  },
  "product": {
    "label": "dans le produit",
    "title": "Chez Nopillo, en 2026",
    "items": [
      { "title": "Lecture automatique de documents", "text": "Tickets de caisse et factures." },
      {
        "title": "Déclarations fiscales pré-remplies",
        "text": "Le remplissage automatique des déclarations."
      },
      { "title": "Agent de recommandation fiscale", "text": "Cadrage et premiers développements." }
    ]
  },
  "closingQuestion": "Un projet où l’IA peut aider, sans perdre la main ?"
}$json$::jsonb
)
on conflict (ai_overview_id, locale) do update set
  tile_tags = excluded.tile_tags,
  tile_hook_lead = excluded.tile_hook_lead,
  tile_hook_emphasis = excluded.tile_hook_emphasis,
  tile_hook_tail = excluded.tile_hook_tail,
  tile_text = excluded.tile_text,
  tile_button = excluded.tile_button,
  page = excluded.page;

insert into ai_overview_translations (
  ai_overview_id,
  locale,
  tile_tags,
  tile_hook_lead,
  tile_hook_emphasis,
  tile_hook_tail,
  tile_text,
  tile_button,
  page
)
values (
  1,
  'en',
  array[
    -- EN : à relire
    'method · tools',
    -- EN : à relire
    'multi-agent orchestration'
  ],
  -- EN : à relire
  'I build AI into products, ',
  -- EN : à relire
  'and I code with a team of agents.',
  '',
  -- EN : à relire
  'My method, my two loops and what I build with a team of agents.',
  -- EN : à relire
  'Explore my AI method',
  -- EN : à relire (chaque chaîne du littéral page ci-dessous)
  $json${
  "title": {
    "lead": "AI, ",
    "emphasis": "in the product",
    "tail": " and in my daily work"
  },
  "intro": "I lead a team of AI agents: I scope, they develop in parallel, I check and I decide. I also build AI into products.",
  "level": {
    "label": "where I stand",
    "title": "I lead a team of agents",
    "scaleLabel": "Five levels of AI use in development",
    "levels": [
      "Asking an AI questions",
      "Coding with an assistant",
      "Handing a whole task to an agent",
      "Leading a team of agents in parallel",
      "Running a chain of agents continuously"
    ],
    "currentLevel": 4,
    "currentLabel": "I’m here",
    "nextLabel": "next",
    "note": "I’m building what comes next: that is what Spillway is for."
  },
  "method": {
    "label": "my method",
    "title": "Four steps, and I stay in control",
    "steps": [
      {
        "title": "Scope",
        "text": "The need, the constraints, the completion criteria. Every structuring decision is written down."
      },
      {
        "title": "Delegate",
        "text": "One closed task per agent, each in its own isolated space. Everything independent runs in parallel."
      },
      {
        "title": "Verify",
        "text": "Tests, automated checks, review by another AI. An agent’s report is a proposal, not proof."
      },
      {
        "title": "Decide",
        "text": "I settle new questions and give the go-ahead for production."
      }
    ]
  },
  "loops": {
    "label": "two loops",
    "title": "What runs continuously",
    "development": {
      "title": "The development loop",
      "frequency": "on every task",
      "stages": ["brief + tests", "code", "tests"],
      "repeatLabel": "repeat",
      "text": "The brief and the tests come first. The agent writes the code, the tests run, it fixes, until everything passes."
    },
    "improvement": {
      "title": "The improvement loop",
      "frequency": "every week",
      "items": [
        "I test new models in real conditions: strengths and weaknesses.",
        "No model is set in stone: I redo the “which model for which type of task” matrix, for the best balance between cost and quality.",
        "I rewrite the agents’ instructions based on what I observe.",
        "I trim the tools plugged into the agents (skills, MCP): few, but relevant."
      ]
    }
  },
  "team": {
    "label": "my team of agents",
    "title": "One agent that coordinates, agents that execute, and me deciding",
    "diagramLabel": "Diagram of my organisation: I scope and I decide; a lead agent splits, launches, reviews and integrates; specialised agents develop, test and review in parallel, each with the model suited to its task.",
    "lead": { "title": "me", "text": "I scope, I decide" },
    "coordinator": { "title": "lead agent", "text": "splits, launches, reviews, integrates" },
    "agents": {
      "title": "specialised agents",
      "text": "in parallel, each with the model suited to its task",
      "tags": ["develop", "test", "review"]
    },
    "principles": [
      { "title": "Roles change from one project to the next.", "text": "" },
      {
        "title": "The model follows the difficulty:",
        "text": "fast for simple tasks, more powerful for architecture and reviews."
      },
      {
        "title": "Each agent works in a tab I can see:",
        "text": "I can read it, write to it or take over."
      }
    ]
  },
  "examples": {
    "label": "examples",
    "title": "Built with this method",
    "items": [
      { "title": "This site", "text": "Designed, developed and tested by a team of agents." },
      { "title": "Jarvis", "text": "A voice assistant, in a language I’m learning." },
      { "title": "Spillway", "text": "The agent factory itself." }
    ],
    "projectsLinkLabel": "See all projects"
  },
  "product": {
    "label": "in the product",
    "title": "At Nopillo, in 2026",
    "items": [
      { "title": "Automated document reading", "text": "Receipts and invoices." },
      { "title": "Pre-filled tax returns", "text": "Automatic filling of tax returns." },
      { "title": "Tax recommendation agent", "text": "Scoping and first developments." }
    ]
  },
  "closingQuestion": "A project where AI can help, without losing control?"
}$json$::jsonb
)
on conflict (ai_overview_id, locale) do update set
  tile_tags = excluded.tile_tags,
  tile_hook_lead = excluded.tile_hook_lead,
  tile_hook_emphasis = excluded.tile_hook_emphasis,
  tile_hook_tail = excluded.tile_hook_tail,
  tile_text = excluded.tile_text,
  tile_button = excluded.tile_button,
  page = excluded.page;
