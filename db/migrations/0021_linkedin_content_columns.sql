-- BF-25 (brief du lot 119, contenu aligné sur LinkedIn) : deux colonnes additives.
-- `main_stack_note` : précision affichée à côté d'une compétence de la stack principale (« en cours
-- d'approfondissement »), traduite ; null = pas de précision, vide refusé. Repli par ligne avec `name`.
-- `original_locale` : langue dans laquelle la recommandation a été écrite ; les autres langues sont des
-- traductions, et le contrat rend alors le texte d'origine (`Recommendation.original`, BF-24).

alter table skills_translations
  add column main_stack_note text,
  add constraint skills_translations_main_stack_note_check check (main_stack_note <> '');

alter table recommendations
  add column original_locale locale_code not null default 'fr';
