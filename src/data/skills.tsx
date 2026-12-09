import type { ReactNode } from 'react';
import {
  Activity,
  Atom,
  Bird,
  Bot,
  Box,
  BrainCircuit,
  ChartCandlestick,
  Clapperboard,
  Cloud,
  Container,
  Cpu,
  CreditCard,
  Database,
  FileCode,
  FileText,
  FileType2,
  Globe,
  Layout,
  Leaf,
  Network,
  ScanSearch,
  Server,
  Shield,
  Smartphone,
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
      },
      {
        id: 'typescript',
        name: 'TypeScript (TS)',
        description: 'Frontend, backend & APIs',
        icon: icon(FileType2),
        projects: ['Onesheet', 'Productivity App for Developers', 'Pythia'],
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
        id: 'react',
        name: 'React & Next.js',
        description: 'Web apps & sites',
        icon: icon(Atom),
        projects: ['Onesheet', 'Pythia', 'Voice and Chat App'],
      },
      {
        id: 'react-native',
        name: 'React Native',
        description: 'Mobile apps',
        icon: icon(Smartphone),
        projects: ['Onesheet'],
      },
      {
        id: 'swift',
        name: 'Swift',
        description: 'iOS apps',
        icon: icon(Bird),
        projects: ['ShortMap - Route Optimization App'],
      },
      {
        id: 'html-css',
        name: 'HTML/CSS & Tailwind',
        description: 'Layout & styling',
        icon: icon(Layout),
        projects: ['Studios Lumen', 'Trimestre', 'Onesheet'],
      },
      {
        id: 'cpp',
        name: 'C++ & Arduino',
        description: 'Robotics & embedded',
        icon: icon(Cpu),
        projects: [],
      },
      {
        id: 'solidity',
        name: 'Solidity',
        description: 'Ethereum smart contracts',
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
        icon: icon(BrainCircuit),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
      },
      {
        id: 'claude-api',
        name: 'Claude API',
        description: 'Tool-use agents that read reports',
        icon: icon(Bot),
        projects: ['Filing Ingestion Pipeline', 'Studios Lumen'],
      },
      {
        id: 'langfuse',
        name: 'Langfuse',
        description: 'LLM tracing & evals',
        icon: icon(Activity),
        projects: ['Filing Ingestion Pipeline'],
      },
      {
        id: 'postgres',
        name: 'PostgreSQL & Timescale',
        description: 'Catalogs & time-series metrics',
        icon: icon(Database),
        projects: ['Filing Ingestion Pipeline'],
      },
      {
        id: 'mongodb',
        name: 'MongoDB',
        description: 'App data & user accounts',
        icon: icon(Leaf),
        projects: ['Onesheet', 'Voice and Chat App'],
      },
      {
        id: 'graph',
        name: 'Graph Analytics',
        description: 'Company clustering with kNN & Louvain',
        icon: icon(Network),
        projects: ['Onesheet'],
      },
      {
        id: 'playwright',
        name: 'Playwright',
        description: 'Scraping & browser tests',
        icon: icon(ScanSearch),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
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
      },
      {
        id: 'aws',
        name: 'AWS',
        description: 'S3, RDS, CloudWatch, WAF & Route 53',
        icon: icon(Cloud),
        projects: ['Filing Ingestion Pipeline', 'Onesheet'],
      },
      {
        id: 'docker',
        name: 'Docker',
        description: 'Containers & batched runs',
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
      {
        id: 'redis',
        name: 'Redis',
        description: 'Caching',
        icon: icon(Zap),
        projects: ['Onesheet'],
      },
      {
        id: 'stripe',
        name: 'Stripe',
        description: 'Subscriptions & payments',
        icon: icon(CreditCard),
        projects: ['Onesheet'],
      },
      {
        id: 'brokerage',
        name: 'Brokerage APIs',
        description: 'SnapTrade & Alpaca portfolios',
        icon: icon(ChartCandlestick),
        projects: ['Onesheet', 'Trimestre'],
      },
      {
        id: 'blender',
        name: 'Blender',
        description: '3D motion & web animation',
        icon: icon(Box),
        projects: ['Studios Lumen'],
      },
      {
        id: 'gen-video',
        name: 'Generative Video',
        description: 'fal & Grok, from Blender blockouts',
        icon: icon(Clapperboard),
        projects: ['Studios Lumen'],
      },
    ],
  },
];
