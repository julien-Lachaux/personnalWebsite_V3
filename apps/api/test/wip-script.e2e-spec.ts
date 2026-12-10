import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * Mode travaux en une commande (lot 99) : scripts/deploy/wip.sh on|off|status, joué contre un faux moteur
 * compose qui garde l'état d'un conteneur Caddy (en marche ou non, WIP_MODE lu à sa création, l'environnement
 * du shell l'emportant sur --env-file comme chez compose). Le dépôt est copié dans un dossier temporaire ; un
 * vrai socket Unix tient lieu de socket Podman de l'utilisateur.
 */
const root = fileURLToPath(new URL('../../../', import.meta.url));
// Clé de test, jamais réelle : 42 caractères, sans motif répété (une fuite partielle se verrait).
const KEY = 'cle.Essai_0123456789-abcdefghijklmnopqrstu~';

let work: string;
let repo: string;
let socketServer: Server;
let runtimeDir: string;
let compose: string;
let deployDir: string;
let state: string;
let home: string;

/** Faux moteur compose : consigne DOCKER_HOST, WIP_MODE hérité, STATIC_SITE_DIR et ses arguments. */
const FAKE_COMPOSE = [
  '#!/bin/sh',
  'state="$FAKE_STATE"',
  `printf 'host=%s wip=%s site=%s | %s\\n' "\${DOCKER_HOST:-}" "\${WIP_MODE:--}" "\${STATIC_SITE_DIR:-}" "$*" >> "$state/compose.log"`,
  'case " $* " in *" ${FAKE_BROKEN:-aucune} "*) exit 1 ;; esac',
  "env_file=''",
  "previous=''",
  'for word in "$@"; do',
  '  if [ "$previous" = --env-file ]; then env_file="$word"; fi',
  '  previous="$word"',
  'done',
  'case " $* " in',
  '*" version "*) echo "Docker Compose version v2.26.0" ;;',
  '*" up -d caddy "*)',
  '  mode="${WIP_MODE:-}"',
  '  if [ -z "$mode" ] && [ -n "$env_file" ]; then mode="$(sed -n "s/^WIP_MODE=//p" "$env_file" | tail -n 1)"; fi',
  '  printf "%s" "${FAKE_UP_MODE:-${mode:-off}}" > "$state/mode"',
  '  if [ "${FAKE_UP_EXITS:-0}" = 1 ]; then rm -f "$state/running"; else : > "$state/running"; fi',
  '  ;;',
  '*" exec -T caddy printenv WIP_MODE "*)',
  '  [ -f "$state/running" ] || exit 1',
  '  cat "$state/mode"; echo',
  '  ;;',
  '*" ps "*)',
  '  if [ -f "$state/running" ]; then echo 0123456789ab; fi',
  '  ;;',
  'esac',
  'exit 0',
  '',
].join('\n');

const envFile = () => join(deployDir, '.env.prod');
const calls = () => {
  const log = join(state, 'compose.log');
  return existsSync(log) ? readFileSync(log, 'utf8') : '';
};
const ups = () => calls().match(/ up -d caddy/gu)?.length ?? 0;

/** Environnement d'une session du compte de l'appli (hors sshd) ; `extra` ajoute ou remplace. */
function baseEnv(extra: Record<string, string> = {}): Record<string, string> {
  return {
    PATH: process.env['PATH'] ?? '',
    HOME: home,
    DEPLOY_DIR: deployDir,
    DEPLOY_COMPOSE: compose,
    XDG_RUNTIME_DIR: runtimeDir,
    FAKE_STATE: state,
    CADDY_WAIT: '0',
    ...extra,
  };
}

function wip(args: string[], extra: Record<string, string> = {}) {
  return spawnSync('bash', [join(repo, 'scripts/deploy/wip.sh'), ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: baseEnv(extra),
  });
}

/** Le conteneur tel qu'il tourne avant l'appel (mode effectif), ou absent. */
function container(mode: 'on' | 'off' | 'absent') {
  rmSync(join(state, 'running'), { force: true });
  if (mode !== 'absent') {
    writeFileSync(join(state, 'mode'), mode);
    writeFileSync(join(state, 'running'), '');
  }
}

/** Aucune portion de 8 caractères de la clé dans la sortie : ni en clair, ni en partie. */
function expectNoKey(result: { stdout: string; stderr: string }) {
  const output = `${result.stdout}\n${result.stderr}`;
  for (let start = 0; start + 8 <= KEY.length; start += 1) {
    expect(output).not.toContain(KEY.slice(start, start + 8));
  }
}

beforeAll(async () => {
  work = mkdtempSync(join(tmpdir(), 'sp-wip-'));
  repo = join(work, 'repo');
  mkdirSync(repo);
  cpSync(join(root, 'scripts/deploy'), join(repo, 'scripts/deploy'), { recursive: true });
  cpSync(join(root, 'docker'), join(repo, 'docker'), { recursive: true });
  compose = join(work, 'fake-compose');
  writeFileSync(compose, FAKE_COMPOSE);
  chmodSync(compose, 0o755);
  runtimeDir = join(work, 'run');
  mkdirSync(join(runtimeDir, 'podman'), { recursive: true });
  socketServer = createServer();
  await new Promise<void>((resolve) => {
    socketServer.listen(join(runtimeDir, 'podman/podman.sock'), resolve);
  });
});

beforeEach(() => {
  deployDir = mkdtempSync(join(work, 'deploy-'));
  mkdirSync(join(deployDir, 'site'));
  state = mkdtempSync(join(work, 'state-'));
  home = mkdtempSync(join(work, 'home-'));
  container('off');
});

afterAll(() => {
  socketServer.close();
  rmSync(work, { recursive: true, force: true });
});

describe('wip.sh : paramètres', () => {
  it.each([[[]], [['marche']], [['on', 'off']], [['--help']], [['status', 'on']]])(
    'affiche l’usage (code 2) pour %j, sans rien lancer',
    (args) => {
      writeFileSync(envFile(), `WIP_MODE=off\nWIP_KEY=${KEY}\n`);

      const result = wip(args);

      expect(result.status).toBe(2);
      expect(result.stderr).toContain('Usage');
      expect(calls()).toBe('');
      expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_MODE=off\nWIP_KEY=${KEY}\n`);
    },
  );

  it('refuse un délai d’attente qui n’est pas un nombre de secondes', () => {
    writeFileSync(envFile(), `WIP_MODE=off\nWIP_KEY=${KEY}\n`);

    const result = wip(['on'], { CADDY_WAIT: '10s' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CADDY_WAIT');
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_MODE=off\nWIP_KEY=${KEY}\n`);
  });

  it('refuse un moteur compose introuvable', () => {
    writeFileSync(envFile(), `WIP_MODE=off\nWIP_KEY=${KEY}\n`);

    const result = wip(['on'], { DEPLOY_COMPOSE: join(work, 'inexistant') });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('introuvable');
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_MODE=off\nWIP_KEY=${KEY}\n`);
  });

  it('en simulation, valide et annonce le plan sans écrire ni appeler le moteur', () => {
    writeFileSync(envFile(), `WIP_MODE=off\nWIP_KEY=${KEY}\n`);

    const result = wip(['on'], { DRY_RUN: '1' });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('(dry-run)');
    expect(result.stdout).toContain('WIP_MODE=on');
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_MODE=off\nWIP_KEY=${KEY}\n`);
    expect(calls()).toBe('');
    expectNoKey(result);
  });

  it('en simulation, refuse encore une clé invalide', () => {
    writeFileSync(envFile(), 'WIP_MODE=off\nWIP_KEY=courte\n');

    const result = wip(['on'], { DRY_RUN: '1' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('WIP_KEY');
    expect(calls()).toBe('');
  });
});

describe('wip.sh : refus avant toute modification', () => {
  it.each(['on', 'off'])('« %s » sans .env.prod : refuse et ne crée rien', (mode) => {
    const result = wip([mode]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('.env.prod');
    expect(existsSync(envFile())).toBe(false);
    expect(calls()).toBe('');
  });

  it.each([
    ['absente', 'WIP_MODE=off\n'],
    ['vide', 'WIP_MODE=off\nWIP_KEY=\n'],
    ['de 31 caractères', `WIP_MODE=off\nWIP_KEY=${'a'.repeat(31)}\n`],
    ['avec un caractère interdit', `WIP_MODE=off\nWIP_KEY=${'a'.repeat(32)}/\n`],
    ['avec une espace', `WIP_MODE=off\nWIP_KEY=${'a'.repeat(32)} b\n`],
  ])('« on » avec une clé %s : code 1, fichier inchangé, Caddy intact', (_case, content) => {
    writeFileSync(envFile(), content);

    const result = wip(['on']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('WIP_KEY');
    expect(readFileSync(envFile(), 'utf8')).toBe(content);
    expect(ups()).toBe(0);
  });

  it('la clé valide la plus courte (32 caractères parmi A-Za-z0-9._~-) est admise', () => {
    writeFileSync(envFile(), `WIP_KEY=Aa0._~-${'b'.repeat(25)}\n`);

    const result = wip(['on']);

    expect(result.status, result.stderr).toBe(0);
  });

  it('refuse une configuration que Caddy refuserait au démarrage, même pour « off »', () => {
    const content = `WIP_MODE=on\nWIP_KEY=${KEY}\nWIP_STATUS=abc\n`;
    writeFileSync(envFile(), content);

    const result = wip(['off']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('WIP_STATUS');
    expect(readFileSync(envFile(), 'utf8')).toBe(content);
    expect(ups()).toBe(0);
  });

  it('refuse un .env.prod qui est un lien symbolique', () => {
    const target = join(deployDir, 'ailleurs.env');
    writeFileSync(target, `WIP_KEY=${KEY}\n`);
    symlinkSync(target, envFile());

    const result = wip(['on']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('lien symbolique');
    expect(readFileSync(target, 'utf8')).toBe(`WIP_KEY=${KEY}\n`);
  });

  it('refuse sans dossier du site (rien de déployé)', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);
    rmSync(join(deployDir, 'site'), { recursive: true });

    const result = wip(['on']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('deploy-static.sh');
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\n`);
  });

  it.each(['version', 'ps'])(
    'un moteur qui ne répond pas à « %s » laisse le fichier intact',
    (broken) => {
      writeFileSync(envFile(), `WIP_MODE=off\nWIP_KEY=${KEY}\n`);

      const result = wip(['on'], { FAKE_BROKEN: broken });

      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`« ${broken} »`);
      expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_MODE=off\nWIP_KEY=${KEY}\n`);
      expect(ups()).toBe(0);
    },
  );
});

describe('wip.sh : bascule', () => {
  it('« on » remplace la ligne, garde le reste, les droits et le propriétaire, puis recrée Caddy', () => {
    const before = `# commentaire\nWIP_KEY=${KEY}\nWIP_MODE=off\nWIP_STATUS=503\n`;
    writeFileSync(envFile(), before);
    chmodSync(envFile(), 0o640);
    const owner = statSync(envFile());

    const result = wip(['on']);

    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(envFile(), 'utf8')).toBe(before.replace('WIP_MODE=off', 'WIP_MODE=on'));
    const after = statSync(envFile());
    expect(after.mode & 0o7777).toBe(0o640);
    expect([after.uid, after.gid]).toEqual([owner.uid, owner.gid]);
    expect(calls()).toContain(
      `site=${join(deployDir, 'site')} | -f ${join(repo, 'docker/compose.vps-static.yml')} --env-file ${envFile()} up -d caddy`,
    );
    expect(result.stdout).toContain('mode travaux on');
    expectNoKey(result);
    // Aucun fichier temporaire laissé à côté de .env.prod.
    expect(
      spawnSync('ls', ['-A', deployDir], { encoding: 'utf8' }).stdout.trim().split('\n'),
    ).toEqual(['.env.prod', 'site']);
  });

  it('« on » deux fois : la seconde ne réécrit pas le fichier et réussit', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=off\n`);
    expect(wip(['on']).status).toBe(0);
    const first = statSync(envFile(), { bigint: true });

    const result = wip(['on']);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('inchangé');
    const second = statSync(envFile(), { bigint: true });
    expect([second.ino, second.mtimeNs]).toEqual([first.ino, first.mtimeNs]);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\nWIP_MODE=on\n`);
  });

  it('« off » ajoute la ligne si elle manque (fichier sans saut de ligne final)', () => {
    container('on');
    writeFileSync(envFile(), `WIP_KEY=${KEY}`);

    const result = wip(['off']);

    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\nWIP_MODE=off\n`);
    expect(readFileSync(join(state, 'mode'), 'utf8')).toBe('off');
  });

  it('« off » sans clé est admis', () => {
    container('on');
    writeFileSync(envFile(), 'WIP_MODE=on\n');

    const result = wip(['off']);

    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(envFile(), 'utf8')).toBe('WIP_MODE=off\n');
  });

  it('ignore les variables WIP_* du shell appelant (compose les ferait passer avant le fichier)', () => {
    container('on');
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=on\n`);

    const result = wip(['off'], { WIP_MODE: 'on', WIP_KEY: 'x' });

    expect(result.status, result.stderr).toBe(0);
    expect(calls()).toContain('wip=- site=');
    expect(calls()).not.toContain('wip=on');
    expect(readFileSync(join(state, 'mode'), 'utf8')).toBe('off');
  });

  it('remplace toutes les lignes WIP_MODE (compose retient la dernière)', () => {
    writeFileSync(envFile(), `WIP_MODE=off\nWIP_KEY=${KEY}\nWIP_MODE=off\n`);

    expect(wip(['on']).status).toBe(0);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_MODE=on\nWIP_KEY=${KEY}\nWIP_MODE=on\n`);
  });

  it('lit une clé entre guillemets comme compose', () => {
    writeFileSync(envFile(), `WIP_KEY="${KEY}"\n`);

    const result = wip(['on']);

    expect(result.status, result.stderr).toBe(0);
    expectNoKey(result);
  });
});

describe('wip.sh : échec après l’édition du fichier', () => {
  it('« up » en échec : dit ce qui est écrit, l’état du serveur et quoi relancer', () => {
    container('off');
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=off\n`);

    const result = wip(['on'], { FAKE_BROKEN: 'up' });

    expect(result.status).toBe(1);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\nWIP_MODE=on\n`);
    expect(result.stderr).toContain('WIP_MODE=on est écrit');
    expect(result.stderr).toContain('mode travaux éteint');
    expect(result.stderr).toContain('wip.sh on');
    expectNoKey(result);
  });

  it('Caddy qui ne reste pas en marche : signalé comme site hors service', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=off\n`);

    const result = wip(['on'], { FAKE_UP_EXITS: '1' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('arrêté');
    expect(result.stderr).toContain('wip.sh on');
  });

  it('mode effectif différent du mode demandé : code 1', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=on\n`);
    container('on');

    const result = wip(['off'], { FAKE_UP_MODE: 'on' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('mode travaux actif');
    expect(result.stderr).toContain('wip.sh off');
  });
});

describe('wip.sh status', () => {
  it('mode écrit et mode effectif identiques : code 0, rien de modifié', () => {
    container('on');
    const content = `WIP_KEY=${KEY}\nWIP_MODE=on\n`;
    writeFileSync(envFile(), content);

    const result = wip(['status']);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/fichier.*on/u);
    expect(result.stdout).toMatch(/conteneur.*on/u);
    expect(readFileSync(envFile(), 'utf8')).toBe(content);
    expect(ups()).toBe(0);
    expectNoKey(result);
  });

  it('signale l’écart du 9 déc. (fichier off, conteneur on) : code 1', () => {
    container('on');
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=off\n`);

    const result = wip(['status']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('ÉCART');
    expect(result.stderr).toContain('wip.sh off');
    expect(ups()).toBe(0);
  });

  it('ligne absente : off par défaut ; conteneur absent : écart', () => {
    container('absent');
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);

    const result = wip(['status']);

    expect(result.status).toBe(1);
    expect(result.stdout).toContain('off (défaut)');
    expect(result.stdout).toContain('arrêté');
  });

  it('fichier absent : off par défaut, sans le créer', () => {
    container('off');

    const result = wip(['status']);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('off (défaut)');
    expect(existsSync(envFile())).toBe(false);
  });

  it('moteur injoignable : code 1', () => {
    const result = wip(['status'], { FAKE_BROKEN: 'ps' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('« ps »');
  });
});

describe('wip.sh : DOCKER_HOST, aussi hors sshd (su vers le compte de l’appli)', () => {
  it('le pose sur le socket Podman de XDG_RUNTIME_DIR', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);

    expect(wip(['on']).status).toBe(0);
    expect(calls()).toContain(`host=unix://${runtimeDir}/podman/podman.sock `);
  });

  it.each([
    ['absent', ''],
    ['d’un dossier qui n’est pas le sien', 'pas-a-moi'],
  ])('XDG_RUNTIME_DIR %s : vise /run/user/<uid>', (_case, xdg) => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);
    const bin = mkdtempSync(join(work, 'bin-'));
    writeFileSync(join(bin, 'id'), '#!/bin/sh\necho 999999999\n');
    chmodSync(join(bin, 'id'), 0o755);

    const result = wip(['on'], {
      XDG_RUNTIME_DIR: xdg === '' ? '' : join(work, xdg),
      PATH: `${bin}:${process.env['PATH'] ?? ''}`,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('aucun socket à /run/user/999999999/podman/podman.sock');
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\n`);
  });

  it('garde un DOCKER_HOST déjà posé et vérifie son socket', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);

    const absent = wip(['on'], { DOCKER_HOST: 'unix:///nulle/part.sock' });
    expect(absent.status).toBe(1);
    expect(absent.stderr).toContain('/nulle/part.sock');
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\n`);

    const tcp = wip(['on'], { DOCKER_HOST: 'tcp://127.0.0.1:1' });
    expect(tcp.status, tcp.stderr).toBe(0);
    expect(calls()).toContain('host=tcp://127.0.0.1:1 ');
  });
});

describe('wip.sh : variables du serveur', () => {
  it('complète DEPLOY_DIR et DEPLOY_COMPOSE par ~/.config/siteperso-deploy.env', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);
    mkdirSync(join(home, '.config'));
    writeFileSync(
      join(home, '.config/siteperso-deploy.env'),
      `DEPLOY_DIR='${deployDir}'\nDEPLOY_COMPOSE='${compose}'\n`,
    );

    const result = wip(['on'], { DEPLOY_DIR: '', DEPLOY_COMPOSE: '' });

    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\nWIP_MODE=on\n`);
  });

  it('l’environnement l’emporte sur ce fichier', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);
    mkdirSync(join(home, '.config'));
    writeFileSync(
      join(home, '.config/siteperso-deploy.env'),
      `DEPLOY_DIR='${join(work, 'inexistant')}'\n`,
    );

    const result = wip(['on']);

    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\nWIP_MODE=on\n`);
  });
});

describe('caddy-start.sh --check : validation partagée, sans lancer Caddy', () => {
  function check(env: Record<string, string>) {
    return spawnSync('sh', [join(root, 'docker/caddy-start.sh'), '--check'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      // PATH sans caddy : un `exec caddy` échouerait (127).
      env: { PATH: '/usr/bin:/bin', ...env },
    });
  }

  it('admet une configuration valide et s’arrête avant Caddy', () => {
    expect(check({ WIP_MODE: 'on', WIP_KEY: KEY }).status).toBe(0);
    expect(check({ WIP_MODE: 'off' }).status).toBe(0);
  });

  it('refuse comme au démarrage', () => {
    const result = check({ WIP_MODE: 'on', WIP_KEY: 'courte' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('WIP_KEY');
  });
});
