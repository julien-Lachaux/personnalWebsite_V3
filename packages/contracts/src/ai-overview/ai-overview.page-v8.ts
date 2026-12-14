import { z } from 'zod';

import { aiList, aiText } from './ai-overview.text.js';
import { AiEntrySchema, AiHighlightedTextSchema } from './ai-overview.tile.js';

/** En-tête commun aux six parties : étiquette (sans numéro) et titre. */
const partHeader = (label: string, title: string) => ({
  label: aiText('Étiquette de la partie, sans numéro (il vient de la position).', label),
  title: aiText('Titre de la partie (`<h3>`).', title),
});

const levelSchema = z
  .strictObject({
    ...partHeader('où j’en suis', 'Je dirige une équipe d’agents'),
    scaleLabel: aiText(
      'Nom accessible de l’échelle.',
      'Cinq niveaux d’usage de l’IA en développement',
    ),
    levels: z
      .array(aiText('Libellé du niveau.', 'Coder avec un assistant'))
      .min(2)
      .meta({ description: 'Niveaux de l’échelle, du premier au dernier (au moins deux).' }),
    currentLevel: z
      .int()
      .min(1)
      .meta({
        description: 'Rang (à partir de 1) du niveau marqué ; au plus le nombre de niveaux.',
        examples: [4],
      }),
    currentLabel: aiText('Marque du niveau actuel.', 'j’en suis là'),
    nextLabel: aiText(
      'Marque du niveau suivant, absente du rendu si le niveau marqué est le dernier.',
      'la suite',
    ),
    note: aiText('Note en fin de partie.', 'La suite, je la construis.'),
  })
  .refine((part) => part.currentLevel <= part.levels.length, {
    message: 'Le niveau marqué dépasse le nombre de niveaux.',
    path: ['currentLevel'],
  })
  .meta({ description: 'Partie « où j’en suis » : échelle et niveau marqué.' });

const methodSchema = z
  .strictObject({
    ...partHeader('ma méthode', 'Quatre étapes, et je garde la main'),
    steps: aiList(AiEntrySchema, 'Étapes de la méthode, dans l’ordre (au moins une).'),
  })
  .meta({ description: 'Partie « ma méthode » : les étapes de travail.' });

const loopHeader = (title: string, frequency: string) => ({
  title: aiText('Titre de la boucle.', title),
  frequency: aiText('Rythme de la boucle.', frequency),
});

const loopsSchema = z
  .strictObject({
    ...partHeader('deux boucles', 'Ce qui tourne en continu'),
    development: z
      .strictObject({
        ...loopHeader('La boucle de développement', 'à chaque tâche'),
        stages: aiList(
          aiText('Temps de la boucle.', 'code'),
          'Temps du schéma, dans l’ordre (au moins un) ; les flèches sont rendues par le front.',
        ),
        repeatLabel: aiText('Reprise de la boucle, après le dernier temps.', 'on recommence'),
        text: aiText('Explication de la boucle.', 'Le brief et les tests d’abord.'),
      })
      .meta({ description: 'Boucle de développement : schéma et explication.' }),
    improvement: z
      .strictObject({
        ...loopHeader('La boucle d’amélioration', 'chaque semaine'),
        items: aiList(
          aiText('Action de la boucle.', 'Je teste les nouveaux modèles.'),
          'Actions de la boucle, dans l’ordre (au moins une).',
        ),
      })
      .meta({ description: 'Boucle d’amélioration : liste des actions.' }),
  })
  .meta({ description: 'Partie « deux boucles » : développement et amélioration.' });

const principleSchema = z
  .strictObject({
    title: aiText('Début du principe, en gras.', 'Le modèle suit la difficulté :'),
    text: z.string().meta({
      description: 'Suite du principe, après le titre ; peut être vide.',
      examples: [''],
    }),
  })
  .meta({ description: 'Principe de l’organisation : « titre » puis « texte » facultatif.' });

const teamSchema = z
  .strictObject({
    ...partHeader(
      'mon équipe d’agents',
      'Un agent qui coordonne, des agents qui exécutent, et moi qui décide',
    ),
    diagramLabel: aiText('Nom accessible du schéma de l’organisation.', 'Schéma de mon équipe.'),
    lead: AiEntrySchema,
    coordinator: AiEntrySchema,
    agents: z
      .strictObject({
        title: aiText('Titre de la case des agents.', 'agents spécialisés'),
        text: aiText('Texte de la case des agents.', 'en parallèle'),
        tags: aiList(
          aiText('Activité des agents.', 'développer'),
          'Étiquettes de la case, dans l’ordre (au moins une).',
        ),
      })
      .meta({ description: 'Case des agents spécialisés.' }),
    principles: aiList(principleSchema, 'Principes de l’organisation (au moins un).'),
  })
  .meta({ description: 'Partie « mon équipe d’agents » : schéma à trois cases et principes.' });

const examplesSchema = z
  .strictObject({
    ...partHeader('exemples', 'Construits avec cette méthode'),
    items: aiList(AiEntrySchema, 'Réalisations citées, dans l’ordre (au moins une).'),
    projectsLinkLabel: aiText(
      'Libellé du lien vers les projets (le front ouvre la section ; la flèche est décorative).',
      'Voir tous les projets',
    ),
  })
  .meta({ description: 'Partie « exemples » : réalisations construites avec la méthode.' });

const productSchema = z
  .strictObject({
    ...partHeader('dans le produit', 'Chez Nopillo, en 2026'),
    items: aiList(AiEntrySchema, 'Réalisations IA en entreprise, dans l’ordre (au moins une).'),
  })
  .meta({ description: 'Partie « dans le produit » : réalisations IA en entreprise.' });

/**
 * Page IA v8 (BF-30) : accroche (titre et chapeau), six parties et appel final. Forme exacte de la
 * colonne `ai_overview_translations.page_v8` (jsonb). Schéma additif : `AiOverviewSchema` ne le
 * sert pas encore (BF-32).
 */
export const AiOverviewPageV8Schema = z
  .strictObject({
    title: AiHighlightedTextSchema,
    intro: aiText('Chapeau de la page.', 'Je dirige une équipe d’agents IA.'),
    level: levelSchema,
    method: methodSchema,
    loops: loopsSchema,
    team: teamSchema,
    examples: examplesSchema,
    product: productSchema,
    closingQuestion: aiText(
      'Appel final, avant le bouton de contact du front.',
      'Un projet où l’IA peut aider, sans perdre la main ?',
    ),
  })
  .meta({
    id: 'AiOverviewPageV8',
    description: 'Page « IA » v8 (bloc agrandi) : titre, chapeau, six parties et appel final.',
  });

export type AiOverviewPageV8 = z.infer<typeof AiOverviewPageV8Schema>;
