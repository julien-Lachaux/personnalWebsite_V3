-- BF-31 (lot 121) : page « IA » v8, ajoutée à côté de la page v7 (changement additif). Toute la page
-- (titre, chapeau, six parties, appel final) tient dans `page_v8` (jsonb), dont la forme est le schéma
-- Zod `AiOverviewPageV8Schema` (clés camelCase). Les colonnes v7 restent jusqu'au lot de nettoyage.

-- Ce contenu appartient au seed 0007, rejoué par `db:seed` juste après (`db:seed` refuse une migration
-- en attente) : sans cette suppression, la colonne `not null` ne s'ajouterait pas à une base de
-- développement déjà seedée. La ligne ai_overview (id = 1) et ses étiquettes restent.
delete from ai_overview_translations;

alter table ai_overview_translations
  add column page_v8 jsonb not null,
  add constraint ai_overview_translations_page_v8_check check (
    jsonb_typeof(page_v8) = 'object'
    and page_v8 ?& array[
      'title', 'intro', 'level', 'method', 'loops', 'team', 'examples', 'product', 'closingQuestion'
    ]
  );
