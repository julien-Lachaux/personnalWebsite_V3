-- Recommandations professionnelles (BF-4, brief back-001) : les trois citations du handoff v6, dans
-- l'ordre d'affichage, textes repris à l'identique (coquilles comprises).
-- Langue d'origine : `fr` pour les trois. `original_locale` est omis à l'insertion (défaut `fr`) et remis
-- à sa valeur à chaque rejeu. Traductions `en` de la planche v8 (lot 119, BF-25) : à relire.
-- published = true : écart au brief (qui demandait false tant que les auteurs n'avaient pas donné leur
-- accord). Décision de Julien le 19 novembre 2026 : ces recommandations sont déjà publiques sur
-- LinkedIn, aucun accord n'est nécessaire.

insert into recommendations (slug, author_name, recommended_on, sort_order, published)
values
  ('alexis-coudeyras', 'Alexis Coudeyras', '2025-12-08', 1, true),
  ('steeve-chevry', 'Steeve Chevry', '2020-11-04', 2, true),
  ('eric-bisceglia', 'Eric Bisceglia', '2020-09-25', 3, true)
on conflict (slug) do update set
  author_name = excluded.author_name,
  recommended_on = excluded.recommended_on,
  sort_order = excluded.sort_order,
  published = excluded.published,
  original_locale = excluded.original_locale;

-- alexis-coudeyras
insert into recommendations_translations (recommendation_id, locale, author_role, relationship, paragraphs)
select p.id, 'fr',
  'CTO',
  'Responsable direct de Julien',
  array[
    'Julien a été recruté chez Contentsquare pour un poste de liaison entre l''équipe support et l''équipe tech.',
    'Il s''agissait d''investiguer nos problèmes les plus complexes, impliquant différentes équipes (Data, App et des solutions tierces) avec de fortes volumétries et sur lesquelles on avait beaucoup de mal à avancer.',
    'C''était un poste inconfortable car unique chez Contentsquare, très transverse et donc sans appui managérial évident.',
    'Julien a su très vite s''approprier la forte complexité technique des différentes stack (Clickhouse, nodejs, kubernetes, adobe et google analytics), nouer une relation professionnelle forte avec l''ensemble des équipes.',
    'Il a su par la suite créer des outils pour systématiser sa méthode d''investigation pour que l''équipe support puisse être autonome.',
    'Cette mission a été un gros succès pour Contentsquare.'
  ]
from recommendations p
where p.slug = 'alexis-coudeyras'
on conflict (recommendation_id, locale) do update set author_role = excluded.author_role, relationship = excluded.relationship, paragraphs = excluded.paragraphs;

insert into recommendations_translations (recommendation_id, locale, author_role, relationship, paragraphs)
select p.id, 'en',
  'CTO',
  -- EN : à relire
  'Julien’s direct manager',
  array[
    -- EN : à relire
    'Julien was hired at Contentsquare for a liaison role between the support team and the tech team.',
    -- EN : à relire
    'The job was to investigate our most complex problems, involving several teams (Data, App and third-party solutions) with very large volumes, on which we were struggling to make progress.',
    -- EN : à relire
    'It was an uncomfortable position because it was unique at Contentsquare, highly cross-functional and therefore without obvious managerial backing.',
    -- EN : à relire
    'Julien very quickly mastered the high technical complexity of the various stacks (ClickHouse, Node.js, Kubernetes, Adobe and Google Analytics) and built a strong working relationship with all the teams.',
    -- EN : à relire
    'He then created tools to systematise his investigation method so that the support team could work autonomously.',
    -- EN : à relire
    'This assignment was a great success for Contentsquare.'
  ]
from recommendations p
where p.slug = 'alexis-coudeyras'
on conflict (recommendation_id, locale) do update set author_role = excluded.author_role, relationship = excluded.relationship, paragraphs = excluded.paragraphs;

-- steeve-chevry
insert into recommendations_translations (recommendation_id, locale, author_role, relationship, paragraphs)
select p.id, 'fr',
  'CTO de transition & CTO as a service',
  'Responsable direct de Julien',
  array[
    'Julien, malgré son manque d''expérience lors de son arrivée dans mon équipe, a été extrêmement rapide à s''intégrer et à appréhender nos technologies.',
    'Il a sur faire preuve de sérieux, d''investissement et a été curieux et intéressé même par les aspects les moins excitants de ses responsabilités.',
    'Il a montré une extraordinaire qualité d''adaptation et d''apprentissage, et n''a jamais eu peur du moindre challenge. Il se donne toujours à fond dans ce qu''il produit, et j''ai toujours été extrêmement satisfait de la qualité de nos échanges, et du travail fournis.',
    'Pour conclure, je recommanderais fortement Julien, surtout qu''il sait être autonome et être force de proposition, et est très efficace en télétravail, ce qui est une vrai force et une qualité indéniable de nos jours.'
  ]
from recommendations p
where p.slug = 'steeve-chevry'
on conflict (recommendation_id, locale) do update set author_role = excluded.author_role, relationship = excluded.relationship, paragraphs = excluded.paragraphs;

insert into recommendations_translations (recommendation_id, locale, author_role, relationship, paragraphs)
select p.id, 'en',
  -- EN : à relire
  'Interim CTO & CTO as a service',
  -- EN : à relire
  'Julien’s direct manager',
  array[
    -- EN : à relire
    'Despite his lack of experience when he joined my team, Julien was extremely quick to settle in and get to grips with our technologies.',
    -- EN : à relire
    'He showed seriousness and commitment, and was curious and interested even in the least exciting aspects of his responsibilities.',
    -- EN : à relire
    'He showed an extraordinary ability to adapt and learn, and was never afraid of any challenge. He always gives his all in what he produces, and I have always been extremely satisfied with the quality of our exchanges and of the work delivered.',
    -- EN : à relire
    'To conclude, I would strongly recommend Julien, all the more so as he works autonomously, comes forward with proposals, and is very effective when working remotely, which is a real strength and an undeniable quality these days.'
  ]
from recommendations p
where p.slug = 'steeve-chevry'
on conflict (recommendation_id, locale) do update set author_role = excluded.author_role, relationship = excluded.relationship, paragraphs = excluded.paragraphs;

-- eric-bisceglia
insert into recommendations_translations (recommendation_id, locale, author_role, relationship, paragraphs)
select p.id, 'fr',
  'Consulting technique',
  'Responsable direct de Julien',
  array[
    'Pendant le temps que j''ai eu Julien dans mon équipe, j''ai été systématiquement impressionné par sa capacité à prendre en main des sujets qui lui sont étrangers. Il a par exemple su devenir notre expert Streamsets en quelques mois d''utilisation de la plateforme, ou travailler efficacement avec du legacy iOS en une journée alors qu''il n''y connaissait rien. Via ce talent d''adaptabilité, de montée en compétence express, et de debug de l''impossible, il a sauvé plus d''une fois la peau de notre équipe TMA, qui devait régulièrement prendre dans son scope sans avertissement préalable de nouveaux sujets complexes sur lesquels nous n''avions pas encore eu le temps de monter en expertise.'
  ]
from recommendations p
where p.slug = 'eric-bisceglia'
on conflict (recommendation_id, locale) do update set author_role = excluded.author_role, relationship = excluded.relationship, paragraphs = excluded.paragraphs;

insert into recommendations_translations (recommendation_id, locale, author_role, relationship, paragraphs)
select p.id, 'en',
  -- EN : à relire
  'Technical consulting',
  -- EN : à relire
  'Julien’s direct manager',
  array[
    -- EN : à relire
    'During the time I had Julien on my team, I was consistently impressed by his ability to take on subjects that were foreign to him. For example, he became our StreamSets expert within a few months of using the platform, and managed to work effectively on legacy iOS code within a day although he knew nothing about it. Through this talent for adaptability, lightning-fast upskilling and debugging the impossible, he saved the skin of our application maintenance team more than once, a team that regularly had to take on new complex subjects without warning, on which we had not yet had time to build expertise.'
  ]
from recommendations p
where p.slug = 'eric-bisceglia'
on conflict (recommendation_id, locale) do update set author_role = excluded.author_role, relationship = excluded.relationship, paragraphs = excluded.paragraphs;
