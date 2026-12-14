import { z } from 'zod';

import { IsoDateSchema } from '../common/date.js';
import { ImageSchema } from '../common/image.js';
import { nullable } from '../common/nullable.js';
import { SlugSchema } from '../common/slug.js';
import { SkillSchema } from '../skills/skills.js';
import { HttpUrlSchema } from '../common/url.js';

/** Réalisation (projet) présentée sur le site. */
export const ProjectSchema = z
  .strictObject({
    slug: SlugSchema,
    url: HttpUrlSchema.nullable().meta({
      description: 'Adresse publique du projet, si elle existe.',
    }),
    repoUrl: HttpUrlSchema.nullable().meta({ description: 'Adresse du dépôt de code, si public.' }),
    imageDesktop: nullable(ImageSchema).meta({ description: "Capture d'écran bureau." }),
    imageMobile: nullable(ImageSchema).meta({ description: "Capture d'écran mobile." }),
    year: z
      .int()
      .min(1990)
      .max(2100)
      .nullable()
      .meta({ description: 'Année de réalisation ; `null` si inconnue.' }),
    title: z.string().min(1),
    description: z.string(),
    skills: z.array(SkillSchema).meta({ description: 'Compétences mobilisées, par ordre de tri.' }),
  })
  .meta({ id: 'Project', description: 'Réalisation (projet).' });

export type Project = z.infer<typeof ProjectSchema>;

/**
 * Détail d'un projet (BF-27). Schéma additif, pas encore branché sur `ProjectSchema` : l'API le
 * branchera quand elle servira ces champs (BF-29), par `...ProjectDetailsSchema.shape`.
 */
export const ProjectDetailsSchema = z
  .strictObject({
    status: z.enum(['in_progress', 'done']).meta({
      description: 'Avancement : en cours (`in_progress`) ou terminé (`done`).',
      examples: ['in_progress'],
    }),
    startedOn: IsoDateSchema.meta({
      description: 'Premier jour du mois de début.',
      examples: ['2026-11-01'],
    }),
    endedOn: nullable(IsoDateSchema).meta({
      description: "Premier jour du mois de fin ; `null` : « aujourd'hui ».",
      examples: ['2026-12-01', null],
    }),
    aiShare: z
      .enum(['agents', 'hand'])
      .nullable()
      .meta({
        description:
          "Part de l'IA : agents (`agents`), écrit à la main (`hand`), `null` sans objet.",
        examples: ['agents'],
      }),
    stackLabels: z.array(z.string().min(1)).meta({
      description: 'Technologies en libellés courts, non traduits, dans leur ordre d’affichage.',
      examples: [['Bash', 'Rust', 'Git worktrees']],
    }),
    short: z
      .string()
      .min(1)
      .nullable()
      .meta({
        description: 'Accroche courte de la tuile ; `null` si absente.',
        examples: ['Assistant vocal personnel pour mon poste de travail, en Rust.'],
      }),
    how: z
      .string()
      .min(1)
      .nullable()
      .meta({
        description: 'Comment le projet est fait ; `null` si absent.',
        examples: ['Développé avec des agents IA.'],
      }),
    note: z
      .string()
      .min(1)
      .nullable()
      .meta({
        description: 'Remarque complémentaire ; `null` si absente.',
        examples: ['Le code sera rendu public ultérieurement.'],
      }),
    points: z.array(z.string().min(1)).meta({
      description: 'Points de détail à déplier, dans l’ordre ; vide s’il n’y en a aucun.',
      examples: [['Aujourd’hui : un serveur de développement distant']],
    }),
  })
  .meta({ description: "Détail d'un projet : avancement, période, part de l'IA et textes." });

export type ProjectDetails = z.infer<typeof ProjectDetailsSchema>;
