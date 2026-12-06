import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { startTestApp } from './support/test-app.js';

/**
 * Application assemblée par `createApp` : arrêt propre sur SIGTERM (conteneur arrêté par docker ou
 * podman : les crochets de fermeture de Nest s'exécutent avant la sortie), écoute retirée à la
 * fermeture, et texte complet du 405 d'une méthode non déclarée (docs/01).
 */
describe('createApp : arrêt sur signal et détail du 405', () => {
  let app: NestFastifyApplication;
  let sigtermBefore: number;

  beforeAll(async () => {
    sigtermBefore = process.listenerCount('SIGTERM');
    app = await startTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('écoute SIGTERM pour fermer l’application, et cesse de l’écouter une fois fermée', async () => {
    expect(process.listenerCount('SIGTERM')).toBe(sigtermBefore + 1);

    const other = await startTestApp();
    const withOther = process.listenerCount('SIGTERM');
    await other.close();

    expect(withOther).toBe(sigtermBefore + 2);
    expect(process.listenerCount('SIGTERM')).toBe(sigtermBefore + 1);
  });

  it('nomme la méthode refusée et les méthodes admises dans le détail du 405', async () => {
    const response = await app.inject({ method: 'DELETE', url: '/api/v1/health' });

    expect(response.statusCode).toBe(405);
    expect(response.json<{ detail: string }>().detail).toBe(
      'Méthode DELETE non autorisée sur cette ressource (méthodes admises : GET, HEAD, OPTIONS).',
    );
  });
});
