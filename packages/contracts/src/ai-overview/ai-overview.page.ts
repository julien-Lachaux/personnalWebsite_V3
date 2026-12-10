import { z } from 'zod';

import { HttpUrlSchema } from '../common/url.js';
import { aiList, aiText } from './ai-overview.text.js';
import { AiEntrySchema, AiHighlightedTextSchema } from './ai-overview.tile.js';

/** En-tête commun aux sept parties : pastille du sommaire, étiquette (sans numéro) et titre. */
const partHeader = (navLabel: string, label: string, title: string) => ({
  navLabel: aiText('Libellé de la pastille du sommaire.', navLabel),
  label: aiText('Étiquette de la partie, sans numéro (il vient de la position).', label),
  title: aiText('Titre de la partie (`<h3>`).', title),
});

const entries = (description: string) => aiList(AiEntrySchema, description);

const note = (example: string) => aiText('Note en fin de partie.', example);

const methodSchema = z
  .strictObject({
    ...partHeader('Ma méthode', 'ma méthode', 'Cinq étapes, et je garde la main'),
    steps: entries('Étapes de la méthode, dans l’ordre (au moins une).'),
    note: note('Une question nouvelle m’est posée avant d’être codée.'),
  })
  .meta({ description: 'Partie « ma méthode » : les étapes de travail.' });

const teamSchema = z
  .strictObject({
    ...partHeader('Mon équipe d’agents', 'mon équipe d’agents', 'Quinze rôles'),
    diagramLabel: aiText('Nom accessible du schéma de l’organisation.', 'Schéma de mon équipe.'),
    lead: AiEntrySchema,
    coordinator: AiEntrySchema,
    agents: z
      .strictObject({
        title: aiText('Titre du bloc des agents.', '15 agents spécialisés'),
        families: aiList(
          z
            .strictObject({
              name: aiText('Nom de la famille de rôles.', 'développer'),
              roles: aiList(aiText('Rôle.', 'API'), 'Rôles de la famille (au moins un).'),
            })
            .meta({ description: 'Famille de rôles et ses rôles.' }),
          'Familles de rôles, dans l’ordre (au moins une).',
        ),
      })
      .meta({ description: 'Agents spécialisés, regroupés par famille.' }),
    checks: z
      .strictObject({
        title: aiText('Titre du bloc des contrôles.', 'avant chaque fusion'),
        items: aiList(
          aiText('Contrôle.', 'relecture par une autre IA'),
          'Contrôles avant chaque fusion (au moins un).',
        ),
        conclusion: AiHighlightedTextSchema,
      })
      .meta({ description: 'Contrôles faits avant chaque fusion, puis la conclusion.' }),
    principles: entries('Principes de l’organisation (au moins un).'),
  })
  .meta({ description: 'Partie « mon équipe d’agents » : schéma, contrôles et principes.' });

const guardrailsSchema = z
  .strictObject({
    ...partHeader('Garde-fous', 'garde-fous', 'Ce que l’IA ne fait pas sans moi'),
    items: entries('Garde-fous (au moins un).'),
    note: note('Le compte rendu d’un agent est une déclaration, pas une preuve.'),
  })
  .meta({ description: 'Partie « garde-fous » : ce que l’IA ne fait pas sans moi.' });

const toolsSchema = z
  .strictObject({
    ...partHeader('Outils', 'outils', 'Ce que j’utilise, et pour quoi'),
    groups: aiList(
      z
        .strictObject({
          name: aiText('Nom du groupe d’outils.', 'développer'),
          tools: entries('Outils du groupe (au moins un).'),
        })
        .meta({ description: 'Groupe d’outils, par usage.' }),
      'Groupes d’outils, dans l’ordre (au moins un).',
    ),
  })
  .meta({ description: 'Partie « outils » : outils groupés par usage.' });

const exampleSchema = z
  .strictObject({
    ...partHeader('Exemple : ce site', 'exemple concret', 'Ce site, construit avec cette méthode'),
    figures: aiList(
      z
        .strictObject({
          value: aiText('Chiffre mis en avant, tel qu’affiché.', '100 %'),
          text: aiText(
            'Texte qui accompagne le chiffre (date comprise).',
            'de couverture de tests',
          ),
        })
        .meta({ description: 'Chiffre clé et son texte.' }),
      'Chiffres clés, datés dans leur texte (au moins un).',
    ),
    highlights: entries('Points saillants (au moins un).'),
    source: z
      .strictObject({
        note: aiText('Source et date du relevé.', 'relevé du 30 nov. 2026 sur le dépôt public'),
        linkLabel: aiText('Libellé du lien vers la source.', 'voir le dépôt sur GitHub'),
        url: HttpUrlSchema.meta({
          description: 'Adresse de la source (http ou https).',
          examples: ['https://github.com/example/site'],
        }),
      })
      .meta({ description: 'Source des chiffres.' }),
  })
  .meta({ description: 'Partie « exemple concret » : ce site, chiffres à l’appui.' });

const levelSchema = z
  .strictObject({
    ...partHeader('Où j’en suis', 'où j’en suis', 'Mon niveau aujourd’hui, et la suite'),
    scaleLabel: aiText('Nom accessible de l’échelle.', 'Cinq niveaux d’usage de l’IA'),
    levels: z
      .array(AiEntrySchema)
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
    nextTitle: aiText('Titre du bloc de la suite.', 'ce que je mets en place ensuite'),
    nextSteps: entries('Prochaines étapes (au moins une).'),
    note: note('échelle personnelle, pour situer ma pratique'),
  })
  .refine((part) => part.currentLevel <= part.levels.length, {
    message: 'Le niveau marqué dépasse le nombre de niveaux.',
    path: ['currentLevel'],
  })
  .meta({ description: 'Partie « où j’en suis » : échelle, niveau marqué et suite.' });

const productSchema = z
  .strictObject({
    ...partHeader('Dans le produit', 'dans le produit', 'Ce que j’ai développé'),
    items: aiList(
      z
        .strictObject({
          meta: aiText('Contexte de la réalisation (entreprise, année).', 'Entreprise · 2026'),
          title: aiText('Titre de la réalisation.', 'Déclarations fiscales pré-remplies'),
          text: aiText('Description de la réalisation.', 'Le remplissage automatique.'),
        })
        .meta({ description: 'Réalisation : contexte, titre et description.' }),
      'Réalisations, dans l’ordre (au moins une).',
    ),
    note: note('De janvier à mai 2026.'),
  })
  .meta({ description: 'Partie « dans le produit » : réalisations IA en entreprise.' });

const pagePartsShape = {
  method: methodSchema,
  team: teamSchema,
  guardrails: guardrailsSchema,
  tools: toolsSchema,
  example: exampleSchema,
  level: levelSchema,
  product: productSchema,
};

/**
 * Les sept parties de la page IA, seules (BF-19) : forme exacte de la colonne
 * `ai_overview_translations.page_parts` (jsonb), que le dépôt valide à chaque lecture.
 */
export const AiOverviewPagePartsSchema = z.strictObject(pagePartsShape).meta({
  description: 'Les sept parties de la page IA, dans l’ordre du sommaire.',
});

/** Page IA (bloc agrandi), BF-19 : titre, chapeau, sept parties et appel final. */
export const AiOverviewPageSchema = z
  .strictObject({
    title: AiHighlightedTextSchema,
    intro: aiText('Chapeau de la page.', 'J’intègre l’IA dans des produits.'),
    ...pagePartsShape,
    closingQuestion: aiText(
      'Appel final, avant le bouton de contact du front.',
      'Un projet où l’IA peut aider, sans perdre la main ?',
    ),
  })
  .meta({
    id: 'AiOverviewPage',
    description: 'Page « IA » (bloc agrandi) : titre, chapeau, sept parties et appel final.',
  });

export type AiOverviewPageParts = z.infer<typeof AiOverviewPagePartsSchema>;
export type AiOverviewPage = z.infer<typeof AiOverviewPageSchema>;
