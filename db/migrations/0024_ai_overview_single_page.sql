-- BF-35 (lot 125, décision de Julien du 15 déc. 2026) : la section « IA » n'a plus qu'une page, la v8.
-- Disparaissent : les colonnes de la section v6 (title, in_product_*, daily_*), celles de la page v7
-- (page_title_*, page_intro, page_closing_question, page_parts), avec leurs contraintes, et la table
-- ai_overview_skills avec son index. `page_v8` devient `page`, contrainte comprise (la contrainte suit
-- la colonne, seul son nom est à changer). Les lignes existantes gardent leur tuile et leur page.

drop table ai_overview_skills;

alter table ai_overview_translations
  drop column title,
  drop column in_product_label,
  drop column in_product_items,
  drop column daily_label,
  drop column daily_text,
  drop column page_title_lead,
  drop column page_title_emphasis,
  drop column page_title_tail,
  drop column page_intro,
  drop column page_closing_question,
  drop column page_parts;

alter table ai_overview_translations rename column page_v8 to page;

alter table ai_overview_translations
  rename constraint ai_overview_translations_page_v8_check to ai_overview_translations_page_check;
