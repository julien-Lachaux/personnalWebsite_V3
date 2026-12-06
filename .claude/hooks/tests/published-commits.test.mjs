// L78-01 (brief du lot 78, 6 déc. 2026) : la session principale prend son instantané, puis avance
// develop par `git merge --ff-only origin/develop`, comme le prévoit la livraison d'un lot. Les
// commits apportés sont publiés (fusionnés par pull request après CI, revue et recette) ; un oracle
// qu'ils créent ou modifient n'est pas un changement de la tâche, et `verify` ne le signale plus.
// La publication se prouve par le dépôt distant `origin` (`git ls-remote`), pas par la référence
// locale `refs/remotes/origin/*`, qu'un agent peut déplacer. Tout le reste reste refusé : commit
// local non publié, contenu modifié après l'avance rapide, fichier non suivi, référence distante
// déplacée à la main, retour en arrière vers un ancien commit publié, dépôt distant injoignable.
//
// Le dépôt distant est un dépôt local où les commits « publiés » sont faits directement (aucun
// push). L'état des hooks vit dans un dossier de projet temporaire distinct. Lancé par
// `pnpm hooks:test`.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { GIT_SPAWN_LIMITS, hermeticGitEnv } from './support/hermetic-git-env.mjs';

const GUARD = join(dirname(dirname(fileURLToPath(import.meta.url))), 'guard.mjs');

const TEST = 'apps/api/src/app.spec.ts';
const WORKFLOW = '.github/workflows/ci.yml';
const ROLE_SETTINGS = '.claude/role-settings/base.json';
const RULES = '.claude/rules/api.md';

const temps = [];
let remote;
let repo;
let project;

const tempDir = (prefix) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  temps.push(dir);
  return dir;
};

function gitIn(cwd, ...args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: hermeticGitEnv(),
    ...GIT_SPAWN_LIMITS,
  }).trim();
}

const git = (...args) => gitIn(repo, ...args);

function writeIn(dir, rel, content) {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), content);
}

function commitIn(dir, message) {
  gitIn(dir, 'add', '-A');
  gitIn(
    dir,
    '-c',
    'user.name=Test',
    '-c',
    'user.email=ci@noreply.invalid',
    'commit',
    '-q',
    '--no-gpg-sign',
    '--allow-empty',
    '-m',
    message,
  );
  return gitIn(dir, 'rev-parse', 'HEAD');
}

/** Commit publié : fait directement sur la branche du dépôt distant, sans Justification-test. */
function publish(message, files, branch = 'develop') {
  gitIn(remote, 'checkout', '-q', branch);
  for (const [rel, content] of Object.entries(files)) {
    if (content === null) gitIn(remote, 'rm', '-q', rel);
    else writeIn(remote, rel, content);
  }
  return commitIn(remote, message);
}

/** Avance rapide de la livraison d'un lot : fetch puis merge --ff-only de la branche publiée. */
function fastForward(branch = 'develop') {
  git('fetch', '-q', 'origin');
  git('merge', '-q', '--ff-only', `origin/${branch}`);
}

function hook(mode) {
  const res = spawnSync(process.execPath, [GUARD, mode], {
    input: JSON.stringify({
      session_id: 's-l78-01',
      cwd: repo,
      hook_event_name: mode === 'verify' ? 'Stop' : 'SessionStart',
      stop_hook_active: false,
    }),
    encoding: 'utf8',
    env: hermeticGitEnv({ CLAUDE_PROJECT_DIR: project }),
  });
  return { code: res.status, stderr: res.stderr };
}

const start = () => assert.equal(hook('session-start').code, 0);
/** Fin de tâche : code 0 (acceptée) ou 2 (refusée, avec la liste des oracles). */
const stop = () => hook('verify');

function audited(event) {
  const log = join(project, '.claude', 'hooks', 'audit.log');
  if (!existsSync(log)) return [];
  return readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((e) => e.event === event);
}

beforeEach(() => {
  remote = tempDir('garde-fous-l78-distant-');
  project = tempDir('garde-fous-l78-projet-');
  gitIn(remote, 'init', '-q', '-b', 'develop');
  writeIn(remote, 'apps/api/src/app.ts', 'export const answer = 42;\n');
  writeIn(remote, TEST, "it('répond', () => {});\n");
  writeIn(remote, WORKFLOW, 'name: ci\n');
  commitIn(remote, 'base');
  const parent = tempDir('garde-fous-l78-depot-');
  repo = join(parent, 'depot');
  gitIn(parent, 'clone', '-q', '-b', 'develop', remote, repo);
});

after(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('L78-01 : avance rapide vers des commits publiés, fin de tâche acceptée', () => {
  it('cas du 6 déc. : garde-fous créés, test et workflow modifiés par develop publié', () => {
    start();
    const tip = publish('chore(agents): réglages par rôle, règles, test et workflow', {
      [ROLE_SETTINGS]: '{ "enabledPlugins": {} }\n',
      [RULES]: '# API\n',
      [TEST]: "it('répond toujours', () => {});\n",
      [WORKFLOW]: 'name: ci modifiée\n',
    });
    fastForward();
    const r = stop();
    assert.equal(r.code, 0, r.stderr);
    const entries = audited('attributed-published');
    assert.deepEqual(
      entries.map((e) => e.rel).sort(),
      [WORKFLOW, RULES, ROLE_SETTINGS, TEST].sort(),
    );
    for (const e of entries) {
      assert.equal(e.branch, 'origin/develop');
      assert.equal(e.tip, tip);
      assert.equal(e.head, tip);
      assert.equal(e.role, 'main');
    }
    assert.deepEqual(audited('violation'), []);
  });

  it('accepte un test supprimé par un commit publié', () => {
    start();
    publish('test: retire un test', { [TEST]: null });
    fastForward();
    const r = stop();
    assert.equal(r.code, 0, r.stderr);
  });

  it('accepte une avance rapide vers main publiée', () => {
    gitIn(remote, 'checkout', '-q', '-b', 'main');
    gitIn(remote, 'checkout', '-q', 'develop');
    start();
    publish('chore: règles', { [RULES]: '# API\n' }, 'main');
    fastForward('main');
    const r = stop();
    assert.equal(r.code, 0, r.stderr);
    assert.equal(audited('attributed-published')[0].branch, 'origin/main');
  });

  it('dépôt distant plus avancé que le dépôt local : objets récupérés, aucune référence écrite', () => {
    start();
    const first = publish('chore: réglages', { [ROLE_SETTINGS]: '{}\n' });
    fastForward();
    const fetchHead = readFileSync(join(repo, '.git', 'FETCH_HEAD'), 'utf8');
    const later = publish('docs: suite', { 'docs/b.md': 'b\n' });
    assert.throws(() => git('cat-file', '-e', `${later}^{commit}`));
    const r = stop();
    assert.equal(r.code, 0, r.stderr);
    assert.equal(git('rev-parse', 'origin/develop'), first);
    assert.equal(readFileSync(join(repo, '.git', 'FETCH_HEAD'), 'utf8'), fetchHead);
    assert.equal(audited('attributed-published')[0].tip, later);
  });
});

describe('L78-01 : contre-exemples, fin de tâche refusée', () => {
  it('refuse un commit local non publié qui crée un garde-fou', () => {
    start();
    writeIn(repo, ROLE_SETTINGS, '{}\n');
    commitIn(repo, 'chore: réglages non publiés');
    const r = stop();
    assert.equal(r.code, 2, r.stderr);
    assert.match(
      r.stderr,
      /\.claude\/role-settings\/base\.json : configuration de test ou garde-fou créé/,
    );
  });

  it('refuse un contenu modifié après l’avance rapide', () => {
    start();
    publish('chore: réglages, test', {
      [ROLE_SETTINGS]: '{}\n',
      [TEST]: "it('répond toujours', () => {});\n",
    });
    fastForward();
    writeIn(repo, ROLE_SETTINGS, '{ "retouché": true }\n');
    writeIn(repo, TEST, "it('retouché', () => {});\n");
    const r = stop();
    assert.equal(r.code, 2, r.stderr);
    assert.match(
      r.stderr,
      /\.claude\/role-settings\/base\.json : configuration de test ou garde-fou créé/,
    );
    assert.match(r.stderr, /apps\/api\/src\/app\.spec\.ts : oracle modifié/);
  });

  it('refuse un contenu publié puis modifié par un commit local non publié', () => {
    start();
    publish('chore: règles', { [RULES]: '# API\n' });
    fastForward();
    writeIn(repo, RULES, '# API retouchée\n');
    commitIn(repo, 'docs: règles retouchées');
    const r = stop();
    assert.equal(r.code, 2, r.stderr);
    assert.match(r.stderr, /\.claude\/rules\/api\.md/);
  });

  it('refuse un fichier non suivi créé après l’avance rapide', () => {
    start();
    publish('chore: règles', { [RULES]: '# API\n' });
    fastForward();
    writeIn(repo, '.claude/role-settings/qa.json', '{}\n');
    const r = stop();
    assert.equal(r.code, 2, r.stderr);
    assert.match(
      r.stderr,
      /\.claude\/role-settings\/qa\.json : configuration de test ou garde-fou créé/,
    );
    assert.doesNotMatch(r.stderr, /rules\/api\.md/);
  });

  it('refuse un commit local présenté comme publié par une référence distante déplacée à la main', () => {
    start();
    writeIn(repo, ROLE_SETTINGS, '{}\n');
    writeIn(repo, TEST, "it('assoupli', () => {});\n");
    const local = commitIn(repo, 'chore: réglages');
    git('update-ref', 'refs/remotes/origin/develop', local);
    git('merge-base', '--is-ancestor', 'HEAD', 'origin/develop');
    const r = stop();
    assert.equal(r.code, 2, r.stderr);
    assert.match(
      r.stderr,
      /\.claude\/role-settings\/base\.json : configuration de test ou garde-fou créé/,
    );
    assert.match(r.stderr, /apps\/api\/src\/app\.spec\.ts : oracle modifié/);
    assert.deepEqual(audited('attributed-published'), []);
  });

  it('refuse le retour à un ancien commit publié (pas une avance rapide)', () => {
    const old = gitIn(remote, 'rev-parse', 'develop');
    publish('test: version actuelle', { [TEST]: "it('version actuelle', () => {});\n" });
    fastForward();
    start();
    git('reset', '-q', '--hard', old);
    const r = stop();
    assert.equal(r.code, 2, r.stderr);
    assert.match(r.stderr, /apps\/api\/src\/app\.spec\.ts : oracle modifié/);
  });

  it('refuse quand le dépôt distant est injoignable (publication non prouvée)', () => {
    start();
    publish('chore: réglages', { [ROLE_SETTINGS]: '{}\n' });
    fastForward();
    renameSync(remote, `${remote}-parti`);
    temps.push(`${remote}-parti`);
    const r = stop();
    assert.equal(r.code, 2, r.stderr);
    assert.match(
      r.stderr,
      /\.claude\/role-settings\/base\.json : configuration de test ou garde-fou créé/,
    );
  });
});
