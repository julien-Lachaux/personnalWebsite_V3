import { type Sql } from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openTestSql, resetTestDatabase } from '../support/database.js';

/** D88 : l'intro d'avant le lot 152, dont seules les coupures peuvent changer. */
const WORDS = {
  en: 'I have been coding since I was 11, self-taught: first in Visual Basic and C, which makes more than twenty years of practice. A senior full-stack developer, working professionally since 2017, I now build products that integrate AI: agents, automated document reading, automated administrative procedures. In 2026 at Nopillo, I built the automated reading of receipts and invoices and the automatic filling of tax returns, and took part in scoping a tax recommendation agent. Before that, my common thread: getting data to flow between systems that do not talk to each other. At Wynd, I was the go-to person for the StreamSets ETL and supported teams on their integration flows. At Contentsquare, I spent two years diagnosing data collection discrepancies between analytics tools, built tooling for technical support, then joined the Integrations team as a full-stack developer.',
  fr: 'Je code depuis l’âge de 11 ans, en autodidacte : d’abord en Visual Basic et en C, soit plus de vingt ans de pratique. Développeur full-stack senior, en poste depuis 2017, je conçois aujourd’hui des produits qui intègrent l’IA : agents, lecture automatique de documents, automatisation de démarches. En 2026 chez Nopillo, j’ai développé la lecture automatique de tickets de caisse et de factures, le remplissage automatique de déclarations fiscales, et participé au cadrage d’un agent de recommandation fiscale. Avant cela, mon fil rouge : faire circuler la donnée entre des systèmes qui ne se parlent pas. Chez Wynd, j’ai été référent de l’ETL StreamSets et accompagné les équipes sur leurs flux d’intégration. Chez Contentsquare, j’ai diagnostiqué pendant deux ans les écarts de collecte entre outils d’analytics, outillé le support technique, puis rejoint l’équipe Intégrations en full-stack.',
};

describe('coupures de l’intro du profil (D88)', () => {
  let sql: Sql;
  const intros = new Map<string, string>();

  beforeAll(async () => {
    await resetTestDatabase();
    sql = openTestSql();
    const rows = await sql<{ locale: string; intro: string }[]>`
      select locale, intro from profile_translations`;
    for (const row of rows) intros.set(row.locale, row.intro);
  });

  afterAll(async () => {
    await sql.end({ timeout: 5 });
  });

  it.each(['fr', 'en'] as const)('%s : mêmes mots, dans le même ordre', (locale) => {
    expect(intros.get(locale)?.split(/[ \n]+/)).toEqual(WORDS[locale].split(' '));
  });

  it('a les mêmes coupures en français et en anglais', () => {
    const shape = (locale: string) =>
      intros
        .get(locale)
        ?.split('\n\n')
        .map((paragraph) => paragraph.split('\n').length);

    expect(shape('en')).toEqual(shape('fr'));
  });

  it('ouvre quatre paragraphes aux phrases demandées', () => {
    for (const [locale, starts] of [
      ['fr', ['Je code', 'Développeur full-stack', 'En 2026', 'Avant cela']],
      ['en', ['I have been coding', 'A senior full-stack', 'In 2026', 'Before that']],
    ] as const) {
      const paragraphs = intros.get(locale)?.split('\n\n');

      expect(paragraphs).toHaveLength(starts.length);
      starts.forEach((start, index) => expect(paragraphs?.[index]?.startsWith(start)).toBe(true));
    }
  });

  it('met Wynd et Contentsquare à la ligne, sans ligne vide', () => {
    for (const [locale, starts] of [
      ['fr', ['Avant cela', 'Chez Wynd', 'Chez Contentsquare']],
      ['en', ['Before that', 'At Wynd', 'At Contentsquare']],
    ] as const) {
      const last = intros.get(locale)?.split('\n\n').at(-1)?.split('\n');

      expect(last).toHaveLength(starts.length);
      starts.forEach((start, index) => expect(last?.[index]?.startsWith(start)).toBe(true));
    }
  });
});
