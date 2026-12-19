import { jsonb, pgTable, primaryKey, smallint, text, timestamp } from 'drizzle-orm/pg-core';

import { localeCode } from './enums.js';

/** Section « IA » : une seule ligne (id = 1), traduite par locale. */
export const aiOverview = pgTable('ai_overview', {
  id: smallint('id').primaryKey(),
  deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
});

export const aiOverviewTranslations = pgTable(
  'ai_overview_translations',
  {
    aiOverviewId: smallint('ai_overview_id')
      .notNull()
      .references(() => aiOverview.id, { onDelete: 'cascade' }),
    locale: localeCode('locale').notNull(),
    tileTags: text('tile_tags').array().notNull(),
    tileHookLead: text('tile_hook_lead').notNull(),
    tileHookEmphasis: text('tile_hook_emphasis').notNull(),
    // Fin de l'accroche, vide permis.
    tileHookTail: text('tile_hook_tail').notNull(),
    tileText: text('tile_text').notNull(),
    tileButton: text('tile_button').notNull(),
    // Page entière, forme `AiOverviewPageSchema`, validée par le dépôt à la lecture.
    page: jsonb('page').notNull(),
  },
  (table) => [primaryKey({ columns: [table.aiOverviewId, table.locale] })],
);
