# Traductions EN à relire

Traductions anglaises proposées par l'agent base de données (lot 1) dans `db/seeds/`. Chaque ligne
correspond à un commentaire `-- EN : à relire` du seed indiqué (une ligne par champ, une par
élément pour les listes `achievements` ; tableaux SQL numérotés à partir de 1, chemins JSON
`page_parts.…` à partir de 0). Les textes identiques en français et en anglais (noms
propres, noms de technologies, villes) ne sont pas listés. Julien relit, corrige dans le seed
puis retire la ligne et le commentaire correspondants. Aucune traduction n'est définitive avant.

| Fichier | Table | Slug | Champ | Texte FR | Texte EN proposé |
|---|---|---|---|---|---|
| 0001_profile.sql | profile_translations | profile (id 1) | title | Ingénieur en IA | AI Engineer |
| 0001_profile.sql | profile_translations | profile (id 1) | picture_alt | Portrait de Julien Lachaux | Portrait of Julien Lachaux |
| 0001_profile.sql | profile_translations | profile (id 1) | taglines[1] | Spécialité systèmes agentiques | Agentic systems specialist |
| 0001_profile.sql | profile_translations | profile (id 1) | taglines[2] | Numérique d’intérêt général | Public-interest tech |
| 0001_profile.sql | profile_translations | profile (id 1) | intro | Je code depuis l’âge de 11 ans, en autodidacte : d’abord en Visual Basic et en C, soit plus de vingt ans de pratique. Développeur full-stack senior, en poste depuis 2017, je conçois aujourd’hui des produits qui intègrent l’IA : agents, lecture automatique de documents, automatisation de démarches.<br><br>En 2026 chez Nopillo, j’ai développé la lecture automatique de tickets de caisse et de factures, le remplissage automatique de déclarations fiscales, et participé au cadrage d’un agent de recommandation fiscale.<br><br>Avant cela, mon fil rouge : faire circuler la donnée entre des systèmes qui ne se parlent pas. Chez Wynd, j’ai été référent de l’ETL StreamSets et accompagné les équipes sur leurs flux d’intégration. Chez Contentsquare, j’ai diagnostiqué pendant deux ans les écarts de collecte entre outils d’analytics, outillé le support technique, puis rejoint l’équipe Intégrations en full-stack. | I have been coding since I was 11, self-taught: first in Visual Basic and C, which makes more than twenty years of practice. A senior full-stack developer, working professionally since 2017, I now build products that integrate AI: agents, automated document reading, automated administrative procedures.<br><br>In 2026 at Nopillo, I built the automated reading of receipts and invoices and the automatic filling of tax returns, and took part in scoping a tax recommendation agent.<br><br>Before that, my common thread: getting data to flow between systems that do not talk to each other. At Wynd, I was the go-to person for the StreamSets ETL and supported teams on their integration flows. At Contentsquare, I spent two years diagnosing data collection discrepancies between analytics tools, built tooling for technical support, then joined the Integrations team as a full-stack developer. |
| 0001_profile.sql | profile_translations | profile (id 1) | mission | Auprès d’associations, de structures de l’ESS ou du service public, pour mettre ce savoir-faire au service du numérique d’intérêt général. | With non-profits, social economy organisations or public services, to put this know-how to work for public-interest tech. |
| 0001_profile.sql | profile_translations | profile (id 1) | current_activity | Bénévole deux jours par semaine sur un outil d’aide au parcours de soins, et de multiples projets personnels développés avec des agents IA. | Volunteering two days a week on a tool that supports care pathways, plus several personal projects built with AI agents. |
| 0001_profile.sql | profile_translations | profile (id 1) | seeking_format | Temps partiel (3 jours par semaine) ou missions courtes | Part-time (3 days a week) or short assignments |
| 0001_profile.sql | profile_translations | profile (id 1) | seeking_format_short | Temps partiel ou freelance court | Part-time or short freelance |
| 0001_profile.sql | profile_translations | profile (id 1) | seeking_location | Paris, Île-de-France ou à distance | Paris, Île-de-France or remote |
| 0001_profile.sql | profile_translations | profile (id 1) | seeking_availability | immédiatement | immediately |
| 0002_social_links.sql | social_links_translations | linkedin-recommendations | label | Recommandations publiées sur LinkedIn | Recommendations published on LinkedIn |
| 0003_skills.sql | skill_groups_translations | languages-frameworks | name | Langages et frameworks | Languages and frameworks |
| 0003_skills.sql | skill_groups_translations | data-messaging | name | Données et messagerie | Data and messaging |
| 0003_skills.sql | skill_groups_translations | integration-etl | name | Intégration et ETL | Integration and ETL |
| 0003_skills.sql | skill_groups_translations | applied-ai | name | IA appliquée | Applied AI |
| 0003_skills.sql | skill_groups_translations | practices | name | Pratiques | Practices |
| 0003_skills.sql | skills_translations | vuejs | name | Vue.js (2 et 3) | Vue.js (2 and 3) |
| 0003_skills.sql | skills_translations | rust | main_stack_note | en cours d’approfondissement | deepening my skills |
| 0003_skills.sql | skills_translations | rest-api | name | API REST | REST API |
| 0003_skills.sql | skills_translations | ecommerce-integrations | name | Intégrations e-commerce | E-commerce integrations |
| 0003_skills.sql | skills_translations | agentic-development | name | Développement agentique | Agentic development |
| 0003_skills.sql | skills_translations | ai-features | name | Intégration de fonctionnalités d'IA | AI feature integration |
| 0003_skills.sql | skills_translations | ai-daily-use | name | Usage quotidien de l'IA en développement | Daily use of AI in development |
| 0003_skills.sql | skills_translations | managed-cloud-deployment | name | Cloud managé | Managed cloud |
| 0003_skills.sql | skills_translations | agile | name | Méthodes agiles | Agile methods |
| 0003_skills.sql | skills_translations | production-operations | name | Diagnostic en production | Production troubleshooting |
| 0004_experiences.sql | experiences_translations | nopillo | summary | Intégration de fonctionnalités d’IA dans le produit. | Integration of AI features into the product. |
| 0004_experiences.sql | experiences_translations | nopillo | achievements[1] | Développement d’un système d’OCR pour les tickets de caisse et les factures | Development of an OCR system for receipts and invoices |
| 0004_experiences.sql | experiences_translations | nopillo | achievements[2] | Développement du remplissage automatique des déclarations fiscales | Development of automatic filling of tax returns |
| 0004_experiences.sql | experiences_translations | nopillo | achievements[3] | Participation au cadrage et aux premiers développements d’une IA agentique de recommandation fiscale | Contribution to the scoping and first developments of an agentic AI for tax recommendations |
| 0004_experiences.sql | experiences_translations | nopillo | achievements[4] | Participation au développement des bases du projet en full-stack (front et back, principalement back-end) | Contribution to building the project foundations in full-stack (front end and back end, mostly back end) |
| 0004_experiences.sql | experiences_translations | nopillo | logo_alt | Logo de Nopillo | Nopillo logo |
| 0004_experiences.sql | experiences_translations | pause-professionnelle | job_title | Pause professionnelle | Career break |
| 0004_experiences.sql | experiences_translations | pause-professionnelle | summary | Pause professionnelle consacrée à un projet immobilier personnel. En parallèle, veille technique active, avec un usage quotidien de l’IA dans ma pratique de développement. | Career break devoted to a personal real estate project. Alongside it, active technology watch, with daily use of AI in my development practice. |
| 0004_experiences.sql | experiences_translations | pause-professionnelle | stack_label | Huile de coude | Elbow grease |
| 0004_experiences.sql | experiences_translations | contentsquare | summary | Pendant deux ans, poste de liaison entre le support et les équipes techniques : diagnostic des écarts de collecte de données entre outils d’analytics (Contentsquare, Google Analytics, Adobe Analytics), sur de fortes volumétries et avec les équipes Data et App. | For two years, a liaison role between support and the technical teams: diagnosing data collection discrepancies between analytics tools (Contentsquare, Google Analytics, Adobe Analytics), on very large volumes and with the Data and App teams. |
| 0004_experiences.sql | experiences_translations | contentsquare | achievements[1] | Investigation des problèmes les plus complexes, impliquant plusieurs équipes et des solutions tierces | Investigation of the most complex problems, involving several teams and third-party solutions |
| 0004_experiences.sql | experiences_translations | contentsquare | achievements[2] | Conception d’outils internes qui ont systématisé la méthode de diagnostic et rendu le support technique autonome | Design of internal tools that systematised the diagnosis method and made technical support autonomous |
| 0004_experiences.sql | experiences_translations | contentsquare | achievements[3] | Puis développeur full-stack dans l’équipe Intégrations : back-end TypeScript (NestJS, Kafka, Redis, PostgreSQL) et front-end Vue 2 et Vue 3 | Then full-stack developer in the Integrations team: TypeScript back end (NestJS, Kafka, Redis, PostgreSQL) and Vue 2 and Vue 3 front end |
| 0004_experiences.sql | experiences_translations | contentsquare | logo_alt | Logo de Contentsquare | Contentsquare logo |
| 0004_experiences.sql | experiences_translations | wynd-integration | job_title | Expert Intégration SI & Flux | Systems Integration and Data Flow Expert |
| 0004_experiences.sql | experiences_translations | wynd-integration | summary | Passage à l’équipe RUN, en charge de la production et de la maintenance applicative. | Move to the RUN team, in charge of production and application maintenance. |
| 0004_experiences.sql | experiences_translations | wynd-integration | achievements[1] | Cadrage et réalisation de chantiers d’intégration du produit : API, front e-commerce (Magento), flux ETL avec le SI des clients | Scoping and delivery of product integration projects: APIs, e-commerce front end (Magento), ETL flows with customers’ information systems |
| 0004_experiences.sql | experiences_translations | wynd-integration | achievements[2] | Diagnostic et correction de bugs en production sur toute la stack (API, front e-commerce, ETL) | Diagnosis and fixing of production bugs across the whole stack (API, e-commerce front end, ETL) |
| 0004_experiences.sql | experiences_translations | wynd-integration | achievements[3] | Interventions sur le back-office du produit, développé en TypeScript et React | Work on the product’s back office, built with TypeScript and React |
| 0004_experiences.sql | experiences_translations | wynd-integration | achievements[4] | Référent StreamSets pour l’entreprise | Company reference for StreamSets |
| 0004_experiences.sql | experiences_translations | wynd-integration | logo_alt | Logo de Wynd | Wynd logo |
| 0004_experiences.sql | experiences_translations | wynd-etl | summary | Responsable de StreamSets, l’ETL open source utilisé par l’entreprise. | In charge of StreamSets, the open source ETL used by the company. |
| 0004_experiences.sql | experiences_translations | wynd-etl | achievements[1] | Définition et diffusion des bonnes pratiques | Defining and spreading best practices |
| 0004_experiences.sql | experiences_translations | wynd-etl | achievements[2] | Accompagnement des équipes sur la conception, le déploiement et l’amélioration des flux d’intégration, pour le produit comme pour les projets clients | Coaching teams on the design, deployment and improvement of integration flows, for the product as well as for customer projects |
| 0004_experiences.sql | experiences_translations | wynd-etl | achievements[3] | Industrialisation de l’usage de StreamSets dans l’entreprise | Industrialisation of StreamSets use across the company |
| 0004_experiences.sql | experiences_translations | wynd-etl | achievements[4] | Interventions sur le back-office du produit, développé en TypeScript et React | Work on the product’s back office, built with TypeScript and React |
| 0004_experiences.sql | experiences_translations | wynd-etl | logo_alt | Logo de Wynd | Wynd logo |
| 0004_experiences.sql | experiences_translations | leboncoin | job_title | Développeur web freelance | Freelance web developer |
| 0004_experiences.sql | experiences_translations | leboncoin | summary | Mission back-end en PHP 7 : développement de nouvelles fonctionnalités pour le back-office et le CRM. | Back-end assignment in PHP 7: development of new features for the back office and the CRM. |
| 0004_experiences.sql | experiences_translations | leboncoin | logo_alt | Logo de leboncoin | leboncoin logo |
| 0004_experiences.sql | experiences_translations | afluens | job_title | Développeur full-stack | Full-stack developer |
| 0004_experiences.sql | experiences_translations | afluens | summary | Développement de l’outil collaboratif de l’entreprise, de la conception à la production. | Development of the company’s collaborative tool, from design to production. |
| 0004_experiences.sql | experiences_translations | afluens | achievements[1] | Nouvelles fonctionnalités et nouveaux écrans pour les clients | New features and screens for customers |
| 0004_experiences.sql | experiences_translations | afluens | achievements[2] | Connexions avec des API externes (ERP, routeur e-mail et SMS) et exports Excel | Connections with external APIs (ERP, email and SMS router) and Excel exports |
| 0004_experiences.sql | experiences_translations | afluens | achievements[3] | Refactoring en PHP orienté objet | Refactoring to object-oriented PHP |
| 0004_experiences.sql | experiences_translations | afluens | achievements[4] | Monitoring et optimisation du système de gestion de fichiers cloud (Node.js) | Monitoring and optimisation of the cloud file management system (Node.js) |
| 0004_experiences.sql | experiences_translations | afluens | achievements[5] | Exploitation : maintien du service, administration du serveur, gestion des incidents, support de niveau 2 | Operations: keeping the service running, server administration, incident management, level 2 support |
| 0004_experiences.sql | experiences_translations | afluens | achievements[6] | Formation des administrateurs et appui aux équipes commerciales en démonstration | Training administrators and supporting the sales teams during demos |
| 0004_experiences.sql | experiences_translations | afluens | logo_alt | Logo de Afluens | Afluens logo |
| 0004_experiences.sql | experiences_translations | openclassrooms-mentor | job_title | Mentor en développement web | Web development mentor |
| 0004_experiences.sql | experiences_translations | openclassrooms-mentor | summary | Mentorat d’étudiants en développement web, avec cours individuels en visioconférence. | Mentoring web development students, with one-to-one video lessons. |
| 0004_experiences.sql | experiences_translations | openclassrooms-mentor | logo_alt | Logo de OpenClassrooms | OpenClassrooms logo |
| 0005_certifications_education_languages.sql | certifications_translations | ef-set-plus-62 | name | EF SET Plus 62, anglais C1 | EF SET Plus 62, English C1 |
| 0005_certifications_education_languages.sql | certifications_translations | openclassrooms-integrateur-web | name | Intégrateur Web | Web Integrator |
| 0005_certifications_education_languages.sql | education_translations | eemi | title | Formation à l'EEMI | Studies at EEMI |
| 0005_certifications_education_languages.sql | education_translations | eemi | description | Quelques mois de formation en 2016. | A few months of training in 2016. |
| 0005_certifications_education_languages.sql | education_translations | openclassrooms-integrateur-web | title | Parcours Intégrateur Web | Web Integrator track |
| 0005_certifications_education_languages.sql | education_translations | autodidacte | title | Formation autodidacte | Self-taught training |
| 0005_certifications_education_languages.sql | education_translations | autodidacte | description | Formation autodidacte au développement web, complétée par des cursus encadrés. | Self-taught web development, complemented by guided courses. |
| 0005_certifications_education_languages.sql | languages_translations | french | name | Français | French |
| 0005_certifications_education_languages.sql | languages_translations | french | level_label | langue maternelle | native language |
| 0005_certifications_education_languages.sql | languages_translations | english | name | Anglais | English |
| 0005_certifications_education_languages.sql | languages_translations | english | level_label | professionnel | professional |
| 0006_recommendations.sql | recommendations_translations | alexis-coudeyras | relationship | Responsable direct de Julien | Julien’s direct manager |
| 0006_recommendations.sql | recommendations_translations | alexis-coudeyras | paragraphs[1] | Julien a été recruté chez Contentsquare pour un poste de liaison entre l'équipe support et l'équipe tech. | Julien was hired at Contentsquare for a liaison role between the support team and the tech team. |
| 0006_recommendations.sql | recommendations_translations | alexis-coudeyras | paragraphs[2] | Il s'agissait d'investiguer nos problèmes les plus complexes, impliquant différentes équipes (Data, App et des solutions tierces) avec de fortes volumétries et sur lesquelles on avait beaucoup de mal à avancer. | The job was to investigate our most complex problems, involving several teams (Data, App and third-party solutions) with very large volumes, on which we were struggling to make progress. |
| 0006_recommendations.sql | recommendations_translations | alexis-coudeyras | paragraphs[3] | C'était un poste inconfortable car unique chez Contentsquare, très transverse et donc sans appui managérial évident. | It was an uncomfortable position because it was unique at Contentsquare, highly cross-functional and therefore without obvious managerial backing. |
| 0006_recommendations.sql | recommendations_translations | alexis-coudeyras | paragraphs[4] | Julien a su très vite s'approprier la forte complexité technique des différentes stack (Clickhouse, nodejs, kubernetes, adobe et google analytics), nouer une relation professionnelle forte avec l'ensemble des équipes. | Julien very quickly mastered the high technical complexity of the various stacks (ClickHouse, Node.js, Kubernetes, Adobe and Google Analytics) and built a strong working relationship with all the teams. |
| 0006_recommendations.sql | recommendations_translations | alexis-coudeyras | paragraphs[5] | Il a su par la suite créer des outils pour systématiser sa méthode d'investigation pour que l'équipe support puisse être autonome. | He then created tools to systematise his investigation method so that the support team could work autonomously. |
| 0006_recommendations.sql | recommendations_translations | alexis-coudeyras | paragraphs[6] | Cette mission a été un gros succès pour Contentsquare. | This assignment was a great success for Contentsquare. |
| 0006_recommendations.sql | recommendations_translations | steeve-chevry | author_role | CTO de transition & CTO as a service | Interim CTO & CTO as a service |
| 0006_recommendations.sql | recommendations_translations | steeve-chevry | relationship | Responsable direct de Julien | Julien’s direct manager |
| 0006_recommendations.sql | recommendations_translations | steeve-chevry | paragraphs[1] | Julien, malgré son manque d'expérience lors de son arrivée dans mon équipe, a été extrêmement rapide à s'intégrer et à appréhender nos technologies. | Despite his lack of experience when he joined my team, Julien was extremely quick to settle in and get to grips with our technologies. |
| 0006_recommendations.sql | recommendations_translations | steeve-chevry | paragraphs[2] | Il a sur faire preuve de sérieux, d'investissement et a été curieux et intéressé même par les aspects les moins excitants de ses responsabilités. | He showed seriousness and commitment, and was curious and interested even in the least exciting aspects of his responsibilities. |
| 0006_recommendations.sql | recommendations_translations | steeve-chevry | paragraphs[3] | Il a montré une extraordinaire qualité d'adaptation et d'apprentissage, et n'a jamais eu peur du moindre challenge. Il se donne toujours à fond dans ce qu'il produit, et j'ai toujours été extrêmement satisfait de la qualité de nos échanges, et du travail fournis. | He showed an extraordinary ability to adapt and learn, and was never afraid of any challenge. He always gives his all in what he produces, and I have always been extremely satisfied with the quality of our exchanges and of the work delivered. |
| 0006_recommendations.sql | recommendations_translations | steeve-chevry | paragraphs[4] | Pour conclure, je recommanderais fortement Julien, surtout qu'il sait être autonome et être force de proposition, et est très efficace en télétravail, ce qui est une vrai force et une qualité indéniable de nos jours. | To conclude, I would strongly recommend Julien, all the more so as he works autonomously, comes forward with proposals, and is very effective when working remotely, which is a real strength and an undeniable quality these days. |
| 0006_recommendations.sql | recommendations_translations | eric-bisceglia | author_role | Consulting technique | Technical consulting |
| 0006_recommendations.sql | recommendations_translations | eric-bisceglia | relationship | Responsable direct de Julien | Julien’s direct manager |
| 0006_recommendations.sql | recommendations_translations | eric-bisceglia | paragraphs[1] | Pendant le temps que j'ai eu Julien dans mon équipe, j'ai été systématiquement impressionné par sa capacité à prendre en main des sujets qui lui sont étrangers. Il a par exemple su devenir notre expert Streamsets en quelques mois d'utilisation de la plateforme, ou travailler efficacement avec du legacy iOS en une journée alors qu'il n'y connaissait rien. Via ce talent d'adaptabilité, de montée en compétence express, et de debug de l'impossible, il a sauvé plus d'une fois la peau de notre équipe TMA, qui devait régulièrement prendre dans son scope sans avertissement préalable de nouveaux sujets complexes sur lesquels nous n'avions pas encore eu le temps de monter en expertise. | During the time I had Julien on my team, I was consistently impressed by his ability to take on subjects that were foreign to him. For example, he became our StreamSets expert within a few months of using the platform, and managed to work effectively on legacy iOS code within a day although he knew nothing about it. Through this talent for adaptability, lightning-fast upskilling and debugging the impossible, he saved the skin of our application maintenance team more than once, a team that regularly had to take on new complex subjects without warning, on which we had not yet had time to build expertise. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | title | L’IA, dans le produit et au quotidien | AI, in the product and day to day |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | in_product_label | dans le produit · Nopillo, 2026 | in the product · Nopillo, 2026 |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | in_product_items[1] | OCR pour les tickets de caisse et les factures | OCR for receipts and invoices |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | in_product_items[2] | Remplissage automatique des déclarations fiscales | Automatic filling of tax returns |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | in_product_items[3] | Cadrage et premiers développements d’une IA agentique de recommandation fiscale | Scoping and first developments of an agentic AI for tax recommendations |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | daily_label | au quotidien | day to day |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | daily_text | Usage quotidien de l’IA dans ma pratique de développement, développement agentique avec Mastra, veille technique active. | Daily use of AI in my development practice, agentic development with Mastra, active technology watch. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | tile_tags[1] | méthode · outils | method · tools |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | tile_tags[2] | orchestration multi-agents | multi-agent orchestration |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | tile_hook_lead | J’intègre l’IA dans les produits,  | I build AI into products,  |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | tile_hook_emphasis | et je code avec une équipe d’agents. | and I code with a team of agents. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | tile_text | Ma méthode, mes deux boucles et ce que je construis avec une équipe d’agents. | My method, my two loops and what I build with a team of agents. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | tile_button | Explorer ma méthode IA | Explore my AI method |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_title_lead | L’IA,  | AI,  |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_title_emphasis | dans le produit | in the product |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_title_tail |  et au quotidien |  and day to day |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_intro | J’intègre l’IA dans des produits, et je développe au quotidien avec une équipe d’agents IA : je cadre, je délègue, je vérifie. L’IA accélère ; je décide, et je reste responsable de ce qui part en production. | I integrate AI into products, and I develop day to day with a team of AI agents: I frame, I delegate, I verify. AI speeds things up; I decide, and I remain accountable for what goes to production. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_closing_question | Un projet où l’IA peut aider, sans perdre la main ? | A project where AI can help, without losing control? |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.navLabel | Ma méthode | My method |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.label | ma méthode | my method |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.title | Cinq étapes, et je garde la main | Five steps, and I stay in control |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[0].title | Cadrer | Frame |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[0].text | Le besoin, le public, les contraintes. Chaque décision est numérotée et datée. | The need, the audience, the constraints. Every decision is numbered and dated. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[1].title | Spécifier | Specify |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[1].text | Maquettes validées, contrat d’API, critères vérifiables pour chaque lot. | Approved mockups, API contract, verifiable criteria for each batch. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[2].title | Déléguer | Delegate |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[2].text | Un lot, un agent spécialisé, un dossier de travail isolé. | One batch, one specialized agent, one isolated working folder. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[3].title | Vérifier | Verify |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[3].text | Tests, contrôles automatiques, relecture par une autre IA, recette. | Tests, automated checks, review by another AI, acceptance testing. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[4].title | Décider | Decide |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.steps[4].text | Fusion quand tout est vert. Mise en production sur mon accord. | Merge when everything is green. Release to production on my approval. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.method.note | Une question nouvelle m’est posée avant d’être codée, pas après. | A new question is put to me before it is coded, not after. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.navLabel | Mon équipe d’agents | My team of agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.label | mon équipe d’agents | my team of agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.title | Quinze rôles, une session qui coordonne, et moi qui décide | Fifteen roles, one session that coordinates, and me who decides |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.diagramLabel | Schéma de mon organisation : je cadre, je tranche et je donne l’accord ; la session principale lance les lots et les agents, et gère les demandes de fusion ; quinze agents spécialisés conçoivent, développent, testent, relisent et corrigent ; avant chaque fusion, des contrôles automatiques, une relecture par une autre IA et une recette ; la mise en production attend mon accord. | Diagram of my organization: I frame, I settle and I give approval; the main session launches the batches and the agents, and manages the merge requests; fifteen specialized agents design, develop, test, review and fix; before each merge, automated checks, a review by another AI and acceptance testing; release to production waits for my approval. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.lead.title | moi | me |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.lead.text | je cadre, je tranche, je donne l’accord | I frame, I settle, I give approval |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.coordinator.title | session principale | main session |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.coordinator.text | lance les lots et les agents, gère les demandes de fusion | launches the batches and the agents, manages the merge requests |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.title | 15 agents spécialisés | 15 specialized agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[0].name | concevoir et piloter | design and steer |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[0].roles[0] | architecte | architect |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[0].roles[1] | chef de projet | project manager |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[1].name | développer | develop |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[1].roles[0] | base de données | database |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[1].roles[1] | contrats d’API | API contracts |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[1].roles[4] | exploitation | operations |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[2].name | tester | test |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[2].roles[1] | tests de l’interface | interface tests |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[3].name | relire | review |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[3].roles[1] | sécurité | security |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[3].roles[2] | accessibilité | accessibility |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[3].roles[3] | chaque demande de fusion | every merge request |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[4].name | trier et corriger | triage and fix |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[4].roles[0] | tri des constats | findings triage |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.agents.families[4].roles[1] | correcteur | fixer |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.checks.title | avant chaque fusion | before each merge |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.checks.items[0] | tests et contrôles automatiques | tests and automated checks |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.checks.items[1] | relecture par une autre IA | review by another AI |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.checks.items[2] | recette sur les critères | acceptance testing against the criteria |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.checks.conclusion.lead | Puis la fusion. La mise en production attend  | Then the merge. Release to production waits for  |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.checks.conclusion.emphasis | mon accord | my approval |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[0].title | Chaque rôle est un fichier versionné : | Each role is a versioned file: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[0].text | sa mission, ce qu’il a le droit d’écrire, son modèle. | its mission, what it is allowed to write, its model. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[1].title | Le modèle monte avec le jugement demandé : | The model scales with the judgment required: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[1].text | rapide pour développer et tester, plus puissant pour l’architecture et les revues. | fast for developing and testing, more powerful for architecture and reviews. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[2].title | Chaque agent travaille dans un onglet que je vois : | Each agent works in a tab I can see: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[2].text | je peux le lire, lui écrire ou reprendre la main. | I can read it, write to it or take over. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[3].title | Les revues sont indépendantes : | Reviews are independent: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.team.principles[3].text | code, sécurité, accessibilité. Chaque défaut est reproduit avant d’être signalé. | code, security, accessibility. Every defect is reproduced before being reported. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.navLabel | Garde-fous | Guardrails |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.label | garde-fous | guardrails |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.title | Ce que l’IA ne fait pas sans moi | What AI does not do without me |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[0].title | Mettre en production | Release to production |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[0].text | Seulement après mon accord explicite. Aucun agent ne déploie. | Only after my explicit approval. No agent deploys. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[1].title | Publier du code | Publish code |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[1].text | Seule la session que je pilote pousse vers GitHub. Les agents, jamais. | Only the session I steer pushes to GitHub. The agents, never. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[2].title | Arranger les tests | Fudge the tests |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[2].text | Un agent ne modifie pas un test existant pour le faire passer. Des contrôles automatiques le bloquent. | An agent does not modify an existing test to make it pass. Automated checks block it. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[3].title | Deviner | Guess |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[3].text | Devant une consigne impossible ou un test qui semble faux, l’agent s’arrête et le signale. C’est une issue normale. | Faced with an impossible instruction or a test that seems wrong, the agent stops and reports it. That is a normal outcome. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[4].title | Ouvrir une faille de sécurité | Open a security hole |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[4].text | Aucune clé d’API, aucun mot de passe, aucune donnée personnelle dans le code. Une revue de sécurité indépendante traque les secrets et les failles. | No API key, no password, no personal data in the code. An independent security review hunts down secrets and vulnerabilities. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[5].title | Gaspiller des tokens | Waste tokens |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.items[5].text | J’optimise la consommation de tokens, les unités de texte que l’IA facture : chaque rôle a le modèle adapté à sa tâche, et je suis l’usage avant chaque lancement. | I optimize token consumption, the units of text that AI bills for: each role has the model suited to its task, and I track usage before each launch. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.guardrails.note | Le compte rendu d’un agent est une déclaration, pas une preuve : ce qui compte, ce sont les tests et le code. | An agent’s report is a statement, not a proof: what counts is the tests and the code. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.navLabel | Outils | Tools |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.label | outils | tools |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.title | Ce que j’utilise, et pour quoi | What I use, and what for |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[0].name | cadrer et concevoir | frame and design |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[0].tools[0].title | Claude, en projets | Claude, in projects |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[0].tools[0].text | cadrage, maquettes, audits, briefs | scoping, mockups, audits, briefs |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[1].name | développer | develop |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[1].tools[0].text | la session qui coordonne et les agents par rôle | the coordinating session and the role-based agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[1].tools[1].text | les petites tâches bien bornées | small, well-bounded tasks |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[1].tools[2].text | un onglet visible par agent | one visible tab per agent |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[1].tools[3].text | un dossier isolé par lot | one isolated folder per batch |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[2].name | contrôler | check |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[2].tools[0].text | tests et revue automatique à chaque demande de fusion | tests and automated review on every merge request |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[2].tools[1].text | tests, parcours, accessibilité | tests, user journeys, accessibility |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[2].tools[2].text | test par mutation : le code est abîmé exprès pour vérifier que les tests le voient | mutation testing: the code is broken on purpose to check that the tests notice |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[3].name | suivre | track |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[3].tools[0].text | une carte par tâche : constat, attendu, critères | one card per task: finding, expected result, criteria |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[3].tools[1].text | une demande de fusion par lot | one merge request per batch |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[4].name | modèles | models |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[4].tools[0].text | développer et tester | developing and testing |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[4].tools[1].title | Claude Opus et Fable | Claude Opus and Fable |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[4].tools[1].text | architecture, revues, coordination | architecture, reviews, coordination |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[4].tools[2].title | Modèles open source | Open source models |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[4].tools[2].text | Mistral, DeepSeek ou un modèle local pour les tâches simples, sans dépendre d’un seul fournisseur | Mistral, DeepSeek or a local model for simple tasks, without depending on a single provider |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[5].name | dans le produit | in the product |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[5].tools[0].text | des agents en TypeScript | agents in TypeScript |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.tools.groups[5].tools[1].text | la lecture automatique de documents | automatic document reading |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.navLabel | Exemple : ce site | Example: this site |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.label | exemple concret | concrete example |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.title | Ce site, construit avec cette méthode | This site, built with this method |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.figures[0].text | jours, du premier commit au 30 nov. 2026 ; version 3.0.0 publiée le 8e jour | days, from the first commit to Nov 30, 2026; version 3.0.0 released on day 8 |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.figures[1].text | commits, presque tous co-signés par l’agent qui les a écrits | commits, nearly all co-signed by the agent that wrote them |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.figures[2].text | demandes de fusion, chacune testée et relue avant d’être acceptée | merge requests, each tested and reviewed before being accepted |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.figures[3].value | 100 % | 100% |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.figures[3].text | de couverture de tests exigée, sur l’API comme sur l’interface | test coverage required, on the API as well as on the interface |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.highlights[0].title | 51 décisions | 51 decisions |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.highlights[0].text | numérotées et datées pour l’interface : on sait pourquoi chaque choix a été fait. | numbered and dated for the interface: we know why each choice was made. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.highlights[1].title | Accessibilité : | Accessibility: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.highlights[1].text | chaque page est contrôlée automatiquement à 7 largeurs d’écran, en thème clair et sombre, en contraste renforcé, en français et en anglais. | every page is checked automatically at 7 screen widths, in light and dark themes, in high contrast, in French and in English. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.source.note | relevé du 30 nov. 2026 sur le dépôt public | figures as of Nov 30, 2026, from the public repository |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.example.source.linkLabel | voir le dépôt sur GitHub | see the repository on GitHub |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.navLabel | Où j’en suis | Where I stand |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.label | où j’en suis | where I stand |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.title | Mon niveau aujourd’hui, et la suite | My level today, and what comes next |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.scaleLabel | Cinq niveaux d’usage de l’IA en développement | Five levels of AI use in software development |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[0].title | Poser des questions | Asking questions |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[0].text | L’IA répond, je trie ce qui m’aide. | AI answers, I sort out what helps me. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[1].title | Coder avec un assistant | Coding with an assistant |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[1].text | L’IA complète mon code dans l’éditeur. | AI completes my code in the editor. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[2].title | Confier une tâche à un agent | Handing a task to an agent |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[2].text | Un agent réalise la tâche entière, je relis. | An agent carries out the whole task, I review it. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[3].title | Diriger une équipe d’agents | Leading a team of agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[3].text | Plusieurs agents spécialisés en parallèle, avec des règles, des contrôles et des revues. | Several specialized agents in parallel, with rules, checks and reviews. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[4].title | Faire tourner une chaîne en continu | Running a continuous pipeline |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.levels[4].text | Des agents au travail aussi sans moi devant l’écran, avec un coût et une qualité mesurés. | Agents at work even when I am not at the screen, with measured cost and quality. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.currentLabel | j’en suis là | this is where I am |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextLabel | la suite | next |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextTitle | ce que je mets en place ensuite | what I am setting up next |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextSteps[0].title | Optimiser la boucle de rétroaction : | Optimizing the feedback loop: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextSteps[0].text | chaque lot m’apprend ce qui a marché ou coincé, et j’en tire une règle pour le suivant. | each batch teaches me what worked or got stuck, and I turn it into a rule for the next one. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextSteps[1].title | Reprendre régulièrement les consignes : | Regularly revisiting the instructions: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextSteps[1].text | je réécris les prompts de Claude et des agents à partir de ce que j’observe. | I rewrite the prompts of Claude and of the agents based on what I observe. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextSteps[2].title | Améliorer la chaîne en continu : | Improving the pipeline continuously: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.nextSteps[2].text | chaque amélioration de ma « factory » d’agents lui permet de travailler avec plus d’autonomie. | each improvement to my agent “factory” lets it work with more autonomy. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.level.note | échelle personnelle, pour situer ma pratique : ce n’est pas une norme | a personal scale, to situate my practice: it is not a standard |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.navLabel | Dans le produit | In the product |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.label | dans le produit | in the product |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.title | Ce que j’ai développé chez Nopillo | What I built at Nopillo |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.items[0].title | Lecture automatique des tickets et factures | Automatic reading of receipts and invoices |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.items[0].text | Un système d’OCR (reconnaissance de texte) pour les tickets de caisse et les factures. | An OCR (text recognition) system for receipts and invoices. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.items[1].title | Déclarations fiscales pré-remplies | Pre-filled tax returns |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.items[1].text | Le remplissage automatique des déclarations fiscales. | Automatic filling of tax returns. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.items[2].title | Agent de recommandation fiscale | Tax recommendation agent |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.items[2].text | Participation au cadrage et aux premiers développements d’une IA agentique : elle enchaîne elle-même plusieurs étapes pour proposer une recommandation. | Contribution to the scoping and first developments of an agentic AI: it chains several steps by itself to propose a recommendation. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_parts.product.note | De janvier à mai 2026. Dans la stack : TypeScript et Mastra, un outil pour construire des agents. | From January to May 2026. In the stack: TypeScript and Mastra, a tool for building agents. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.title.lead | L’IA,  | AI,  |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.title.emphasis | dans le produit | in the product |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.title.tail |  et au quotidien |  and in my daily work |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.intro | Je dirige une équipe d’agents IA : je cadre, ils développent en parallèle, je vérifie et je décide. J’intègre aussi l’IA dans les produits. | I lead a team of AI agents: I scope, they develop in parallel, I check and I decide. I also build AI into products. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.title | Je dirige une équipe d’agents | I lead a team of agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.label | où j’en suis | where I stand |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.scaleLabel | Cinq niveaux d’usage de l’IA en développement | Five levels of AI use in development |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.levels[0] | Poser des questions à une IA | Asking an AI questions |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.levels[1] | Coder avec un assistant | Coding with an assistant |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.levels[2] | Confier une tâche entière à un agent | Handing a whole task to an agent |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.levels[3] | Diriger une équipe d’agents en parallèle | Leading a team of agents in parallel |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.levels[4] | Faire tourner une chaîne d’agents en continu | Running a chain of agents continuously |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.currentLabel | j’en suis là | I’m here |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.nextLabel | la suite | next |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.level.note | La suite, je la construis : c’est l’objet de Spillway. | I’m building what comes next: that is what Spillway is for. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.title | Quatre étapes, et je garde la main | Four steps, and I stay in control |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.label | ma méthode | my method |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[0].title | Cadrer | Scope |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[0].text | Le besoin, les contraintes, les critères de fin. Chaque décision structurante est écrite. | The need, the constraints, the completion criteria. Every structuring decision is written down. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[1].title | Déléguer | Delegate |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[1].text | Une tâche fermée par agent, chacun dans son espace isolé. Tout ce qui est indépendant part en parallèle. | One closed task per agent, each in its own isolated space. Everything independent runs in parallel. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[2].title | Vérifier | Verify |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[2].text | Tests, contrôles automatiques, relecture par une autre IA. Le compte rendu d’un agent est une proposition, pas une preuve. | Tests, automated checks, review by another AI. An agent’s report is a proposal, not proof. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[3].title | Décider | Decide |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.method.steps[3].text | Je tranche les questions nouvelles et je donne l’accord de mise en production. | I settle new questions and give the go-ahead for production. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.title | Ce qui tourne en continu | What runs continuously |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.label | deux boucles | two loops |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.development.title | La boucle de développement | The development loop |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.development.text | Le brief et les tests d’abord. L’agent écrit le code, les tests tournent, il corrige, jusqu’à ce que tout passe. | The brief and the tests come first. The agent writes the code, the tests run, it fixes, until everything passes. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.development.frequency | à chaque tâche | on every task |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.development.repeatLabel | on recommence | repeat |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.improvement.title | La boucle d’amélioration | The improvement loop |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.improvement.frequency | chaque semaine | every week |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.improvement.items[0] | Je teste les nouveaux modèles en conditions réelles : points forts, points faibles. | I test new models in real conditions: strengths and weaknesses. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.improvement.items[1] | Aucun modèle attitré : je refais la matrice « quel modèle pour quel type de tâche », pour le meilleur rapport entre coût et qualité. | No model is set in stone: I redo the “which model for which type of task” matrix, for the best balance between cost and quality. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.improvement.items[2] | Je réécris les consignes des agents à partir de ce que j’observe. | I rewrite the agents’ instructions based on what I observe. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.loops.improvement.items[3] | Je réduis les outils branchés aux agents (skills, MCP) : peu, mais pertinents. | I trim the tools plugged into the agents (skills, MCP): few, but relevant. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.title | Un agent qui coordonne, des agents qui exécutent, et moi qui décide | One agent that coordinates, agents that execute, and me deciding |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.label | mon équipe d’agents | my team of agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.lead.title | moi | me |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.lead.text | je cadre, je tranche | I scope, I decide |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.diagramLabel | Schéma de mon organisation : je cadre et je tranche ; un agent principal découpe, lance, relit et intègre ; des agents spécialisés développent, testent et relisent en parallèle, chacun avec le modèle adapté à sa tâche. | Diagram of my organisation: I scope and I decide; a lead agent splits, launches, reviews and integrates; specialised agents develop, test and review in parallel, each with the model suited to its task. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.coordinator.title | agent principal | lead agent |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.coordinator.text | découpe, lance, relit, intègre | splits, launches, reviews, integrates |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.agents.title | agents spécialisés | specialised agents |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.agents.text | en parallèle, chacun avec le modèle adapté à sa tâche | in parallel, each with the model suited to its task |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.agents.tags[0] | développer | develop |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.agents.tags[1] | tester | test |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.agents.tags[2] | relire | review |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.principles[0].title | Les rôles changent selon le projet. | Roles change from one project to the next. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.principles[1].title | Le modèle suit la difficulté : | The model follows the difficulty: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.principles[1].text | rapide pour les tâches simples, plus puissant pour l’architecture et les relectures. | fast for simple tasks, more powerful for architecture and reviews. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.principles[2].title | Chaque agent travaille dans un onglet que je vois : | Each agent works in a tab I can see: |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.team.principles[2].text | je peux le lire, lui écrire ou reprendre la main. | I can read it, write to it or take over. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.examples.title | Construits avec cette méthode | Built with this method |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.examples.label | exemples | examples |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.examples.items[0].title | Ce site | This site |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.examples.items[0].text | Conçu, développé et testé par une équipe d’agents. | Designed, developed and tested by a team of agents. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.examples.items[1].text | Un assistant vocal, dans un langage que j’apprends. | A voice assistant, in a language I’m learning. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.examples.items[2].text | L’usine à agents elle-même. | The agent factory itself. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.examples.projectsLinkLabel | Voir tous les projets | See all projects |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.title | Chez Nopillo, en 2026 | At Nopillo, in 2026 |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.label | dans le produit | in the product |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.items[0].title | Lecture automatique de documents | Automated document reading |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.items[0].text | Tickets de caisse et factures. | Receipts and invoices. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.items[1].title | Déclarations fiscales pré-remplies | Pre-filled tax returns |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.items[1].text | Le remplissage automatique des déclarations. | Automatic filling of tax returns. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.items[2].title | Agent de recommandation fiscale | Tax recommendation agent |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.product.items[2].text | Cadrage et premiers développements. | Scoping and first developments. |
| 0007_ai_overview.sql | ai_overview_translations | ai-overview (id 1) | page_v8.closingQuestion | Un projet où l’IA peut aider, sans perdre la main ? | A project where AI can help, without losing control? |
| 0008_projects.sql | projects_translations | rustrello | description | Outil de gestion de projet en tableau Kanban, dans l’esprit de Trello. | A Kanban-board project management tool, in the spirit of Trello. |
| 0008_projects.sql | projects_translations | rustrello | short | Tableau Kanban de gestion de projet, écrit à la main en Rust. | Kanban board for project management, hand-written in Rust. |
| 0008_projects.sql | projects_translations | rustrello | how | Projet d’apprentissage de Rust : des agents IA m’ont aidé à cadrer le projet, le code est écrit par moi. | A project to learn Rust: AI agents helped me scope the project, the code is written by me. |
| 0008_projects.sql | projects_translations | rustrello | note | Le code sera rendu public ultérieurement. | The code will be made public later. |
| 0008_projects.sql | projects_translations | spillway | description | « Usine IA » réutilisable : un système qui met en place et pilote des environnements de développement multi-agents, d’un projet à l’autre et d’une machine à l’autre. | A reusable “AI factory”: a system that sets up and runs multi-agent development environments, from one project to the next and from one machine to another. |
| 0008_projects.sql | projects_translations | spillway | short | « Usine IA » : environnements de développement multi-agents. | “AI factory”: multi-agent development environments. |
| 0008_projects.sql | projects_translations | spillway | how | Développé avec des agents IA. | Built with AI agents. |
| 0008_projects.sql | projects_translations | spillway | points[1] | Aujourd’hui : un serveur de développement distant, sans aucun port ouvert sur Internet | Today: a remote development server, with no port open to the Internet |
| 0008_projects.sql | projects_translations | spillway | points[2] | Aujourd’hui : un espace isolé par branche Git : worktree, application lancée, base de données et adresse HTTPS dédiée | Today: one isolated space per Git branch: worktree, app running, database and a dedicated HTTPS address |
| 0008_projects.sql | projects_translations | spillway | points[3] | En construction : répartition de la charge (tests, agents) entre les machines, avec des limites réglables par environnement | In progress: spreading the load (tests, agents) across machines, with limits adjustable per environment |
| 0008_projects.sql | projects_translations | spillway | points[4] | En construction : rotation des modèles d’IA selon le type et la difficulté de la tâche, les relectures étant réservées au modèle le plus puissant | In progress: rotating AI models according to the type and difficulty of the task, with reviews reserved for the most powerful model |
| 0008_projects.sql | projects_translations | spillway | points[5] | En construction : une méthode livrée avec l’outil (agents spécialisés, conventions activables par projet), sans imposer de technologie | In progress: a method shipped with the tool (specialised agents, conventions that can be enabled per project), without imposing any technology |
| 0008_projects.sql | projects_translations | jarvis | description | Assistant vocal personnel pour mon poste de travail : je dis « Jarvis », je donne une instruction, et il l’exécute dès que je me tais. | Personal voice assistant for my workstation: I say “Jarvis”, give an instruction, and it runs it as soon as I stop talking. |
| 0008_projects.sql | projects_translations | jarvis | short | Assistant vocal personnel pour mon poste de travail, en Rust. | Personal voice assistant for my workstation, in Rust. |
| 0008_projects.sql | projects_translations | jarvis | how | Développé avec des agents IA que je supervise. C’est aussi mon terrain pour apprendre Rust, après près de 5 ans de TypeScript et un passé en C. Chaque décision est consignée dans un ADR. | Built with AI agents that I supervise. It is also my playground for learning Rust, after nearly 5 years of TypeScript and a background in C. Every decision is recorded in an ADR. |
| 0008_projects.sql | projects_translations | jarvis | points[1] | Livré (version 0.3.0) : boucle texte avec appel d’outils, confirmation avant toute action qui écrit, liste blanche d’actions, journal d’audit | Delivered (version 0.3.0): text loop with tool calling, confirmation before any action that writes, allowlist of actions, audit log |
| 0008_projects.sql | projects_translations | jarvis | points[2] | À venir : la voix, puis le pilotage de mes outils de développement et de mes agents, mes notes, mes tâches et mon agenda | Coming next: voice, then control of my development tools and my agents, my notes, my tasks and my calendar |
| 0008_projects.sql | projects_translations | jarvis | points[3] | À terme : Jarvis pourra s’appuyer sur Spillway pour lancer et suivre mes environnements de développement | Eventually: Jarvis will be able to rely on Spillway to launch and monitor my development environments |
| 0008_projects.sql | projects_translations | jarvis | points[4] | Vie privée : le mot-clé est détecté en local, aucun son ne quitte la machine avant « Jarvis » | Privacy: the wake word is detected locally, no audio leaves the machine before “Jarvis” |
| 0008_projects.sql | projects_translations | jarvis | points[5] | Sécurité : confirmation avant toute action sensible, et le modèle ne peut jamais générer de commande shell libre | Security: confirmation before any sensitive action, and the model can never generate a free-form shell command |
| 0008_projects.sql | projects_translations | jarvis | points[6] | Accessibilité : la voix d’abord, jamais la voix seule, avec transcription affichée et interface visant WCAG 2.2 AA | Accessibility: voice first, never voice only, with an on-screen transcript and an interface targeting WCAG 2.2 AA |
| 0008_projects.sql | projects_translations | site-v3 | title | Site personnel V3 | Personal website V3 |
| 0008_projects.sql | projects_translations | site-v3 | description | Troisième version de mon site personnel, en ligne depuis novembre 2026, en français et en anglais : celui que vous consultez. | Third version of my personal website, online since November 2026, in French and English: the one you are reading. |
| 0008_projects.sql | projects_translations | site-v3 | how | Développée avec une équipe d’agents IA spécialisés (architecture, développement, tests, revues de code, de sécurité et d’accessibilité), par lots et pull requests, avec des garde-fous qui protègent les tests. | Built with a team of specialised AI agents (architecture, development, tests, code, security and accessibility reviews), in batches and pull requests, with guardrails that protect the tests. |
| 0008_projects.sql | projects_translations | site-v2 | title | Site personnel V2 | Personal website V2 |
| 0008_projects.sql | projects_translations | site-v2 | description | Deuxième version de mon site personnel, avec un back-end et une base de données. | Second version of my personal website, with a back end and a database. |
| 0008_projects.sql | projects_translations | site-v1 | title | Site personnel V1 | Personal website V1 |
| 0008_projects.sql | projects_translations | site-v1 | description | Première version de mon site personnel, développée sans framework. | First version of my personal website, built without a framework. |

## Interface (libellés `apps/web/i18n/locales/{fr,en}/`)

Libellés d'interface modifiés après le lot F7 (la liste d'origine est dans
`docs/front-a-traiter-par-julien.md`). Julien corrige dans le fichier `en/` puis retire la ligne.

| Fichier | Clé | Texte FR | Texte EN proposé |
|---|---|---|---|
| shell | `shell.accessibility.status` | Réglages mémorisés sur cet appareil. Conformité RGAA 4.1 : {conformance} (site pas encore audité). | Settings are saved on this device. RGAA 4.1 conformance: {conformance} (site not yet audited). |
| shell | `shell.accessibility.conformance` | non conforme | non-compliant |
| shell | `shell.sections.status` | Statut | Status |
| shell | `shell.headings.status` | Statut | Status |
| status | `status.pill` | disponible · {availability} | available · {availability} |
| status | `status.seeking.title` | ce que je recherche | what I’m looking for |
| status | `status.seeking.location` | lieu | location |
| status | `status.now.title` | en ce moment | right now |
