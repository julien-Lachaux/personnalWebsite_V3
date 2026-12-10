import { z } from 'zod';

/** Texte affiché, jamais vide (texte brut : ni HTML ni Markdown). */
export const aiText = (description: string, example: string) =>
  z
    .string()
    .min(1)
    .meta({ description, examples: [example] });

/** Liste d'éléments, au moins un. */
export const aiList = <T extends z.ZodType>(item: T, description: string) =>
  z.array(item).min(1).meta({ description });
