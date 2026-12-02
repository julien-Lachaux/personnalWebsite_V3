// Lot 53 : claude et hc (herdr-core) sont réservés à la session principale. Une session lancée sans
// --agent a le rôle main : un agent qui en ouvre une, ou qui pilote le terminal de la principale,
// obtiendrait ses droits (push, écritures gh, autorisations). Les lectures sans effet de hc (ls,
// get, templates, schema, --help) restent permises aux agents. Lancé par `pnpm hooks:test`.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { analyzeCommand } from '../lib/shell.mjs';

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)));
const GUARD = join(HOOKS, 'guard.mjs');
const AGENTS = join(dirname(HOOKS), 'agents');
const ROLES = readdirSync(AGENTS)
  .filter((f) => f.endsWith('.md'))
  .map((f) => /^name:\s*(\S+)\s*$/m.exec(readFileSync(join(AGENTS, f), 'utf8'))[1]);

let repo;
let project;

before(() => {
  repo = realpathSync(mkdtempSync(join(tmpdir(), 'garde-fous-l53-')));
  project = realpathSync(mkdtempSync(join(tmpdir(), 'garde-fous-l53-projet-')));
  execFileSync('git', ['init', '-q', '-b', 'lot/53-garde-fous-hc-claude'], { cwd: repo });
  // Scripts lancés par un shell (revue de la PR 61, troisième passage).
  writeFileSync(join(repo, 'x.sh'), '#!/bin/sh\nclaude -p x\n');
  writeFileSync(join(repo, 'hc.sh'), 'cd /tmp && hc run bash\n');
  writeFileSync(join(repo, 'quoted.sh'), 'cl""aude -p x\n');
  writeFileSync(join(repo, 'ok.sh'), '# lancé sans claude\necho ok\n');
  // Quatrième passage : enchaînement de scripts, script node exécuté directement.
  writeFileSync(join(repo, 'a.sh'), '#!/usr/bin/env bash\n./b.sh\n');
  writeFileSync(join(repo, 'b.sh'), 'claude -p x\n');
  writeFileSync(join(repo, 'tool.mjs'), "#!/usr/bin/env node\nconsole.info('claude');\n");
  // Cinquième passage : script shell trop gros pour être lu.
  writeFileSync(join(repo, 'big.sh'), `#!/bin/bash\n${'# remplissage\n'.repeat(50_000)}claude\n`);
});

after(() => {
  rmSync(repo, { recursive: true, force: true });
  rmSync(project, { recursive: true, force: true });
});

function hook(command, agentType) {
  const input = {
    session_id: 's-l53',
    cwd: repo,
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command, description: 'test' },
  };
  if (agentType) input.agent_type = agentType;
  const res = spawnSync(process.execPath, [GUARD, 'pre-tool-use'], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: project },
  });
  return { code: res.status, stderr: res.stderr };
}

// Formes refusées aux agents (et permises à main).
const FORBIDDEN = [
  'claude',
  'claude --agent lead-architecte',
  'claude -p "bonjour"',
  'claude --version',
  '~/.local/bin/claude -p x',
  '/home/claude_agent/.local/bin/claude',
  'env claude -p x',
  'env FOO=1 claude',
  'nohup claude -p x',
  'nohup claude -p x &',
  'setsid claude',
  'setsid -f claude -p x',
  'xargs claude',
  'echo x | xargs claude -p',
  'command claude',
  'exec claude',
  'timeout 5 claude',
  'nice claude',
  'pnpm exec claude',
  'npx claude',
  'bash -c "claude -p x"',
  'sh -c "nohup claude &"',
  'env -S "claude -p x"',
  'systemd-run --user claude -p x',
  'systemd-run --user --scope /home/claude_agent/.local/bin/claude',
  'systemd-run --user hc run bash',
  'ssh localhost claude',
  "ssh localhost 'claude -p x'",
  'tmux new-session claude',
  'screen -dm claude',
  'hc',
  'hc run claude',
  'hc run --bg claude "fais ça"',
  'hc run bash',
  'hc --json run claude',
  'hc send t1 "git push origin develop"',
  'hc keys t1 enter',
  'hc interrupt t1',
  'hc kill t1',
  'hc exec ls',
  'hc exec --on m1 ls',
  'hc exec -i cat',
  'hc attach t1',
  'hc attach',
  'hc read t1',
  'hc put t1 fichier',
  'hc file write /tmp/x',
  'hc file read /tmp/x',
  'hc file edit x --old a --new b',
  'hc wait t1',
  'hc rm t1',
  'hc label t1 a=b',
  'hc keep t1',
  'hc events',
  'hc server stop',
  'hc update',
  'hc machine add x',
  'hc connect',
  'hc $SUB t1',
  '~/.local/bin/hc run claude',
  '/home/claude_agent/.local/bin/hc send t1 x',
  'env hc send t1 x',
  'nohup hc run claude &',
  'setsid hc run claude',
  'xargs hc send t1',
  'echo t1 | xargs hc kill',
  'bash -c "hc send t1 x"',
  'pnpm exec hc run bash',
  'herdr-core run claude',
  '~/.local/bin/herdr-core send t1 x',
  'ls && hc send t1 x',
  'hc --on ls run bash',
  'hc --on get send t1 x',
  'npx @anthropic-ai/claude-code',
  'pnpm dlx @anthropic-ai/claude-code@latest -p x',
  '~/.local/share/claude/versions/2.1.0 -p x',
  'find . -maxdepth 0 -exec claude -p x \\;',
  'find . -exec hc send t1 x \\;',
  'find . -exec env claude {} +',
  'strace claude',
  'script -qfc "claude" /dev/null',
  'sudo -u x claude',
  'bash <<< "claude -p x"',
  'eval claude',
  // Revue de la PR 61 : herdr-app (fenêtre de herdr Desktop).
  'herdr-app',
  'herdr-app do tab.new \'{"argv":["claude"],"folder":"/tmp"}\'',
  'herdr-app do tab.new --name x --argv \'["claude"]\'',
  'herdr-app do tab.close t1',
  'herdr-app do space.new \'{"argv":["bash"]}\'',
  'herdr-app shot /tmp/x.png',
  'herdr-app feedback texte',
  'herdr-app check mods/x',
  'herdr-app $SUB',
  'herdr-app --inconnue ls',
  '~/.local/bin/herdr-app do tab.new x',
  'env herdr-app do tab.new x',
  'nohup herdr-app do tab.new x &',
  'bash -c "herdr-app do tab.new x"',
  'systemd-run --user herdr-app do tab.new x',
  // Un cas par lanceur de LAUNCHERS pas encore couvert.
  'dtach -n /tmp/s claude',
  'abduco -c s claude',
  'parallel claude ::: a',
  'setpriv --reuid=1000 claude',
  'chroot / claude',
  'unshare -r claude',
  'nsenter -t 1 claude',
  'taskset -c 0 claude',
  'chrt -o 0 claude',
  'at now claude',
  'batch claude',
  'cpulimit -l 50 claude',
  'flatpak-spawn --host claude',
  'distrobox-enter box -- claude',
  'toolbox run claude',
  'busybox sh -c claude',
  'ltrace claude',
  'su -c claude x',
  'runuser -u x claude',
  // Revue de la PR 61 : find -exec analysé comme une commande, code lu sur l'entrée standard des
  // lanceurs, binaire nommé directement par pnpm ou yarn.
  "find . -maxdepth 0 -exec bash -c 'claude -p x' \\;",
  'find . -exec ssh localhost claude \\;',
  'find . -exec systemd-run --user claude \\;',
  'find . -exec nohup hc run bash \\;',
  "echo 'claude -p x' | at now",
  'echo hc run bash | batch',
  'batch <<< claude',
  "at now <<< 'nohup claude -p x &'",
  "ssh localhost sh <<< 'claude -p x'",
  "ssh localhost <<< 'hc send t1 x'",
  'echo claude | ssh localhost',
  'at now < /dev/stdin',
  'at -f /nonexistent/job now',
  'pnpm claude',
  'pnpm claude -p x',
  'pnpm hc run bash',
  'yarn claude',
  // Revue de la PR 61, troisième passage : script d'un shell, code distant de ssh, lanceurs.
  'bash x.sh',
  'sh x.sh',
  'zsh hc.sh',
  'bash quoted.sh',
  'ssh localhost \'cl""aude -p x\'',
  "ssh localhost 'c\\laude'",
  'xvfb-run claude',
  'dbus-run-session claude',
  'bwrap --bind / / claude',
  'firejail claude',
  'fakeroot claude',
  'prlimit --nofile=10 claude',
  'numactl -N 0 claude',
  'sg wheel -c claude',
  'pkexec claude',
  // Revue de la PR 61, quatrième passage : source, exécution directe, enchaînement de scripts.
  'source x.sh',
  '. x.sh',
  './x.sh',
  'chmod +x x.sh && ./x.sh',
  'bash a.sh',
  './a.sh',
  'source hc.sh',
  // Revue de la PR 61, cinquième passage : script exécuté directement mais illisible.
  "printf 'claude -p x\\n' > new.sh && chmod +x new.sh && ./new.sh",
  './absent.sh',
  './big.sh',
];

// Lectures sans effet de hc, permises aux agents.
const READS = [
  'hc ls',
  'hc ls --all',
  'hc --json ls',
  'hc get t1',
  'hc get t1 --json',
  'hc templates',
  'hc schema',
  'hc --help',
  'hc -V',
  'hc --version',
  'hc ls --help',
  '~/.local/bin/hc ls',
  'env hc get t1',
  'echo claude',
  'echo hc run claude',
  'ls ~/.local/bin/claude',
  'grep -rn claude docs',
  'cat .claude/hooks/README.md',
  'pnpm hooks:test',
  'find . -name claude',
  'find . -exec grep -l claude {} +',
  'hc ls | grep t1',
  'hc --licenses',
  'herdr-app ls',
  'herdr-app commands',
  'herdr-app status',
  'herdr-app --help',
  'herdr-app --version',
  'herdr-app --skill',
  '~/.local/bin/herdr-app ls',
  'find . -exec grep -l hc {} \\;',
  'find . -name "*.md" -exec cat {} +',
  'at now <<< "echo ok"',
  'ssh localhost uptime',
  'pnpm lint',
  'bash ok.sh',
  './ok.sh',
  'source ok.sh',
  './tool.mjs',
  '/bin/ls -la',
];

describe('lot 53 : session principale', () => {
  for (const command of [...FORBIDDEN, ...READS]) {
    if (command.includes('$SUB')) continue;
    it(`permet ${command}`, () => {
      assert.equal(analyzeCommand(command, repo, 'main').deny, null, command);
    });
  }

  it('le hook laisse passer claude et hc run à la session principale', () => {
    for (const command of ['claude --version', 'hc run --bg claude "tâche"', 'hc send t1 x']) {
      const r = hook(command);
      assert.equal(r.code, 0, `${command} : ${r.stderr}`);
    }
  });
});

describe('lot 53 : agents', () => {
  it('les quinze rôles sont lus', () => {
    assert.equal(ROLES.length, 15);
  });

  for (const command of FORBIDDEN) {
    it(`refuse ${command}`, () => {
      for (const role of ROLES) {
        const deny = analyzeCommand(command, repo, role).deny ?? '';
        assert.match(deny, /interdit aux agents|illisible/, `${role} : ${command}`);
      }
    });
  }

  for (const command of READS) {
    it(`permet la lecture ${command}`, () => {
      for (const role of ROLES) {
        assert.equal(analyzeCommand(command, repo, role).deny, null, `${role} : ${command}`);
      }
    });
  }

  it('motif de claude : la session sans rôle a les droits de main', () => {
    assert.match(analyzeCommand('claude', repo, 'dev-api').deny ?? '', /rôle main/);
  });

  it('motif de hc : terminal ouvert ou piloté', () => {
    assert.match(
      analyzeCommand('hc send t1 x', repo, 'dev-api').deny ?? '',
      /lance, pilote, lit ou modifie un terminal/,
    );
  });

  it('le hook refuse claude et hc à un agent (agent_type) et le journalise en code 2', () => {
    for (const command of [
      'claude -p x',
      'hc run --bg claude "tâche"',
      'nohup claude &',
      'systemd-run --user claude',
    ]) {
      const r = hook(command, 'dev-front');
      assert.equal(r.code, 2, `${command} : ${r.stderr}`);
      assert.match(r.stderr, /interdit aux agents/, command);
    }
  });

  it('le hook laisse un agent lire avec hc ls', () => {
    const r = hook('hc ls', 'dev-front');
    assert.equal(r.code, 0, r.stderr);
  });
});
