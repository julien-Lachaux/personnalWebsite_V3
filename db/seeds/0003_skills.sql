-- Groupes de compétences (7 catégories du CV, novembre 2026) et compétences.
-- Niveaux : 3 partout (point ouvert P2) ; icônes : slug devicon quand il existe, sinon slug
-- de la compétence avec icon_path null (point ouvert P3).
-- main_stack_order : rang dans la stack principale du site (BF-3), null pour les autres compétences.
-- Lot 119 (BF-25) : ordre des technos et rangée de stack du profil selon la planche v8 ; les technos
-- absentes de la planche restent, en fin de groupe (des expériences et la section IA les référencent).
-- main_stack_note (traduite) : précision affichée à côté d'une compétence de la stack principale.

insert into skill_groups (slug, sort_order, published)
values
  ('languages-frameworks', 1, true),
  ('data-messaging', 2, true),
  ('integration-etl', 3, true),
  ('analytics', 4, true),
  ('applied-ai', 5, true),
  ('devops', 6, true),
  ('practices', 7, true)
on conflict (slug) do update set
  sort_order = excluded.sort_order,
  published = excluded.published;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'fr',
  'Langages et frameworks',
  null
from skill_groups p
where p.slug = 'languages-frameworks'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'en',
  -- EN : à relire
  'Languages and frameworks',
  null
from skill_groups p
where p.slug = 'languages-frameworks'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'fr',
  'Données et messagerie',
  null
from skill_groups p
where p.slug = 'data-messaging'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'en',
  -- EN : à relire
  'Data and messaging',
  null
from skill_groups p
where p.slug = 'data-messaging'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'fr',
  'Intégration et ETL',
  null
from skill_groups p
where p.slug = 'integration-etl'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'en',
  -- EN : à relire
  'Integration and ETL',
  null
from skill_groups p
where p.slug = 'integration-etl'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'fr',
  'Analytics',
  null
from skill_groups p
where p.slug = 'analytics'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'en',
  'Analytics',
  null
from skill_groups p
where p.slug = 'analytics'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'fr',
  'IA appliquée',
  null
from skill_groups p
where p.slug = 'applied-ai'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'en',
  -- EN : à relire
  'Applied AI',
  null
from skill_groups p
where p.slug = 'applied-ai'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'fr',
  'DevOps',
  null
from skill_groups p
where p.slug = 'devops'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'en',
  'DevOps',
  null
from skill_groups p
where p.slug = 'devops'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'fr',
  'Pratiques',
  null
from skill_groups p
where p.slug = 'practices'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skill_groups_translations (skill_group_id, locale, name, description)
select p.id, 'en',
  -- EN : à relire
  'Practices',
  null
from skill_groups p
where p.slug = 'practices'
on conflict (skill_group_id, locale) do update set name = excluded.name, description = excluded.description;

insert into skills (slug, group_id, level, icon, icon_path, sort_order, published, main_stack_order)
select v.slug, g.id, 3, v.icon, null, v.sort_order, true, v.main_stack_order
from (values
  ('typescript', 'typescript', 1, 1),
  ('javascript', 'javascript', 2, null::smallint),
  ('nodejs', 'nodejs', 3, 4),
  ('nestjs', 'nestjs', 4, 2),
  ('vuejs', 'vuejs', 5, 3),
  ('react', 'react', 6, null::smallint),
  ('php', 'php', 7, null::smallint),
  ('symfony', 'symfony', 8, null::smallint),
  ('elysia', 'elysia', 9, null::smallint),
  ('solidjs', 'solidjs', 10, null::smallint),
  ('html5', 'html5', 11, null::smallint),
  ('css', 'css3', 12, null::smallint),
  ('rust', 'rust', 13, 10)
) as v (slug, icon, sort_order, main_stack_order)
join skill_groups g on g.slug = 'languages-frameworks'
on conflict (slug) do update set
  group_id = excluded.group_id,
  level = excluded.level,
  icon = excluded.icon,
  icon_path = excluded.icon_path,
  sort_order = excluded.sort_order,
  published = excluded.published,
  main_stack_order = excluded.main_stack_order;

insert into skills (slug, group_id, level, icon, icon_path, sort_order, published, main_stack_order)
select v.slug, g.id, 3, v.icon, null, v.sort_order, true, v.main_stack_order
from (values
  ('postgresql', 'postgresql', 1, 5),
  ('mysql', 'mysql', 2, null::smallint),
  ('redis', 'redis', 3, null::smallint),
  ('clickhouse', 'clickhouse', 4, null::smallint),
  ('kafka', 'apachekafka', 5, 6),
  ('rabbitmq', 'rabbitmq', 6, null::smallint),
  ('mongodb', 'mongodb', 7, null::smallint)
) as v (slug, icon, sort_order, main_stack_order)
join skill_groups g on g.slug = 'data-messaging'
on conflict (slug) do update set
  group_id = excluded.group_id,
  level = excluded.level,
  icon = excluded.icon,
  icon_path = excluded.icon_path,
  sort_order = excluded.sort_order,
  published = excluded.published,
  main_stack_order = excluded.main_stack_order;

insert into skills (slug, group_id, level, icon, icon_path, sort_order, published, main_stack_order)
select v.slug, g.id, 3, v.icon, null, v.sort_order, true, v.main_stack_order
from (values
  ('streamsets', 'streamsets', 1, null::smallint),
  ('rest-api', 'rest-api', 2, null::smallint),
  ('magento', 'magento', 3, null::smallint),
  ('ecommerce-integrations', 'ecommerce-integrations', 4, null::smallint)
) as v (slug, icon, sort_order, main_stack_order)
join skill_groups g on g.slug = 'integration-etl'
on conflict (slug) do update set
  group_id = excluded.group_id,
  level = excluded.level,
  icon = excluded.icon,
  icon_path = excluded.icon_path,
  sort_order = excluded.sort_order,
  published = excluded.published,
  main_stack_order = excluded.main_stack_order;

insert into skills (slug, group_id, level, icon, icon_path, sort_order, published, main_stack_order)
select v.slug, g.id, 3, v.icon, null, v.sort_order, true, v.main_stack_order
from (values
  ('posthog', 'posthog', 1, null::smallint),
  ('google-analytics', 'google-analytics', 2, null::smallint),
  ('adobe-analytics', 'adobe-analytics', 3, null::smallint)
) as v (slug, icon, sort_order, main_stack_order)
join skill_groups g on g.slug = 'analytics'
on conflict (slug) do update set
  group_id = excluded.group_id,
  level = excluded.level,
  icon = excluded.icon,
  icon_path = excluded.icon_path,
  sort_order = excluded.sort_order,
  published = excluded.published,
  main_stack_order = excluded.main_stack_order;

insert into skills (slug, group_id, level, icon, icon_path, sort_order, published, main_stack_order)
select v.slug, g.id, 3, v.icon, null, v.sort_order, true, v.main_stack_order
from (values
  ('ocr', 'ocr', 1, null::smallint),
  ('mastra', 'mastra', 2, 8),
  ('agentic-development', 'agentic-development', 3, null::smallint),
  ('ai-features', 'ai-features', 4, null::smallint),
  ('ai-daily-use', 'ai-daily-use', 5, null::smallint)
) as v (slug, icon, sort_order, main_stack_order)
join skill_groups g on g.slug = 'applied-ai'
on conflict (slug) do update set
  group_id = excluded.group_id,
  level = excluded.level,
  icon = excluded.icon,
  icon_path = excluded.icon_path,
  sort_order = excluded.sort_order,
  published = excluded.published,
  main_stack_order = excluded.main_stack_order;

insert into skills (slug, group_id, level, icon, icon_path, sort_order, published, main_stack_order)
select v.slug, g.id, 3, v.icon, null, v.sort_order, true, v.main_stack_order
from (values
  ('docker', 'docker', 1, 9),
  ('kubernetes', 'kubernetes', 2, 7),
  ('managed-cloud-deployment', 'managed-cloud-deployment', 3, null::smallint)
) as v (slug, icon, sort_order, main_stack_order)
join skill_groups g on g.slug = 'devops'
on conflict (slug) do update set
  group_id = excluded.group_id,
  level = excluded.level,
  icon = excluded.icon,
  icon_path = excluded.icon_path,
  sort_order = excluded.sort_order,
  published = excluded.published,
  main_stack_order = excluded.main_stack_order;

insert into skills (slug, group_id, level, icon, icon_path, sort_order, published, main_stack_order)
select v.slug, g.id, 3, v.icon, null, v.sort_order, true, v.main_stack_order
from (values
  ('agile', 'agile', 1, null::smallint),
  ('git', 'git', 2, null::smallint),
  ('production-operations', 'production-operations', 3, null::smallint)
) as v (slug, icon, sort_order, main_stack_order)
join skill_groups g on g.slug = 'practices'
on conflict (slug) do update set
  group_id = excluded.group_id,
  level = excluded.level,
  icon = excluded.icon,
  icon_path = excluded.icon_path,
  sort_order = excluded.sort_order,
  published = excluded.published,
  main_stack_order = excluded.main_stack_order;

insert into skills_translations (skill_id, locale, name, main_stack_note)
select s.id, 'fr', v.name, v.main_stack_note
from (values
  ('typescript', 'TypeScript', null::text),
  ('javascript', 'JavaScript', null),
  ('nodejs', 'Node.js', null),
  ('nestjs', 'NestJS', null),
  ('vuejs', 'Vue.js (2 et 3)', null),
  ('react', 'React', null),
  ('php', 'PHP', null),
  ('symfony', 'Symfony', null),
  ('elysia', 'Elysia.js', null),
  ('solidjs', 'Solid.js', null),
  ('html5', 'HTML5', null),
  ('css', 'CSS', null),
  ('rust', 'Rust', 'en cours d’approfondissement'),
  ('postgresql', 'PostgreSQL', null),
  ('mysql', 'MySQL', null),
  ('redis', 'Redis', null),
  ('clickhouse', 'ClickHouse', null),
  ('kafka', 'Apache Kafka', null),
  ('rabbitmq', 'RabbitMQ', null),
  ('mongodb', 'MongoDB', null),
  ('streamsets', 'StreamSets', null),
  ('rest-api', 'API REST', null),
  ('ecommerce-integrations', 'Intégrations e-commerce', null),
  ('magento', 'Magento', null),
  ('posthog', 'PostHog', null),
  ('google-analytics', 'Google Analytics', null),
  ('adobe-analytics', 'Adobe Analytics', null),
  ('ai-features', 'Intégration de fonctionnalités d''IA', null),
  ('ocr', 'OCR', null),
  ('agentic-development', 'Développement agentique', null),
  ('mastra', 'Mastra', null),
  ('ai-daily-use', 'Usage quotidien de l''IA en développement', null),
  ('docker', 'Docker', null),
  ('kubernetes', 'Kubernetes', null),
  ('managed-cloud-deployment', 'Cloud managé', null),
  ('agile', 'Méthodes agiles', null),
  ('git', 'Git', null),
  ('production-operations', 'Diagnostic en production', null)
) as v (slug, name, main_stack_note)
left join skills s on s.slug = v.slug -- left join : un slug inconnu viole not null au lieu d'être ignoré
on conflict (skill_id, locale) do update set name = excluded.name, main_stack_note = excluded.main_stack_note;

insert into skills_translations (skill_id, locale, name, main_stack_note)
select s.id, 'en', v.name, v.main_stack_note
from (values
  ('typescript', 'TypeScript', null::text),
  ('javascript', 'JavaScript', null),
  ('nodejs', 'Node.js', null),
  ('nestjs', 'NestJS', null),
  -- EN : à relire
  ('vuejs', 'Vue.js (2 and 3)', null),
  ('react', 'React', null),
  ('php', 'PHP', null),
  ('symfony', 'Symfony', null),
  ('elysia', 'Elysia.js', null),
  ('solidjs', 'Solid.js', null),
  ('html5', 'HTML5', null),
  ('css', 'CSS', null),
  -- EN : à relire
  ('rust', 'Rust', 'deepening my skills'),
  ('postgresql', 'PostgreSQL', null),
  ('mysql', 'MySQL', null),
  ('redis', 'Redis', null),
  ('clickhouse', 'ClickHouse', null),
  ('kafka', 'Apache Kafka', null),
  ('rabbitmq', 'RabbitMQ', null),
  ('mongodb', 'MongoDB', null),
  ('streamsets', 'StreamSets', null),
  -- EN : à relire
  ('rest-api', 'REST API', null),
  -- EN : à relire
  ('ecommerce-integrations', 'E-commerce integrations', null),
  ('magento', 'Magento', null),
  ('posthog', 'PostHog', null),
  ('google-analytics', 'Google Analytics', null),
  ('adobe-analytics', 'Adobe Analytics', null),
  -- EN : à relire
  ('ai-features', 'AI feature integration', null),
  ('ocr', 'OCR', null),
  -- EN : à relire
  ('agentic-development', 'Agentic development', null),
  ('mastra', 'Mastra', null),
  -- EN : à relire
  ('ai-daily-use', 'Daily use of AI in development', null),
  ('docker', 'Docker', null),
  ('kubernetes', 'Kubernetes', null),
  -- EN : à relire
  ('managed-cloud-deployment', 'Managed cloud', null),
  -- EN : à relire
  ('agile', 'Agile methods', null),
  ('git', 'Git', null),
  -- EN : à relire
  ('production-operations', 'Production troubleshooting', null)
) as v (slug, name, main_stack_note)
left join skills s on s.slug = v.slug -- left join : un slug inconnu viole not null au lieu d'être ignoré
on conflict (skill_id, locale) do update set name = excluded.name, main_stack_note = excluded.main_stack_note;
