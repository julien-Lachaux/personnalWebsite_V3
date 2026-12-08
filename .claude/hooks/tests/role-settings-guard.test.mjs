// L72-04 (accord de Julien du 3 déc. 2026) : les réglages par rôle (.claude/role-settings/*.json),
// passés par `--settings` au lancement d'un agent, l'emportent sur .claude/settings.json. Ils sont
// donc protégés comme lui : classe `guard`, portée d'autorisation `config`. Sans autorisation,
// aucun agent ne les écrit (outils d'édition ou shell) ; avec une autorisation `config`
// nominative, le rôle autorisé les écrit, et lui seul.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { classify, scopeFor } from '../lib/policy.mjs';

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)));
const GUARD = join(HOOKS, 'guard.mjs');
const AUTHORIZE = join(HOOKS, 'authorize.mjs');

const BASE = '.claude/role-settings/base.json';
const SECURITY = '.claude/role-settings/revue-securite.json';
const CONTENT = '{ "enabledPlugins": { "typescript-lsp@claude-plugins-official": true } }\n';

const temps = [];
let repo;

function sh(cwd, cmd, args) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function write(rel, content) {
  mkdirSync(dirname(join(repo, rel)), { recursive: true });
  writeFileSync(join(repo, rel), content);
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'garde-fous-role-settings-'));
  temps.push(repo);
  sh(repo, 'git', ['init', '-q', '-b', 'main']);
  write('apps/api/src/app.ts', 'export const answer = 42;\n');
  write(BASE, CONTENT);
  write(SECURITY, CONTENT);
  sh(repo, 'git', ['add', '-A']);
  sh(repo, 'git', [
    '-c',
    'user.name=Test',
    '-c',
    'user.email=ci@noreply.invalid',
    'commit',
    '-q',
    '--no-gpg-sign',
    '-m',
    'base',
  ]);
});

after(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

function hook(input) {
  const res = spawnSync(process.execPath, [GUARD, 'pre-tool-use'], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
    timeout: 30_000,
  });
  return { code: res.status, stderr: res.stderr };
}

function tool(name, toolInput, agent, id = 'a1') {
  return hook({
    session_id: 's1',
    cwd: repo,
    hook_event_name: 'PreToolUse',
    agent_type: agent,
    agent_id: id,
    tool_name: name,
    tool_input: toolInput,
  });
}

function edit(rel, agent, id) {
  return tool(
    'Edit',
    { file_path: join(repo, rel), old_string: 'true', new_string: 'false' },
    agent,
    id,
  );
}

function grant(agent, rel) {
  return spawnSync(
    process.execPath,
    [
      AUTHORIZE,
      'grant',
      '--agent',
      agent,
      '--scope',
      'config',
      '--ticket',
      'L72-04',
      '--reason',
      'réglages de plugins par rôle retouchés',
      '--path',
      rel,
    ],
    {
      cwd: repo,
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
      timeout: 30_000,
    },
  );
}

describe('L72-04 : .claude/role-settings protégé comme .claude/settings.json', () => {
  it('classe les réglages par rôle en garde-fous, portée config', () => {
    for (const rel of [BASE, SECURITY, '.claude/role-settings/neuf.json']) {
      assert.equal(classify(rel), 'guard', rel);
      assert.equal(scopeFor(classify(rel)), 'config', rel);
    }
    // Un chemin qui ressemble sans l'être reste ordinaire.
    assert.equal(classify('apps/web/.claude/role-settings/base.json'), null);
    assert.equal(classify('docs/role-settings/base.json'), null);
  });

  it('refuse sans autorisation l’écriture d’un fichier de rôle, par outil ou par le shell', () => {
    for (const agent of ['lead-architecte', 'dev-devops', 'dev-api', 'correcteur', 'qa']) {
      assert.equal(edit(BASE, agent).code, 2, `${agent} : base.json`);
      assert.equal(edit(SECURITY, agent).code, 2, `${agent} : revue-securite.json`);
    }
    assert.equal(
      tool(
        'Write',
        { file_path: join(repo, '.claude/role-settings/neuf.json'), content: CONTENT },
        'dev-api',
      ).code,
      2,
      'création d’un fichier de rôle',
    );
    assert.equal(
      tool('Bash', { command: `echo x >> ${BASE}`, description: 'test' }, 'dev-devops').code,
      2,
      'écriture par le shell',
    );
    // Un fichier ordinaire reste libre pour un agent sans restriction de chemins.
    assert.equal(
      tool(
        'Edit',
        { file_path: join(repo, 'apps/api/src/app.ts'), old_string: '42', new_string: '43' },
        'dev-api',
      ).code,
      0,
    );
  });

  it('permet l’écriture au seul rôle autorisé en portée config, sur le chemin listé', () => {
    const g = grant('lead-architecte', BASE);
    assert.equal(g.status, 0, g.stderr);
    assert.equal(edit(BASE, 'lead-architecte', 'l1').code, 0, 'rôle autorisé');
    assert.equal(edit(BASE, 'dev-api', 'd1').code, 2, 'autre rôle');
    assert.equal(edit(SECURITY, 'lead-architecte', 'l1').code, 2, 'chemin non listé');
  });
});
