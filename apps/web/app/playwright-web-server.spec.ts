/// <reference types="node" />
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Serveur statique des parcours (lot 131, L131-01) : sirv-cli fait passer PORT et HOST de
// l'environnement avant `--port` et `--host`, et le `.env` racine, chargé par playwright.config.ts,
// les pose pour l'API (`PORT=3000`, `HOST=0.0.0.0`). Sans `webServer.env`, sirv écoutait donc sur le
// port de l'API et sur toutes les interfaces, et Playwright attendait en vain `WEB_E2E_PORT`.
//
// La configuration est évaluée dans un processus Node séparé (comme playwright-workers.spec.ts), avec
// PORT et HOST de l'API dans l'environnement ; puis la commande du serveur est lancée comme le fait
// Playwright (shell, environnement `{ ...process.env, ...webServer.env }`) et doit répondre sur
// WEB_E2E_PORT.

const webRoot = resolve(import.meta.dirname, '..');

const EVALUATE_WEB_SERVER = `
const { webServer } = (await import('./playwright.config.ts')).default;
process.stdout.write(JSON.stringify({ command: webServer.command, url: webServer.url, env: webServer.env ?? {} }));
`;

interface WebServer {
  command: string;
  url: string;
  env: Record<string, string>;
}

/** Un port libre de la boucle locale, rendu aussitôt. */
function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => {
        resolvePort(typeof address === 'object' && address !== null ? address.port : 0);
      });
    });
  });
}

async function respondsWithin(url: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch {
      // Pas encore à l'écoute.
    }
    await new Promise((wait) => setTimeout(wait, 100));
  }
  return false;
}

let sitePort = 0;
let apiPort = 0;
let callerEnv: NodeJS.ProcessEnv = {};
let webServer: WebServer;
let siteRoot = '';
let server: ChildProcess | undefined;

beforeAll(async () => {
  sitePort = await freePort();
  apiPort = await freePort();
  // Environnement du lanceur : celui d'un `.env` racine de worktree, PORT et HOST de l'API compris.
  callerEnv = {
    ...process.env,
    WEB_E2E_PORT: String(sitePort),
    PORT: String(apiPort),
    HOST: '0.0.0.0',
  };
  const evaluation = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', EVALUATE_WEB_SERVER],
    { cwd: webRoot, env: callerEnv, encoding: 'utf8' },
  );
  expect(evaluation.status, evaluation.stderr).toBe(0);
  webServer = JSON.parse(evaluation.stdout) as WebServer;

  siteRoot = mkdtempSync(join(tmpdir(), 'lot131-sirv-'));
  mkdirSync(join(siteRoot, '.output/public'), { recursive: true });
  writeFileSync(join(siteRoot, '.output/public/index.html'), '<!doctype html><title>e2e</title>');
});

afterAll(() => {
  if (server?.pid !== undefined) process.kill(-server.pid, 'SIGTERM');
  rmSync(siteRoot, { recursive: true, force: true });
});

describe('playwright.config.ts : serveur statique des parcours', () => {
  it('fixe PORT sur WEB_E2E_PORT et HOST sur la boucle locale, quel que soit l’environnement', () => {
    const effective = { ...callerEnv, ...webServer.env };
    expect(effective['PORT']).toBe(String(sitePort));
    expect(effective['HOST']).toBe('127.0.0.1');
    expect(webServer.url).toBe(`http://127.0.0.1:${sitePort}/`);
  });

  it('lancé comme par Playwright, sirv répond sur WEB_E2E_PORT malgré PORT et HOST de l’API', async () => {
    server = spawn(webServer.command, {
      cwd: siteRoot,
      env: {
        ...callerEnv,
        ...webServer.env,
        PATH: [join(webRoot, 'node_modules/.bin'), callerEnv['PATH'] ?? ''].join(delimiter),
      },
      shell: true,
      detached: true,
      stdio: 'ignore',
    });
    expect(await respondsWithin(webServer.url, 10_000)).toBe(true);
  }, 15_000);
});
