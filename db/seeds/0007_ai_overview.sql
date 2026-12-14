-- Section « IA » : une seule ligne (id = 1), traduite par locale.
-- BF-5 (brief back-001) : champs du handoff v6 (title, in_product_*, daily_*) et étiquettes mastra et
-- agentic-development, gardés jusqu'au nettoyage BF-23.
-- BF-20 (brief back-007) : tuile et page du handoff v7 ; textes FR mot pour mot des planches (espaces
-- insécables conservés), `page_parts` a la forme de `AiOverviewPagePartsSchema` (clés camelCase,
-- texte brut). Le résultat Nopillo de la partie 07 n'est pas seedé (décision de Julien du 10 déc. 2026).
-- BF-31 (lot 121) : `page_v8` porte la page IA v8, forme de `AiOverviewPageV8Schema`, textes des
-- planches v8 (en français, espaces insécables devant la ponctuation double et dans les guillemets).
-- Aucune donnée de contact.

insert into ai_overview (id)
values (1)
on conflict (id) do update set id = excluded.id;

insert into ai_overview_translations (
  ai_overview_id,
  locale,
  title,
  in_product_label,
  in_product_items,
  daily_label,
  daily_text,
  tile_tags,
  tile_hook_lead,
  tile_hook_emphasis,
  tile_hook_tail,
  tile_text,
  tile_button,
  page_title_lead,
  page_title_emphasis,
  page_title_tail,
  page_intro,
  page_closing_question,
  page_parts,
  page_v8
)
values (
  1,
  'fr',
  'L’IA, dans le produit et au quotidien',
  'dans le produit · Nopillo, 2026',
  array[
    'OCR pour les tickets de caisse et les factures',
    'Remplissage automatique des déclarations fiscales',
    'Cadrage et premiers développements d’une IA agentique de recommandation fiscale'
  ],
  'au quotidien',
  'Usage quotidien de l’IA dans ma pratique de développement, développement agentique avec Mastra, veille technique active.',
  array[
    'méthode · outils',
    'orchestration multi-agents'
  ],
  'J’intègre l’IA dans les produits, ',
  'et je code avec une équipe d’agents.',
  '',
  'Ma méthode, mes deux boucles et ce que je construis avec une équipe d’agents.',
  'Explorer ma méthode IA',
  'L’IA, ',
  'dans le produit',
  ' et au quotidien',
  'J’intègre l’IA dans des produits, et je développe au quotidien avec une équipe d’agents IA : je cadre, je délègue, je vérifie. L’IA accélère ; je décide, et je reste responsable de ce qui part en production.',
  'Un projet où l’IA peut aider, sans perdre la main ?',
  $json${
  "method": {
    "navLabel": "Ma méthode",
    "label": "ma méthode",
    "title": "Cinq étapes, et je garde la main",
    "steps": [
      {
        "title": "Cadrer",
        "text": "Le besoin, le public, les contraintes. Chaque décision est numérotée et datée."
      },
      {
        "title": "Spécifier",
        "text": "Maquettes validées, contrat d’API, critères vérifiables pour chaque lot."
      },
      {
        "title": "Déléguer",
        "text": "Un lot, un agent spécialisé, un dossier de travail isolé."
      },
      {
        "title": "Vérifier",
        "text": "Tests, contrôles automatiques, relecture par une autre IA, recette."
      },
      {
        "title": "Décider",
        "text": "Fusion quand tout est vert. Mise en production sur mon accord."
      }
    ],
    "note": "Une question nouvelle m’est posée avant d’être codée, pas après."
  },
  "team": {
    "navLabel": "Mon équipe d’agents",
    "label": "mon équipe d’agents",
    "title": "Quinze rôles, une session qui coordonne, et moi qui décide",
    "diagramLabel": "Schéma de mon organisation : je cadre, je tranche et je donne l’accord ; la session principale lance les lots et les agents, et gère les demandes de fusion ; quinze agents spécialisés conçoivent, développent, testent, relisent et corrigent ; avant chaque fusion, des contrôles automatiques, une relecture par une autre IA et une recette ; la mise en production attend mon accord.",
    "lead": {
      "title": "moi",
      "text": "je cadre, je tranche, je donne l’accord"
    },
    "coordinator": {
      "title": "session principale",
      "text": "lance les lots et les agents, gère les demandes de fusion"
    },
    "agents": {
      "title": "15 agents spécialisés",
      "families": [
        {
          "name": "concevoir et piloter",
          "roles": [
            "architecte",
            "chef de projet"
          ]
        },
        {
          "name": "développer",
          "roles": [
            "base de données",
            "contrats d’API",
            "API",
            "interface",
            "exploitation"
          ]
        },
        {
          "name": "tester",
          "roles": [
            "tests",
            "tests de l’interface"
          ]
        },
        {
          "name": "relire",
          "roles": [
            "code",
            "sécurité",
            "accessibilité",
            "chaque demande de fusion"
          ]
        },
        {
          "name": "trier et corriger",
          "roles": [
            "tri des constats",
            "correcteur"
          ]
        }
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
        "tools": [
          {
            "title": "Claude, en projets",
            "text": "cadrage, maquettes, audits, briefs"
          }
        ]
      },
      {
        "name": "développer",
        "tools": [
          {
            "title": "Claude Code",
            "text": "la session qui coordonne et les agents par rôle"
          },
          {
            "title": "OpenCode",
            "text": "les petites tâches bien bornées"
          },
          {
            "title": "herdr",
            "text": "un onglet visible par agent"
          },
          {
            "title": "Git worktrees",
            "text": "un dossier isolé par lot"
          }
        ]
      },
      {
        "name": "contrôler",
        "tools": [
          {
            "title": "GitHub Actions",
            "text": "tests et revue automatique à chaque demande de fusion"
          },
          {
            "title": "Vitest, Playwright, axe",
            "text": "tests, parcours, accessibilité"
          },
          {
            "title": "Stryker",
            "text": "test par mutation : le code est abîmé exprès pour vérifier que les tests le voient"
          }
        ]
      },
      {
        "name": "suivre",
        "tools": [
          {
            "title": "Trello",
            "text": "une carte par tâche : constat, attendu, critères"
          },
          {
            "title": "GitHub",
            "text": "une demande de fusion par lot"
          }
        ]
      },
      {
        "name": "modèles",
        "tools": [
          {
            "title": "Claude Sonnet",
            "text": "développer et tester"
          },
          {
            "title": "Claude Opus et Fable",
            "text": "architecture, revues, coordination"
          },
          {
            "title": "Modèles open source",
            "text": "Mistral, DeepSeek ou un modèle local pour les tâches simples, sans dépendre d’un seul fournisseur"
          }
        ]
      },
      {
        "name": "dans le produit",
        "tools": [
          {
            "title": "Mastra",
            "text": "des agents en TypeScript"
          },
          {
            "title": "OCR",
            "text": "la lecture automatique de documents"
          }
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
      {
        "value": "941",
        "text": "commits, presque tous co-signés par l’agent qui les a écrits"
      },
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
      {
        "title": "Poser des questions",
        "text": "L’IA répond, je trie ce qui m’aide."
      },
      {
        "title": "Coder avec un assistant",
        "text": "L’IA complète mon code dans l’éditeur."
      },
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
  }
}$json$::jsonb,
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
  title = excluded.title,
  in_product_label = excluded.in_product_label,
  in_product_items = excluded.in_product_items,
  daily_label = excluded.daily_label,
  daily_text = excluded.daily_text,
  tile_tags = excluded.tile_tags,
  tile_hook_lead = excluded.tile_hook_lead,
  tile_hook_emphasis = excluded.tile_hook_emphasis,
  tile_hook_tail = excluded.tile_hook_tail,
  tile_text = excluded.tile_text,
  tile_button = excluded.tile_button,
  page_title_lead = excluded.page_title_lead,
  page_title_emphasis = excluded.page_title_emphasis,
  page_title_tail = excluded.page_title_tail,
  page_intro = excluded.page_intro,
  page_closing_question = excluded.page_closing_question,
  page_parts = excluded.page_parts,
  page_v8 = excluded.page_v8;

insert into ai_overview_translations (
  ai_overview_id,
  locale,
  title,
  in_product_label,
  in_product_items,
  daily_label,
  daily_text,
  tile_tags,
  tile_hook_lead,
  tile_hook_emphasis,
  tile_hook_tail,
  tile_text,
  tile_button,
  page_title_lead,
  page_title_emphasis,
  page_title_tail,
  page_intro,
  page_closing_question,
  page_parts,
  page_v8
)
values (
  1,
  'en',
  -- EN : à relire
  'AI, in the product and day to day',
  -- EN : à relire
  'in the product · Nopillo, 2026',
  array[
    -- EN : à relire
    'OCR for receipts and invoices',
    -- EN : à relire
    'Automatic filling of tax returns',
    -- EN : à relire
    'Scoping and first developments of an agentic AI for tax recommendations'
  ],
  -- EN : à relire
  'day to day',
  -- EN : à relire
  'Daily use of AI in my development practice, agentic development with Mastra, active technology watch.',
  array[
    -- EN : à relire
    'method · tools',
    -- EN : à relire
    'multi-agent orchestration'
  ],
  -- EN : à relire
  'I integrate AI into products, ',
  -- EN : à relire
  'and I code with a team of agents.',
  '',
  -- EN : à relire
  'My method, my two loops and what I build with a team of agents.',
  -- EN : à relire
  'Explore my AI method',
  -- EN : à relire
  'AI, ',
  -- EN : à relire
  'in the product',
  -- EN : à relire
  ' and day to day',
  -- EN : à relire
  'I integrate AI into products, and I develop day to day with a team of AI agents: I frame, I delegate, I verify. AI speeds things up; I decide, and I remain accountable for what goes to production.',
  -- EN : à relire
  'A project where AI can help, without losing control?',
  -- EN : à relire (chaque chaîne du littéral page_parts ci-dessous)
  $json${
  "method": {
    "navLabel": "My method",
    "label": "my method",
    "title": "Five steps, and I stay in control",
    "steps": [
      {
        "title": "Frame",
        "text": "The need, the audience, the constraints. Every decision is numbered and dated."
      },
      {
        "title": "Specify",
        "text": "Approved mockups, API contract, verifiable criteria for each batch."
      },
      {
        "title": "Delegate",
        "text": "One batch, one specialized agent, one isolated working folder."
      },
      {
        "title": "Verify",
        "text": "Tests, automated checks, review by another AI, acceptance testing."
      },
      {
        "title": "Decide",
        "text": "Merge when everything is green. Release to production on my approval."
      }
    ],
    "note": "A new question is put to me before it is coded, not after."
  },
  "team": {
    "navLabel": "My team of agents",
    "label": "my team of agents",
    "title": "Fifteen roles, one session that coordinates, and me who decides",
    "diagramLabel": "Diagram of my organization: I frame, I settle and I give approval; the main session launches the batches and the agents, and manages the merge requests; fifteen specialized agents design, develop, test, review and fix; before each merge, automated checks, a review by another AI and acceptance testing; release to production waits for my approval.",
    "lead": {
      "title": "me",
      "text": "I frame, I settle, I give approval"
    },
    "coordinator": {
      "title": "main session",
      "text": "launches the batches and the agents, manages the merge requests"
    },
    "agents": {
      "title": "15 specialized agents",
      "families": [
        {
          "name": "design and steer",
          "roles": [
            "architect",
            "project manager"
          ]
        },
        {
          "name": "develop",
          "roles": [
            "database",
            "API contracts",
            "API",
            "interface",
            "operations"
          ]
        },
        {
          "name": "test",
          "roles": [
            "tests",
            "interface tests"
          ]
        },
        {
          "name": "review",
          "roles": [
            "code",
            "security",
            "accessibility",
            "every merge request"
          ]
        },
        {
          "name": "triage and fix",
          "roles": [
            "findings triage",
            "fixer"
          ]
        }
      ]
    },
    "checks": {
      "title": "before each merge",
      "items": [
        "tests and automated checks",
        "review by another AI",
        "acceptance testing against the criteria"
      ],
      "conclusion": {
        "lead": "Then the merge. Release to production waits for ",
        "emphasis": "my approval",
        "tail": "."
      }
    },
    "principles": [
      {
        "title": "Each role is a versioned file:",
        "text": "its mission, what it is allowed to write, its model."
      },
      {
        "title": "The model scales with the judgment required:",
        "text": "fast for developing and testing, more powerful for architecture and reviews."
      },
      {
        "title": "Each agent works in a tab I can see:",
        "text": "I can read it, write to it or take over."
      },
      {
        "title": "Reviews are independent:",
        "text": "code, security, accessibility. Every defect is reproduced before being reported."
      }
    ]
  },
  "guardrails": {
    "navLabel": "Guardrails",
    "label": "guardrails",
    "title": "What AI does not do without me",
    "items": [
      {
        "title": "Release to production",
        "text": "Only after my explicit approval. No agent deploys."
      },
      {
        "title": "Publish code",
        "text": "Only the session I steer pushes to GitHub. The agents, never."
      },
      {
        "title": "Fudge the tests",
        "text": "An agent does not modify an existing test to make it pass. Automated checks block it."
      },
      {
        "title": "Guess",
        "text": "Faced with an impossible instruction or a test that seems wrong, the agent stops and reports it. That is a normal outcome."
      },
      {
        "title": "Open a security hole",
        "text": "No API key, no password, no personal data in the code. An independent security review hunts down secrets and vulnerabilities."
      },
      {
        "title": "Waste tokens",
        "text": "I optimize token consumption, the units of text that AI bills for: each role has the model suited to its task, and I track usage before each launch."
      }
    ],
    "note": "An agent’s report is a statement, not a proof: what counts is the tests and the code."
  },
  "tools": {
    "navLabel": "Tools",
    "label": "tools",
    "title": "What I use, and what for",
    "groups": [
      {
        "name": "frame and design",
        "tools": [
          {
            "title": "Claude, in projects",
            "text": "scoping, mockups, audits, briefs"
          }
        ]
      },
      {
        "name": "develop",
        "tools": [
          {
            "title": "Claude Code",
            "text": "the coordinating session and the role-based agents"
          },
          {
            "title": "OpenCode",
            "text": "small, well-bounded tasks"
          },
          {
            "title": "herdr",
            "text": "one visible tab per agent"
          },
          {
            "title": "Git worktrees",
            "text": "one isolated folder per batch"
          }
        ]
      },
      {
        "name": "check",
        "tools": [
          {
            "title": "GitHub Actions",
            "text": "tests and automated review on every merge request"
          },
          {
            "title": "Vitest, Playwright, axe",
            "text": "tests, user journeys, accessibility"
          },
          {
            "title": "Stryker",
            "text": "mutation testing: the code is broken on purpose to check that the tests notice"
          }
        ]
      },
      {
        "name": "track",
        "tools": [
          {
            "title": "Trello",
            "text": "one card per task: finding, expected result, criteria"
          },
          {
            "title": "GitHub",
            "text": "one merge request per batch"
          }
        ]
      },
      {
        "name": "models",
        "tools": [
          {
            "title": "Claude Sonnet",
            "text": "developing and testing"
          },
          {
            "title": "Claude Opus and Fable",
            "text": "architecture, reviews, coordination"
          },
          {
            "title": "Open source models",
            "text": "Mistral, DeepSeek or a local model for simple tasks, without depending on a single provider"
          }
        ]
      },
      {
        "name": "in the product",
        "tools": [
          {
            "title": "Mastra",
            "text": "agents in TypeScript"
          },
          {
            "title": "OCR",
            "text": "automatic document reading"
          }
        ]
      }
    ]
  },
  "example": {
    "navLabel": "Example: this site",
    "label": "concrete example",
    "title": "This site, built with this method",
    "figures": [
      {
        "value": "13",
        "text": "days, from the first commit to Nov 30, 2026; version 3.0.0 released on day 8"
      },
      {
        "value": "941",
        "text": "commits, nearly all co-signed by the agent that wrote them"
      },
      {
        "value": "43",
        "text": "merge requests, each tested and reviewed before being accepted"
      },
      {
        "value": "100%",
        "text": "test coverage required, on the API as well as on the interface"
      }
    ],
    "highlights": [
      {
        "title": "51 decisions",
        "text": "numbered and dated for the interface: we know why each choice was made."
      },
      {
        "title": "Accessibility:",
        "text": "every page is checked automatically at 7 screen widths, in light and dark themes, in high contrast, in French and in English."
      }
    ],
    "source": {
      "note": "figures as of Nov 30, 2026, from the public repository",
      "linkLabel": "see the repository on GitHub",
      "url": "https://github.com/julien-Lachaux/personnalWebsite_V3"
    }
  },
  "level": {
    "navLabel": "Where I stand",
    "label": "where I stand",
    "title": "My level today, and what comes next",
    "scaleLabel": "Five levels of AI use in software development",
    "levels": [
      {
        "title": "Asking questions",
        "text": "AI answers, I sort out what helps me."
      },
      {
        "title": "Coding with an assistant",
        "text": "AI completes my code in the editor."
      },
      {
        "title": "Handing a task to an agent",
        "text": "An agent carries out the whole task, I review it."
      },
      {
        "title": "Leading a team of agents",
        "text": "Several specialized agents in parallel, with rules, checks and reviews."
      },
      {
        "title": "Running a continuous pipeline",
        "text": "Agents at work even when I am not at the screen, with measured cost and quality."
      }
    ],
    "currentLevel": 4,
    "currentLabel": "this is where I am",
    "nextLabel": "next",
    "nextTitle": "what I am setting up next",
    "nextSteps": [
      {
        "title": "Optimizing the feedback loop:",
        "text": "each batch teaches me what worked or got stuck, and I turn it into a rule for the next one."
      },
      {
        "title": "Regularly revisiting the instructions:",
        "text": "I rewrite the prompts of Claude and of the agents based on what I observe."
      },
      {
        "title": "Improving the pipeline continuously:",
        "text": "each improvement to my agent “factory” lets it work with more autonomy."
      }
    ],
    "note": "a personal scale, to situate my practice: it is not a standard"
  },
  "product": {
    "navLabel": "In the product",
    "label": "in the product",
    "title": "What I built at Nopillo",
    "items": [
      {
        "meta": "Nopillo · 2026",
        "title": "Automatic reading of receipts and invoices",
        "text": "An OCR (text recognition) system for receipts and invoices."
      },
      {
        "meta": "Nopillo · 2026",
        "title": "Pre-filled tax returns",
        "text": "Automatic filling of tax returns."
      },
      {
        "meta": "Nopillo · 2026",
        "title": "Tax recommendation agent",
        "text": "Contribution to the scoping and first developments of an agentic AI: it chains several steps by itself to propose a recommendation."
      }
    ],
    "note": "From January to May 2026. In the stack: TypeScript and Mastra, a tool for building agents."
  }
}$json$::jsonb,
  -- EN : à relire (chaque chaîne du littéral page_v8 ci-dessous)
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
  title = excluded.title,
  in_product_label = excluded.in_product_label,
  in_product_items = excluded.in_product_items,
  daily_label = excluded.daily_label,
  daily_text = excluded.daily_text,
  tile_tags = excluded.tile_tags,
  tile_hook_lead = excluded.tile_hook_lead,
  tile_hook_emphasis = excluded.tile_hook_emphasis,
  tile_hook_tail = excluded.tile_hook_tail,
  tile_text = excluded.tile_text,
  tile_button = excluded.tile_button,
  page_title_lead = excluded.page_title_lead,
  page_title_emphasis = excluded.page_title_emphasis,
  page_title_tail = excluded.page_title_tail,
  page_intro = excluded.page_intro,
  page_closing_question = excluded.page_closing_question,
  page_parts = excluded.page_parts,
  page_v8 = excluded.page_v8;

insert into ai_overview_skills (ai_overview_id, skill_id, sort_order)
select 1, s.id, v.sort_order
from (values
  ('mastra', 1),
  ('agentic-development', 2)
) as v (skill_slug, sort_order)
left join skills s on s.slug = v.skill_slug -- left join : un slug inconnu viole not null au lieu d'être ignoré
on conflict (ai_overview_id, skill_id) do update set sort_order = excluded.sort_order;
