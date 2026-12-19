-- Les six projets de la planche v8 (BF-28), dans son ordre. Dates au premier jour du mois ;
-- ended_on null : « aujourd'hui ». Textes FR repris à l'identique ; les libellés de période et de lien
-- sont mis en forme par le front. Ni image, ni adresse publique, ni compétence liée. Aucune donnée de
-- contact.

insert into projects
  (slug, repo_url, year, status, started_on, ended_on, ai_share, stack_labels, sort_order, published)
values
  ('rustrello', null, 2026, 'in_progress', '2026-12-01', null, 'hand', array['Rust'], 1, true),
  ('spillway', 'https://github.com/julien-Lachaux/Spillway', 2026, 'in_progress', '2026-12-01', null, 'agents', array['Bash', 'Rust', 'Podman', 'Traefik', 'Tailscale', 'Git worktrees', 'Bats'], 2, true),
  ('jarvis', null, 2026, 'in_progress', '2026-11-01', null, 'agents', array['Rust', 'Tokio', 'Claude', 'Superwhisper', 'Fedora', 'KDE Plasma'], 3, true),
  ('site-v3', 'https://github.com/julien-Lachaux/personnalWebsite_V3', 2026, 'done', '2026-11-01', '2026-12-01', 'agents', array['TypeScript', 'NestJS', 'Fastify', 'Nuxt 4', 'Zod', 'OpenAPI', 'PostgreSQL', 'Drizzle', 'Vitest', 'Playwright', 'Podman', 'Caddy'], 4, true),
  ('site-v2', null, 2017, 'done', '2017-05-01', '2017-06-01', null, array['HTML', 'CSS', 'JavaScript', 'PHP', 'MySQL'], 5, true),
  ('site-v1', null, 2017, 'done', '2017-01-01', '2017-01-01', null, array['HTML', 'CSS', 'JavaScript'], 6, true)
on conflict (slug) do update set
  url = excluded.url,
  repo_url = excluded.repo_url,
  image_desktop_path = excluded.image_desktop_path,
  image_mobile_path = excluded.image_mobile_path,
  year = excluded.year,
  status = excluded.status,
  started_on = excluded.started_on,
  ended_on = excluded.ended_on,
  ai_share = excluded.ai_share,
  stack_labels = excluded.stack_labels,
  sort_order = excluded.sort_order,
  published = excluded.published;

-- rustrello
insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'fr',
  'Rustrello',
  'Outil de gestion de projet en tableau Kanban, dans l’esprit de Trello.',
  'Tableau Kanban de gestion de projet, écrit à la main en Rust.',
  'Projet d’apprentissage de Rust : des agents IA m’ont aidé à cadrer le projet, le code est écrit par moi.',
  'Le code sera rendu public ultérieurement.',
  '{}'
from projects p
where p.slug = 'rustrello'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'en',
  'Rustrello',
  -- EN : à relire
  'A Kanban-board project management tool, in the spirit of Trello.',
  -- EN : à relire
  'Kanban board for project management, hand-written in Rust.',
  -- EN : à relire
  'A project to learn Rust: AI agents helped me scope the project, the code is written by me.',
  -- EN : à relire
  'The code will be made public later.',
  '{}'
from projects p
where p.slug = 'rustrello'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

-- spillway
insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'fr',
  'Spillway',
  '« Usine IA » réutilisable : un système qui met en place et pilote des environnements de développement multi-agents, d’un projet à l’autre et d’une machine à l’autre.',
  '« Usine IA » : environnements de développement multi-agents.',
  'Développé avec des agents IA.',
  null,
  array[
    'Aujourd’hui : un serveur de développement distant, sans aucun port ouvert sur Internet',
    'Aujourd’hui : un espace isolé par branche Git : worktree, application lancée, base de données et adresse HTTPS dédiée',
    'En construction : répartition de la charge (tests, agents) entre les machines, avec des limites réglables par environnement',
    'En construction : rotation des modèles d’IA selon le type et la difficulté de la tâche, les relectures étant réservées au modèle le plus puissant',
    'En construction : une méthode livrée avec l’outil (agents spécialisés, conventions activables par projet), sans imposer de technologie'
  ]
from projects p
where p.slug = 'spillway'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'en',
  'Spillway',
  -- EN : à relire
  'A reusable “AI factory”: a system that sets up and runs multi-agent development environments, from one project to the next and from one machine to another.',
  -- EN : à relire
  '“AI factory”: multi-agent development environments.',
  -- EN : à relire
  'Built with AI agents.',
  null,
  array[
    -- EN : à relire
    'Today: a remote development server, with no port open to the Internet',
    -- EN : à relire
    'Today: one isolated space per Git branch: worktree, app running, database and a dedicated HTTPS address',
    -- EN : à relire
    'In progress: spreading the load (tests, agents) across machines, with limits adjustable per environment',
    -- EN : à relire
    'In progress: rotating AI models according to the type and difficulty of the task, with reviews reserved for the most powerful model',
    -- EN : à relire
    'In progress: a method shipped with the tool (specialised agents, conventions that can be enabled per project), without imposing any technology'
  ]
from projects p
where p.slug = 'spillway'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

-- jarvis
insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'fr',
  'Jarvis',
  'Assistant vocal personnel pour mon poste de travail : je dis « Jarvis », je donne une instruction, et il l’exécute dès que je me tais.',
  'Assistant vocal personnel pour mon poste de travail, en Rust.',
  'Développé avec des agents IA que je supervise. C’est aussi mon terrain pour apprendre Rust, après près de 5 ans de TypeScript et un passé en C. Chaque décision est consignée dans un ADR.',
  null,
  array[
    'Livré (version 0.3.0) : boucle texte avec appel d’outils, confirmation avant toute action qui écrit, liste blanche d’actions, journal d’audit',
    'À venir : la voix, puis le pilotage de mes outils de développement et de mes agents, mes notes, mes tâches et mon agenda',
    'À terme : Jarvis pourra s’appuyer sur Spillway pour lancer et suivre mes environnements de développement',
    'Vie privée : le mot-clé est détecté en local, aucun son ne quitte la machine avant « Jarvis »',
    'Sécurité : confirmation avant toute action sensible, et le modèle ne peut jamais générer de commande shell libre',
    'Accessibilité : la voix d’abord, jamais la voix seule, avec transcription affichée et interface visant WCAG 2.2 AA'
  ]
from projects p
where p.slug = 'jarvis'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'en',
  'Jarvis',
  -- EN : à relire
  'Personal voice assistant for my workstation: I say “Jarvis”, give an instruction, and it runs it as soon as I stop talking.',
  -- EN : à relire
  'Personal voice assistant for my workstation, in Rust.',
  -- EN : à relire
  'Built with AI agents that I supervise. It is also my playground for learning Rust, after nearly 5 years of TypeScript and a background in C. Every decision is recorded in an ADR.',
  null,
  array[
    -- EN : à relire
    'Delivered (version 0.3.0): text loop with tool calling, confirmation before any action that writes, allowlist of actions, audit log',
    -- EN : à relire
    'Coming next: voice, then control of my development tools and my agents, my notes, my tasks and my calendar',
    -- EN : à relire
    'Eventually: Jarvis will be able to rely on Spillway to launch and monitor my development environments',
    -- EN : à relire
    'Privacy: the wake word is detected locally, no audio leaves the machine before “Jarvis”',
    -- EN : à relire
    'Security: confirmation before any sensitive action, and the model can never generate a free-form shell command',
    -- EN : à relire
    'Accessibility: voice first, never voice only, with an on-screen transcript and an interface targeting WCAG 2.2 AA'
  ]
from projects p
where p.slug = 'jarvis'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

-- site-v3
insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'fr',
  'Site personnel V3',
  'Troisième version de mon site personnel, en ligne depuis novembre 2026, en français et en anglais : celui que vous consultez.',
  null,
  'Développée avec une équipe d’agents IA spécialisés (architecture, développement, tests, revues de code, de sécurité et d’accessibilité), par lots et pull requests, avec des garde-fous qui protègent les tests.',
  null,
  '{}'
from projects p
where p.slug = 'site-v3'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'en',
  -- EN : à relire
  'Personal website V3',
  -- EN : à relire
  'Third version of my personal website, online since November 2026, in French and English: the one you are reading.',
  null,
  -- EN : à relire
  'Built with a team of specialised AI agents (architecture, development, tests, code, security and accessibility reviews), in batches and pull requests, with guardrails that protect the tests.',
  null,
  '{}'
from projects p
where p.slug = 'site-v3'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

-- site-v2
insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'fr',
  'Site personnel V2',
  'Deuxième version de mon site personnel, avec un back-end et une base de données.',
  null,
  null,
  null,
  '{}'
from projects p
where p.slug = 'site-v2'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'en',
  -- EN : à relire
  'Personal website V2',
  -- EN : à relire
  'Second version of my personal website, with a back end and a database.',
  null,
  null,
  null,
  '{}'
from projects p
where p.slug = 'site-v2'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

-- site-v1
insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'fr',
  'Site personnel V1',
  'Première version de mon site personnel, développée sans framework.',
  null,
  null,
  null,
  '{}'
from projects p
where p.slug = 'site-v1'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;

insert into projects_translations (project_id, locale, title, description, short, how, note, points)
select p.id, 'en',
  -- EN : à relire
  'Personal website V1',
  -- EN : à relire
  'First version of my personal website, built without a framework.',
  null,
  null,
  null,
  '{}'
from projects p
where p.slug = 'site-v1'
on conflict (project_id, locale) do update set
  title = excluded.title,
  description = excluded.description,
  image_alt = excluded.image_alt,
  short = excluded.short,
  how = excluded.how,
  note = excluded.note,
  points = excluded.points;
