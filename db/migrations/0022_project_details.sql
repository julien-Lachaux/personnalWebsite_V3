-- BF-28 (lot 120) : détail des projets (avancement, période, part de l'IA, stack courte, textes).
-- Ajout seul : aucune colonne existante n'est retirée. Les libellés de période sont mis en forme par le
-- front, la base ne garde que des dates au premier jour du mois.

create type project_status as enum ('in_progress', 'done');

create type project_ai_share as enum ('agents', 'hand');

alter table projects
  add column status project_status not null,
  add column started_on date not null,
  -- null : « aujourd'hui ».
  add column ended_on date,
  -- null : sans objet.
  add column ai_share project_ai_share,
  -- Libellés courts non traduits, dans l'ordre d'affichage ; aucun vide, liste vide permise.
  add column stack_labels text[] not null default '{}',
  add constraint projects_started_on_check check (extract(day from started_on) = 1),
  add constraint projects_ended_on_check check (extract(day from ended_on) = 1),
  add constraint projects_period_check check (ended_on >= started_on),
  add constraint projects_stack_labels_check check (
    array_position(stack_labels, '') is null
    and array_position(stack_labels, null::text) is null
  );

alter table projects_translations
  add column short text,
  add column how text,
  add column note text,
  -- Points à déplier, dans l'ordre ; aucun vide, liste vide permise.
  add column points text[] not null default '{}',
  add constraint projects_translations_short_check check (short <> ''),
  add constraint projects_translations_how_check check (how <> ''),
  add constraint projects_translations_note_check check (note <> ''),
  add constraint projects_translations_points_check check (
    array_position(points, '') is null
    and array_position(points, null::text) is null
  );
