import type { ReactNode } from 'react';
import {
  Activity,
  AppWindow,
  Atom,
  Bird,
  Box,
  BrainCircuit,
  Cloud,
  Container,
  Cpu,
  CreditCard,
  Database,
  FileCode,
  FileType2,
  Globe,
  Layout,
  Leaf,
  Network,
  ScanSearch,
  Server,
  Shield,
  Smile,
  Table,
  Workflow,
  Zap,
} from 'lucide-react';

export type Skill = {
  id: string;
  name: string;
  description: string;
  icon: ReactNode;
  /** Titles of projects on this page where the skill was used (matches `projects` in page.tsx, plus 'Onesheet'). */
  projects: string[];
  /** Logo files in /public/logos (one or two marks), shown on every face of the cube piece. */
  logos: string[];
  /** Brand colour of the logo; tints the piece's glass. */
  color: string;
};

export type SkillGroup = {
  id: 'languages' | 'ai-data' | 'build';
  title: string;
  skills: Skill[];
};

const icon = (Icon: typeof FileCode) => <Icon className="text-accent" />;

export const skillGroups: SkillGroup[] = [
  {
    id: 'languages',
    title: 'Languages & Frameworks',
    skills: [
      {
        id: 'javascript',
        name: 'JavaScript (JS)',
        description: 'Web apps, scraping & APIs',
        icon: icon(FileCode),
        projects: ['Voice and Chat App', 'Arbitrage Algorithm for Decentralized Exchanges'],
        logos: ['javascript'],
        color: '#F7DF1E',
      },
      {
        id: 'typescript',
        name: 'TypeScript (TS)',
        description: 'Frontend, backend & APIs',
        icon: icon(FileType2),
        projects: ['Onesheet', 'Productivity App for Developers', 'Pythia'],
        logos: ['typescript'],
        color: '#3178C6',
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
        logos: ['python'],
        color: '#3776AB',
      },
      {
        id: 'nextjs',
        name: 'Next.js',
        description: 'Web apps & sites',
        icon: icon(AppWindow),
        projects: ['Onesheet', 'Pythia'],
        logos: ['nextjs'],
        color: '#111111',
      },
      {
        id: 'react',
        name: 'React',
        description: 'Web & mobile UIs, including React Native',
        icon: icon(Atom),
        projects: ['Onesheet', 'Voice and Chat App'],
        logos: ['react'],
        color: '#61DAFB',
      },
      {
        id: 'swift',
        name: 'Swift',
        description: 'iOS apps',
        icon: icon(Bird),
        projects: ['ShortMap - Route Optimization App'],
        logos: ['swift'],
        color: '#F05138',
      },
      {
        id: 'html-css',
        name: 'HTML/CSS & Tailwind',
        description: 'Layout & styling',
        icon: icon(Layout),
        projects: ['Studios Lumen', 'Trimestre', 'Onesheet'],
        logos: ['html5', 'tailwindcss'],
        color: '#E34F26',
      },
      {
        id: 'cpp',
        name: 'C++ & Arduino',
        description: 'Robotics & embedded',
        icon: icon(Cpu),
        projects: [],
        logos: ['cplusplus', 'arduino'],
        color: '#00878F',
      },
      {
        id: 'solidity',
        name: 'Solidity',
        description: 'Ethereum smart contracts',
        icon: icon(Shield),
        projects: ['Arbitrage Algorithm for Decentralized Exchanges'],
        logos: ['solidity'],
        color: '#7B7FD9',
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
        logos: ['dagster'],
        color: '#4F43DD',
      },
      {
        id: 'huggingface',
        name: 'Hugging Face',
        description: 'Open models & datasets',
        icon: icon(Smile),
        projects: [],
        logos: ['huggingface'],
        color: '#FFD21E',
      },
      {
        id: 'bedrock',
        name: 'Amazon Bedrock',
        description: 'LLM extraction from filings',
        icon: icon(BrainCircuit),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
        logos: ['bedrock'],
        color: '#01A88D',
      },
      {
        id: 'numpy-pandas',
        name: 'NumPy & Pandas',
        description: 'Arrays, dataframes & analysis',
        icon: icon(Table),
        projects: ['AI Model for Digit Recognition'],
        logos: ['numpy', 'pandas'],
        color: '#E70488',
      },
      {
        id: 'langfuse',
        name: 'Langfuse',
        description: 'LLM tracing & evals',
        icon: icon(Activity),
        projects: ['Filing Ingestion Pipeline'],
        logos: ['langfuse'],
        color: '#FF5D5F',
      },
      {
        id: 'postgres',
        name: 'PostgreSQL & Timescale',
        description: 'Catalogs & time-series metrics',
        icon: icon(Database),
        projects: ['Filing Ingestion Pipeline'],
        logos: ['postgresql', 'timescale'],
        color: '#4169E1',
      },
      {
        id: 'mongodb',
        name: 'MongoDB',
        description: 'App data & user accounts',
        icon: icon(Leaf),
        projects: ['Onesheet', 'Voice and Chat App'],
        logos: ['mongodb'],
        color: '#00ED64',
      },
      {
        id: 'ai-infra',
        name: 'AI infra',
        description: 'Model serving, tracing & evals',
        icon: icon(Network),
        projects: ['Filing Ingestion Pipeline'],
        logos: ['langfuse'],
        color: '#4E9CFF',
      },
      {
        id: 'playwright',
        name: 'Playwright',
        description: 'Scraping & browser tests',
        icon: icon(ScanSearch),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
        logos: ['playwright'],
        color: '#2EAD33',
      },
    ],
  },
  {
    id: 'build',
    title: 'Build & Ship',
    skills: [
      {
        id: 'node',
        name: 'Node.js & Express',
        description: 'APIs & backends',
        icon: icon(Server),
        projects: ['Onesheet', 'Voice and Chat App'],
        logos: ['nodejs'],
        color: '#5FA04E',
      },
      {
        id: 'ecs',
        name: 'Amazon ECS',
        description: 'Containers in production on AWS',
        icon: icon(Cloud),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
        logos: ['ecs'],
        color: '#ED7100',
      },
      {
        id: 'docker',
        name: 'Docker',
        description: 'Containers & batched runs',
        icon: icon(Container),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
        logos: ['docker'],
        color: '#2496ED',
      },
      {
        id: 'cloudflare',
        name: 'Cloudflare',
        description: 'Pages, DNS & hosting',
        icon: icon(Globe),
        projects: ['Studios Lumen'],
        logos: ['cloudflare'],
        color: '#F38020',
      },
      {
        id: 'redis',
        name: 'Redis',
        description: 'Caching',
        icon: icon(Zap),
        projects: ['Onesheet'],
        logos: ['redis'],
        color: '#FF4438',
      },
      {
        id: 'stripe',
        name: 'Stripe',
        description: 'Subscriptions & payments',
        icon: icon(CreditCard),
        projects: ['Onesheet'],
        logos: ['stripe'],
        color: '#635BFF',
      },
      {
        id: 'oss-ai',
        name: 'OSS AI',
        description: 'Open-source models, run & fine-tuned',
        icon: icon(BrainCircuit),
        projects: [],
        logos: ['huggingface'],
        color: '#FF9D00',
      },
      {
        id: 'blender',
        name: 'Blender',
        description: '3D motion & web animation',
        icon: icon(Box),
        projects: ['Studios Lumen'],
        logos: ['blender'],
        color: '#E87D0D',
      },
      {
        id: 'databricks',
        name: 'Databricks',
        description: 'Lakehouse & Spark jobs',
        icon: icon(Database),
        projects: [],
        logos: ['databricks'],
        color: '#FF3621',
      },
    ],
  },
];
