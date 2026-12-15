import { type Skill } from '../skills/skill.js';

/**
 * Réalisation (projet) publiée. Les champs optionnels reflètent le schéma SQL : un projet peut
 * ne pas avoir d'adresse, de capture ni d'année. Le texte alternatif est partagé par les deux captures.
 */
export interface Project {
  slug: string;
  url: string | null;
  repoUrl: string | null;
  imageDesktopPath: string | null;
  imageMobilePath: string | null;
  imageAlt: string | null;
  year: number | null;
  title: string;
  description: string;
  skills: Skill[];
  status: 'in_progress' | 'done';
  /** Premier jour du mois de début (`AAAA-MM-JJ`). */
  startedOn: string;
  /** Premier jour du mois de fin ; `null` : « aujourd'hui ». */
  endedOn: string | null;
  aiShare: 'agents' | 'hand' | null;
  stackLabels: string[];
  short: string | null;
  how: string | null;
  note: string | null;
  points: string[];
}
