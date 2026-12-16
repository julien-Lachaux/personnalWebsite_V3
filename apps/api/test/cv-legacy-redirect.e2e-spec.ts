import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * Anciennes adresses des CV (BF-37, D82) : `/cv/cv-fr.pdf` et `/cv/cv-en.pdf` redirigent en 301 vers
 * les fichiers renommés de `apps/web/public/cv/`. Le front (`routeRules` de nuxt.config.ts) produit la
 * règle sous Nitro ; le proxy la double, dans chaque Caddyfile qui sert le site. Les cibles sont lues
 * dans le dépôt : un fichier renommé sans mise à jour du Caddyfile fait échouer ce test.
 */
const cvDirectory = fileURLToPath(new URL('../../../apps/web/public/cv/', import.meta.url));
const files = readdirSync(cvDirectory).filter((name) => name.endsWith('.pdf'));

const caddyfiles = [
  'Caddyfile',
  'Caddyfile.spillway',
  'Caddyfile.vps',
  'Caddyfile.vps-static',
] as const;

describe('docker/Caddyfile* : redirection 301 des anciennes adresses du CV', () => {
  it('trouve un fichier du CV par langue', () => {
    expect(files.filter((name) => name.endsWith('-FR.pdf'))).toHaveLength(1);
    expect(files.filter((name) => name.endsWith('-EN.pdf'))).toHaveLength(1);
  });

  describe.each(caddyfiles)('%s', (name) => {
    const text = readFileSync(
      fileURLToPath(new URL(`../../../docker/${name}`, import.meta.url)),
      'utf8',
    );

    it.each(['fr', 'en'] as const)(
      'redirige /cv/cv-%s.pdf vers le fichier de la langue',
      (language) => {
        const target = files.find((file) => file.endsWith(`-${language.toUpperCase()}.pdf`));

        expect(text).toContain(`@legacycv${language} path /cv/cv-${language}.pdf`);
        expect(text).toContain(
          `handle @legacycv${language} {\n\t\tredir * /cv/${target} permanent\n\t}`,
        );
      },
    );
  });
});
