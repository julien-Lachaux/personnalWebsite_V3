import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type Page } from '@playwright/test';

// Surveillance commune des parcours sous CSP stricte (csp.e2e.ts, work-in-progress.e2e.ts) : le
// document est servi par `page.route` depuis `.output/public` avec l'en-tête de la politique, selon
// les règles du proxy (`{path}`, puis `{path}/index.html`, sinon `404.html` en 404) ; les autres
// ressources viennent du serveur statique des parcours. Les violations (`securitypolicyviolation`),
// les erreurs de console et les exceptions de la page sont relevées dès le premier octet.

export const PUBLIC_DIR = resolve(import.meta.dirname, '../../.output/public');

/** Fichier servi pour un chemin, comme le proxy : `{path}`, `{path}/index.html`, sinon la 404. */
export function documentFor(pathname: string): { status: number; file: string } {
  const path = join(PUBLIC_DIR, decodeURIComponent(pathname));
  if (path.startsWith(PUBLIC_DIR)) {
    if (existsSync(path) && statSync(path).isFile()) return { status: 200, file: path };
    const index = join(path, 'index.html');
    if (existsSync(index)) return { status: 200, file: index };
  }
  const notFound = pathname === '/en' || pathname.startsWith('/en/') ? 'en/404.html' : '404.html';
  return { status: 404, file: join(PUBLIC_DIR, notFound) };
}

export interface Watch {
  readonly violations: () => Promise<string[]>;
  readonly errors: string[];
}

export interface WatchOptions {
  /**
   * Le navigateur journalise le statut d'un document en erreur : quand la page visée est une 404
   * attendue (vérifiée par le statut de la réponse), ce message n'est pas une erreur de la page.
   * Faux par défaut : toute erreur de console est relevée.
   */
  readonly tolerateNotFoundDocument?: boolean;
}

/** Sert chaque document avec la politique donnée et relève violations, erreurs et exceptions. */
export async function watch(
  page: Page,
  policy: string,
  { tolerateNotFoundDocument = false }: WatchOptions = {},
): Promise<Watch> {
  await page.route('**/*', async (route) => {
    const request = route.request();
    if (request.resourceType() !== 'document') return route.continue();
    const { status, file } = documentFor(new URL(request.url()).pathname);
    return route.fulfill({
      status,
      contentType: 'text/html; charset=utf-8',
      headers: { 'content-security-policy': policy },
      body: readFileSync(file),
    });
  });
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.defineProperty(window, '__cspViolations', { value: seen });
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(
        `${event.violatedDirective} bloque ${event.blockedURI || 'en ligne'} (${event.sourceFile || 'page'}:${event.lineNumber}:${event.columnNumber})`,
      );
    });
  });
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const documentStatus = /^Failed to load resource: the server responded with a status of 404\b/;
    if (
      tolerateNotFoundDocument &&
      documentStatus.test(message.text()) &&
      message.location().url === page.url()
    ) {
      return;
    }
    errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(String(error)));
  return {
    violations: () =>
      page.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations),
    errors,
  };
}
