import type * as NestCore from '@nestjs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApp } from './create-app.js';

const create = vi.hoisted(() => vi.fn());

vi.mock('@nestjs/core', async (importOriginal) => ({
  ...(await importOriginal<typeof NestCore>()),
  NestFactory: { create },
}));

/** Arrêt juste après la création : seuls les réglages passés à Nest sont observés. */
const STOP = new Error('arrêt après la création');

describe('journal de l’application', () => {
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', 'postgres://user:password@localhost:5432/db');
    vi.stubEnv('CORS_ORIGIN', 'https://example.org');
    create.mockReset().mockRejectedValue(STOP);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const nestOptions = () => create.mock.calls[0]?.[2] as unknown;

  it('garde par défaut les erreurs, les avertissements et les messages', async () => {
    await expect(createApp()).rejects.toBe(STOP);

    expect(nestOptions()).toEqual({ logger: ['error', 'warn', 'log'] });
  });

  it('se coupe à la demande', async () => {
    await expect(createApp({ logger: false })).rejects.toBe(STOP);

    expect(nestOptions()).toEqual({ logger: false });
  });
});
