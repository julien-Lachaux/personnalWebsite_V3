<script setup lang="ts">
// Fiche `contact.sh` (D87, carte Trello 182) : LinkedIn (nouvel onglet), e-mail et téléphone (copie au
// clic ; sur mobile, boutons Appeler et SMS). Ouverte par les boutons « Lancer l'entretien »
// (useContactDialog), elle naît du repli de la page (ContactFold) et se referme à l'envers ; sous
// mouvement réduit, fondu simple. Le numéro vient de `NUXT_PUBLIC_CONTACT_PHONE` : absent, sa ligne et ses
// boutons le sont aussi ; même règle pour le lien LinkedIn des `social_links`.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n, useRuntimeConfig } from '#imports';

import { useContactDialog } from '../../composables/shell/useContactDialog.js';
import { COPIED_MS, phoneNumber } from '../../domain/contact.js';
import { CONTACT_FADE_MS } from '../../domain/contact-fold.js';
import BaseWindow from '../base/Window.vue';
import ContactFold from './ContactFold.vue';

withDefaults(defineProps<{ linkedin?: string | null | undefined }>(), { linkedin: null });

type Channel = 'email' | 'phone';

/** Nom de marque au-dessus de la ligne, identique dans les deux langues. */
const LINKEDIN_LABEL = 'linkedin';

const { t } = useI18n();
const config = useRuntimeConfig().public;
const { opener } = useContactDialog();
const email = config.contactEmail;
const phone = computed(() => phoneNumber(config.contactPhone));

const phase = ref<'closed' | 'opening' | 'open' | 'closing'>('closed');
const folding = ref(false);
const card = ref<HTMLElement | null>(null);
const manual = ref<HTMLInputElement | null>(null);
const returnTo = shallowRef<HTMLElement | null>(null);
const copied = ref<Channel | null>(null);
/** Valeur à copier à la main quand le presse-papiers refuse. */
const failed = ref<string | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let fade: Animation | null = null;
/** Délai de secours de la fermeture en fondu : sous charge, `finish` peut ne jamais venir. */
let closing: ReturnType<typeof setTimeout> | undefined;
const FADE_GRACE_MS = 300;

const status = computed(() => {
  if (failed.value !== null) return t('shell.contact.failed');
  if (copied.value === null) return '';
  return t(`shell.contact.${copied.value}.copied`);
});

/**
 * Nom accessible d'une ligne à copier : il reprend le texte affiché, dans l'ordre (WCAG 2.5.3),
 * « Copié » compris.
 */
function rowName(channel: Channel, value: string): string {
  const key = copied.value === channel ? 'copiedName' : 'name';
  return t(`shell.contact.${channel}.${key}`, { value });
}

function resetCopy(): void {
  clearTimeout(timer);
  copied.value = null;
  failed.value = null;
}

/** Vrai quand le script a établi que les animations sont permises (préférence et système). */
const animated = (): boolean =>
  document.documentElement.dataset['motion'] === 'normal' && 'animate' in Element.prototype;

function fadeLayer(reverse: boolean): Animation | null {
  if (!('animate' in Element.prototype)) return null;
  const animation = card
    .value!.closest('.window-layer')!
    .animate([{ opacity: 0 }, { opacity: 1 }], { duration: CONTACT_FADE_MS, fill: 'backwards' });
  if (reverse) {
    animation.reverse();
  }
  return animation;
}

function stopFade(): void {
  clearTimeout(closing);
  fade?.cancel();
  fade = null;
}

async function openCard(): Promise<void> {
  returnTo.value = opener.value;
  const fold = animated();
  phase.value = 'opening';
  await nextTick();
  if (fold) {
    folding.value = true;
    return;
  }
  fade = fadeLayer(false);
  phase.value = 'open';
}

function finishClose(): void {
  // Le bouton d'origine a pu disparaître (rotation de l'écran) : le premier bouton de contact affiché.
  if (!returnTo.value?.isConnected) {
    returnTo.value = document.querySelector<HTMLElement>('[data-contact-trigger]');
  }
  folding.value = false;
  stopFade();
  resetCopy();
  phase.value = 'closed';
  opener.value = null;
}

function requestClose(): void {
  if (phase.value === 'closing') {
    finishClose();
  } else if (folding.value) {
    // Passe l'ouverture : la fiche, tout de suite.
    folding.value = false;
    phase.value = 'open';
  } else {
    phase.value = 'closing';
    if (animated()) {
      folding.value = true;
      return;
    }
    stopFade();
    fade = fadeLayer(true);
    if (fade === null) finishClose();
    else {
      fade.onfinish = finishClose;
      closing = setTimeout(finishClose, CONTACT_FADE_MS + FADE_GRACE_MS);
    }
  }
}

function onFoldDone(): void {
  if (phase.value === 'closing') {
    finishClose();
    return;
  }
  folding.value = false;
  phase.value = 'open';
}

async function copy(channel: Channel, value: string): Promise<void> {
  resetCopy();
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    failed.value = value;
    await nextTick();
    manual.value?.select();
    return;
  }
  copied.value = channel;
  timer = setTimeout(() => {
    copied.value = null;
  }, COPIED_MS);
}

function openIfRequested(): void {
  if (opener.value !== null && phase.value === 'closed') void openCard();
}

watch(opener, openIfRequested);
// La fiche est chargée à la demande : le clic peut précéder son montage.
onMounted(openIfRequested);

onBeforeUnmount(() => {
  clearTimeout(timer);
  stopFade();
  // Changement de page fiche ouverte : l'état partagé ne doit pas la rouvrir ailleurs.
  opener.value = null;
});
</script>

<template>
  <BaseWindow
    :open="phase !== 'closed'"
    tone="green"
    title="contact.sh"
    :label="t('shell.contact.label')"
    :close-label="t('shell.contact.close')"
    :return-focus-to="returnTo"
    @update:open="requestClose"
  >
    <div ref="card" class="contact">
      <h2 class="contact__title" tabindex="-1" data-autofocus>
        {{ t('shell.actions.interview') }}
      </h2>
      <p class="contact__intro">{{ t('shell.contact.intro') }}</p>
      <ul class="contact__channels">
        <li v-if="linkedin">
          <a
            class="contact__row"
            data-contact-block="linkedin"
            :href="linkedin"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="t('shell.contact.linkedin.name')"
          >
            <span class="contact__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
              </svg>
            </span>
            <span class="contact__text">
              <span class="contact__label"
                ><span aria-hidden="true"># </span>{{ LINKEDIN_LABEL }}</span
              >{{ ' ' }}
              <span class="contact__value">{{ t('shell.contact.linkedin.value') }}</span></span
            >{{ ' ' }}
            <span class="contact__hint" aria-hidden="true">
              <span class="contact__word">{{ t('shell.contact.open') }}</span>
              <svg viewBox="0 0 24 24" focusable="false"><path d="M7 17L17 7M8 7h9v9" /></svg>
            </span>
          </a>
        </li>
        <li>
          <button
            type="button"
            class="contact__row"
            data-contact-block="email"
            :class="{ 'contact__row--copied': copied === 'email' }"
            :aria-label="rowName('email', email)"
            @click="copy('email', email)"
          >
            <span class="contact__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3 7l9 6 9-6" />
              </svg>
            </span>
            <span class="contact__text">
              <span class="contact__label"
                ><span aria-hidden="true"># </span>{{ t('shell.contact.email.label') }}</span
              >{{ ' ' }} <span class="contact__value">{{ email }}</span></span
            >{{ ' ' }}
            <span class="contact__hint" aria-hidden="true">
              <span class="contact__word">{{
                copied === 'email' ? t('shell.contact.copiedShort') : t('shell.contact.copy')
              }}</span>
              <svg v-if="copied === 'email'" viewBox="0 0 24 24" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              <svg v-else viewBox="0 0 24 24" focusable="false">
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
              </svg>
            </span>
          </button>
        </li>
        <li v-if="phone">
          <button
            type="button"
            class="contact__row contact__row--phone"
            data-contact-block="phone"
            :class="{ 'contact__row--copied': copied === 'phone' }"
            :aria-label="rowName('phone', phone.display)"
            @click="copy('phone', phone.display)"
          >
            <span class="contact__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path
                  d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"
                />
              </svg>
            </span>
            <span class="contact__text">
              <span class="contact__label"
                ><span aria-hidden="true"># </span>{{ t('shell.contact.phone.label') }}</span
              >{{ ' ' }} <span class="contact__value">{{ phone.display }}</span></span
            >{{ ' ' }}
            <span class="contact__hint" aria-hidden="true">
              <span class="contact__word">{{
                copied === 'phone' ? t('shell.contact.copiedShort') : t('shell.contact.copy')
              }}</span>
              <svg v-if="copied === 'phone'" viewBox="0 0 24 24" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              <svg v-else viewBox="0 0 24 24" focusable="false">
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
              </svg>
            </span>
          </button>
          <p class="contact__actions">
            <a
              class="contact__action contact__action--call"
              :href="phone.tel"
              :aria-label="t('shell.contact.phone.callName', { value: phone.display })"
              >{{ t('shell.contact.phone.call') }}</a
            >
            <a
              class="contact__action"
              :href="phone.sms"
              :aria-label="t('shell.contact.phone.smsName', { value: phone.display })"
              >{{ t('shell.contact.phone.sms') }}</a
            >
          </p>
        </li>
      </ul>
      <p class="contact__status" role="status">{{ status }}</p>
      <input
        v-if="failed !== null"
        ref="manual"
        class="contact__manual"
        type="text"
        readonly
        :value="failed"
        :aria-label="t('shell.contact.manual')"
      />
    </div>
  </BaseWindow>
  <ContactFold
    v-if="folding"
    :card="card!"
    :reverse="phase === 'closing'"
    @done="onFoldDone"
    @skip="requestClose"
  />
</template>

<style scoped>
.contact {
  padding: 1.25rem 1.25rem 0.75rem;
}

@media (min-width: 768px) {
  .contact {
    padding: 1.75rem 2rem 0.75rem;
  }
}

.contact__title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: var(--font-weight-bold);
  line-height: 1.25;
}

.contact__intro {
  margin: 0.5rem 0 0;
  color: var(--muted);
  font-size: 1rem;
  line-height: 1.5;
}

.contact__channels {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 1.25rem 0 0;
  padding: 0;
  list-style: none;
}

@media (min-width: 768px) {
  .contact__title {
    font-size: 1.875rem;
    line-height: 1.2;
  }

  .contact__intro {
    font-size: 0.9375rem;
    line-height: 1.6;
  }

  .contact__channels {
    gap: 1rem;
  }
}

.contact__row {
  position: relative;
  display: flex;
  box-sizing: border-box;
  width: 100%;
  min-height: 4.75rem;
  align-items: center;
  gap: 0.875rem;
  padding: 0.5rem 1rem;
  border: var(--border-width) solid var(--contact-control);
  border-radius: var(--radius-button);
  background-color: var(--card);
  color: var(--text);
  box-shadow: var(--shadow);
  font-family: inherit;
  text-align: start;
  text-decoration: none;
  transition:
    transform var(--dur-contact-hover) var(--ease-contact),
    box-shadow var(--dur-contact-hover) var(--ease-contact),
    border-color var(--dur-contact-hover) ease;
}

@media (min-width: 768px) {
  .contact__row {
    min-height: 5rem;
    padding-inline: 1.25rem;
  }
}

.contact__row--phone {
  border-color: var(--contact-control-ia);
  box-shadow: var(--ia-sh);
}

.contact__icon {
  display: flex;
  flex-shrink: 0;
  width: 2.75rem;
  height: 2.75rem;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-control);
  background-color: var(--violet-bg);
  color: var(--violet);
  transition: transform var(--dur-contact-hover) var(--ease-contact);
}

.contact__row--phone .contact__icon {
  background-color: var(--ia-bg);
  color: var(--ia);
}

.contact__icon svg,
.contact__hint svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.contact__icon svg {
  width: 1.375rem;
  height: 1.375rem;
}

.contact__text {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
}

.contact__label {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  line-height: 1.4;
}

.contact__value {
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

@media (min-width: 768px) {
  .contact__value {
    font-size: 1.0625rem;
  }
}

.contact__hint {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.375rem;
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 600;
}

.contact__hint svg {
  width: 1.125rem;
  height: 1.125rem;
}

.contact__row--copied .contact__hint {
  color: var(--accent);
}

/* « Ouvrir » et « Copier » : sans le mot sur mobile ; « Copié » reste toujours écrit. Le mot est posé en
   haut à droite de la ligne, hors du flux (D89) : il ne change ni la valeur ni la hauteur. */
.contact__word {
  position: absolute;
  top: 0.125rem;
  right: 0.25rem;
  display: none;
  font-size: var(--font-size-meta);
  line-height: 1;
}

.contact__row--copied .contact__word {
  display: inline;
}

/* Bureau : la ligne se soulève, l'icône pivote et le mot arrive de la droite, au survol et au clavier. */
@media (hover: hover) and (pointer: fine) {
  .contact__word {
    display: inline;
    opacity: 0;
    transform: translateX(0.5rem);
    transition:
      opacity var(--dur-contact-hover) ease,
      transform var(--dur-contact-hover) var(--ease-contact);
  }

  .contact__row--copied .contact__word {
    opacity: 1;
    transform: none;
  }

  .contact__row:hover,
  .contact__row:focus-visible {
    border-color: var(--violet);
    box-shadow: var(--contact-lift-sh);
    transform: translateY(-0.1875rem);
  }

  .contact__row--phone:hover,
  .contact__row--phone:focus-visible {
    border-color: var(--ia);
    box-shadow: var(--contact-lift-sh-ia);
  }

  .contact__row:hover .contact__icon,
  .contact__row:focus-visible .contact__icon {
    transform: rotate(-8deg) scale(1.1);
  }

  .contact__row:hover .contact__word,
  .contact__row:focus-visible .contact__word {
    opacity: 1;
    transform: none;
  }

  .contact__row:active {
    transform: translateY(0.125rem);
    box-shadow: none;
  }
}

/* Appeler et SMS : sur mobile seulement. */
.contact__actions {
  display: flex;
  gap: 0.625rem;
  margin: 0.75rem 0 0;
}

@media (min-width: 768px) {
  .contact__actions {
    display: none;
  }
}

.contact__action {
  display: flex;
  flex: 1;
  min-height: var(--touch-target);
  align-items: center;
  justify-content: center;
  border: var(--border-width) solid var(--contact-control-ia);
  border-radius: var(--radius-button);
  color: var(--text);
  font-size: 1rem;
  font-weight: 600;
  text-decoration: none;
}

.contact__action--call {
  border-color: var(--ia);
  background-color: var(--ia);
  color: var(--ia-on);
}

.contact__status {
  min-height: 1.25rem;
  margin: 0.75rem 0 0;
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
}

.contact__manual {
  box-sizing: border-box;
  width: 100%;
  min-height: var(--touch-target);
  /* Avec la marge basse de la fiche, le champ de repli garde 24 px sous lui. */
  margin-block: 0.5rem var(--tile-gap);
  padding-inline: 0.75rem;
  border: var(--border-control);
  border-radius: var(--radius-control);
  background-color: var(--card);
  color: var(--text);
  font: inherit;
}
</style>
