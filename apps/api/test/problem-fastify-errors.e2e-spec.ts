import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { resetTestDatabase } from './support/database.js';
import { expectProblem } from './support/problem.js';
import { startTestApp } from './support/test-app.js';

/** Erreurs Fastify de lecture du corps : détail en français (RCB-5, lot 64). */
describe('erreurs Fastify de corps de requête', () => {
  let app: NestFastifyApplication;
  const previousMax = process.env['RATE_LIMIT_MAX'];

  beforeAll(async () => {
    process.env['RATE_LIMIT_MAX'] = '100000';
    await resetTestDatabase();
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
    if (previousMax === undefined) {
      delete process.env['RATE_LIMIT_MAX'];
    } else {
      process.env['RATE_LIMIT_MAX'] = previousMax;
    }
  });

  it('un corps de 2 Kio : 413 au détail français', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/inconnu',
      headers: { 'content-type': 'text/plain' },
      payload: 'x'.repeat(2048),
    });

    expectProblem(response, 413);
    expect(response.json<{ detail: string }>().detail).toBe(
      'Le corps de la requête est trop volumineux.',
    );
  });
});
