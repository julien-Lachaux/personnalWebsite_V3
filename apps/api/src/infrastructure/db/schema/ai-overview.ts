import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

import { localeCode } from './enums.js';
import { skills } from './skills.js';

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
    title: text('title').notNull(),
    inProductLabel: text('in_product_label').notNull(),
    // Un point par élément, texte brut.
    inProductItems: text('in_product_items').array().notNull(),
    dailyLabel: text('daily_label').notNull(),
    dailyText: text('daily_text').notNull(),
    // Handoff v7 (BF-20) : tuile et page. Déclarées ici, servies par le dépôt avec BF-21.
    tileTags: text('tile_tags').array().notNull(),
    tileHookLead: text('tile_hook_lead').notNull(),
    tileHookEmphasis: text('tile_hook_emphasis').notNull(),
    // Fin de l'accroche, vide permis.
    tileHookTail: text('tile_hook_tail').notNull(),
    tileText: text('tile_text').notNull(),
    tileButton: text('tile_button').notNull(),
    pageTitleLead: text('page_title_lead').notNull(),
    pageTitleEmphasis: text('page_title_emphasis').notNull(),
    // Fin du titre, vide permis.
    pageTitleTail: text('page_title_tail').notNull(),
    pageIntro: text('page_intro').notNull(),
    pageClosingQuestion: text('page_closing_question').notNull(),
    // Les sept parties de la page, forme `AiOverviewPagePartsSchema`, validée par le dépôt à la lecture.
    pageParts: jsonb('page_parts').notNull(),
    // Page v8 entière (BF-31), forme `AiOverviewPageV8Schema` ; validée par le dépôt à la lecture.
    pageV8: jsonb('page_v8').notNull(),
  },
  (table) => [primaryKey({ columns: [table.aiOverviewId, table.locale] })],
);

export const aiOverviewSkills = pgTable(
  'ai_overview_skills',
  {
    aiOverviewId: smallint('ai_overview_id')
      .notNull()
      .references(() => aiOverview.id, { onDelete: 'cascade' }),
    skillId: integer('skill_id')
      .notNull()
      .references(() => skills.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.aiOverviewId, table.skillId] }),
    index('ai_overview_skills_skill_id_idx').on(table.skillId),
  ],
);
