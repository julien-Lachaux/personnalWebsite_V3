import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from '../support/database.js';
import { FRENCH_TYPOGRAPHY_FAULT } from '../support/typography.js';

/** BF-6 (brief back-001) : lien vers les recommandations publiées sur LinkedIn. */
describe('lien des recommandations LinkedIn (BF-6)', () => {
  let sql: Sql;

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  it('seede le lien linkedin-recommendations, de kind linkedin, publié, après le lien linkedin', async () => {
    const rows = await sql<
      { slug: string; kind: string; url: string; sort_order: number; published: boolean }[]
    >`
      select slug, kind, url, sort_order, published from social_links
      where deleted_at is null order by sort_order`;

    const index = rows.findIndex((row) => row.slug === 'linkedin');
    const [profile, recommendations] = rows.slice(index, index + 2);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(profile).toMatchObject({ slug: 'linkedin', kind: 'linkedin', published: true });
    expect(recommendations).toMatchObject({
      slug: 'linkedin-recommendations',
      kind: 'linkedin',
      published: true,
    });
    expect(profile?.url).toMatch(/^https:\/\//);
    expect(recommendations?.url.startsWith(`${profile?.url}/`)).toBe(true);
    expect(recommendations?.sort_order).toBeGreaterThan(profile?.sort_order ?? Infinity);
  });

  it('seede ses libellés français et anglais', async () => {
    const rows = await sql<{ locale: string; label: string }[]>`
      select t.locale, t.label from social_links_translations t
      join social_links l on l.id = t.social_link_id
      where l.slug = 'linkedin-recommendations' order by t.locale`;

    expect(rows.map((row) => row.locale)).toEqual(['en', 'fr']);
    const [en, fr] = rows.map((row) => row.label);
    expect(en).not.toBe('');
    expect(fr).not.toBe('');
    expect(fr).not.toBe(en);
    expect(fr).not.toMatch(FRENCH_TYPOGRAPHY_FAULT);
  });
});
