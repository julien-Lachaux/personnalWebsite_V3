import { z } from 'zod';

import { aiList, aiText } from './ai-overview.text.js';

/**
 * Texte en trois morceaux (BF-19) : le front affiche `lead + emphasis + tail` concaténés tels
 * quels, espaces compris, `emphasis` dans la couleur de la section ; `tail` peut être vide.
 */
export const AiHighlightedTextSchema = z
  .strictObject({
    lead: aiText('Début du texte, espaces compris.', 'J’intègre l’IA dans les produits, '),
    emphasis: aiText(
      'Partie mise en relief, dans la couleur de la section.',
      'et je code avec une équipe d’agents.',
    ),
    tail: z
      .string()
      .meta({ description: 'Fin du texte, espaces compris ; peut être vide.', examples: [''] }),
  })
  .meta({
    id: 'AiHighlightedText',
    description:
      'Texte dont une partie est mise en relief : `lead + emphasis + tail`, concaténés tels quels.',
  });

/** Élément titré (BF-19), rendu « **titre** texte ». */
export const AiEntrySchema = z
  .strictObject({
    title: aiText('Titre de l’élément, en gras.', 'Cadrer'),
    text: aiText('Texte qui suit le titre.', 'Le besoin, le public, les contraintes.'),
  })
  .meta({ id: 'AiEntry', description: 'Élément titré, rendu « titre » puis « texte ».' });

/** Tuile de la section IA dans la mosaïque (BF-19). */
export const AiOverviewTileSchema = z
  .strictObject({
    tags: aiList(
      aiText('Ligne de l’étiquette.', 'méthode · outils'),
      'Lignes de l’étiquette de la tuile, dans l’ordre (au moins une).',
    ),
    hook: AiHighlightedTextSchema,
    text: aiText(
      'Phrase d’appui sous l’accroche.',
      'Ma méthode, mes garde-fous et un exemple concret.',
    ),
    button: aiText(
      'Libellé du bouton qui ouvre la page IA (la flèche est décorative, rendue par le front).',
      'Explorer ma méthode IA',
    ),
  })
  .meta({
    id: 'AiOverviewTile',
    description: 'Tuile « IA » de la mosaïque : étiquette, accroche, phrase d’appui et bouton.',
  });

export type AiHighlightedText = z.infer<typeof AiHighlightedTextSchema>;
export type AiEntry = z.infer<typeof AiEntrySchema>;
export type AiOverviewTile = z.infer<typeof AiOverviewTileSchema>;
