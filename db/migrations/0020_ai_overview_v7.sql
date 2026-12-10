-- BF-20 (brief back-007) : section « IA » du handoff v7, tuile et page, sur ai_overview_translations.
-- Textes simples en colonnes ; les sept parties de la page dans `page_parts` (jsonb), dont la forme est
-- le schéma Zod `AiOverviewPagePartsSchema` (clés camelCase), validé par le dépôt à chaque lecture.
-- Les anciennes colonnes (title, in_product_*, daily_*) et ai_overview_skills restent jusqu'à BF-23.

-- Ce contenu appartient au seed 0007, rejoué par `db:seed` juste après (`db:seed` refuse une migration
-- en attente) : sans cette suppression, les colonnes `not null` ne s'ajouteraient pas à une base de
-- développement déjà seedée. La ligne ai_overview (id = 1) et ses étiquettes restent.
delete from ai_overview_translations;

alter table ai_overview_translations
  -- Lignes de l'étiquette de la tuile : au moins une, aucune vide ni nulle (même motif que taglines).
  add column tile_tags text[] not null,
  -- Accroche de la tuile en deux moitiés, puis une fin éventuelle (vide permis).
  add column tile_hook_lead text not null,
  add column tile_hook_emphasis text not null,
  add column tile_hook_tail text not null,
  add column tile_text text not null,
  add column tile_button text not null,
  -- Titre de la page, même découpe que l'accroche.
  add column page_title_lead text not null,
  add column page_title_emphasis text not null,
  add column page_title_tail text not null,
  add column page_intro text not null,
  add column page_closing_question text not null,
  -- Les sept parties de la page, texte brut partout.
  add column page_parts jsonb not null,
  add constraint ai_overview_translations_tile_tags_check check (
    cardinality(tile_tags) >= 1
    and array_position(tile_tags, '') is null
    and array_position(tile_tags, null::text) is null
  ),
  add constraint ai_overview_translations_tile_hook_lead_check check (tile_hook_lead <> ''),
  add constraint ai_overview_translations_tile_hook_emphasis_check check (tile_hook_emphasis <> ''),
  add constraint ai_overview_translations_tile_text_check check (tile_text <> ''),
  add constraint ai_overview_translations_tile_button_check check (tile_button <> ''),
  add constraint ai_overview_translations_page_title_lead_check check (page_title_lead <> ''),
  add constraint ai_overview_translations_page_title_emphasis_check check (page_title_emphasis <> ''),
  add constraint ai_overview_translations_page_intro_check check (page_intro <> ''),
  add constraint ai_overview_translations_page_closing_question_check check (
    page_closing_question <> ''
  ),
  add constraint ai_overview_translations_page_parts_check check (
    jsonb_typeof(page_parts) = 'object'
    and page_parts ?& array['method', 'team', 'guardrails', 'tools', 'example', 'level', 'product']
  );
