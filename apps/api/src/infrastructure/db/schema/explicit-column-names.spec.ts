import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import * as schema from './index.js';

/**
 * Le SQL de db/migrations est la source de vérité, le schéma Drizzle en découle (docs/02) : chaque
 * colonne recopie son nom SQL, au lieu de le déduire de la clé TypeScript. Un nom déduit de la clé
 * (`text()` ou `text('')`) changerait de colonne en base au premier renommage de la clé, ou à
 * l'ajout d'une option `casing` au client, sans qu'aucune migration ne le dise.
 */
describe('schéma Drizzle : noms SQL explicites', () => {
  const tables = Object.values(schema).filter((value) => is(value, PgTable));

  it('déclare des tables', () => {
    expect(tables.length).toBeGreaterThan(0);
  });

  it('nomme explicitement chaque colonne de chaque table', () => {
    const deduced = tables.flatMap((table) => {
      const config = getTableConfig(table);
      return config.columns
        .filter((column) => column.keyAsName)
        .map((column) => `${config.name}.${column.name}`);
    });

    expect(deduced).toEqual([]);
  });
});
