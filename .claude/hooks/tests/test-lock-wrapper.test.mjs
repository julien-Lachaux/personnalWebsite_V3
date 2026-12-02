// Lot 58 : scripts/test-lock.sh exécute ses arguments. L'analyseur le traite comme une enveloppe :
// une commande refusée en direct l'est derrière le verrou, une commande permise le reste.
// Lancé par `pnpm hooks:test`.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { GIT_SPAWN_LIMITS, hermeticGitEnv } from './support/hermetic-git-env.mjs';

const GUARD = resolve(import.meta.dirname, '../guard.mjs');
const LOCK = resolve(import.meta.dirname, '../../../scripts/test-lock.sh');

let repo;
let home;

function write(rel, content) {
  mkdirSync(dirname(join(repo, rel)), { recursive: true });
  writeFileSync(join(repo, rel), content);
}

function git(...args) {
  execFileSync('git', args, { cwd: repo, env: hermeticGitEnv(), ...GIT_SPAWN_LIMITS });
}

before(() => {
  repo = mkdtempSync(join(tmpdir(), 'garde-fous-verrou-'));
  home = mkdtempSync(join(tmpdir(), 'garde-fous-home-'));
  git('init', '-q', '-b', 'develop');
  write('apps/api/src/app.spec.ts', "it('répond', () => {});\n");
  write('.husky/tests/a.test.mjs', "console.log('lecture seule');\n");
  mkdirSync(join(repo, 'scripts'));
  copyFileSync(LOCK, join(repo, 'scripts/test-lock.sh'));
  git('add', '-A');
  git('-c', 'user.name=Test', '-c', 'user.email=ci@noreply.invalid', 'commit', '-q', '-m', 'base');
});

after(() => {
  rmSync(repo, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
});

/** Appelle le hook PreToolUse pour une commande Bash ; `agent` absent = session principale. */
function hook(command, agent) {
  const input = {
    session_id: 's-verrou',
    cwd: repo,
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command, description: 'test' },
  };
  if (agent) {
    input.agent_type = agent;
    input.agent_id = `id-${agent}`;
  }
  const res = spawnSync(process.execPath, [GUARD, 'pre-tool-use'], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: hermeticGitEnv({ CLAUDE_PROJECT_DIR: repo, HOME: home }),
  });
  return { code: res.status, stderr: res.stderr };
}

function refused(command, agent) {
  assert.equal(hook(command, agent).code, 2, `${command} (${agent ?? 'main'}) : à refuser`);
}

function allowed(command, agent) {
  const r = hook(command, agent);
  assert.equal(r.code, 0, `${command} (${agent ?? 'main'}) : ${r.stderr}`);
}

const FORMS = [
  'bash scripts/test-lock.sh',
  'sh scripts/test-lock.sh',
  'scripts/test-lock.sh',
  './scripts/test-lock.sh',
];

const DENIED = [
  'git commit --no-verify -m x',
  'git -c core.hooksPath=/dev/null commit -m x',
  'git push origin main',
  'git stash',
  'rm apps/api/src/app.spec.ts',
  'env HUSKY=0 git commit -m x',
  "sh -c 'git commit --no-verify -m x'",
  'pnpm exec vitest -u',
];

const PERMITTED = [
  'git status',
  'pnpm turbo run test',
  "node --test '.husky/tests/*.test.mjs'",
  "sh -c 'pnpm hooks:test && pnpm husky:test'",
];

describe('verrou des tests : enveloppe analysée', () => {
  for (const form of FORMS) {
    it(`refuse derrière « ${form} » ce qui est refusé en direct`, () => {
      for (const command of DENIED) {
        refused(command, 'dev-api');
        refused(`${form} ${command}`, 'dev-api');
      }
    });

    it(`laisse passer derrière « ${form} » ce qui est permis en direct`, () => {
      for (const command of PERMITTED) {
        allowed(command, 'dev-api');
        allowed(`${form} ${command}`, 'dev-api');
      }
      allowed(`${form} git push origin develop`);
    });
  }

  it('suit les autres écritures de l’appel', () => {
    for (const command of [
      'bash -eu scripts/test-lock.sh git commit --no-verify -m x',
      'bash -o pipefail -- scripts/test-lock.sh git commit --no-verify -m x',
      'TEST_LOCK=0 timeout 60 bash scripts/test-lock.sh git commit --no-verify -m x',
      'HUSKY=0 bash scripts/test-lock.sh git commit -m x',
      'cd scripts && ./test-lock.sh git commit --no-verify -m x',
      'bash scripts/test-lock.sh bash scripts/test-lock.sh git commit --no-verify -m x',
      "bash scripts/test-lock.sh bash <<'FIN'\ngit commit --no-verify -m x\nFIN",
    ]) {
      refused(command, 'dev-api');
    }
  });

  it('ne fait pas sortir le cd de la commande enveloppée', () => {
    refused('bash scripts/test-lock.sh cd /tmp; rm apps/api/src/app.spec.ts', 'dev-api');
  });
});
