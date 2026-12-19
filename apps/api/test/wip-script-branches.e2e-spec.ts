import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * Mode travaux (lot 99, correction après recette) : les refus et les branches de scripts/deploy/wip.sh que
 * wip-script.e2e-spec.ts ne joue pas. Même faux moteur compose, avec deux réglages de plus : un Caddy qui ne
 * se déclare en marche qu'après FAKE_READY_AFTER interrogations (`ps --status running`), et un `printenv`
 * dans le conteneur qui rend FAKE_PRINTENV au lieu du mode.
 */
const root = fileURLToPath(new URL('../../../', import.meta.url));
// Clé de test, jamais réelle : 42 caractères, sans motif répété (une fuite partielle se verrait).
const KEY = 'cle.Essai_0123456789-abcdefghijklmnopqrstu~';
const RUNNING = ' ps -q --status running caddy';

let work: string;
let repo: string;
let socketServers: Server[];
let runtimeDir: string;
let compose: string;
let deployDir: string;
let state: string;
let home: string;

const FAKE_COMPOSE = [
  '#!/bin/sh',
  'state="$FAKE_STATE"',
  `printf 'host=%s site=%s | %s\\n' "\${DOCKER_HOST:-}" "\${STATIC_SITE_DIR:-}" "$*" >> "$state/compose.log"`,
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
  '  mode="$(sed -n "s/^WIP_MODE=//p" "$env_file" | tail -n 1)"',
  '  printf "%s" "${mode:-off}" > "$state/mode"',
  '  : > "$state/running"',
  '  printf "%s" "${FAKE_READY_AFTER:-0}" > "$state/pending"',
  '  ;;',
  '*" exec -T caddy printenv WIP_MODE "*)',
  '  [ -f "$state/running" ] || exit 1',
  '  if [ -n "${FAKE_PRINTENV+x}" ]; then printf "%s\\n" "$FAKE_PRINTENV"; else cat "$state/mode"; echo; fi',
  '  ;;',
  '*" ps -q --status running caddy "*)',
  '  pending="$(cat "$state/pending" 2>/dev/null || echo 0)"',
  '  if [ "$pending" -gt 0 ]; then printf "%s" "$((pending - 1))" > "$state/pending"; exit 0; fi',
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
/** Interrogations « en marche ? » faites après la recréation de Caddy. */
const pollsAfterUp = () =>
  (calls().split(' up -d caddy')[1] ?? '').split('\n').filter((line) => line.endsWith(RUNNING))
    .length;

function wip(args: string[], extra: Record<string, string> = {}) {
  return spawnSync('bash', [join(repo, 'scripts/deploy/wip.sh'), ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      PATH: process.env['PATH'] ?? '',
      HOME: home,
      DEPLOY_DIR: deployDir,
      DEPLOY_COMPOSE: compose,
      XDG_RUNTIME_DIR: runtimeDir,
      FAKE_STATE: state,
      CADDY_WAIT: '0',
      ...extra,
    },
  });
}

function container(mode: string) {
  writeFileSync(join(state, 'mode'), mode);
  writeFileSync(join(state, 'running'), '');
}

/** Aucune portion de 8 caractères de la clé dans la sortie : ni en clair, ni en partie. */
function expectNoKey(result: { stdout: string; stderr: string }) {
  const output = `${result.stdout}\n${result.stderr}`;
  for (let start = 0; start + 8 <= KEY.length; start += 1) {
    expect(output).not.toContain(KEY.slice(start, start + 8));
  }
}

async function listen(path: string): Promise<void> {
  const server = createServer();
  socketServers.push(server);
  await new Promise<void>((resolve) => {
    server.listen(path, resolve);
  });
}

/** Un dossier de commandes qui remplacent celles du système (PATH). */
function fakeBin(name: string, script: string): string {
  const bin = mkdtempSync(join(work, 'bin-'));
  writeFileSync(join(bin, name), script);
  chmodSync(join(bin, name), 0o755);
  return `${bin}:${process.env['PATH'] ?? ''}`;
}

beforeAll(async () => {
  work = mkdtempSync(join(tmpdir(), 'sp-wip-b-'));
  repo = join(work, 'repo');
  mkdirSync(repo);
  cpSync(join(root, 'scripts/deploy'), join(repo, 'scripts/deploy'), { recursive: true });
  cpSync(join(root, 'docker'), join(repo, 'docker'), { recursive: true });
  compose = join(work, 'fake-compose');
  writeFileSync(compose, FAKE_COMPOSE);
  chmodSync(compose, 0o755);
  runtimeDir = join(work, 'run');
  mkdirSync(join(runtimeDir, 'podman'), { recursive: true });
  socketServers = [];
  await listen(join(runtimeDir, 'podman/podman.sock'));
});

beforeEach(() => {
  deployDir = mkdtempSync(join(work, 'deploy-'));
  mkdirSync(join(deployDir, 'site'));
  state = mkdtempSync(join(work, 'state-'));
  home = mkdtempSync(join(work, 'home-'));
  container('off');
});

afterAll(() => {
  for (const server of socketServers) {
    server.close();
  }
  rmSync(work, { recursive: true, force: true });
});

describe('wip.sh : refus avant toute modification (suite)', () => {
  it('.env.prod non inscriptible par le compte : refusé, rien de modifié', () => {
    const content = `WIP_MODE=off\nWIP_KEY=${KEY}\n`;
    writeFileSync(envFile(), content);
    chmodSync(envFile(), 0o444);

    const result = wip(['on']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("n'est pas inscriptible");
    expect(readFileSync(envFile(), 'utf8')).toBe(content);
    expect(calls()).toBe('');
  });

  it('DEPLOY_COMPOSE fait seulement d’espaces : « vide », refusé', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);

    const result = wip(['on'], { DEPLOY_COMPOSE: '  ' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('DEPLOY_COMPOSE est vide');
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\n`);
  });

  it('socket de DOCKER_HOST non inscriptible (DOCKER_HOST d’un autre compte) : refusé', async () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\n`);
    const socket = join(mkdtempSync(join(work, 'autre-')), 'podman.sock');
    await listen(socket);
    chmodSync(socket, 0o444);

    const result = wip(['on'], { DOCKER_HOST: `unix://${socket}` });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`socket ${socket} non inscriptible`);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\n`);
    expect(calls()).toBe('');
  });

  it('propriétaire impossible à garder : refusé, fichier intact, aucun fichier temporaire laissé', () => {
    const content = `WIP_MODE=off\nWIP_KEY=${KEY}\n`;
    writeFileSync(envFile(), content);

    const result = wip(['on'], { PATH: fakeBin('chown', '#!/bin/sh\nexit 1\n') });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('propriétaire');
    expect(result.stderr).toContain("rien n'a été modifié");
    expect(readFileSync(envFile(), 'utf8')).toBe(content);
    expect(readdirSync(deployDir).sort()).toEqual(['.env.prod', 'site']);
    expect(ups()).toBe(0);
  });

  it('DEPLOY_DIR non inscriptible : message du script, rien de modifié', () => {
    const content = `WIP_MODE=off\nWIP_KEY=${KEY}\n`;
    writeFileSync(envFile(), content);
    chmodSync(deployDir, 0o555);
    try {
      const result = wip(['on']);

      expect(result.status).toBe(1);
      expect(result.stderr).toContain('[deploy] ERREUR');
      expect(result.stderr).toContain(`${deployDir} non inscriptible`);
      expect(result.stderr).toContain("rien n'a été modifié");
      expect(result.stderr).not.toContain('mktemp:');
      expect(readFileSync(envFile(), 'utf8')).toBe(content);
      expect(ups()).toBe(0);
    } finally {
      chmodSync(deployDir, 0o755);
    }
  });

  it('clé suivie d’un commentaire en fin de ligne : refusée par prudence (compose l’accepterait)', () => {
    const content = `WIP_KEY=${KEY} # commentaire\n`;
    writeFileSync(envFile(), content);

    const result = wip(['on']);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('WIP_KEY');
    expect(readFileSync(envFile(), 'utf8')).toBe(content);
    expect(ups()).toBe(0);
    expectNoKey(result);
  });
});

describe('wip.sh : lecture de .env.prod et des variables du serveur', () => {
  it('lit une clé entre guillemets simples comme compose', () => {
    writeFileSync(envFile(), `WIP_KEY='${KEY}'\n`);

    const result = wip(['on']);

    expect(result.status, result.stderr).toBe(0);
    expectNoKey(result);
  });

  it('lit une clé d’un fichier aux fins de ligne CRLF', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\r\nWIP_MODE=off\r\n`);

    const result = wip(['on']);

    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(envFile(), 'utf8')).toContain(`WIP_KEY=${KEY}\r\n`);
  });

  it('une variable absente de ~/.config/siteperso-deploy.env garde son défaut', () => {
    mkdirSync(join(home, '.config'));
    writeFileSync(join(home, '.config/siteperso-deploy.env'), `DEPLOY_COMPOSE='${compose}'\n`);

    const result = wip(['on'], { DEPLOY_DIR: '', DEPLOY_COMPOSE: '' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('/opt/siteperso-v3/.env.prod est absent');
  });
});

describe('wip.sh : attente de Caddy après sa recréation', () => {
  it('Caddy prêt après deux interrogations : attend une seconde entre chacune, puis réussit', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=off\n`);
    const start = Date.now();

    const result = wip(['on'], { CADDY_WAIT: '5', FAKE_READY_AFTER: '2' });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('mode travaux on (effectif');
    expect(pollsAfterUp()).toBe(3);
    expect(Date.now() - start).toBeGreaterThanOrEqual(1900);
  });

  it('délai dépassé : CADDY_WAIT interrogations après la première, puis l’état et quoi relancer', () => {
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=off\n`);
    const start = Date.now();

    const result = wip(['on'], { CADDY_WAIT: '2', FAKE_READY_AFTER: '100' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('après 2 s');
    expect(result.stderr).toContain('WIP_MODE=on est écrit');
    expect(result.stderr).toContain('arrêté');
    expect(result.stderr).toContain('wip.sh on');
    // Trois dans la boucle (0, 1 et 2 s), une pour décrire l'état dans le message.
    expect(pollsAfterUp()).toBe(4);
    expect(Date.now() - start).toBeGreaterThanOrEqual(1900);
    expect(readFileSync(envFile(), 'utf8')).toBe(`WIP_KEY=${KEY}\nWIP_MODE=on\n`);
  });
});

describe('wip.sh status : mode effectif inconnu', () => {
  it.each([
    ['printenv en échec', { FAKE_BROKEN: 'printenv' }, 'inconnu'],
    ['WIP_MODE vide dans le conteneur', { FAKE_PRINTENV: '' }, 'inconnu'],
    ['valeur inattendue', { FAKE_PRINTENV: 'peut-etre' }, 'peut-etre'],
  ])('%s : signalé comme écart, code 1', (_case, extra, shown) => {
    container('on');
    writeFileSync(envFile(), `WIP_KEY=${KEY}\nWIP_MODE=on\n`);

    const result = wip(['status'], extra);

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      `conteneur caddy : ${shown} (en marche, mode inconnu (« ${shown} »))`,
    );
    expect(result.stderr).toContain(`ÉCART : le fichier dit on, Caddy est ${shown}`);
    expect(ups()).toBe(0);
  });
});
