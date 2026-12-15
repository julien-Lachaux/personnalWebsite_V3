import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { CvSchema, SocialLinkSchema } from '@siteperso/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { resetTestDatabase } from './support/database.js';
import { expectedSocialLinks, fromDatabase } from './support/seeded-content.js';
import { startTestApp } from './support/test-app.js';
import { validate } from './support/validate.js';

/**
 * BF-6 (brief back-001) : le lien vers les recommandations LinkedIn est une ligne de `social_links`.
 * Le contrat `SocialLink` le décrit déjà (slug, kind ouvert, URL http(s), libellé traduit) : aucun
 * changement de contrat, l'API le sert comme les autres liens.
 */
describe('lien des recommandations LinkedIn servi par l’API (BF-6)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const seeded = (lang: 'fr' | 'en') => fromDatabase((sql) => expectedSocialLinks(sql, lang));

  it.each(['fr', 'en'] as const)(
    '/social-links : lien linkedin-recommendations après linkedin, libellé traduit (lang=%s)',
    async (lang) => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/social-links?lang=${lang}`,
      });
      const links = validate(z.array(SocialLinkSchema), response.json());

      const expected = await seeded(lang);
      expect(links).toMatchObject(expected);

      // BF-6 : le front désigne ces deux liens par leur slug.
      const slugs = links.map((link) => link.slug);
      const profileLink = slugs.indexOf('linkedin');
      expect(profileLink).toBeGreaterThanOrEqual(0);
      expect(slugs.indexOf('linkedin-recommendations')).toBe(profileLink + 1);
      const recommendations = links[profileLink + 1];
      expect(recommendations).toStrictEqual(expected[profileLink + 1]);
      expect(recommendations?.kind).toBe('linkedin');
      expect(recommendations?.url.startsWith(`${links[profileLink]?.url}/`)).toBe(true);
      const other = (await seeded(lang === 'fr' ? 'en' : 'fr'))[profileLink + 1];
      expect(recommendations?.label).not.toBe(other?.label);
    },
  );

  it.each(['fr', 'en'] as const)('/cv : mêmes liens que /social-links (lang=%s)', async (lang) => {
    const cv = validate(
      CvSchema,
      (await app.inject({ method: 'GET', url: `/api/v1/cv?lang=${lang}` })).json(),
    );
    const links = (
      await app.inject({ method: 'GET', url: `/api/v1/social-links?lang=${lang}` })
    ).json<unknown>();

    expect(cv.socialLinks).toStrictEqual(links);
  });
});
