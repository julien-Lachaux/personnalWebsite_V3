/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// CV PDF versionnés dans public/cv/ (D22, D67) : un fichier par langue, `cv-<langue>.pdf`, préparé par
// apps/web/scripts/clean-cv-pdf.sh. Décision de Julien du 14 déc. 2026 : seules les métadonnées de
// localisation sont retirées ; titre, langue, auteur, dates et balisage sont gardés, car ils font
// l'accessibilité du PDF (titre affiché par le lecteur, langue déclarée). Le test relit les octets : le
// script écrit un PDF sans flux d'objets ni mise à jour incrémentale, où chaque dictionnaire est en
// clair ; une clé présente dans le fichier y apparaît donc telle quelle.

const cvDirectory = join(import.meta.dirname, '../public/cv');

/** Champs de localisation (XMP : EXIF GPS, Photoshop, IPTC Core et Extension), retirés par le script. */
const LOCATION_KEYS = [
  'exif:GPS',
  'photoshop:City',
  'photoshop:State',
  'photoshop:Country',
  'Iptc4xmpCore:Location',
  'Iptc4xmpCore:CountryCode',
  'Iptc4xmpExt:LocationCreated',
  'Iptc4xmpExt:LocationShown',
];

/** Clés qu'un PDF balisé garde (PDF 1.7, § 14.3, 14.7, 14.8 ; WCAG, techniques PDF16 et PDF18). */
const ACCESSIBILITY_KEYS = ['/Title', '/Lang', '/StructTreeRoot', '/MarkInfo', '/DisplayDocTitle'];

/** Raisons pour lesquelles un PDF (octets lus en latin1) garde ou peut cacher une localisation. */
function locationProblems(pdf: string): string[] {
  const problems: string[] = [];
  if (!pdf.startsWith('%PDF-')) problems.push('pas un PDF');
  if (pdf.includes('/ObjStm')) problems.push('flux d’objets (dictionnaires compressés)');
  if (/\/Type\s*\/XRef\b/.test(pdf)) problems.push('table de références en flux');
  if (pdf.match(/startxref/g)?.length !== 1) problems.push('mise à jour incrémentale');
  for (const key of LOCATION_KEYS) {
    if (pdf.includes(key)) problems.push(key);
  }
  return problems;
}

/** Clés d'accessibilité absentes du PDF. */
function missingAccessibilityKeys(pdf: string): string[] {
  return ACCESSIBILITY_KEYS.filter((key) => !pdf.includes(key));
}

const files = readdirSync(cvDirectory).sort();

describe('CV PDF de public/cv', () => {
  it('contient le CV français et le CV anglais, un fichier par langue', () => {
    expect(files).toEqual(['CV-Julien-Lachaux-EN.pdf', 'CV-Julien-Lachaux-FR.pdf']);
  });

  for (const file of files) {
    it(`${file} : aucune métadonnée de localisation, rien de caché`, () => {
      const pdf = readFileSync(join(cvDirectory, file)).toString('latin1');

      expect(locationProblems(pdf)).toEqual([]);
    });

    it(`${file} : balisé, avec titre affiché et langue déclarée`, () => {
      const pdf = readFileSync(join(cvDirectory, file)).toString('latin1');

      expect(missingAccessibilityKeys(pdf)).toEqual([]);
      expect(pdf).toMatch(/\/DisplayDocTitle\s+true\b/);
      expect(pdf).toMatch(/\/Marked\s+true\b/);
      expect(pdf).toContain(`/Lang (${file.slice(-6, -4).toLowerCase()})`);
    });
  }

  // Témoins des oracles : les mêmes analyses signalent bien un PDF fautif, sinon une liste vide
  // ci-dessus ne prouverait rien.
  it('signale les champs de localisation et ce qui pourrait les cacher', () => {
    const raw = [
      '%PDF-1.3',
      '1 0 obj << /Type /Catalog /Metadata 2 0 R >> endobj',
      '2 0 obj << /Type /Metadata >> stream <x:xmpmeta> <exif:GPSLatitude/> <photoshop:City/>',
      '<photoshop:State/> <photoshop:Country/> <Iptc4xmpCore:Location/> <Iptc4xmpCore:CountryCode/>',
      '<Iptc4xmpExt:LocationCreated/> <Iptc4xmpExt:LocationShown/> </x:xmpmeta> endstream endobj',
      'trailer << /Root 1 0 R >> startxref 0 %%EOF',
    ].join('\n');

    expect(locationProblems(raw)).toEqual(LOCATION_KEYS);
    expect(locationProblems('<< /Type /ObjStm >> << /Type /XRef >>')).toEqual([
      'pas un PDF',
      'flux d’objets (dictionnaires compressés)',
      'table de références en flux',
      'mise à jour incrémentale',
    ]);
    expect(locationProblems('%PDF-1.3 startxref 0 %%EOF startxref 9 %%EOF')).toEqual([
      'mise à jour incrémentale',
    ]);
    expect(
      locationProblems(
        '%PDF-1.3 << /Title (T) /Author (A) /CreationDate (D:2026) >> startxref 0 %%EOF',
      ),
    ).toEqual([]);
  });

  it('signale un PDF sans balisage, sans titre ni langue', () => {
    expect(missingAccessibilityKeys('%PDF-1.3 << /Type /Catalog >> startxref 0 %%EOF')).toEqual(
      ACCESSIBILITY_KEYS,
    );
    expect(
      missingAccessibilityKeys(
        '<< /Title (T) /Lang (fr) /StructTreeRoot 3 0 R /MarkInfo << /Marked true >> /DisplayDocTitle true >>',
      ),
    ).toEqual([]);
  });
});
