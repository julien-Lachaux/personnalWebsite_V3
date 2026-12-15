import { type Sql } from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from '../support/database.js';

/** BF-25 : colonnes additives de la migration 0021. */
describe('colonnes de la précision de stack et de la langue d’origine (BF-25)', () => {
  let sql: Sql;

  beforeAll(() => {
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  const setNote = (note: string | null) =>
    sql`
      update skills_translations set main_stack_note = ${note}
      where locale = 'fr' and skill_id = (select id from skills where slug = 'docker')`;

  it('accepte une précision de stack renseignée ou nulle', async () => {
    await setNote('en cours');
    await setNote(null);

    const [row] = await sql<{ main_stack_note: string | null }[]>`
      select t.main_stack_note from skills_translations t join skills s on s.id = t.skill_id
      where s.slug = 'docker' and t.locale = 'fr'`;
    expect(row?.main_stack_note).toBeNull();
  });

  it('refuse une précision de stack vide', async () => {
    await expect(setNote('')).rejects.toThrow(/skills_translations_main_stack_note_check/);
  });

  it('met la langue d’origine à fr quand elle est omise', async () => {
    await sql`
      insert into recommendations (slug, author_name, recommended_on)
      values ('t-origine', 'Auteur', '2024-01-01')`;

    const [row] = await sql<{ original_locale: string }[]>`
      select original_locale from recommendations where slug = 't-origine'`;
    expect(row?.original_locale).toBe('fr');
  });

  it('accepte une langue d’origine anglaise', async () => {
    await sql`
      insert into recommendations (slug, author_name, recommended_on, original_locale)
      values ('t-origine-en', 'Auteur', '2024-01-01', 'en')`;

    const [row] = await sql<{ original_locale: string }[]>`
      select original_locale from recommendations where slug = 't-origine-en'`;
    expect(row?.original_locale).toBe('en');
  });

  it('refuse une langue d’origine nulle', async () => {
    await expect(sql`update recommendations set original_locale = null`).rejects.toThrow(
      /original_locale/,
    );
  });

  it('refuse une langue d’origine hors fr et en', async () => {
    await expect(sql`update recommendations set original_locale = 'de'`).rejects.toThrow(
      /locale_code_check/,
    );
  });
});
