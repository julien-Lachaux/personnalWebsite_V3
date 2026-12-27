import { expect, test, type Page } from '@playwright/test';

import {
  cvData,
  escapeRegExp,
  message,
  profileTitle,
  techName,
  type ContentLocale,
} from './support/content.js';
import { gotoMounted, tabsMode, waitForSettledAnimations } from './support/e2e.js';

// Parcours de la page intégrée (lot F5c : les sections dans la coquille, Projets depuis la carte 155),
// à chaque taille d'écran
// des maquettes, en français et en anglais, sur les fixtures :
// - un seul `h1` (celui de la coquille, masqué visuellement), le grand titre visible est celui du profil ;
// - recommandations : citations et légendes dans la langue de la recommandation (`lang="en"` sur `/en`
//   avec les fixtures traduites ; « See original » affiche l'original en `fr`), liens externes en nouvel onglet avec `rel="noopener noreferrer"`, pas de bouton
//   GitHub (les fixtures n'en ont pas) ;
// - sélecteur de langue : `?tech=` conservé en passant d'une langue à l'autre (D21, les slugs sont les
//   mêmes dans les deux langues) ;
// - onglets (sous 1024 px) : pendant l'onglet XP, `<main>` ne défile pas et n'a pas de marge, la liste
//   défile seule et c'est elle que lisent la flèche « faire défiler » et la barre d'actions ; marge haute
//   de 28 px des onglets Recos et IA (20 px pour le Profil), comme la maquette mobile. Au-delà (en
//   attendant la mosaïque, F6) : la section Expérience tient dans la fenêtre et sa liste défile seule.
// Le mode se déduit de la largeur du projet : chaque test vérifie le comportement de la sienne.
// axe tourne déjà sur chaque section dans shell.e2e.ts (page entière, quatre palettes).
// Valeurs de contenu lues dans les données du site (P122-1, support/content.ts) : titre et pastille
// du profil, noms des technos, recommandations et liens sociaux des fixtures, libellés d'interface
// des messages i18n. Les slugs `kafka` et `docker` sont les entrées du scénario.

/** Titre affiché : mots du titre puis pastille, séparés ou non d'espaces (titre sur deux lignes). */
function visibleTitle(code: ContentLocale): RegExp {
  const { title, titleBadge } = cvData(code).profile;
  const words = `${title} ${titleBadge}`.trim().split(/\s+/).map(escapeRegExp);
  return new RegExp(`^${words.join('\\s*')}$`);
}

/** Valeurs attendues d'une langue ; `other` : celles de l'autre langue après le changement. */
function localeData(code: ContentLocale, path: string, other: ContentLocale, otherPath: string) {
  return {
    path,
    other: {
      path: otherPath,
      removeDocker: message(other, 'experience.filter.removeChip', {
        name: techName(other, 'docker'),
      }),
      xpTab: message(other, 'shell.sections.experience'),
    },
    title: profileTitle(code),
    visibleTitle: visibleTitle(code),
    removeKafka: message(code, 'experience.filter.removeChip', { name: techName(code, 'kafka') }),
    filterDocker: message(code, 'experience.card.filterBy', { name: techName(code, 'docker') }),
    list: message(code, 'experience.list.label'),
    nav: message(code, 'shell.nav.label'),
    tabs: {
      profile: message(code, 'shell.sections.profile'),
      xp: message(code, 'shell.sections.experience'),
      projects: message(code, 'shell.sections.projects'),
      recos: message(code, 'shell.sections.recommendations'),
      ai: message(code, 'shell.sections.ai'),
    },
  };
}

const LOCALES = {
  fr: localeData('fr', '/', 'en', '/en'),
  en: localeData('en', '/en', 'fr', '/'),
} as const;

type LocaleCode = keyof typeof LOCALES;

/** Liens sociaux de la langue portant ce slug (liens du profil, lien des recommandations). */
function socialLinkCount(code: ContentLocale, slugs: readonly string[]): number {
  return cvData(code).socialLinks.filter((link) => slugs.includes(link.slug)).length;
}

/** Choisit un onglet du bas (sous 1024 px) ; sans effet au-delà, où toutes les sections sont là. */
async function tab(page: Page, code: LocaleCode, name: string): Promise<void> {
  // D93 : au bureau, la section s'ouvre par l'onglet de la barre du haut (le Profil est ouvert à
  // l'arrivée) ; sous 1024 px, par l'onglet du bas.
  const nav = tabsMode(page)
    ? page.getByRole('navigation', { name: LOCALES[code].nav })
    : page.locator('.top-bar__nav');
  await nav.getByRole('button', { name, exact: true }).click();
}

for (const code of Object.keys(LOCALES) as LocaleCode[]) {
  const locale = LOCALES[code];

  test.describe(`${code} (${locale.path})`, () => {
    test('titre : un seul h1, masqué visuellement ; le grand titre visible est celui du profil', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);

      const heading = page.getByRole('heading', { level: 1 });
      await expect(heading).toHaveCount(1);
      await expect(heading).toHaveText(locale.title);
      const box = await heading.boundingBox();
      expect([box?.width, box?.height]).toEqual([1, 1]);
      const visible = page.locator('#section-profile .profile-title');
      await expect(visible).toBeVisible();
      await expect(visible).toHaveText(locale.visibleTitle);
      expect(await visible.evaluate((element) => element.tagName)).toBe('DIV');
    });

    test('recommandations : citations et légendes dans la langue de la recommandation', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      await tab(page, code, locale.tabs.recos);

      const section = page.locator('#section-recommendations');
      const quotes = section.locator('blockquote');
      const recommendations = cvData(code).recommendations;
      await expect(quotes).toHaveCount(recommendations.length);
      await expect(quotes.first()).toBeVisible();
      // Citation puis légende de chaque recommandation, dans sa langue (sur /en, les fixtures servent
      // les recommandations traduites : `en`, avec leur original français derrière la bascule).
      const languages = recommendations.flatMap(({ locale: lang }) => [lang, lang]);
      for (const [index, element] of (
        await section.locator('blockquote, figcaption').all()
      ).entries()) {
        await expect(element).toHaveAttribute('lang', languages[index] ?? '');
      }
      await expect(page.locator('html')).toHaveAttribute('lang', code);

      // Citation traduite servie : « See original » affiche l'original, en `fr` ; les légendes
      // gardent la langue de la ligne servie.
      const originals = recommendations.map(({ original }) => original?.locale);
      if (originals.some((lang) => lang !== undefined)) {
        await section
          .getByRole('button', { name: message(code, 'recommendations.language.original') })
          .click();
        for (const [index, element] of (
          await section.locator('blockquote, figcaption').all()
        ).entries()) {
          const lang = originals[Math.floor(index / 2)];
          await expect(element).toHaveAttribute(
            'lang',
            index % 2 === 0 && lang !== undefined ? lang : (languages[index] ?? ''),
          );
        }
      }
    });

    test('liens externes : nouvel onglet et rel="noopener noreferrer" ; pas de GitHub', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);

      const external = page.locator('a[target="_blank"]');
      // Liens sociaux des données : LinkedIn (et GitHub s'il est servi) du profil ; celui des
      // recommandations donne le lien du haut et le bouton du bas de la section.
      const profileLinks = socialLinkCount(code, ['linkedin', 'github']);
      const recommendationLinks = 2 * socialLinkCount(code, ['linkedin-recommendations']);
      const githubLinks = socialLinkCount(code, ['github']);
      expect(await external.count()).toBeGreaterThanOrEqual(profileLinks + recommendationLinks);
      for (const link of await external.all()) {
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        await expect(link).toHaveAttribute('href', /^https:\/\//);
      }
      await expect(page.locator('#section-recommendations a[target="_blank"]')).toHaveCount(
        recommendationLinks,
      );
      await expect(page.locator('#section-profile a[target="_blank"]')).toHaveCount(profileLinks);
      // Bouton GitHub du profil seulement si les données servent un lien GitHub (les fixtures n'en
      // ont pas). La page IA (BF-21, montée depuis L105-01) cite sa source, le dépôt sur GitHub :
      // lien de contenu, hors du Profil.
      const profile = page.locator('#section-profile');
      await expect(profile.getByRole('link', { name: /github/i })).toHaveCount(githubLinks);
      await expect(profile.locator('a[href*="github"]')).toHaveCount(githubLinks);
    });

    test('sélecteur de langue : le filtre ?tech= suit le changement de langue', async ({
      page,
    }) => {
      await gotoMounted(page, `${locale.path}?tech=kafka`);
      await tab(page, code, locale.tabs.xp);
      await expect(page.getByRole('button', { name: locale.removeKafka })).toBeVisible();

      const link = page.locator('.language-switch').getByRole('link');
      await expect(link).toHaveAttribute('href', `${locale.other.path}?tech=kafka`);

      // Une techno choisie après le chargement met aussi le lien à jour.
      await page.getByRole('button', { name: locale.removeKafka }).click();
      await page
        .locator('#section-experience')
        .getByRole('button', { name: locale.filterDocker, exact: true })
        .first()
        .click();
      await expect(page).toHaveURL(/\?tech=docker$/);
      await expect(link).toHaveAttribute('href', `${locale.other.path}?tech=docker`);

      await link.click();
      await expect(page.locator('html')).toHaveAttribute('lang', code === 'fr' ? 'en' : 'fr');
      await expect(page).toHaveURL(new RegExp(`${locale.other.path}\\?tech=docker$`));
      await tab(page, code === 'fr' ? 'en' : 'fr', locale.other.xpTab);
      await expect(page.getByRole('button', { name: locale.other.removeDocker })).toBeVisible();
    });

    test('section Expérience : la liste défile seule, dans la hauteur disponible', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      await tab(page, code, locale.tabs.xp);
      const section = page.locator('#section-experience');
      const list = page.getByRole('region', { name: locale.list });
      await expect(list).toBeVisible();
      await waitForSettledAnimations(page, section);
      expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
        true,
      );
      const viewport = page.viewportSize()?.height ?? 0;
      const box = await section.boundingBox();
      expect(box?.height ?? Infinity).toBeLessThanOrEqual(viewport);

      if (!tabsMode(page)) {
        // Bureau, avant la mosaïque : pas de barre d'actions ni de flèche ; la section tient dans une
        // fenêtre (sa position dépend de la hauteur de la barre du haut, qui varie selon la langue).
        await expect(page.locator('.action-bar, .scroll-hint')).toHaveCount(0);
        return;
      }
      // Onglet XP : <main> ne défile pas et n'a pas de marge.
      const main = page.locator('main#contenu');
      const style = await main.evaluate((element) => {
        const computed = getComputedStyle(element);
        return [
          computed.overflowY,
          computed.paddingTop,
          computed.paddingLeft,
          computed.paddingBottom,
        ];
      });
      expect(style).toEqual(['hidden', '0px', '0px', '0px']);
      expect(await main.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
      // La liste a du contenu caché : la flèche est là et fait défiler la liste.
      const hint = page.locator('.scroll-hint');
      await expect(hint).toBeVisible();
      await hint.click();
      await expect
        .poll(async () => list.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(0);
      // Défiler la liste vers le bas masque la barre d'actions.
      await list.evaluate((element) => {
        element.scrollTop += 400;
      });
      await expect(page.locator('.action-bar')).toHaveClass(/action-bar--hidden/);
    });

    test('marge haute du contenu : 20 px pour le Profil, 28 px pour Recos et IA (onglets)', async ({
      page,
    }) => {
      await gotoMounted(page, locale.path);
      const main = page.locator('main#contenu');
      const paddingTop = async (): Promise<string> =>
        main.evaluate((element) => getComputedStyle(element).paddingTop);

      if (!tabsMode(page)) {
        // Bureau (mosaïque, F6) : <main> n'a plus de marge ; les 12 px sont l'écart entre tuiles de
        // `computeLayout` : la première tuile est à 12 px du haut de la zone.
        const offset = await page.evaluate(() => {
          const zoneTop = document.querySelector('main#contenu')!.getBoundingClientRect().top;
          const tileTop = document
            .querySelector('[data-tile="profile"]')!
            .getBoundingClientRect().top;
          return tileTop - zoneTop;
        });
        expect(offset).toBe(12);
        return;
      }
      expect(await paddingTop()).toBe('20px');
      await tab(page, code, locale.tabs.recos);
      expect(await paddingTop()).toBe('28px');
      await tab(page, code, locale.tabs.ai);
      expect(await paddingTop()).toBe('28px');
      await tab(page, code, locale.tabs.profile);
      expect(await paddingTop()).toBe('20px');
    });
  });
}
