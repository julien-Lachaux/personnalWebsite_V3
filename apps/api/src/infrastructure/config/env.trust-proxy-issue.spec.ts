import { describe, expect, it } from 'vitest';

import { EnvSchema } from './env.schema.js';

describe('TRUST_PROXY refusé', () => {
  it.each(['true', '2'])('signale « %s » comme une règle propre à l’API (custom)', (value) => {
    const result = EnvSchema.safeParse({
      DATABASE_URL: 'postgres://user:password@localhost:5432/db',
      CORS_ORIGIN: 'https://example.org',
      TRUST_PROXY: value,
    });

    expect(result.error?.issues).toEqual([
      expect.objectContaining({ code: 'custom', path: ['TRUST_PROXY'] }),
    ]);
  });
});
