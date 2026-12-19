/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Garde-fou des noms de projet Playwright (lot 148, PW-3, brief front-001) :
// test/support/check-project-names.mjs refuse un nom de projet cité dans un parcours ou dans la CI qui
// n'existe pas dans `viewports` de playwright.config.ts, et une entrée de `pinnedSpecs` (PW-1) qui ne
// désigne aucun parcours ou cite un projet inconnu. Le script est exécuté tel quel, dans un processus
// Node séparé, sur un dépôt factice construit dans un dossier temporaire : le résultat ne dépend pas de
// l'état des parcours du dépôt (la CI lance le script sur le vrai dépôt).
//
// La vraie configuration est aussi évaluée hors de Vitest (Node exécute son TypeScript, comme dans
// playwright-workers.spec.ts) : projets et `testIgnore` déduits de `pinnedSpecs` (PW-1), et lecture de
// cette configuration par le script, qui ne l'importe pas mais la lit comme du texte.

const webRoot = resolve(import.meta.dirname, '..');
const script = join(webRoot, 'test/support/check-project-names.mjs');

const CONFIG = `
export const viewports = [
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'fullhd-1920', width: 1920, height: 1080 },
] as const;

export const pinnedSpecs: Readonly<Record<string, readonly ViewportName[]>> = {
  'desktop.e2e.ts': ['fullhd-1920'],
};
`;

const WORKFLOW = `jobs:
  front-parcours:
    strategy:
      matrix:
        project:
          - mobile-390
          - fullhd-1920
    steps:
      - run: pnpm --filter @siteperso/api exec vitest run --project e2e
      - run: pnpm --filter @siteperso/web run test:e2e --project=\${{ matrix.project }}
      - if: \${{ matrix.project == 'fullhd-1920' }}
        run: echo artefacts
`;

const SPEC = `
// Planches S-mobile-390 et C-mobile-390-recos : noms de captures, pas de projets.
test('capture', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'mobile-390') {
    await page.screenshot({ path: \`mobile-390-fr-\${theme}.png\` });
  }
});
`;

let repo: string;

function write(path: string, content: string): void {
  const target = join(repo, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

function check(args: string[] = [repo]): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'check-project-names-'));
  write('apps/web/playwright.config.ts', CONFIG);
  write('apps/web/test/home.e2e.ts', SPEC);
  write(
    'apps/web/test/nested/desktop.e2e.ts',
    'test.use({ viewport: { width: 1280, height: 844 } });\n',
  );
  write('.github/workflows/ci.yml', WORKFLOW);
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('check-project-names.mjs, dépôt cohérent', () => {
  it('accepte les noms connus, les noms de planches et les --project de Vitest ou calculés', () => {
    const run = check();
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    expect(run.stdout).toBe(
      'Noms de projet Playwright cohérents (2 projets, 2 parcours, 1 workflows).\n',
    );
  });

  it('lit aussi les workflows .yaml et ignore les autres fichiers', () => {
    write('.github/workflows/autre.yaml', "x: 'mobile-390'\n");
    write('.github/workflows/LISEZMOI.md', "'desktop-1280'\n");
    write('apps/web/test/support/aide.ts', "'desktop-1280'\n");
    const run = check();
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('(2 projets, 2 parcours, 2 workflows)');
  });

  it('accepte un dépôt sans dossier de workflows', () => {
    rmSync(join(repo, '.github'), { recursive: true });
    const run = check();
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('0 workflows');
  });
});

describe('check-project-names.mjs, noms de projet inconnus', () => {
  it('refuse un projet retiré cité dans un parcours, entre apostrophes, guillemets ou accents graves', () => {
    write(
      'apps/web/test/home.e2e.ts',
      [
        "if (testInfo.project.name !== 'desktop-1280') return;",
        'const DESKTOP = ["grand-1440", \'fullhd-1920\'];',
        '/** Viewport des maquettes (projet `portable-1024`). */',
      ].join('\n'),
    );
    const run = check();
    expect(run.status).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).toBe(
      [
        'Noms de projet Playwright incohérents (3) :',
        "  apps/web/test/home.e2e.ts:1 : « desktop-1280 » n'est pas un projet de playwright.config.ts (projets : mobile-390, fullhd-1920).",
        "  apps/web/test/home.e2e.ts:2 : « grand-1440 » n'est pas un projet de playwright.config.ts (projets : mobile-390, fullhd-1920).",
        "  apps/web/test/home.e2e.ts:3 : « portable-1024 » n'est pas un projet de playwright.config.ts (projets : mobile-390, fullhd-1920).",
        '',
      ].join('\n'),
    );
  });

  it('cite une seule fois un nom répété sur une ligne', () => {
    write('apps/web/test/home.e2e.ts', "['ultra-3440', 'ultra-3440'];\n");
    const run = check();
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('incohérents (1)');
  });

  it('refuse un projet retiré dans la CI : condition sur la matrice ou --project des parcours', () => {
    write(
      '.github/workflows/ci.yml',
      [
        "if: ${{ matrix.project == 'desktop-1280' }}",
        'run: pnpm --filter @siteperso/web run test:e2e --project=tablette-834',
        'run: pnpm --filter @siteperso/web exec playwright test --project "fullhd-1920"',
        'run: node test/support/e2e-run.mjs --project inconnu',
        'run: vitest run --project inconnu',
      ].join('\n'),
    );
    const run = check();
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('incohérents (3)');
    expect(run.stderr).toContain(
      ".github/workflows/ci.yml:1 : « desktop-1280 » n'est pas un projet de playwright.config.ts",
    );
    expect(run.stderr).toContain(
      ".github/workflows/ci.yml:2 : « tablette-834 » n'est pas un projet de playwright.config.ts",
    );
    expect(run.stderr).toContain(
      ".github/workflows/ci.yml:4 : « inconnu » (option --project) n'est pas un projet de playwright.config.ts",
    );
    expect(run.stderr).not.toContain('ci.yml:3');
    expect(run.stderr).not.toContain('ci.yml:5');
  });
});

describe('check-project-names.mjs, parcours épinglés', () => {
  it('refuse une entrée qui ne désigne aucun parcours, un projet inconnu ou aucun projet', () => {
    write(
      'apps/web/playwright.config.ts',
      CONFIG.replace(
        "'desktop.e2e.ts': ['fullhd-1920'],",
        "'absent.e2e.ts': ['fullhd-1920'],\n  'home.e2e.ts': ['mobile-390', 'desktop-1280'],\n  'desktop.e2e.ts': [],",
      ),
    );
    const run = check();
    expect(run.status).toBe(1);
    expect(run.stderr).toBe(
      [
        'Noms de projet Playwright incohérents (3) :',
        '  pinnedSpecs : « absent.e2e.ts » ne désigne aucun parcours de apps/web/test.',
        "  pinnedSpecs : « home.e2e.ts » cite « desktop-1280 », qui n'est pas un projet (projets : mobile-390, fullhd-1920).",
        "  pinnedSpecs : « desktop.e2e.ts » n'est épinglé à aucun projet (il ne tournerait nulle part).",
        '',
      ].join('\n'),
    );
  });
});

describe('check-project-names.mjs, configuration illisible', () => {
  it('échoue sans configuration', () => {
    rmSync(join(repo, 'apps/web/playwright.config.ts'));
    const run = check();
    expect(run.status).toBe(1);
    expect(run.stderr).toBe(`${join(repo, 'apps/web/playwright.config.ts')} introuvable.\n`);
  });

  it('échoue sans tableau « viewports », ou s’il est vide', () => {
    write('apps/web/playwright.config.ts', CONFIG.replace('export const viewports', 'const sizes'));
    expect(check().stderr).toBe('playwright.config.ts : tableau « viewports » introuvable.\n');

    write(
      'apps/web/playwright.config.ts',
      'export const viewports = [] as const;\nexport const pinnedSpecs = {\n};\n',
    );
    const run = check();
    expect(run.status).toBe(1);
    expect(run.stderr).toBe('playwright.config.ts : « viewports » est vide.\n');
  });

  it('échoue sans objet « pinnedSpecs »', () => {
    write(
      'apps/web/playwright.config.ts',
      CONFIG.replace('export const pinnedSpecs', 'const pins'),
    );
    const run = check();
    expect(run.status).toBe(1);
    expect(run.stderr).toBe('playwright.config.ts : objet « pinnedSpecs » introuvable.\n');
  });
});

// Vraie configuration, évaluée une fois dans un processus Node séparé (l'import de @playwright/test
// coûte plus d'une seconde).
const EVALUATE_CONFIG = `
const { default: config, viewports, pinnedSpecs } = await import('./playwright.config.ts');
process.stdout.write(JSON.stringify({
  viewports: viewports.map(({ name }) => name),
  pinnedSpecs,
  projects: config.projects.map(({ name, testIgnore }) => ({ name, testIgnore })),
}));
`;

interface EvaluatedConfig {
  viewports: string[];
  pinnedSpecs: Record<string, string[]>;
  projects: { name: string; testIgnore: string[] }[];
}

describe('playwright.config.ts (PW-1)', () => {
  let evaluated: EvaluatedConfig;

  beforeAll(() => {
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', EVALUATE_CONFIG], {
      cwd: webRoot,
      encoding: 'utf8',
    });
    expect(run.stderr).toBe('');
    evaluated = JSON.parse(run.stdout) as EvaluatedConfig;
  }, 30_000);

  it('trois projets : mobile-390, tablette-834, fullhd-1920', () => {
    expect(evaluated.viewports).toEqual(['mobile-390', 'tablette-834', 'fullhd-1920']);
    expect(evaluated.projects.map(({ name }) => name)).toEqual(evaluated.viewports);
  });

  it('un parcours épinglé est ignoré par les projets où il n’est pas épinglé, et seulement eux', () => {
    const pinned = Object.entries(evaluated.pinnedSpecs);
    expect(pinned.length).toBeGreaterThan(0);
    for (const { name, testIgnore } of evaluated.projects) {
      expect(testIgnore, name).toEqual(
        pinned.filter(([, names]) => !names.includes(name)).map(([file]) => `**/${file}`),
      );
    }
  });

  it('le script lit la vraie configuration comme Node l’évalue', () => {
    rmSync(join(repo, 'apps/web/test'), { recursive: true });
    rmSync(join(repo, '.github'), { recursive: true });
    copyFileSync(
      join(webRoot, 'playwright.config.ts'),
      join(repo, 'apps/web/playwright.config.ts'),
    );
    for (const file of Object.keys(evaluated.pinnedSpecs)) write(`apps/web/test/${file}`, '');
    const files = Object.keys(evaluated.pinnedSpecs).length;
    expect(check()).toEqual({
      status: 0,
      stdout: `Noms de projet Playwright cohérents (${evaluated.viewports.length} projets, ${files} parcours, 0 workflows).\n`,
      stderr: '',
    });

    // Un projet inconnu ajouté à une entrée est vu : le script lit bien les listes de pinnedSpecs.
    const [first] = Object.keys(evaluated.pinnedSpecs);
    write(`apps/web/test/${first}`, "'ultra-3440'\n");
    expect(check().stderr).toContain(`apps/web/test/${first}:1 : « ultra-3440 »`);
  });
});
