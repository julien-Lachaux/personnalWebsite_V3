-- Profil de Julien : une seule ligne (id = 1), traduite en fr et en.
-- Aucune donnée de contact (e-mail, téléphone) : le contact est géré par le front.
-- Textes : planche v8 du handoff (lot 119, BF-25), sauf seeking_format_short, absent de la planche.
-- `intro` : les paragraphes de la planche, coupés en quatre, séparés par une ligne vide (texte brut),
-- avec des retours simples dans le dernier (D88).

insert into profile (id, first_name, last_name, picture_path, location)
values (1, 'Julien', 'Lachaux', '/images/profile/portrait.jpg', 'Melun, Île-de-France')
on conflict (id) do update set
  first_name = excluded.first_name,
  last_name = excluded.last_name,
  picture_path = excluded.picture_path,
  location = excluded.location;

insert into profile_translations (
  profile_id, locale, title, picture_alt,
  title_badge, taglines, intro, mission, current_activity,
  seeking_format, seeking_format_short, seeking_location, seeking_availability, cv_path
)
values (
  1,
  'fr',
  'Ingénieur en IA',
  'Portrait de Julien Lachaux',
  'senior',
  array[
    'Spécialité systèmes agentiques',
    'Numérique d’intérêt général'
  ],
  'Je code depuis l’âge de 11 ans, en autodidacte : d’abord en Visual Basic et en C, soit plus de vingt ans de pratique.

Développeur full-stack senior, en poste depuis 2017, je conçois aujourd’hui des produits qui intègrent l’IA : agents, lecture automatique de documents, automatisation de démarches.

En 2026 chez Nopillo, j’ai développé la lecture automatique de tickets de caisse et de factures, le remplissage automatique de déclarations fiscales, et participé au cadrage d’un agent de recommandation fiscale.

Avant cela, mon fil rouge : faire circuler la donnée entre des systèmes qui ne se parlent pas.
Chez Wynd, j’ai été référent de l’ETL StreamSets et accompagné les équipes sur leurs flux d’intégration.
Chez Contentsquare, j’ai diagnostiqué pendant deux ans les écarts de collecte entre outils d’analytics, outillé le support technique, puis rejoint l’équipe Intégrations en full-stack.',
  'Auprès d’associations, de structures de l’ESS ou du service public, pour mettre ce savoir-faire au service du numérique d’intérêt général.',
  'Bénévole deux jours par semaine sur un outil d’aide au parcours de soins, et de multiples projets personnels développés avec des agents IA.',
  'Temps partiel (3 jours par semaine) ou missions courtes',
  'Temps partiel ou freelance court',
  'Paris, Île-de-France ou à distance',
  'immédiatement',
  '/cv/CV-Julien-Lachaux-FR.pdf'
)
on conflict (profile_id, locale) do update set
  title = excluded.title,
  picture_alt = excluded.picture_alt,
  title_badge = excluded.title_badge,
  taglines = excluded.taglines,
  intro = excluded.intro,
  mission = excluded.mission,
  current_activity = excluded.current_activity,
  seeking_format = excluded.seeking_format,
  seeking_format_short = excluded.seeking_format_short,
  seeking_location = excluded.seeking_location,
  seeking_availability = excluded.seeking_availability,
  cv_path = excluded.cv_path;

insert into profile_translations (
  profile_id, locale, title, picture_alt,
  title_badge, taglines, intro, mission, current_activity,
  seeking_format, seeking_format_short, seeking_location, seeking_availability, cv_path
)
values (
  1,
  'en',
  -- EN : à relire
  'AI Engineer',
  -- EN : à relire
  'Portrait of Julien Lachaux',
  'senior',
  array[
    -- EN : à relire
    'Agentic systems specialist',
    -- EN : à relire
    'Public-interest tech'
  ],
  -- EN : à relire
  'I have been coding since I was 11, self-taught: first in Visual Basic and C, which makes more than twenty years of practice.

A senior full-stack developer, working professionally since 2017, I now build products that integrate AI: agents, automated document reading, automated administrative procedures.

In 2026 at Nopillo, I built the automated reading of receipts and invoices and the automatic filling of tax returns, and took part in scoping a tax recommendation agent.

Before that, my common thread: getting data to flow between systems that do not talk to each other.
At Wynd, I was the go-to person for the StreamSets ETL and supported teams on their integration flows.
At Contentsquare, I spent two years diagnosing data collection discrepancies between analytics tools, built tooling for technical support, then joined the Integrations team as a full-stack developer.',
  -- EN : à relire
  'With non-profits, social economy organisations or public services, to put this know-how to work for public-interest tech.',
  -- EN : à relire
  'Volunteering two days a week on a tool that supports care pathways, plus several personal projects built with AI agents.',
  -- EN : à relire
  'Part-time (3 days a week) or short assignments',
  -- EN : à relire
  'Part-time or short freelance',
  -- EN : à relire
  'Paris, Île-de-France or remote',
  -- EN : à relire
  'immediately',
  '/cv/CV-Julien-Lachaux-EN.pdf'
)
on conflict (profile_id, locale) do update set
  title = excluded.title,
  picture_alt = excluded.picture_alt,
  title_badge = excluded.title_badge,
  taglines = excluded.taglines,
  intro = excluded.intro,
  mission = excluded.mission,
  current_activity = excluded.current_activity,
  seeking_format = excluded.seeking_format,
  seeking_format_short = excluded.seeking_format_short,
  seeking_location = excluded.seeking_location,
  seeking_availability = excluded.seeking_availability,
  cv_path = excluded.cv_path;
