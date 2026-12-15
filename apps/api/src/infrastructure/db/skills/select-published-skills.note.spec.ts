import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it } from 'vitest';

import { type DrizzleDatabaseClient } from '../drizzle-database-client.js';
import * as schema from '../schema/index.js';
import { DrizzleSkillsRepository } from './drizzle-skills.repository.js';

describe('requête de base des compétences : mainStackNote (BF-26)', () => {
  it('suit le repli par ligne et la sert telle quelle, null compris', async () => {
    const queries: string[] = [];
    const db = drizzle(
      (query) => {
        queries.push(query);
        return Promise.resolve({
          rows: [
            ['rust', 'Rust', 2, 'rust', null, 'langages', 10, 'en cours'],
            ['php', 'PHP', 3, 'php', null, 'langages', null, null],
          ],
        });
      },
      { schema },
    );

    const skills = await new DrizzleSkillsRepository({
      db,
    } as unknown as DrizzleDatabaseClient).findAllPublished('en');

    expect(queries[0]).toContain(
      'case when "skills_translations_en"."locale" is null then "skills_translations_fr"."main_stack_note" else "skills_translations_en"."main_stack_note" end',
    );
    expect(skills.map((skill) => [skill.slug, skill.mainStackNote])).toEqual([
      ['rust', 'en cours'],
      ['php', null],
    ]);
  });
});
