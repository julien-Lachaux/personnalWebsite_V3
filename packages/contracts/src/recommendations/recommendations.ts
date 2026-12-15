import { z } from 'zod';

import { IsoDateSchema } from '../common/date.js';
import { type Locale, LocaleSchema } from '../common/locale.js';
import { SlugSchema } from '../common/slug.js';

/** Version originale d'une citation servie traduite (BF-24), servie dans `Recommendation.original`. */
export const RecommendationOriginalSchema = z
  .strictObject({
    locale: LocaleSchema,
    paragraphs: z.array(z.string().min(1)).min(1).meta({
      description:
        "Citation dans sa langue d'origine, un paragraphe par entrée (texte brut, au moins un).",
    }),
  })
  .nullable()
  .meta({
    description:
      "Version originale de la citation quand la langue servie (`locale`) n'est pas sa langue d'origine ; `null` sinon.",
    examples: [{ locale: 'fr', paragraphs: ['Premier paragraphe de la citation.'] }],
  });

export type RecommendationOriginal = z.infer<typeof RecommendationOriginalSchema>;

/** Une version originale n'est servie que dans une autre langue que la ligne servie. */
export const isOriginalInAnotherLocale = (value: {
  locale: Locale;
  original: RecommendationOriginal;
}): boolean => value.original?.locale !== value.locale;

/**
 * Recommandation professionnelle (citation), réponse de `GET /recommendations` triée par `sort_order`.
 * Le rôle de l'auteur, la relation et la citation viennent d'une seule ligne de traduction (repli par
 * ligne) : `locale` est la langue de cette ligne, `fr` quand la citation n'est pas traduite, même pour
 * `?lang=en`. Le front s'en sert pour poser l'attribut `lang` de la citation.
 */
export const RecommendationSchema = z
  .strictObject({
    slug: SlugSchema,
    authorName: z
      .string()
      .min(1)
      .meta({ description: "Nom de l'auteur de la recommandation.", examples: ['Prénom Nom'] }),
    authorRole: z
      .string()
      .min(1)
      .meta({ description: "Fonction de l'auteur.", examples: ['CTO'] }),
    relationship: z
      .string()
      .min(1)
      .meta({
        description: "Relation professionnelle entre l'auteur et Julien.",
        examples: ['Responsable direct de Julien'],
      }),
    // Date de la recommandation.
    recommendedOn: IsoDateSchema,
    paragraphs: z
      .array(z.string().min(1))
      .min(1)
      .meta({ description: 'Citation, un paragraphe par entrée (texte brut, au moins un).' }),
    locale: LocaleSchema.meta({
      description:
        "Langue de la ligne de traduction servie : `fr` quand la citation n'est pas traduite, même pour `?lang=en`. Le front s'en sert pour l'attribut `lang` de la citation.",
    }),
    original: RecommendationOriginalSchema,
  })
  .refine(isOriginalInAnotherLocale, {
    path: ['original', 'locale'],
    error: 'La version originale est dans une autre langue que la ligne servie.',
  })
  .meta({
    id: 'Recommendation',
    description:
      'Recommandation professionnelle ; `locale` est la langue de la ligne servie (`fr` en repli).',
  });

export type Recommendation = z.infer<typeof RecommendationSchema>;
