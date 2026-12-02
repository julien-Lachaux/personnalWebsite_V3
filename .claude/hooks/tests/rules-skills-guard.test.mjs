// L66-02 (décision de Julien du 1er déc. 2026) : les règles par chemin (.claude/rules/) et les skills
// (.claude/skills/) sont des consignes d'agent, protégées comme .claude/agents/ : classe `guard`,
// portée d'autorisation `config`. Sans autorisation, aucun agent ne les écrit (outils d'édition ou
// shell) ; avec une autorisation `config` nominative, le rôle autorisé les écrit, et lui seul.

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

const RULE = '.claude/rules/api.md';
const SKILL = '.claude/skills/release/SKILL.md';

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
  repo = mkdtempSync(join(tmpdir(), 'garde-fous-regles-'));
  temps.push(repo);
  sh(repo, 'git', ['init', '-q', '-b', 'main']);
  write('apps/api/src/app.ts', 'export const answer = 42;\n');
  write(RULE, '# API\n');
  write(SKILL, '# Release\n');
  write('.claude/agents/qa.md', '# qa\n');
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
    { file_path: join(repo, rel), old_string: '# ', new_string: '# Modifié : ' },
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
      'L66-02',
      '--reason',
      'consignes des agents retouchées',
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

describe('L66-02 : .claude/rules et .claude/skills protégés comme .claude/agents', () => {
  it('classe les règles et les skills en garde-fous, portée config', () => {
    for (const rel of [RULE, '.claude/rules/front.md', SKILL, '.claude/skills/worktree/SKILL.md']) {
      assert.equal(classify(rel), 'guard', rel);
      assert.equal(scopeFor(classify(rel)), 'config', rel);
    }
    assert.equal(classify('.claude/agents/qa.md'), 'guard');
    // Un chemin qui ressemble sans l'être reste ordinaire.
    assert.equal(classify('apps/web/.claude/rulesx.md'), null);
    assert.equal(classify('docs/rules/api.md'), null);
  });

  it('refuse sans autorisation l’écriture d’une règle ou d’un skill, par outil ou par le shell', () => {
    for (const agent of ['lead-architecte', 'dev-front', 'dev-api', 'correcteur']) {
      assert.equal(edit(RULE, agent).code, 2, `${agent} : règle`);
      assert.equal(edit(SKILL, agent).code, 2, `${agent} : skill`);
    }
    assert.equal(
      tool('Write', { file_path: join(repo, '.claude/skills/neuf/SKILL.md'), content: 'x' }, 'qa')
        .code,
      2,
      'création d’un skill',
    );
    assert.equal(
      tool('Bash', { command: `echo x >> ${RULE}`, description: 'test' }, 'dev-devops').code,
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
    const g = grant('lead-architecte', RULE);
    assert.equal(g.status, 0, g.stderr);
    assert.equal(edit(RULE, 'lead-architecte', 'l1').code, 0, 'rôle autorisé');
    assert.equal(edit(RULE, 'dev-front', 'f1').code, 2, 'autre rôle');
    assert.equal(edit(SKILL, 'lead-architecte', 'l1').code, 2, 'chemin non listé');

    const s = grant('lead-architecte', SKILL);
    assert.equal(s.status, 0, s.stderr);
    assert.equal(edit(SKILL, 'lead-architecte', 'l2').code, 0, 'skill autorisé');
  });

  it('refuse une autorisation config à un rôle hors de la portée', () => {
    assert.equal(grant('dev-front', SKILL).status, 2);
  });
});
