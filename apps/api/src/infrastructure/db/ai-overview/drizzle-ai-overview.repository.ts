import { AiOverviewPageSchema, type Locale } from '@siteperso/contracts';
import { and, eq, isNull } from 'drizzle-orm';

import { type AiOverviewRepository } from '../../../application/ai-overview/ports/ai-overview-repository.port.js';
import { type AiOverview } from '../../../domain/ai-overview/ai-overview.js';
import { type DrizzleDatabaseClient } from '../drizzle-database-client.js';
import { aiOverview, aiOverviewTranslations } from '../schema/index.js';
import { translated, translationAliases } from '../translated.js';

/** Identifiant de la ligne unique de la section IA (`check (id = 1)` en base). */
const AI_OVERVIEW_ID = 1;

/**
 * Implémentation Drizzle du dépôt de la section IA : une requête. Tuile et page viennent de la même
 * ligne de traduction (repli par ligne). La page est lue dans `page_v8` (jsonb, renommage de la
 * colonne : BF-35) et validée par `AiOverviewPageSchema` à chaque lecture : invalide, la lecture
 * échoue (500 générique), jamais de page servie à moitié.
 */
export class DrizzleAiOverviewRepository implements AiOverviewRepository {
  constructor(private readonly client: DrizzleDatabaseClient) {}

  async findAiOverview(locale: Locale): Promise<AiOverview | null> {
    const { fr, en } = translationAliases(aiOverviewTranslations);

    const [row] = await this.client.db
      .select({
        tileTags: translated(en, fr, 'tileTags'),
        tileHookLead: translated(en, fr, 'tileHookLead'),
        tileHookEmphasis: translated(en, fr, 'tileHookEmphasis'),
        tileHookTail: translated(en, fr, 'tileHookTail'),
        tileText: translated(en, fr, 'tileText'),
        tileButton: translated(en, fr, 'tileButton'),
        page: translated(en, fr, 'pageV8'),
      })
      .from(aiOverview)
      .innerJoin(fr, and(eq(fr.aiOverviewId, aiOverview.id), eq(fr.locale, 'fr')))
      .leftJoin(en, and(eq(en.aiOverviewId, aiOverview.id), eq(en.locale, locale)))
      .where(and(eq(aiOverview.id, AI_OVERVIEW_ID), isNull(aiOverview.deletedAt)))
      .limit(1);

    if (row === undefined) {
      return null;
    }

    return {
      tile: {
        tags: row.tileTags,
        hook: { lead: row.tileHookLead, emphasis: row.tileHookEmphasis, tail: row.tileHookTail },
        text: row.tileText,
        button: row.tileButton,
      },
      page: AiOverviewPageSchema.parse(row.page),
    };
  }
}
