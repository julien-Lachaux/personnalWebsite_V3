import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { provisionApiRole } from '../../src/infrastructure/db/provision-api-role.js';
import { openTestSql, resetTestDatabase, testDatabaseUrl } from '../support/database.js';

/**
 * Provision du rôle de lecture de l'API (production) : nom de rôle validé en entier, journal exact
 * (création puis mise à jour), et droit de connexion accordé explicitement, y compris sur une base
 * qui l'a retiré à PUBLIC (base durcie).
 */
describe('provision du rôle de lecture de l’API : validation, journal et connexion', () => {
  let owner: Sql;
  let lines: string[];
  /** Rôle propre à la base de ce processus : les rôles sont communs à toute l'instance. */
  const role = `qa_prov_${new URL(testDatabaseUrl()).pathname.slice(1)}`;

  const provision = (roleName: string) =>
    provisionApiRole({
      databaseUrl: testDatabaseUrl(),
      roleName,
      password: 'mot-de-passe-d-essai',
      log: (line) => {
        lines.push(line);
      },
    });
  const roleExists = async (roleName: string) =>
    (
      await owner<{ present: boolean }[]>`
        select exists (select 1 from pg_roles where rolname = ${roleName}) as present`
    )[0]?.present;

  beforeAll(async () => {
    await resetTestDatabase();
    owner = openTestSql();
    lines = [];
  });

  afterAll(async () => {
    // Le second nom n'existe que si la validation laissait passer un nom partiellement valide.
    for (const name of [`"${role}"`, `"${role}-lecture"`]) {
      await owner.unsafe(`drop owned by ${name}`).catch(() => undefined);
      await owner.unsafe(`drop role if exists ${name}`);
    }
    await owner.end({ timeout: 5 });
    // Rend à PUBLIC le droit de connexion retiré plus bas.
    await resetTestDatabase();
  });

  it('refuse un nom dont seul le début est valide, sans rien créer', async () => {
    const invalid = `${role}-lecture`;

    await expect(provision(invalid)).rejects.toThrow(
      new Error(`Nom de rôle invalide : ${invalid}.`),
    );
    expect(await roleExists(invalid)).toBe(false);
  });

  it('accorde la connexion à la base même quand PUBLIC ne l’a plus, et journalise la création', async () => {
    const [{ name } = { name: '' }] = await owner<{ name: string }[]>`
      select format('%I', current_database()) as name`;
    await owner.unsafe(`revoke connect on database ${name} from public`);

    await provision(role);

    const [{ connect } = { connect: false }] = await owner<{ connect: boolean }[]>`
      select has_database_privilege(${role}, current_database(), 'CONNECT') as connect`;
    expect(connect).toBe(true);
    expect(lines).toEqual([`rôle ${role} : créé, select seul sur le schéma public`]);
  });

  it('journalise la mise à jour d’un rôle existant', async () => {
    lines = [];

    await provision(role);

    expect(lines).toEqual([`rôle ${role} : mis à jour, select seul sur le schéma public`]);
  });
});
