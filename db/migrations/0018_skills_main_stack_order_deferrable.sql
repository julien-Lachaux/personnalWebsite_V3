-- RCB-1 (revue de code finale du back, lot 64) : l'unicité du rang de la stack principale devient une
-- contrainte différée. L'index unique partiel de 0013 est vérifié ligne par ligne : les seeds, qui
-- réécrivent les rangs dans une seule transaction, échouaient dès qu'un rang changeait de compétence
-- (échange de deux rangs, rang d'une compétence retirée donné à une autre). Une contrainte
-- `deferrable initially deferred` se vérifie au `commit` : l'état final seul doit être sans doublon.
-- Même nom que l'index : le message d'erreur d'un doublon cite toujours `skills_main_stack_order_idx`.
-- Une contrainte unique ignore les valeurs nulles : plusieurs compétences hors stack restent permises.

drop index if exists skills_main_stack_order_idx;

alter table skills
  drop constraint if exists skills_main_stack_order_idx;

alter table skills
  add constraint skills_main_stack_order_idx unique (main_stack_order) deferrable initially deferred;
