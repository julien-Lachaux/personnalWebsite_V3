import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  listDeletedEntities,
  purgeDeletedEntities,
} from '../../src/infrastructure/db/deleted-entities.js';
import { runSeeds } from '../../src/infrastructure/db/seeds-runner.js';
import {
  migrationsDirectory,
  openTestSql,
  resetTestDatabase,
  seedsDirectory,
  testDatabaseUrl,
} from '../support/database.js';

/** BF-5 (brief back-001), BF-35 : tables ai_overview et ai_overview_translations. */
describe('section IA (BF-5, BF-35)', () => {
  let sql: Sql;
  let workDirectory: string;

  const run = (directory: string, log: (line: string) => void = () => undefined) =>
    runSeeds({ databaseUrl: testDatabaseUrl(), directory, migrationsDirectory, log });

  /** Seeds réels + un fichier de seed supplémentaire. */
  async function seedsPlus(statement: string): Promise<string> {
    const directory = join(workDirectory, 'seeds');
    await rm(directory, { recursive: true, force: true });
    await cp(seedsDirectory, directory, { recursive: true });
    await writeFile(join(directory, '0099_supplement.sql'), statement);
    return directory;
  }

  /** Colonnes `not null` d'une traduction et des valeurs valides, pour les insertions des tests. */
  const COLUMNS = `tile_tags, tile_hook_lead, tile_hook_emphasis, tile_hook_tail, tile_text,
    tile_button, page`;
  const VALUES = `array['T'], 'L', 'E', '', 'T', 'B',
    '{"title":{},"intro":"","level":{},"method":{},"loops":{},"team":{},"examples":{},"product":{},"closingQuestion":""}'::jsonb`;

  const insertTranslation = (locale: string) =>
    sql`
      insert into ai_overview_translations (ai_overview_id, locale, ${sql.unsafe(COLUMNS)})
      values (1, ${locale}, ${sql.unsafe(VALUES)})`;

  const enButton = async () => {
    const [row] = await sql<{ tile_button: string }[]>`
      select tile_button from ai_overview_translations where locale = 'en'`;
    return row?.tile_button;
  };

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  beforeEach(async () => {
    await resetTestDatabase();
    workDirectory = await mkdtemp(join(tmpdir(), 'siteperso-front-ai-'));
    return async () => {
      await rm(workDirectory, { recursive: true, force: true });
    };
  });

  describe('contraintes', () => {
    it('refuse toute ligne autre que id = 1', async () => {
      await expect(sql`insert into ai_overview (id) values (2)`).rejects.toThrow(
        /ai_overview_id_check/,
      );
      await expect(sql`insert into ai_overview (id) values (1)`).rejects.toThrow(
        /ai_overview_pkey/,
      );
    });

    it('refuse une locale hors fr/en et une seconde traduction de la même langue', async () => {
      await expect(insertTranslation('de')).rejects.toThrow(/locale_code_check/);
      await expect(insertTranslation('fr')).rejects.toThrow(/ai_overview_translations_pkey/);
    });

    it('supprime les traductions en cascade avec la section', async () => {
      await sql`delete from ai_overview where id = 1`;

      expect(await sql`select 1 from ai_overview_translations`).toHaveLength(0);
    });
  });

  describe('seed', () => {
    it('seede la ligne unique, non marquée supprimée, avec ses deux langues', async () => {
      const rows = await sql<{ id: number; deleted_at: Date | null }[]>`
        select id, deleted_at from ai_overview`;
      const locales = await sql<{ locale: string }[]>`
        select locale from ai_overview_translations order by locale`;

      expect(rows).toEqual([{ id: 1, deleted_at: null }]);
      expect(locales.map((row) => row.locale)).toEqual(['en', 'fr']);
    });

    it('seede sans le champ todo', async () => {
      const todo = await sql`
        select 1 from ai_overview_translations t where to_jsonb(t)::text ilike '%COMPLÉTER%'`;

      expect(todo).toHaveLength(0);
    });

    it('fournit une traduction en complète, avec le même nombre d’étiquettes que le fr', async () => {
      const rows = await sql<{ locale: string; count: number }[]>`
        select locale, cardinality(tile_tags)::int as count
        from ai_overview_translations order by locale`;

      const fr = rows.find((row) => row.locale === 'fr')?.count;
      expect(fr).toBeGreaterThan(0);
      expect(rows).toEqual([
        { locale: 'en', count: fr },
        { locale: 'fr', count: fr },
      ]);
      await expect(run(seedsDirectory)).resolves.toBeDefined();
    });

    it('accepte une section sans traduction en : le seed passe, le repli sert le fr', async () => {
      const directory = await seedsPlus(
        `insert into ai_overview_translations (ai_overview_id, locale, ${COLUMNS})
         values (1, 'fr', ${VALUES})
         on conflict (ai_overview_id, locale) do update set tile_button = excluded.tile_button;
         delete from ai_overview_translations where locale = 'en';`,
      );

      await expect(run(directory)).resolves.toBeDefined();
    });

    it('arrête le déploiement si la section n’a pas de traduction fr, sans rien appliquer', async () => {
      const directory = await seedsPlus(
        `delete from ai_overview_translations where locale = 'fr';`,
      );

      await expect(run(directory)).rejects.toThrow(
        /Traduction fr manquante.*ai_overview\/ai-overview/,
      );
      expect(await sql`select 1 from ai_overview_translations where locale = 'fr'`).toHaveLength(1);
    });
  });

  describe('convergence et soft delete', () => {
    it('supprime une traduction absente des seeds, quand les seeds écrivent la section', async () => {
      const directory = await seedsPlus('select 1;');
      await writeFile(
        join(directory, '0007_ai_overview.sql'),
        `insert into ai_overview (id) values (1) on conflict (id) do update set id = excluded.id;
         insert into ai_overview_translations (ai_overview_id, locale, ${COLUMNS})
         values (1, 'fr', ${VALUES})
         on conflict (ai_overview_id, locale) do update set tile_button = excluded.tile_button;`,
      );
      const lines: string[] = [];

      await run(directory, (line) => lines.push(line));

      expect(await enButton()).toBeUndefined();
      expect(lines.join('\n')).toContain(
        'ai_overview_translations : 1 ligne(s) absente(s) des seeds supprimée(s)',
      );
    });

    it('remplace une traduction ajoutée à la main par celle des seeds', async () => {
      const seeded = await enButton();
      await sql`delete from ai_overview_translations where locale = 'en'`;
      await insertTranslation('en');
      expect(await enButton()).not.toBe(seeded);

      await run(seedsDirectory);

      expect(await enButton()).toBe(seeded);
    });

    it('remet en service la section marquée supprimée, au prochain seed', async () => {
      await sql`update ai_overview set deleted_at = now() where id = 1`;
      const lines: string[] = [];

      await run(seedsDirectory, (line) => lines.push(line));

      const [row] = await sql<{ deleted_at: Date | null }[]>`select deleted_at from ai_overview`;
      expect(row?.deleted_at).toBeNull();
      expect(lines.join('\n')).toContain(
        'ai_overview : 1 entité(s) réapparue(s) dans les seeds, remise(s) en service (ai-overview)',
      );
    });

    it('annule aussi la remise en service quand la traduction fr manque', async () => {
      await sql`update ai_overview set deleted_at = now() where id = 1`;
      const directory = await seedsPlus(
        `delete from ai_overview_translations where locale = 'fr';`,
      );

      await expect(run(directory)).rejects.toThrow(/Traduction fr manquante/);
      expect(await sql`select 1 from ai_overview where deleted_at is not null`).toHaveLength(1);
    });

    it('db:deleted:list nomme la section marquée, db:deleted:purge la supprime avec ses traductions', async () => {
      await sql`update ai_overview set deleted_at = now() - interval '10 days' where id = 1`;
      const log = () => undefined;

      const listed = await listDeletedEntities({ databaseUrl: testDatabaseUrl(), log });
      const simulated = await purgeDeletedEntities({
        databaseUrl: testDatabaseUrl(),
        log,
        olderThanDays: 5,
        confirm: false,
      });
      const purged = await purgeDeletedEntities({
        databaseUrl: testDatabaseUrl(),
        log,
        olderThanDays: 5,
        confirm: true,
      });

      expect(listed.map((entity) => `${entity.table}/${entity.label}`)).toEqual([
        'ai_overview/ai-overview',
      ]);
      expect(simulated).toBe(0);
      expect(purged).toBe(1);
      expect(await sql`select 1 from ai_overview`).toHaveLength(0);
      expect(await sql`select 1 from ai_overview_translations`).toHaveLength(0);
    });
  });
});
