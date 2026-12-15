import { ExperienceSkillSchema, SkillGroupSchema, SkillSchema } from '@siteperso/contracts';
import { describe, expect, it } from 'vitest';

import { type Skill } from '../../domain/skills/skill.js';
import { FindAiOverviewUseCase } from '../ai-overview/find-ai-overview.use-case.js';
import { type AiOverviewRepository } from '../ai-overview/ports/ai-overview-repository.port.js';
import { ListExperiencesUseCase } from '../experiences/list-experiences.use-case.js';
import { type ExperiencesRepository } from '../experiences/ports/experiences-repository.port.js';
import { ListSkillGroupsUseCase } from '../skill-groups/list-skill-groups.use-case.js';
import { ListSkillsUseCase } from './list-skills.use-case.js';

const rust: Skill = {
  slug: 'rust',
  name: 'Rust',
  level: 2,
  icon: 'rust',
  iconPath: null,
  groupSlug: 'langages',
  mainStackOrder: 10,
  mainStackNote: 'en cours',
};

describe('mainStackNote des compétences (BF-26)', () => {
  it('ListSkillsUseCase la reporte', async () => {
    const [result] = await new ListSkillsUseCase({
      findAllPublished: () => Promise.resolve([rust]),
    }).execute('fr');

    expect(SkillSchema.parse(result).mainStackNote).toBe('en cours');
  });

  it('ListSkillGroupsUseCase la reporte', async () => {
    const [group] = await new ListSkillGroupsUseCase({
      findAllPublished: () =>
        Promise.resolve([{ slug: 'langages', name: 'Langages', description: '', skills: [rust] }]),
    }).execute('fr');

    expect(SkillGroupSchema.parse(group).skills[0]?.mainStackNote).toBe('en cours');
  });

  it('ListExperiencesUseCase la reporte', async () => {
    const repository = {
      findAllPublished: () =>
        Promise.resolve([
          {
            logoPath: null,
            logoAlt: null,
            achievements: [],
            skills: [{ ...rust, shownInStack: true }],
          },
        ]),
    } as unknown as ExperiencesRepository;

    const [experience] = await new ListExperiencesUseCase(repository).execute('fr');

    expect(ExperienceSkillSchema.parse(experience?.skills[0]).mainStackNote).toBe('en cours');
  });

  it('FindAiOverviewUseCase la reporte', async () => {
    const repository = {
      findAiOverview: () =>
        Promise.resolve({
          inProductItems: [],
          skills: [rust],
          tile: { tags: [], hook: {} },
          page: { title: {}, parts: {} },
        }),
    } as unknown as AiOverviewRepository;

    const overview = await new FindAiOverviewUseCase(repository).execute('fr');

    expect(SkillSchema.parse(overview?.skills[0]).mainStackNote).toBe('en cours');
  });
});
