// Exemples valides partagés par les tests (exclus du build). Contenu fictif : aucune donnée réelle.
import {
  aiOverviewPageFrExample,
  aiOverviewTileFrExample,
} from '../ai-overview/ai-overview.fixtures.js';
import { aiOverviewPageV8FrExample } from '../ai-overview/ai-overview.page-v8.fixtures.js';
import { type Cv } from './cv.js';

export const skillExample = {
  slug: 'typescript',
  name: 'TypeScript',
  level: 5,
  icon: 'typescript',
  iconPath: null,
  groupSlug: 'langages',
  mainStackOrder: 1,
  mainStackNote: null,
};

export const cvExample: Cv = {
  locale: 'fr',
  profile: {
    firstName: 'Prénom',
    lastName: 'Nom',
    location: 'Melun, Île-de-France',
    picture: { path: '/images/profile.webp', alt: 'Portrait de profil' },
    title: 'Développeur full-stack',
    titleBadge: 'senior',
    taglines: ['Première accroche', 'Seconde accroche'],
    intro: 'Introduction.',
    mission: 'Mission.',
    currentActivity: 'Activité du moment.',
    seekingFormat: 'Temps partiel',
    seekingFormatShort: 'Temps partiel court',
    seekingLocation: 'Paris · hybride',
    seekingAvailability: 'Immédiate',
    cvPath: '/cv/CV-Nom-FR.pdf',
  },
  socialLinks: [
    { slug: 'github', kind: 'github', url: 'https://github.com/example', label: 'GitHub' },
  ],
  skillGroups: [
    {
      slug: 'langages',
      name: 'Langages',
      description: 'Langages maîtrisés',
      skills: [skillExample],
    },
  ],
  experiences: [
    {
      slug: 'pause-pro',
      kind: 'break',
      company: null,
      companyUrl: null,
      logo: null,
      contractType: null,
      workMode: null,
      dateStart: '2025-01-01',
      dateEnd: null,
      jobTitle: 'Pause professionnelle',
      location: null,
      summary: 'Résumé.',
      achievements: ['Une réalisation'],
      stackLabel: 'Huile de coude',
      skills: [
        { ...skillExample, shownInStack: true },
        { ...skillExample, slug: 'ocr', name: 'OCR', mainStackOrder: null, shownInStack: false },
      ],
    },
  ],
  projects: [
    {
      slug: 'projet',
      url: 'https://example.com',
      repoUrl: 'https://github.com/example/projet',
      imageDesktop: { path: '/images/projet-desktop.webp', alt: 'Version bureau' },
      imageMobile: null,
      year: 2026,
      title: 'Projet',
      description: 'Description.',
      skills: [skillExample],
      status: 'done',
      startedOn: '2026-11-01',
      endedOn: '2026-12-01',
      aiShare: 'agents',
      stackLabels: ['TypeScript'],
      short: 'Accroche.',
      how: 'Avec des agents IA.',
      note: null,
      points: ['Premier point.'],
    },
  ],
  tools: [
    {
      slug: 'vscode',
      url: 'https://example.com/vscode',
      iconPath: '/icons/vscode.svg',
      name: 'VS Code',
      family: 'IDE',
      description: 'Éditeur.',
    },
  ],
  resources: [
    {
      slug: 'ressource',
      url: 'https://example.com/ressource',
      groupSlug: null,
      picture: null,
      name: 'Ressource',
      description: 'Description.',
    },
  ],
  certifications: [
    { slug: 'certif', issuer: 'Organisme', year: 2024, url: null, name: 'Certification' },
  ],
  education: [
    {
      slug: 'master',
      institution: 'Université',
      yearStart: 2008,
      yearEnd: 2010,
      url: null,
      title: 'Master',
      description: 'Description.',
    },
  ],
  languages: [
    { slug: 'fr', code: 'fr', cefrLevel: null, name: 'Français', levelLabel: 'langue maternelle' },
    { slug: 'en', code: 'en', cefrLevel: 'C1', name: 'Anglais', levelLabel: 'professionnel' },
  ],
  recommendations: [
    {
      slug: 'prenom-nom',
      authorName: 'Prénom Nom',
      authorRole: 'CTO',
      relationship: 'Responsable direct',
      recommendedOn: '2025-12-08',
      paragraphs: ['Premier paragraphe.', 'Second paragraphe.'],
      locale: 'fr',
      original: null,
    },
  ],
  aiOverview: {
    title: 'L’IA',
    inProductLabel: 'dans le produit',
    inProductItems: ['Premier usage', 'Second usage'],
    dailyLabel: 'au quotidien',
    dailyText: 'Usage quotidien.',
    skills: [skillExample],
    tile: aiOverviewTileFrExample,
    page: aiOverviewPageFrExample,
    pageV8: aiOverviewPageV8FrExample,
  },
};
