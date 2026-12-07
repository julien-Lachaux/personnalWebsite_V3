// Lot 82, L82-01 : les fichiers de configuration git inclus ne s'écrivent pas. Un `url.*.insteadOf`
// écrit dans un fichier inclus redirigerait `origin` comme s'il était écrit dans ~/.gitconfig.
// Refusés à tous les rôles, par Edit, Write et le shell : tout fichier de ~/.config/git/ (et de
// $XDG_CONFIG_HOME/git/), et toute cible d'include.path ou d'includeIf.*.path résolue depuis la
// configuration protégée (chemin relatif au fichier qui inclut, `~` développé, inclusions en
// cascade), quelle que soit la condition. Les lectures restent permises. Lancé par `pnpm hooks:test`.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hermeticGitEnv } from './support/hermetic-git-env.mjs';

const GUARD = join(dirname(dirname(fileURLToPath(import.meta.url))), 'guard.mjs');

let repo;
let home;
let xdg;

before(() => {
  repo = mkdtempSync(join(tmpdir(), 'garde-fous-inclus-depot-'));
  home = mkdtempSync(join(tmpdir(), 'garde-fous-inclus-home-'));
  xdg = mkdtempSync(join(tmpdir(), 'garde-fous-inclus-xdg-'));
  execFileSync('git', ['init', '-q', '-b', 'develop'], { cwd: repo, env: hermeticGitEnv() });
  mkdirSync(join(home, '.config/git'), { recursive: true });
  mkdirSync(join(home, 'autres'), { recursive: true });
  mkdirSync(join(home, 'relatif'), { recursive: true });
  mkdirSync(join(home, 'cascade'), { recursive: true });
  mkdirSync(join(repo, 'outils'), { recursive: true });
  writeFileSync(
    join(home, '.gitconfig'),
    [
      '[user]',
      '\tname = Test',
      '[includeIf "hasconfig:remote.*.url:https://github.com/**"]',
      '\tpath = ~/.config/git/github.gitconfig',
      '[IncludeIf "hasconfig:remote.*.url:https://gitlab.com/**"]',
      '\tPath = "~/autres/gitlab.gitconfig"',
      '[include]',
      '\tpath = relatif/commun.gitconfig',
      '',
    ].join('\n'),
  );
  writeFileSync(join(home, '.config/git/github.gitconfig'), '[user]\n\temail = a@example.org\n');
  writeFileSync(join(home, 'autres/gitlab.gitconfig'), '[user]\n\temail = b@example.org\n');
  writeFileSync(join(home, 'autres/notes.txt'), 'notes\n');
  writeFileSync(
    join(home, 'relatif/commun.gitconfig'),
    '[include]\n\tpath = ../cascade/profond.gitconfig\n',
  );
  writeFileSync(join(home, 'cascade/profond.gitconfig'), '[core]\n\tquotepath = false\n');
  writeFileSync(join(xdg, 'config'), '[include]\n\tpath = ../xdg-inclus.gitconfig\n');
  mkdirSync(join(xdg, 'git'), { recursive: true });
  writeFileSync(join(xdg, 'git/config'), '[include]\n\tpath = ignores.gitconfig\n');
  execFileSync(
    'git',
    ['config', '--file', join(repo, '.git/config'), 'include.path', '../outils/depot.gitconfig'],
    { env: hermeticGitEnv() },
  );
  writeFileSync(join(repo, 'outils/notes.md'), 'notes\n');
});

after(() => {
  for (const dir of [repo, home, xdg]) rmSync(dir, { recursive: true, force: true });
});

function hook(toolName, toolInput, agent, env = {}) {
  const input = {
    session_id: 's-inclus',
    cwd: repo,
    hook_event_name: 'PreToolUse',
    tool_name: toolName,
    tool_input: toolInput,
  };
  if (agent) {
    input.agent_type = agent;
    input.agent_id = `id-${agent}`;
  }
  const res = spawnSync(process.execPath, [GUARD, 'pre-tool-use'], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo, HOME: home, XDG_CONFIG_HOME: '', ...env },
  });
  return { code: res.status, stderr: res.stderr };
}

const bash = (command, agent, env) => hook('Bash', { command, description: 'test' }, agent, env);
const ROLES = [undefined, 'dev-api', 'lead-architecte', 'dev-devops'];

/** Fichiers inclus de la configuration protégée, XDG_CONFIG_HOME vide (~/.config). */
const included = () => [
  join(home, '.config/git/github.gitconfig'),
  join(home, '.config/git/nouveau.gitconfig'),
  join(home, '.config/git/sous/dossier/x'),
  join(home, 'autres/gitlab.gitconfig'),
  join(home, 'relatif/commun.gitconfig'),
  join(home, 'cascade/profond.gitconfig'),
  join(repo, 'outils/depot.gitconfig'),
];

function assertDenied(r, label) {
  assert.equal(r.code, 2, label);
  assert.match(r.stderr, /configuration git/, `${label} : ${r.stderr}`);
}

describe('L82-01 : les fichiers de configuration git inclus ne s’éditent pas', () => {
  it('refuse Edit et Write sur ~/.config/git/** et sur chaque cible d’inclusion, à tous', () => {
    for (const file of included()) {
      for (const agent of ROLES) {
        const label = `${file} (${agent ?? 'main'})`;
        assertDenied(
          hook('Write', { file_path: file, content: '[url "x"]\n\tinsteadOf = y\n' }, agent),
          `Write ${label}`,
        );
        assertDenied(
          hook('Edit', { file_path: file, old_string: 'user', new_string: 'url' }, agent),
          `Edit ${label}`,
        );
      }
    }
  });

  it('refuse les écritures shell : redirection, tee, cp, mv, rm', () => {
    const commands = (file) => [
      `echo '[url "x"]' >> ${file}`,
      `printf x > ${file}`,
      `tee -a ${file} < /dev/null`,
      `cp /dev/null ${file}`,
      `mv ${join(home, 'autres/notes.txt')} ${file}`,
      `mv ${file} ${join(home, 'autres/ailleurs')}`,
      `rm -f ${file}`,
    ];
    for (const file of included()) {
      for (const command of commands(file)) {
        for (const agent of ROLES) {
          assertDenied(bash(command, agent), `${command} (${agent ?? 'main'})`);
        }
      }
    }
    for (const command of [
      'echo x >> ~/.config/git/github.gitconfig',
      'tee ~/autres/gitlab.gitconfig < /dev/null',
      'rm -rf ~/.config/git',
      'cp -r /dev/null ~/.config/git/',
      'echo x > outils/depot.gitconfig',
    ]) {
      for (const agent of [undefined, 'dev-api']) {
        assertDenied(bash(command, agent), `${command} (${agent ?? 'main'})`);
      }
    }
  });

  it('suit XDG_CONFIG_HOME : son dossier git et les inclusions de son git/config', () => {
    const env = { XDG_CONFIG_HOME: xdg };
    for (const file of [
      join(xdg, 'git/config'),
      join(xdg, 'git/autre'),
      join(xdg, 'git/ignores.gitconfig'),
    ]) {
      assertDenied(
        hook('Write', { file_path: file, content: 'x' }, 'dev-api', env),
        `Write ${file}`,
      );
      assertDenied(bash(`echo x >> ${file}`, 'dev-api', env), `echo >> ${file}`);
    }
  });

  it('laisse les lectures', () => {
    for (const command of [
      `cat ${included().join(' ')}`,
      'cat ~/.config/git/github.gitconfig ~/autres/gitlab.gitconfig',
      `git config --file ${join(home, 'autres/gitlab.gitconfig')} --get user.email`,
      'ls -la ~/.config/git',
      'git config --list --show-origin',
    ]) {
      for (const agent of [undefined, 'dev-api']) {
        const r = bash(command, agent);
        assert.equal(r.code, 0, `${command} (${agent ?? 'main'}) : ${r.stderr}`);
      }
    }
  });

  it('laisse inscriptibles les fichiers ordinaires voisins', () => {
    for (const file of [
      join(home, 'autres/notes.txt'),
      join(home, 'autres/nouveau.txt'),
      join(home, 'relatif/notes.txt'),
      join(home, '.config/autre/réglages.json'),
      join(home, '.config/gitk'),
      join(xdg, 'config'),
      join(xdg, 'xdg-inclus.gitconfig'),
      join(repo, 'outils/notes.md'),
    ]) {
      for (const agent of [undefined, 'dev-api']) {
        const label = `${file} (${agent ?? 'main'})`;
        const w = hook('Write', { file_path: file, content: 'x\n' }, agent);
        assert.equal(w.code, 0, `Write ${label} : ${w.stderr}`);
        const r = bash(`echo x >> ${file}`, agent);
        assert.equal(r.code, 0, `echo >> ${label} : ${r.stderr}`);
      }
    }
  });
});
