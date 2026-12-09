import type { ReactNode } from 'react';
import {
  FileCode,
  FileType2,
  Atom,
  Rocket,
  Layout,
  Code2,
  Coffee,
  Shield,
  Workflow,
  FileText,
  Cloud,
  Activity,
  Bot,
  Database,
  HardDrive,
  Container,
  Globe,
} from 'lucide-react';

export type Skill = {
  id: string;
  name: string;
  description: string;
  icon: ReactNode;
  /** Titles of projects on this page where the skill was used (matches `projects` in page.tsx, plus 'Onesheet'). */
  projects: string[];
};

export type SkillGroup = {
  id: 'languages' | 'ai-data';
  title: string;
  skills: Skill[];
};

const icon = (Icon: typeof FileCode) => <Icon className="text-accent" />;

export const skillGroups: SkillGroup[] = [
  {
    id: 'languages',
    title: 'Programming Languages',
    skills: [
      {
        id: 'javascript',
        name: 'JavaScript (JS)',
        description: 'Web scraping & APIs',
        icon: icon(FileCode),
        projects: ['Voice and Chat App', 'Arbitrage Algorithm for Decentralized Exchanges'],
      },
      {
        id: 'typescript',
        name: 'TypeScript (TS)',
        description: 'Frontend/Backend dev & APIs (New projects)',
        icon: icon(FileType2),
        projects: ['Onesheet', 'Productivity App for Developers', 'Pythia'],
      },
      {
        id: 'react',
        name: 'React',
        description: 'Web apps',
        icon: icon(Atom),
        projects: ['Onesheet', 'Pythia', 'Voice and Chat App'],
      },
      {
        id: 'astro',
        name: 'Astro',
        description: 'Web apps (New projects)',
        icon: icon(Rocket),
        projects: ['Productivity App for Developers'],
      },
      {
        id: 'html-css',
        name: 'HTML/CSS & Tailwind',
        description: 'Web layout & styling',
        icon: icon(Layout),
        projects: ['Studios Lumen', 'Trimestre', 'Onesheet'],
      },
      {
        id: 'cpp',
        name: 'C++',
        description: 'Low level coding & Robotics',
        icon: icon(Code2),
        projects: [],
      },
      {
        id: 'java',
        name: 'Java',
        description: 'Academic projects',
        icon: icon(Coffee),
        projects: [],
      },
      {
        id: 'python',
        name: 'Python',
        description: 'Data pipelines, data science & AI',
        icon: (
          <span role="img" aria-label="Python">
            🐍
          </span>
        ),
        projects: ['Filing Ingestion Pipeline', 'AI Model for Digit Recognition'],
      },
      {
        id: 'solidity',
        name: 'Solidity',
        description: 'ETH dev',
        icon: icon(Shield),
        projects: ['Arbitrage Algorithm for Decentralized Exchanges'],
      },
    ],
  },
  {
    id: 'ai-data',
    title: 'AI & Data Engineering',
    skills: [
      {
        id: 'dagster',
        name: 'Dagster',
        description: 'Pipeline orchestration & backfills',
        icon: icon(Workflow),
        projects: ['Filing Ingestion Pipeline'],
      },
      {
        id: 'docling',
        name: 'Docling',
        description: 'Filings & PDFs to markdown',
        icon: icon(FileText),
        projects: ['Filing Ingestion Pipeline'],
      },
      {
        id: 'bedrock',
        name: 'Amazon Bedrock',
        description: 'LLM extraction from filings',
        icon: icon(Cloud),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
      },
      {
        id: 'langfuse',
        name: 'Langfuse',
        description: 'LLM tracing & evals',
        icon: icon(Activity),
        projects: ['Filing Ingestion Pipeline'],
      },
      {
        id: 'claude-api',
        name: 'Claude API',
        description: 'Tool-use agents that read reports',
        icon: icon(Bot),
        projects: ['Filing Ingestion Pipeline', 'Studios Lumen'],
      },
      {
        id: 'postgres',
        name: 'PostgreSQL & Timescale',
        description: 'Catalogs & time-series metrics',
        icon: icon(Database),
        projects: ['Filing Ingestion Pipeline'],
      },
      {
        id: 'aws',
        name: 'AWS S3 & RDS',
        description: 'Versioned raw data & databases',
        icon: icon(HardDrive),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
      },
      {
        id: 'docker',
        name: 'Docker',
        description: 'Isolated, batched pipeline runs',
        icon: icon(Container),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
      },
      {
        id: 'cloudflare',
        name: 'Cloudflare',
        description: 'Pages, DNS & hosting',
        icon: icon(Globe),
        projects: ['Studios Lumen'],
      },
    ],
  },
];
