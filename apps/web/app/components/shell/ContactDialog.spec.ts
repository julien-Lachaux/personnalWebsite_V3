import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { clearNuxtState, useRuntimeConfig } from '#imports';

import ContactButton from './ContactButton.vue';
import ContactDialog from './ContactDialog.vue';

// Placeholders, jamais une vraie donnée (AGENTS.md).
const EMAIL = 'contact@example.org';
const PHONE = '+33 6 00 00 00 00';
const LINKEDIN = 'https://www.linkedin.com/in/example';

interface Played {
  element: HTMLElement;
  frames: Keyframe[];
  duration: number;
  reverse: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
  onfinish: (() => void) | null;
}

let played: Played[] = [];
let original = { email: '', phone: '' };
let writeText: ReturnType<typeof vi.fn>;
let mounted: { unmount(): void }[] = [];
const fixtures: HTMLElement[] = [];

const Host = defineComponent({
  props: { linkedin: { type: String, default: null }, triggers: { type: Number, default: 1 } },
  setup(props) {
    return () => [
      ...Array.from({ length: props.triggers }, (_, index) => h(ContactButton, { key: index })),
      h(ContactDialog, { linkedin: props.linkedin }),
    ];
  },
});

function add(attributes: Record<string, string>, rect: number[]): void {
  const element = document.createElement('div');
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.dataset['rect'] = rect.join(',');
  document.body.append(element);
  fixtures.push(element);
}

/** Page type : barre, deux tuiles, bouton de contact mobile et un bloc inerte. */
function addPage(): void {
  add({ class: 'top-bar' }, [0, 0, 1024, 50]);
  add({ 'data-tile': 'profile' }, [0, 60, 400, 300]);
  add({ 'data-tile': 'ai' }, [410, 60, 400, 300]);
  add({ class: 'action-bar__contact' }, [0, 700, 200, 44]);
  add({ class: 'bottom-nav', inert: '' }, [0, 750, 1024, 18]);
}

async function mountHost(linkedin: string | null = LINKEDIN, triggers = 1) {
  const wrapper = await mountSuspended(Host, {
    attachTo: document.body,
    props: { ...(linkedin === null ? {} : { linkedin }), triggers },
  });
  mounted.push(wrapper);
  return wrapper;
}

const query = <T extends Element = HTMLElement>(selector: string): T | null =>
  document.body.querySelector<T>(selector);
const trigger = (): HTMLAnchorElement => query<HTMLAnchorElement>('[data-contact-trigger]')!;
const dialog = (): HTMLElement | null => query('[role="dialog"]');
const overlay = (): HTMLElement | null => query('.contact-fold');
const row = (channel: string): HTMLElement => query(`[data-contact-block="${channel}"]`)!;
const status = (): string => query('[role="status"]')!.textContent.trim();
/** Coche de la copie, et icône de copie au repos. */
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
const COPY = 'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2';
const word = (channel: string): Element | null => row(channel).querySelector('.contact__word');
const icons = (channel: string): (string | null)[] =>
  [...row(channel).querySelectorAll('.contact__hint path')].map((path) => path.getAttribute('d'));

async function settle(): Promise<void> {
  for (let turn = 0; turn < 4; turn += 1) {
    await flushPromises();
    await nextTick();
  }
}

async function open(element: HTMLElement = trigger()): Promise<void> {
  element.focus();
  element.click();
  await settle();
}

async function close(): Promise<void> {
  query<HTMLButtonElement>('.window__close')!.click();
  await settle();
}

async function escape(): Promise<void> {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await settle();
}

const motion = (value: string): void => {
  document.documentElement.dataset['motion'] = value;
};

const playedOn = (selector: string): Played[] =>
  played.filter((animation) => animation.element.matches(selector));

async function finish(animation: Played): Promise<void> {
  animation.onfinish!();
  await settle();
}

beforeEach(() => {
  played = [];
  clearNuxtState('contact-opener');
  const config = useRuntimeConfig().public;
  original = { email: config.contactEmail, phone: config.contactPhone };
  config.contactEmail = EMAIL;
  config.contactPhone = PHONE;
  writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const element = this as HTMLElement;
    let rect = element.dataset['rect']?.split(',').map(Number);
    // Sonde : côté et écart des cubes. Blocs de la fiche : un rectangle quelconque, visible.
    rect ??= element.matches('.contact-fold__probe') ? [0, 0, 80, 30] : [100, 100, 300, 80];
    const [x = 0, y = 0, width = 0, height = 0] = rect;
    return { x, y, width, height } as DOMRect;
  });
  // happy-dom sans l'API d'animation : on la pose avant de l'espionner.
  if (!('animate' in Element.prototype)) {
    Object.defineProperty(Element.prototype, 'animate', {
      configurable: true,
      writable: true,
      value: () => null,
    });
  }
  vi.spyOn(Element.prototype, 'animate').mockImplementation(function (
    this: Element,
    frames,
    options,
  ) {
    const animation: Played = {
      element: this as HTMLElement,
      frames: frames as Keyframe[],
      duration: Number((options as KeyframeAnimationOptions).duration),
      reverse: vi.fn(),
      cancel: vi.fn(),
      onfinish: null,
    };
    played.push(animation);
    return animation as unknown as Animation;
  });
  motion('reduit');
});

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  fixtures.splice(0).forEach((element) => element.remove());
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete document.documentElement.dataset['motion'];
  Reflect.deleteProperty(navigator, 'clipboard');
  const config = useRuntimeConfig().public;
  config.contactEmail = original.email;
  config.contactPhone = original.phone;
});

describe('ouverture', () => {
  it('le bouton reste un lien mailto: (repli sans JavaScript), la fiche fermée', async () => {
    await mountHost();

    expect(trigger().getAttribute('href')).toMatch(/^mailto:contact@example\.org\?/);
    expect(dialog()).toBeNull();
  });

  it('un clic ouvre la fiche « Me contacter », focus sur le titre, lien non suivi', async () => {
    await mountHost();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });

    trigger().dispatchEvent(click);
    await settle();

    expect(click.defaultPrevented).toBe(true);
    expect(dialog()!.getAttribute('aria-label')).toBe('Me contacter');
    expect(document.activeElement).toBe(query('.contact__title'));
    expect(query('.contact__title')!.textContent.trim()).toBe('Me contacter');
  });

  it.each([
    ['bouton du milieu', { button: 1 }],
    ['Ctrl', { ctrlKey: true }],
    ['Méta', { metaKey: true }],
    ['Maj', { shiftKey: true }],
    ['Alt', { altKey: true }],
  ])('laisse le navigateur suivre le lien (%s)', async (_name, init) => {
    await mountHost();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });

    // Relevé après le composant, puis annulé ici : happy-dom suivrait le `mailto:` et quitterait la page.
    let prevented: boolean | undefined;
    const record = (event: Event): void => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', record);

    trigger().dispatchEvent(click);
    await settle();
    document.removeEventListener('click', record);

    expect(prevented).toBe(false);
    expect(dialog()).toBeNull();
  });

  it('un autre bouton cliqué pendant que la fiche est ouverte ne la rouvre pas', async () => {
    await mountHost(LINKEDIN, 2);
    await open();
    const animations = played.length;

    await open(document.body.querySelectorAll<HTMLElement>('[data-contact-trigger]')[1]);

    expect(played).toHaveLength(animations);
    expect(document.body.querySelectorAll('[role="dialog"]')).toHaveLength(1);
  });
});

describe('contenu', () => {
  it('donne LinkedIn, e-mail puis téléphone, sans CV', async () => {
    await mountHost();
    await open();

    const blocks = [...document.body.querySelectorAll<HTMLElement>('[data-contact-block]')];
    expect(blocks.map((block) => block.dataset['contactBlock'])).toEqual([
      'linkedin',
      'email',
      'phone',
    ]);
    expect(row('linkedin').tagName).toBe('A');
    expect(row('linkedin').getAttribute('href')).toBe(LINKEDIN);
    expect(row('linkedin').getAttribute('target')).toBe('_blank');
    expect(row('linkedin').getAttribute('rel')).toBe('noopener noreferrer');
    expect(row('linkedin').getAttribute('aria-label')).toBe(
      'LinkedIn : Mon profil LinkedIn, ouvrir (nouvel onglet)',
    );
    expect(row('email').tagName).toBe('BUTTON');
    expect(row('email').getAttribute('aria-label')).toBe(
      `e-mail ${EMAIL} : Copier l’adresse e-mail`,
    );
    expect(row('phone').getAttribute('aria-label')).toBe(
      `téléphone ${PHONE} : Copier le numéro de téléphone`,
    );
    expect(dialog()!.textContent).not.toContain('CV PDF');
  });

  it('garde le focus dans la fiche quand Appeler et SMS sont masqués (bureau)', async () => {
    await mountHost();
    await open();
    // La règle « à partir de 768 px » de la feuille de style, que happy-dom n'applique pas.
    query('.contact__actions')!.style.display = 'none';

    row('phone').focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(tab);

    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(query('.window__close'));
  });

  it('propose Appeler et SMS sous le numéro', async () => {
    await mountHost();
    await open();

    const actions = [...document.body.querySelectorAll<HTMLAnchorElement>('.contact__action')];
    expect(actions.map((link) => link.getAttribute('href'))).toEqual([
      'tel:+33600000000',
      'sms:+33600000000',
    ]);
    expect(actions.map((link) => link.getAttribute('aria-label'))).toEqual([
      `Appeler le ${PHONE}`,
      `Envoyer un SMS au ${PHONE}`,
    ]);
  });

  it.each([
    ['absent', ''],
    ['de forme non admise', 'à demander'],
  ])('sans numéro (%s), ni ligne ni boutons', async (_name, value) => {
    useRuntimeConfig().public.contactPhone = value;
    await mountHost();
    await open();

    expect(query('[data-contact-block="phone"]')).toBeNull();
    expect(query('.contact__action')).toBeNull();
    expect(query('a[href^="tel:"], a[href^="sms:"]')).toBeNull();
  });

  it('sans lien LinkedIn, pas de ligne', async () => {
    await mountHost(null);
    await open();

    expect(query('[data-contact-block="linkedin"]')).toBeNull();
    expect(row('email')).not.toBeNull();
  });

  it('D93 : aucun `.contact__word` dans la fiche, l’icône seule sur les trois lignes (nom accessible inchangé)', async () => {
    await mountHost();
    await open();

    expect(query('.contact__word')).toBeNull();
    for (const channel of ['linkedin', 'email', 'phone']) {
      expect(word(channel)).toBeNull();
      expect(row(channel).textContent).not.toMatch(/Ouvrir|Open/);
    }
    expect(row('linkedin').getAttribute('aria-label')).toBe(
      'LinkedIn : Mon profil LinkedIn, ouvrir (nouvel onglet)',
    );
  });
});

describe('copie', () => {
  it.each([
    ['email', EMAIL, '✓ Adresse copiée dans le presse-papiers'],
    ['phone', PHONE, '✓ Numéro copié dans le presse-papiers'],
  ])(
    'copie la ligne %s, annonce et affiche la seule icône cochée deux secondes',
    async (channel, value, text) => {
      await mountHost();
      await open();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      expect(status()).toBe('');
      const rest = {
        text: row(channel).textContent,
        name: row(channel).getAttribute('aria-label'),
      };
      const expectResting = (): void => {
        expect(row(channel).textContent).not.toMatch(/Copié|Copier/);
        expect(word(channel)).toBeNull();
        expect(icons(channel)).toEqual([COPY]);
      };
      expectResting();
      // D93 : plus aucun `.contact__word`, même sur LinkedIn ; l'icône seule.
      expect(word('linkedin')).toBeNull();
      expect(icons('linkedin')).toEqual(['M7 17L17 7M8 7h9v9']);
      expect(rest.name).toContain(value);

      row(channel).click();
      await settle();

      const expectCopied = (): void => {
        expect(row(channel).textContent).not.toMatch(/Copié|Copier/);
        expect(word(channel)).toBeNull();
        expect(icons(channel)).toEqual([CHECK]);
        expect(row(channel).classList).toContain('contact__row--copied');
        expect(row(channel).getAttribute('aria-label')).toBe(rest.name);
        expect(status()).toBe(text);
      };
      expect(writeText).toHaveBeenCalledWith(value);
      expectCopied();

      vi.advanceTimersByTime(1999);
      await settle();
      expectCopied();
      vi.advanceTimersByTime(1);
      await settle();
      expect(row(channel).textContent).toBe(rest.text);
      expectResting();
      expect(row(channel).classList).not.toContain('contact__row--copied');
      expect(status()).toBe('');
    },
  );

  it('presse-papiers refusé : montre la valeur sélectionnée', async () => {
    writeText.mockRejectedValue(new Error('refusé'));
    const select = vi.spyOn(HTMLInputElement.prototype, 'select');
    await mountHost();
    await open();

    row('phone').click();
    await settle();

    const input = query<HTMLInputElement>('.contact__manual')!;
    expect(input.value).toBe(PHONE);
    expect(input.readOnly).toBe(true);
    expect(input.getAttribute('aria-label')).toBe('Valeur à copier');
    expect(select).toHaveBeenCalled();
    expect(status()).toBe('Copie impossible : sélectionnez la valeur ci-dessous.');
  });
});

describe('sous mouvement réduit', () => {
  it('fondu simple, sans cubes, dans les deux sens ; le focus revient au bouton', async () => {
    await mountHost();
    await open();

    expect(overlay()).toBeNull();
    expect(played).toHaveLength(1);
    expect(played[0]!.element.matches('.window-layer')).toBe(true);
    expect(played[0]!.frames).toEqual([{ opacity: 0 }, { opacity: 1 }]);
    expect(played[0]!.duration).toBe(200);
    expect(played[0]!.reverse).not.toHaveBeenCalled();

    await close();
    expect(dialog()).not.toBeNull();
    expect(played[0]!.cancel).toHaveBeenCalled();
    expect(played[1]!.reverse).toHaveBeenCalled();

    await finish(played[1]!);
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('Échap pendant le fondu de fermeture ferme tout de suite', async () => {
    await mountHost();
    await open();
    await escape();
    expect(dialog()).not.toBeNull();

    await escape();

    expect(dialog()).toBeNull();
    expect(played[1]!.cancel).toHaveBeenCalled();
  });

  it('un clic sur le fond ferme', async () => {
    await mountHost();
    await open();

    query<HTMLButtonElement>('.window-layer__scrim')!.click();
    await settle();
    await finish(played[1]!);

    expect(dialog()).toBeNull();
  });

  it('sans l’API d’animation, ouvre et ferme sans effet', async () => {
    const animate = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')!;
    Reflect.deleteProperty(Element.prototype, 'animate');
    try {
      motion('normal');
      await mountHost();
      await open();
      expect(overlay()).toBeNull();
      expect(dialog()).not.toBeNull();

      await close();
      expect(dialog()).toBeNull();
    } finally {
      Object.defineProperty(Element.prototype, 'animate', animate);
    }
  });

  it('bouton d’origine disparu : le focus va au premier bouton de contact affiché', async () => {
    await mountHost(LINKEDIN, 2);
    const second = document.body.querySelectorAll<HTMLElement>('[data-contact-trigger]')[1]!;
    await open(second);
    second.remove();

    await close();
    await finish(played[1]!);

    expect(document.activeElement).toBe(trigger());
  });

  it('démontée ouverte : l’état partagé est rendu', async () => {
    const wrapper = await mountHost();
    await open();
    mounted = [];
    wrapper.unmount();

    await mountHost();
    await settle();

    expect(dialog()).toBeNull();
  });
});

describe('repli de la page', () => {
  beforeEach(() => {
    motion('normal');
    vi.stubGlobal('innerWidth', 1024);
    vi.stubGlobal('innerHeight', 768);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('part des blocs visibles, couleurs selon leur nature, et se pose sur les blocs de la fiche', async () => {
    addPage();
    await mountHost();
    await open();

    expect(overlay()!.getAttribute('aria-hidden')).toBe('true');
    const cubes = [...document.body.querySelectorAll<HTMLElement>('[data-fold="to"]')];
    // Le bloc inerte (navigation masquée) ne compte pas : quatre blocs, cinq cibles.
    expect(cubes.map((cube) => cube.dataset['role']).sort()).toEqual([
      'bar',
      'email',
      'linkedin',
      'phone',
      'window',
    ]);
    const tones = [...document.body.querySelectorAll('[data-fold="from"]')].map((cube) =>
      cube.className.replace(/.*--/, ''),
    );
    expect(tones.filter((tone) => tone === 'nav')).toHaveLength(1);
    expect(tones.filter((tone) => tone === 'ai')).toHaveLength(2);
    const [from] = playedOn('[data-fold="from"]');
    expect(from!.element.style.width).not.toBe('');
    expect(from!.duration).toBe(3500);
    expect(query('[data-fold="caption"]')!.textContent).toBe('$ ./contact.sh --julien▌');
    expect(query('[data-fold="caption"]')!.getAttribute('lang')).toBe('en');
    expect(query<HTMLElement>('[data-fold="caption"]')!.style.top).not.toBe('');
    expect(playedOn('.window-layer')).toHaveLength(1);
    expect(played.every((animation) => animation.reverse.mock.calls.length === 0)).toBe(true);
  });

  it('retire la surcouche à la fin, puis rejoue tout à l’envers à la fermeture', async () => {
    addPage();
    await mountHost();
    await open();
    const [end] = playedOn('.contact-fold');

    await finish(end!);

    expect(overlay()).toBeNull();
    expect(end!.cancel).toHaveBeenCalled();
    expect(dialog()).not.toBeNull();

    played = [];
    await close();
    expect(overlay()).not.toBeNull();
    expect(played.length).toBeGreaterThan(0);
    expect(played.every((animation) => animation.reverse.mock.calls.length === 1)).toBe(true);

    await finish(playedOn('.contact-fold')[0]!);
    expect(overlay()).toBeNull();
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('Échap pendant l’ouverture montre la fiche ; un second Échap la ferme', async () => {
    addPage();
    await mountHost();
    await open();

    await escape();
    expect(overlay()).toBeNull();
    expect(dialog()).not.toBeNull();

    await escape();
    expect(overlay()).not.toBeNull();
    await escape();
    expect(overlay()).toBeNull();
    expect(dialog()).toBeNull();
  });

  it('un clic sur la surcouche passe l’animation', async () => {
    addPage();
    await mountHost();
    await open();

    overlay()!.click();
    await settle();

    expect(overlay()).toBeNull();
    expect(dialog()).not.toBeNull();
  });

  it('page sans bloc visible : la fiche, sans animation', async () => {
    await mountHost();
    await open();

    expect(overlay()).toBeNull();
    expect(dialog()).not.toBeNull();
    expect(played).toEqual([]);

    await close();
    expect(dialog()).toBeNull();
  });
});
