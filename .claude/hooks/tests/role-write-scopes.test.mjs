// L70-01 (décision de Julien du 28 nov. 2026, confirmée le 2 déc. 2026) : le compte rendu d'un lot
// est la description de sa pull request ; docs/comptes-rendus/ est une archive et docs/backlog.md est
// gelé. Les chemins d'écriture de qa, qa-front et chef-de-projet (ROLE_WRITE_SCOPES de
// lib/policy.mjs) ne les ouvrent plus. Rejeu par l'entrée JSON du hook PreToolUse. Lancé par
// `pnpm hooks:test`.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { roleMayWrite } from '../lib/policy.mjs';

const GUARD = join(dirname(dirname(fileURLToPath(import.meta.url))), 'guard.mjs');

let repo;
let scratch;

function write(rel, content) {
  mkdirSync(dirname(join(repo, rel)), { recursive: true });
  writeFileSync(join(repo, rel), content);
}

before(() => {
  repo = realpathSync(mkdtempSync(join(tmpdir(), 'garde-fous-perimetres-')));
  scratch = realpathSync(mkdtempSync(join(tmpdir(), 'garde-fous-perimetres-session-')));
  execFileSync('git', ['init', '-q', '-b', 'develop'], { cwd: repo });
  write('docs/comptes-rendus/.keep', '');
  write('docs/backlog.md', '# Backlog\n');
  execFileSync('git', ['add', '-A'], { cwd: repo });
  execFileSync(
    'git',
    ['-c', 'user.name=Test', '-c', 'user.email=ci@noreply.invalid', 'commit', '-q', '-m', 'base'],
    { cwd: repo },
  );
});

after(() => {
  for (const dir of [repo, scratch]) rmSync(dir, { recursive: true, force: true });
});

function tool(name, toolInput, role) {
  const input = {
    session_id: 's-perimetres',
    agent_type: role,
    agent_id: `id-${role}`,
    cwd: repo,
    hook_event_name: 'PreToolUse',
    scratchpad_dir: scratch,
    tool_name: name,
    tool_input: toolInput,
  };
  const res = spawnSync(process.execPath, [GUARD, 'pre-tool-use'], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
  return { code: res.status, stderr: res.stderr };
}

/** Écriture par l'outil Write puis par une redirection du shell. */
function attempts(role, rel) {
  return [
    tool('Write', { file_path: join(repo, rel), content: '# x\n' }, role),
    tool('Bash', { command: `echo x > ${rel}`, description: 'test' }, role),
  ];
}

function assertRefused(role, rel) {
  assert.equal(roleMayWrite(role, rel), false, `${role} ${rel}`);
  for (const r of attempts(role, rel)) {
    assert.equal(r.code, 2, `${role} ${rel}`);
    assert.match(r.stderr, new RegExp(`le rôle ${role} n'écrit pas ce chemin`), rel);
  }
}

function assertAllowed(role, rel) {
  assert.equal(roleMayWrite(role, rel), true, `${role} ${rel}`);
  for (const r of attempts(role, rel)) assert.equal(r.code, 0, `${role} ${rel} : ${r.stderr}`);
}

describe('L70-01 : plus de compte rendu en fichier ni de backlog', () => {
  for (const role of ['qa', 'qa-front', 'chef-de-projet']) {
    it(`${role} n’écrit pas dans docs/comptes-rendus/`, () => {
      assertRefused(role, 'docs/comptes-rendus/x.md');
    });
  }

  it('chef-de-projet n’écrit plus docs/backlog.md', () => {
    assertRefused('chef-de-projet', 'docs/backlog.md');
  });

  it('chef-de-projet écrit toujours la synthèse de la recette finale', () => {
    assertAllowed('chef-de-projet', 'docs/compte-rendu-2026-12-02.md');
  });

  it('qa et qa-front écrivent toujours un test', () => {
    assertAllowed('qa', 'apps/api/test/nouveau.e2e-spec.ts');
    assertAllowed('qa-front', 'apps/web/test/e2e/nouveau.e2e.ts');
  });
});
