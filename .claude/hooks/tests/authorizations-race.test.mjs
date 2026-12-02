// L54 (point ouvert du lot 26) : authorizations.json était relu, modifié puis réécrit sans verrou.
// Deux processus simultanés (deux liaisons bound_to, ou une création pendant une liaison) relisaient
// chacun l'ancienne liste et l'un écrasait la modification de l'autre.
// Règle : tout cycle lecture, modification, écriture passe par updateAuthorizations, sous le verrou
// `authorizations.json.lock` (attente bornée, verrou périmé repris sous `.lock.reclaim`). Un agent
// tué laisse son instantané : il est élagué après SNAPSHOT_MAX_AGE_MS sans signe de vie
// (ensureSnapshot rafraîchit la date du fichier), et chaque retrait est journalisé.
// Les processus concurrents sont de vrais processus Node ; l'état vit dans un dossier temporaire.
// Lancé par `pnpm hooks:test`.

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, beforeEach, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  auditPath,
  authorizationsPath,
  ensureSnapshot,
  LOCK_STALE_MS,
  pruneState,
  readAuthorizations,
  readSnapshot,
  recordViolations,
  clearViolations,
  SNAPSHOT_MAX_AGE_MS,
  updateAuthorizations,
  writeAuthorizations,
} from '../lib/state.mjs';

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)));
const STATE_URL = pathToFileURL(join(HOOKS, 'lib', 'state.mjs')).href;
const AUTHORIZE = join(HOOKS, 'authorize.mjs');
const WORKFLOW = '.github/workflows/ci.yml';

const DAY = 24 * 60 * 60 * 1000;
const PROCS = 6;
const ROUNDS = 15;

const temps = [];
let project;
let root;

const tempDir = (prefix) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  temps.push(dir);
  return dir;
};

function initRepo(dir) {
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  git('init', '-q', '-b', 'lot/54-course');
  mkdirSync(join(dir, '.github', 'workflows'), { recursive: true });
  writeFileSync(join(dir, WORKFLOW), 'name: ci\n');
  git('add', '-A');
  git('-c', 'user.name=Test', '-c', 'user.email=ci@noreply.invalid', 'commit', '-q', '-m', 'base');
}

const freeGrant = (id, paths = [WORKFLOW]) => ({
  id,
  agent: 'dev-devops',
  scope: 'config',
  ticket: 'L54',
  reason: 'course',
  paths,
  created_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + DAY).toISOString(),
  bound_to: null,
  revoked: false,
});

/** Lance un processus et rend { code, stdout, stderr } à sa fin. */
function run(args, { env = {}, cwd = project } = {}) {
  return new Promise((done) => {
    const proc = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env } });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (c) => {
      stdout += c;
    });
    proc.stderr.on('data', (c) => {
      stderr += c;
    });
    proc.on('close', (code) => done({ code, stdout, stderr }));
  });
}

/** Processus Node qui importe state.mjs (`S`) puis exécute `body` (module ESM). */
const child = (body, env = {}) =>
  run(['--input-type=module', '-e', `const S = await import(process.env.STATE_URL);\n${body}`], {
    env: { STATE_URL, ROOT: root, ...env },
  });

/** authorize.mjs lancé sur le projet temporaire. */
const authorize = (...args) => run([AUTHORIZE, ...args], { env: { CLAUDE_PROJECT_DIR: project } });

/** Ajoute ROUNDS autorisations sous verrou, nommées `<TAG>-<n>`. */
const APPEND = `
for (let n = 0; n < ${ROUNDS}; n += 1) {
  S.updateAuthorizations(process.env.ROOT, (grants) => [
    ...grants,
    { ...JSON.parse(process.env.GRANT), id: process.env.TAG + '-' + n },
  ]);
}`;

/** Lie la première autorisation libre couvrant REL à KEY et affiche son identifiant (ou rien). */
const CONSUME = `
const g = S.findAuthorization(process.env.ROOT, {
  role: 'dev-devops', key: process.env.KEY, scope: 'config', rel: process.env.REL, consume: true,
});
process.stdout.write(g ? g.id : '');`;

const lockLeftovers = () =>
  readdirSync(dirname(authorizationsPath(root))).filter((f) => f.includes('.lock'));

function age(path, ms) {
  const t = new Date(Date.now() - ms);
  utimesSync(path, t, t);
}

beforeEach(() => {
  project = tempDir('l54-projet-');
  initRepo(project);
  root = join(project, '.claude', 'hooks', 'state');
  mkdirSync(root, { recursive: true });
});

after(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('L54 : authorizations.json sous verrou', () => {
  it('des créations simultanées par plusieurs processus ne perdent rien', async () => {
    const grant = JSON.stringify(freeGrant('x'));
    const runs = await Promise.all(
      Array.from({ length: PROCS }, (_, p) => child(APPEND, { GRANT: grant, TAG: `p${p}` })),
    );
    for (const r of runs) assert.equal(r.code, 0, r.stderr);
    const ids = readAuthorizations(root).map((g) => g.id);
    assert.equal(ids.length, PROCS * ROUNDS);
    assert.equal(new Set(ids).size, PROCS * ROUNDS);
    assert.deepEqual(lockLeftovers(), []);
  });

  it('authorize.mjs grant lancé en parallèle garde chaque autorisation', async () => {
    const runs = await Promise.all(
      Array.from({ length: PROCS }, (_, p) =>
        authorize(
          'grant',
          '--agent',
          'dev-devops',
          '--scope',
          'config',
          '--ticket',
          `L54-${p}`,
          '--reason',
          'course',
          '--path',
          WORKFLOW,
        ),
      ),
    );
    for (const r of runs) assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(
      readAuthorizations(root)
        .map((g) => g.ticket)
        .sort(),
      Array.from({ length: PROCS }, (_, p) => `L54-${p}`),
    );
    assert.deepEqual(lockLeftovers(), []);
  });

  it('liaisons et révocation simultanées : chaque modification est conservée', async () => {
    const grants = Array.from({ length: PROCS }, (_, p) =>
      freeGrant(`g${p}`, [`.github/workflows/w${p}.yml`]),
    );
    writeAuthorizations(root, [...grants, freeGrant('a-revoquer')]);
    const runs = await Promise.all([
      ...grants.map((_, p) => child(CONSUME, { KEY: `k${p}`, REL: `.github/workflows/w${p}.yml` })),
      authorize('revoke', '--id', 'a-revoquer'),
    ]);
    for (const r of runs) assert.equal(r.code, 0, r.stderr);
    const final = readAuthorizations(root);
    assert.equal(final.length, PROCS + 1);
    for (let p = 0; p < PROCS; p += 1) {
      assert.equal(runs[p].stdout, `g${p}`);
      assert.equal(final.find((g) => g.id === `g${p}`).bound_to, `k${p}`);
    }
    assert.equal(final.find((g) => g.id === 'a-revoquer').revoked, true);
  });

  it('une autorisation libre disputée n’est liée qu’à une seule clé', async () => {
    writeAuthorizations(root, [freeGrant('unique')]);
    const runs = await Promise.all(
      Array.from({ length: PROCS }, (_, p) => child(CONSUME, { KEY: `cle-${p}`, REL: WORKFLOW })),
    );
    for (const r of runs) assert.equal(r.code, 0, r.stderr);
    const winners = runs.flatMap((r, p) => (r.stdout === 'unique' ? [`cle-${p}`] : []));
    assert.equal(winners.length, 1);
    assert.deepEqual(
      runs.map((r) => r.stdout).filter((s) => s !== 'unique'),
      Array(PROCS - 1).fill(''),
    );
    assert.equal(readAuthorizations(root)[0].bound_to, winners[0]);
  });

  it('un verrou périmé disputé est repris sans perte ni fichier de verrou restant', async () => {
    writeAuthorizations(root, []);
    const lock = `${authorizationsPath(root)}.lock`;
    writeFileSync(lock, 'titulaire-tue');
    age(lock, LOCK_STALE_MS + 60_000);
    const grant = JSON.stringify(freeGrant('x'));
    const runs = await Promise.all(
      Array.from({ length: PROCS }, (_, p) => child(APPEND, { GRANT: grant, TAG: `p${p}` })),
    );
    for (const r of runs) assert.equal(r.code, 0, r.stderr);
    assert.equal(new Set(readAuthorizations(root).map((g) => g.id)).size, PROCS * ROUNDS);
    assert.deepEqual(lockLeftovers(), []);
  });

  it('un verrou frais fait échouer après l’attente bornée, sans rien écrire', () => {
    writeAuthorizations(root, [freeGrant('avant')]);
    const before = readFileSync(authorizationsPath(root), 'utf8');
    const lock = `${authorizationsPath(root)}.lock`;
    writeFileSync(lock, 'titulaire-vivant');
    let called = false;
    const start = Date.now();
    assert.throws(
      () =>
        updateAuthorizations(
          root,
          (grants) => {
            called = true;
            return [...grants, freeGrant('apres')];
          },
          { waitMs: 300 },
        ),
      /toujours pris après 300 ms/,
    );
    assert.ok(Date.now() - start >= 300);
    assert.equal(called, false);
    assert.equal(readFileSync(authorizationsPath(root), 'utf8'), before);
    assert.equal(readFileSync(lock, 'utf8'), 'titulaire-vivant');
  });

  it('un verrou de reprise abandonné est repris lui aussi', () => {
    writeAuthorizations(root, []);
    const lock = `${authorizationsPath(root)}.lock`;
    writeFileSync(lock, 'titulaire-tue');
    writeFileSync(`${lock}.reclaim`, '');
    age(lock, LOCK_STALE_MS + 60_000);
    age(`${lock}.reclaim`, LOCK_STALE_MS + 60_000);
    const next = updateAuthorizations(root, (grants) => [...grants, freeGrant('repris')], {
      waitMs: 2_000,
    });
    assert.deepEqual(
      next.map((g) => g.id),
      ['repris'],
    );
    assert.deepEqual(lockLeftovers(), []);
  });

  it('update qui rend null ne réécrit pas le fichier et libère le verrou', () => {
    writeAuthorizations(root, [freeGrant('seul')]);
    const path = authorizationsPath(root);
    age(path, DAY);
    const before = statSync(path).mtimeMs;
    const out = updateAuthorizations(root, () => null);
    assert.deepEqual(
      out.map((g) => g.id),
      ['seul'],
    );
    assert.equal(statSync(path).mtimeMs, before);
    assert.deepEqual(lockLeftovers(), []);
  });
});

describe('L54 : élagage des instantanés orphelins', () => {
  const pruned = () =>
    readFileSync(auditPath(root), 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
      .filter((e) => e.event === 'pruned-snapshot');

  it('un instantané sans signe de vie depuis plus de 7 jours est retiré et journalisé', () => {
    ensureSnapshot(root, 'agent-tue', project);
    const r = pruneState(root, { snapshotsNow: Date.now() + SNAPSHOT_MAX_AGE_MS + DAY });
    assert.deepEqual(r.snapshots, { orphelin: 1 });
    assert.equal(readSnapshot(root, 'agent-tue', project), null);
    assert.deepEqual(
      pruned().map((e) => [e.key, e.top, e.reason]),
      [['agent-tue', project, 'orphelin']],
    );
  });

  it('un instantané récent est gardé', () => {
    ensureSnapshot(root, 'agent-recent', project);
    const r = pruneState(root, { snapshotsNow: Date.now() + SNAPSHOT_MAX_AGE_MS - DAY });
    assert.deepEqual(r.snapshots, {});
    assert.notEqual(readSnapshot(root, 'agent-recent', project), null);
  });

  it('un instantané ancien mais consulté récemment (agent vivant) est gardé', () => {
    ensureSnapshot(root, 'agent-vivant', project);
    const dir = join(root, 'snapshots', 'agent-vivant');
    const [file] = readdirSync(dir);
    const path = join(dir, file);
    const old = JSON.parse(readFileSync(path, 'utf8'));
    old.created = new Date(Date.now() - 30 * DAY).toISOString();
    writeFileSync(path, JSON.stringify(old));
    age(path, 30 * DAY);
    ensureSnapshot(root, 'agent-vivant', project);
    const r = pruneState(root);
    assert.deepEqual(r.snapshots, {});
    assert.equal(readSnapshot(root, 'agent-vivant', project).created, old.created);
  });

  it('un instantané illisible et ancien est retiré comme illisible', () => {
    const dir = join(root, 'snapshots', 'agent-casse');
    mkdirSync(dir, { recursive: true });
    const path = join(dir, '0123456789abcdef.json');
    writeFileSync(path, '{ pas du json');
    age(path, SNAPSHOT_MAX_AGE_MS + DAY);
    const r = pruneState(root);
    assert.deepEqual(r.snapshots, { illisible: 1 });
    assert.equal(existsSync(dir), false);
  });

  it('l’instantané d’une clé à violation consignée n’est jamais élagué', () => {
    ensureSnapshot(root, 'agent/refuse', project);
    recordViolations(root, 'agent/refuse', 'qa', [{ rel: WORKFLOW, problem: 'oracle modifié' }]);
    const later = Date.now() + 10 * SNAPSHOT_MAX_AGE_MS;
    assert.deepEqual(pruneState(root, { snapshotsNow: later }).snapshots, {});
    assert.notEqual(readSnapshot(root, 'agent/refuse', project), null);
    clearViolations(root, 'agent/refuse');
    assert.deepEqual(pruneState(root, { snapshotsNow: later }).snapshots, { orphelin: 1 });
    assert.equal(readSnapshot(root, 'agent/refuse', project), null);
    assert.deepEqual(
      pruned().map((e) => e.key),
      ['agent/refuse'],
    );
  });
});
