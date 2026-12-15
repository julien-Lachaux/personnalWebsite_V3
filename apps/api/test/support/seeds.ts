/** Seeds de test : copie de ceux du dépôt, complétée de données propres au test (lot 122). */
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { seedsDirectory } from './database.js';

/**
 * Copie les seeds dans `directory` (vidé d'abord). `add` ajoute un dernier fichier `0099_qa.sql` ;
 * `withoutTable` retire les fichiers qui écrivent dans cette table.
 */
export async function seedsCopy(
  directory: string,
  { add, withoutTable }: { add?: string; withoutTable?: string },
): Promise<string> {
  await rm(directory, { recursive: true, force: true });
  await cp(seedsDirectory, directory, { recursive: true });
  if (withoutTable !== undefined) {
    const writes = new RegExp(`insert into ${withoutTable}\\b`);
    for (const entry of await readdir(directory)) {
      const path = join(directory, entry);
      if (writes.test(await readFile(path, 'utf8'))) {
        await rm(path);
      }
    }
  }
  if (add !== undefined) {
    await writeFile(join(directory, '0099_qa.sql'), add);
  }
  return directory;
}

/** Un groupe `qa-groupe`, avec sa traduction fr. */
export const QA_GROUP = `
insert into skill_groups (slug, sort_order, published) values ('qa-groupe', 1000, true)
on conflict (slug) do update set sort_order = excluded.sort_order;
insert into skill_groups_translations (skill_group_id, locale, name)
select id, 'fr', 'Groupe QA' from skill_groups where slug = 'qa-groupe'
on conflict (skill_group_id, locale) do update set name = excluded.name;
`;

/** Une compétence du groupe `qa-groupe`, avec sa traduction fr et, au besoin, un rang de stack. */
export function qaSkill(slug: string, mainStackOrder: number | null = null): string {
  return `
insert into skills (slug, group_id, level, icon, sort_order, main_stack_order)
select '${slug}', id, 3, 'x', 1, ${mainStackOrder ?? 'null::smallint'}
from skill_groups where slug = 'qa-groupe'
on conflict (slug) do update set
  group_id = excluded.group_id, main_stack_order = excluded.main_stack_order;
insert into skills_translations (skill_id, locale, name)
select id, 'fr', 'Compétence ${slug}' from skills where slug = '${slug}'
on conflict (skill_id, locale) do update set name = excluded.name;
`;
}

/** Une expérience `qa-experience` traduite dans les langues demandées. */
export function qaExperience(locales: readonly ('fr' | 'en')[] = ['fr']): string {
  const translations = locales.map(
    (locale) => `
insert into experiences_translations (experience_id, locale, job_title, summary)
select id, '${locale}', 'Poste ${locale}', 'Résumé ${locale}'
from experiences where slug = 'qa-experience'
on conflict (experience_id, locale) do update set job_title = excluded.job_title;`,
  );
  return `
insert into experiences (slug, kind, company, date_start)
values ('qa-experience', 'freelance', 'Société QA', '2000-01-01')
on conflict (slug) do update set company = excluded.company;
${translations.join('\n')}
`;
}

/** Liaison de `qa-experience` avec une compétence, désignée par son slug. */
export function qaLink(skillSlug: string): string {
  return `
insert into experience_skills (experience_id, skill_id, sort_order, shown_in_stack)
select e.id, s.id, 1, true from experiences e, skills s
where e.slug = 'qa-experience' and s.slug = '${skillSlug}'
on conflict (experience_id, skill_id) do update set sort_order = excluded.sort_order;
`;
}
