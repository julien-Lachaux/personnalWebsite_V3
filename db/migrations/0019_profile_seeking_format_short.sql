-- BF-18 (brief back-007) : ligne courte de la tuile Statut, par langue.
-- La colonne s'ajoute nullable, reprend `seeking_format` pour les lignes existantes (le seed 0001 la
-- remplace ensuite par le texte court), puis passe `not null` et non vide. Pas de nouvelle entité :
-- soft delete et repli par ligne du profil.

alter table profile_translations
  add column seeking_format_short text;

update profile_translations
set seeking_format_short = seeking_format;

alter table profile_translations
  alter column seeking_format_short set not null,
  add constraint profile_translations_seeking_format_short_check check (seeking_format_short <> '');
