-- Les 8 entrées de la planche v8 (lot 119, BF-25), de la plus récente à la plus ancienne.
-- Dates au premier jour du mois ; la pause professionnelle est une expérience kind = 'break'
-- (sans employeur ni contrat). Logos : /images/logos/<slug>.svg fournis par le front (point ouvert P4).

insert into experiences
  (slug, kind, company, company_url, logo_path, contract_type, work_mode, date_start, date_end, sort_order, published)
values
  ('nopillo', 'employment', 'Nopillo', null, '/images/logos/nopillo.svg', 'cdi', 'hybrid', '2026-01-01', '2026-05-01', 1, true),
  ('pause-professionnelle', 'break', null, null, null, null, null, '2024-04-01', '2025-12-01', 2, true),
  ('contentsquare', 'employment', 'Contentsquare', null, '/images/logos/contentsquare.svg', 'cdi', 'hybrid', '2021-03-01', '2024-03-01', 3, true),
  ('wynd-integration', 'employment', 'Wynd', null, '/images/logos/wynd-integration.svg', 'cdi', 'hybrid', '2020-07-01', '2021-02-01', 4, true),
  ('wynd-etl', 'employment', 'Wynd', null, '/images/logos/wynd-etl.svg', 'cdi', 'hybrid', '2019-03-01', '2020-07-01', 5, true),
  ('leboncoin', 'freelance', 'leboncoin', null, '/images/logos/leboncoin.svg', 'freelance', 'hybrid', '2018-10-01', '2018-11-01', 6, true),
  ('afluens', 'employment', 'Afluens', null, '/images/logos/afluens.svg', 'cdi', 'hybrid', '2017-08-01', '2018-06-01', 7, true),
  ('openclassrooms-mentor', 'mentoring', 'OpenClassrooms', null, '/images/logos/openclassrooms-mentor.svg', 'none', 'remote', '2015-05-01', '2015-11-01', 8, true)
on conflict (slug) do update set
  kind = excluded.kind,
  company = excluded.company,
  company_url = excluded.company_url,
  logo_path = excluded.logo_path,
  contract_type = excluded.contract_type,
  work_mode = excluded.work_mode,
  date_start = excluded.date_start,
  date_end = excluded.date_end,
  sort_order = excluded.sort_order,
  published = excluded.published;

-- nopillo
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Senior Software Engineer',
  'Paris',
  'Intégration de fonctionnalités d’IA dans le produit.',
  array[
    'Développement d’un système d’OCR pour les tickets de caisse et les factures',
    'Développement du remplissage automatique des déclarations fiscales',
    'Participation au cadrage et aux premiers développements d’une IA agentique de recommandation fiscale',
    'Participation au développement des bases du projet en full-stack (front et back, principalement back-end)'
  ],
  'Logo de Nopillo',
  'TypeScript, Elysia.js, Solid.js, Mastra, PostHog, Docker'
from experiences p
where p.slug = 'nopillo'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  'Senior Software Engineer',
  'Paris',
  -- EN : à relire
  'Integration of AI features into the product.',
  array[
    -- EN : à relire
    'Development of an OCR system for receipts and invoices',
    -- EN : à relire
    'Development of automatic filling of tax returns',
    -- EN : à relire
    'Contribution to the scoping and first developments of an agentic AI for tax recommendations',
    -- EN : à relire
    'Contribution to building the project foundations in full-stack (front end and back end, mostly back end)'
  ],
  -- EN : à relire
  'Nopillo logo',
  'TypeScript, Elysia.js, Solid.js, Mastra, PostHog, Docker'
from experiences p
where p.slug = 'nopillo'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- pause-professionnelle
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Pause professionnelle',
  null,
  'Pause professionnelle consacrée à un projet immobilier personnel. En parallèle, veille technique active, avec un usage quotidien de l’IA dans ma pratique de développement.',
  '{}'::text[],
  null,
  'Huile de coude'
from experiences p
where p.slug = 'pause-professionnelle'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  -- EN : à relire
  'Career break',
  null,
  -- EN : à relire
  'Career break devoted to a personal real estate project. Alongside it, active technology watch, with daily use of AI in my development practice.',
  '{}'::text[],
  null,
  -- EN : à relire
  'Elbow grease'
from experiences p
where p.slug = 'pause-professionnelle'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- contentsquare
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Software Engineer',
  'Paris',
  'Pendant deux ans, poste de liaison entre le support et les équipes techniques : diagnostic des écarts de collecte de données entre outils d’analytics (Contentsquare, Google Analytics, Adobe Analytics), sur de fortes volumétries et avec les équipes Data et App.',
  array[
    'Investigation des problèmes les plus complexes, impliquant plusieurs équipes et des solutions tierces',
    'Conception d’outils internes qui ont systématisé la méthode de diagnostic et rendu le support technique autonome',
    'Puis développeur full-stack dans l’équipe Intégrations : back-end TypeScript (NestJS, Kafka, Redis, PostgreSQL) et front-end Vue 2 et Vue 3'
  ],
  'Logo de Contentsquare',
  'TypeScript, NestJS, Vue.js, PostgreSQL, Apache Kafka, Redis, ClickHouse, Kubernetes, Docker'
from experiences p
where p.slug = 'contentsquare'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  'Software Engineer',
  'Paris',
  -- EN : à relire
  'For two years, a liaison role between support and the technical teams: diagnosing data collection discrepancies between analytics tools (Contentsquare, Google Analytics, Adobe Analytics), on very large volumes and with the Data and App teams.',
  array[
    -- EN : à relire
    'Investigation of the most complex problems, involving several teams and third-party solutions',
    -- EN : à relire
    'Design of internal tools that systematised the diagnosis method and made technical support autonomous',
    -- EN : à relire
    'Then full-stack developer in the Integrations team: TypeScript back end (NestJS, Kafka, Redis, PostgreSQL) and Vue 2 and Vue 3 front end'
  ],
  -- EN : à relire
  'Contentsquare logo',
  'TypeScript, NestJS, Vue.js, PostgreSQL, Apache Kafka, Redis, ClickHouse, Kubernetes, Docker'
from experiences p
where p.slug = 'contentsquare'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- wynd-integration
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Expert Intégration SI & Flux',
  'Paris',
  'Passage à l’équipe RUN, en charge de la production et de la maintenance applicative.',
  array[
    'Cadrage et réalisation de chantiers d’intégration du produit : API, front e-commerce (Magento), flux ETL avec le SI des clients',
    'Diagnostic et correction de bugs en production sur toute la stack (API, front e-commerce, ETL)',
    'Interventions sur le back-office du produit, développé en TypeScript et React',
    'Référent StreamSets pour l’entreprise'
  ],
  'Logo de Wynd',
  'PHP (Symfony), TypeScript, React, StreamSets, RabbitMQ, MySQL, Magento, Kubernetes, Docker'
from experiences p
where p.slug = 'wynd-integration'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  -- EN : à relire
  'Systems Integration and Data Flow Expert',
  'Paris',
  -- EN : à relire
  'Move to the RUN team, in charge of production and application maintenance.',
  array[
    -- EN : à relire
    'Scoping and delivery of product integration projects: APIs, e-commerce front end (Magento), ETL flows with customers’ information systems',
    -- EN : à relire
    'Diagnosis and fixing of production bugs across the whole stack (API, e-commerce front end, ETL)',
    -- EN : à relire
    'Work on the product’s back office, built with TypeScript and React',
    -- EN : à relire
    'Company reference for StreamSets'
  ],
  -- EN : à relire
  'Wynd logo',
  'PHP (Symfony), TypeScript, React, StreamSets, RabbitMQ, MySQL, Magento, Kubernetes, Docker'
from experiences p
where p.slug = 'wynd-integration'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- wynd-etl
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Head of Chapter ETL',
  'Paris',
  'Responsable de StreamSets, l’ETL open source utilisé par l’entreprise.',
  array[
    'Définition et diffusion des bonnes pratiques',
    'Accompagnement des équipes sur la conception, le déploiement et l’amélioration des flux d’intégration, pour le produit comme pour les projets clients',
    'Industrialisation de l’usage de StreamSets dans l’entreprise',
    'Interventions sur le back-office du produit, développé en TypeScript et React'
  ],
  'Logo de Wynd',
  'StreamSets, Apache Kafka, RabbitMQ, MySQL, TypeScript, React, Kubernetes, Docker'
from experiences p
where p.slug = 'wynd-etl'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  'Head of Chapter ETL',
  'Paris',
  -- EN : à relire
  'In charge of StreamSets, the open source ETL used by the company.',
  array[
    -- EN : à relire
    'Defining and spreading best practices',
    -- EN : à relire
    'Coaching teams on the design, deployment and improvement of integration flows, for the product as well as for customer projects',
    -- EN : à relire
    'Industrialisation of StreamSets use across the company',
    -- EN : à relire
    'Work on the product’s back office, built with TypeScript and React'
  ],
  -- EN : à relire
  'Wynd logo',
  'StreamSets, Apache Kafka, RabbitMQ, MySQL, TypeScript, React, Kubernetes, Docker'
from experiences p
where p.slug = 'wynd-etl'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- leboncoin
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Développeur web freelance',
  'Paris',
  'Mission back-end en PHP 7 : développement de nouvelles fonctionnalités pour le back-office et le CRM.',
  '{}'::text[],
  'Logo de leboncoin',
  'PHP 7, JavaScript'
from experiences p
where p.slug = 'leboncoin'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  -- EN : à relire
  'Freelance web developer',
  'Paris',
  -- EN : à relire
  'Back-end assignment in PHP 7: development of new features for the back office and the CRM.',
  '{}'::text[],
  -- EN : à relire
  'leboncoin logo',
  'PHP 7, JavaScript'
from experiences p
where p.slug = 'leboncoin'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- afluens
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Développeur full-stack',
  'Saint-Cloud',
  'Développement de l’outil collaboratif de l’entreprise, de la conception à la production.',
  array[
    'Nouvelles fonctionnalités et nouveaux écrans pour les clients',
    'Connexions avec des API externes (ERP, routeur e-mail et SMS) et exports Excel',
    'Refactoring en PHP orienté objet',
    'Monitoring et optimisation du système de gestion de fichiers cloud (Node.js)',
    'Exploitation : maintien du service, administration du serveur, gestion des incidents, support de niveau 2',
    'Formation des administrateurs et appui aux équipes commerciales en démonstration'
  ],
  'Logo de Afluens',
  'PHP, JavaScript, Node.js, MongoDB, HTML5, CSS'
from experiences p
where p.slug = 'afluens'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  -- EN : à relire
  'Full-stack developer',
  'Saint-Cloud',
  -- EN : à relire
  'Development of the company’s collaborative tool, from design to production.',
  array[
    -- EN : à relire
    'New features and screens for customers',
    -- EN : à relire
    'Connections with external APIs (ERP, email and SMS router) and Excel exports',
    -- EN : à relire
    'Refactoring to object-oriented PHP',
    -- EN : à relire
    'Monitoring and optimisation of the cloud file management system (Node.js)',
    -- EN : à relire
    'Operations: keeping the service running, server administration, incident management, level 2 support',
    -- EN : à relire
    'Training administrators and supporting the sales teams during demos'
  ],
  -- EN : à relire
  'Afluens logo',
  'PHP, JavaScript, Node.js, MongoDB, HTML5, CSS'
from experiences p
where p.slug = 'afluens'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- openclassrooms-mentor
insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'fr',
  'Mentor en développement web',
  null,
  'Mentorat d’étudiants en développement web, avec cours individuels en visioconférence.',
  '{}'::text[],
  'Logo de OpenClassrooms',
  'PHP, JavaScript, HTML5, CSS'
from experiences p
where p.slug = 'openclassrooms-mentor'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

insert into experiences_translations (experience_id, locale, job_title, location, summary, achievements, logo_alt, stack_label)
select p.id, 'en',
  -- EN : à relire
  'Web development mentor',
  null,
  -- EN : à relire
  'Mentoring web development students, with one-to-one video lessons.',
  '{}'::text[],
  -- EN : à relire
  'OpenClassrooms logo',
  'PHP, JavaScript, HTML5, CSS'
from experiences p
where p.slug = 'openclassrooms-mentor'
on conflict (experience_id, locale) do update set job_title = excluded.job_title, location = excluded.location, summary = excluded.summary, achievements = excluded.achievements, logo_alt = excluded.logo_alt, stack_label = excluded.stack_label;

-- Compétences liées à chaque expérience, dans l'ordre de la stack de la planche (shown_in_stack = true :
-- puces de la stack), puis les liens supplémentaires issus des mots-clés de recherche (shown_in_stack =
-- false : pris en compte par le filtre du front, non affichés ; BF-2).
insert into experience_skills (experience_id, skill_id, sort_order, shown_in_stack)
select e.id, s.id, v.sort_order, v.shown_in_stack
from (values
  ('nopillo', 'typescript', 1, true),
  ('nopillo', 'elysia', 2, true),
  ('nopillo', 'solidjs', 3, true),
  ('nopillo', 'mastra', 4, true),
  ('nopillo', 'posthog', 5, true),
  ('nopillo', 'docker', 6, true),
  ('nopillo', 'ocr', 7, false),
  ('nopillo', 'agentic-development', 8, false),
  ('contentsquare', 'typescript', 1, true),
  ('contentsquare', 'nestjs', 2, true),
  ('contentsquare', 'vuejs', 3, true),
  ('contentsquare', 'postgresql', 4, true),
  ('contentsquare', 'kafka', 5, true),
  ('contentsquare', 'redis', 6, true),
  ('contentsquare', 'clickhouse', 7, true),
  ('contentsquare', 'kubernetes', 8, true),
  ('contentsquare', 'docker', 9, true),
  ('contentsquare', 'google-analytics', 10, false),
  ('contentsquare', 'adobe-analytics', 11, false),
  ('contentsquare', 'production-operations', 12, false),
  ('wynd-integration', 'php', 1, true),
  ('wynd-integration', 'symfony', 2, true),
  ('wynd-integration', 'typescript', 3, true),
  ('wynd-integration', 'react', 4, true),
  ('wynd-integration', 'streamsets', 5, true),
  ('wynd-integration', 'rabbitmq', 6, true),
  ('wynd-integration', 'mysql', 7, true),
  ('wynd-integration', 'magento', 8, true),
  ('wynd-integration', 'kubernetes', 9, true),
  ('wynd-integration', 'docker', 10, true),
  ('wynd-integration', 'rest-api', 11, false),
  ('wynd-integration', 'production-operations', 12, false),
  ('wynd-etl', 'streamsets', 1, true),
  ('wynd-etl', 'kafka', 2, true),
  ('wynd-etl', 'rabbitmq', 3, true),
  ('wynd-etl', 'mysql', 4, true),
  ('wynd-etl', 'typescript', 5, true),
  ('wynd-etl', 'react', 6, true),
  ('wynd-etl', 'kubernetes', 7, true),
  ('wynd-etl', 'docker', 8, true),
  ('leboncoin', 'php', 1, true),
  ('leboncoin', 'javascript', 2, true),
  ('afluens', 'php', 1, true),
  ('afluens', 'javascript', 2, true),
  ('afluens', 'nodejs', 3, true),
  ('afluens', 'mongodb', 4, true),
  ('afluens', 'html5', 5, true),
  ('afluens', 'css', 6, true),
  ('afluens', 'rest-api', 7, false),
  ('openclassrooms-mentor', 'php', 1, true),
  ('openclassrooms-mentor', 'javascript', 2, true),
  ('openclassrooms-mentor', 'html5', 3, true),
  ('openclassrooms-mentor', 'css', 4, true)
) as v (experience_slug, skill_slug, sort_order, shown_in_stack)
left join experiences e on e.slug = v.experience_slug -- left join : un slug inconnu viole not null au lieu d'être ignoré
left join skills s on s.slug = v.skill_slug
on conflict (experience_id, skill_id) do update set
  sort_order = excluded.sort_order,
  shown_in_stack = excluded.shown_in_stack;
