'use client';

import Link from 'next/link';
import TextMorphAnimation from '@/components/TextMorphAnimation';
import { useState, useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { TechBadge } from '@/components/ui/tech-badge';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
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
  ArrowUpRight,
} from 'lucide-react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock } from '@fortawesome/free-solid-svg-icons';
import { AnimatedBorder } from '@/components/ui/AnimatedBorder';
import { FeaturedProjectsSection } from './featuredProject';
import Image from 'next/image';

export default function Home() {
  const [flippedCardId, setFlippedCardId] = useState<number | null>(null);
  const [privateLinkMessageId, setPrivateLinkMessageId] = useState<string | null>(null);

  const projects = [
    {
      id: 11,
      title: 'Filing Ingestion Pipeline',
      description:
        "Onesheet's data pipeline: filings and macro data from 40+ sources, read by Docling and Claude.",
      tags: ['Python', 'Dagster', 'Docling', 'Bedrock', 'AWS'],
      year: '2026',
      image: '/ingestion.webp',
      links: {
        github: ['#'],
      },
    },
    {
      id: 8,
      title: 'Studios Lumen',
      description:
        'My Montréal web and marketing agency. Clients see a mock-up before paying, then we build and host the site.',
      tags: ['Agency', 'Web Design', 'SEO', 'Cloudflare'],
      year: '2026',
      image: '/studioslumen.webp',
      links: {
        github: [],
        website: 'https://studioslumen.com',
      },
    },
    {
      id: 9,
      title: 'Trimestre',
      description:
        'Quarterly AI and finance hackathon we host with Onesheet in Montréal, plus two indexes we research in the open.',
      tags: ['Hackathon', 'Fintech', 'AI', 'Community'],
      year: '2026',
      image: '/trimestre.webp',
      links: {
        github: [],
        website: 'https://trimestre.ca',
      },
    },
    {
      id: 10,
      title: 'Pythia',
      description:
        'Social data for finance: sentiment, trend prediction and monitoring across social platforms, news and forums.',
      tags: ['Alt Data', 'NLP', 'Fintech', 'Next.js'],
      year: '2026',
      image: '/pythia.webp',
      links: {
        github: [],
        website: 'https://pythia.build',
      },
    },
    {
      id: 6,
      title: 'ShortMap - Route Optimization App',
      description:
        'iOS-based route optimization app that solves the traveling salesman problem for efficient navigation',
      tags: ['Swift', 'iOS', 'Algorithms', 'APIs'],
      year: '2025',
      image: '/shortMap_1.png',
      images: ['/shortMap_1.png', '/shortMap_2.png'],
      links: {
        github: ['#'],
        appstore: 'https://apps.apple.com/ca/app/shortmap/id6747984266',
      },
    },
    {
      id: 1,
      title: 'Productivity App for Developers',
      description: 'Tailor made prompts for AI IDEs using a comprehensive onboarding process',
      tags: ['TypeScript', 'Astro', 'AI', 'Authentication'],
      year: '2025',
      image: '/devibe.png',
      links: {
        github: ['#', '#'],
      },
    },
    {
      id: 3,
      title: 'Voice and Chat App',
      description: 'Voice and chat app with random room matchmaking system (Omegle-like)',
      tags: ['MERN', 'WebRTC', 'WebSockets', 'APIs'],
      year: '2024',
      image: '/fluxe.png',
      links: {
        github: ['https://github.com/321M123/Fluxe', 'https://github.com/321M123/Fluxe-Server'],
      },
    },
    {
      id: 4,
      title: 'Arbitrage Algorithm for Decentralized Exchanges',
      description:
        'Arbitrage algorithm and profitability analysis between decentralized exchanges using flash loans from Aave',
      tags: ['DEX', 'Web3', 'Solidity', 'JavaScript'],
      year: '2023',
      image: '/flashLoanArb.png',
      links: {
        github: ['https://github.com/321M123/FlashLoanArbitrage-bot'],
      },
    },
    {
      id: 5,
      title: 'AI Model for Digit Recognition',
      description: 'Neural network for handwritten digit recognition, written from scratch without ML libraries and trained on MNIST',
      tags: ['Python', 'AI'],
      year: '2023',
      image: '/AI_SR.png',
      links: {
        github: ['https://github.com/321M123/AI_SR'],
      },
    },
  ];

  const educationRef = useRef(null);
  const educationInView = useInView(educationRef, { once: true, amount: 0.3 });
  const hobbiesRef = useRef(null);
  const hobbiesInView = useInView(hobbiesRef, { once: true, amount: 0.3 });
  const languagesRef = useRef(null);
  const languagesInView = useInView(languagesRef, { once: true, amount: 0.3 });

  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <section className="relative flex min-h-[calc(100svh-3.5rem)] items-center justify-center overflow-hidden">
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <div className="h-[300px] md:h-[400px] mb-8">
              <TextMorphAnimation />
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent mb-8">Fintech Developer</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="https://github.com/321M123" className={buttonVariants({ variant: 'primary' })}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-4 h-4">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                </svg>
                GitHub
              </Link>
              <a href="mailto:mk@mikaelkortbaoui.dev" className={buttonVariants({ variant: 'outline' })}>
                mk@mikaelkortbaoui.dev
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="scroll-mt-14 py-20 relative">
        <div className="container mx-auto px-4 max-w-4xl relative z-10">
          <div className="space-y-16">
            {/* Education */}
            <div ref={educationRef} className="flex flex-col md:flex-row items-center gap-4 md:gap-8">
              <div className="w-full md:w-auto md:min-w-[180px] text-center">
                <AnimatedBorder>
                  <h3 className="text-ink text-2xl font-bold tracking-tight">Education</h3>
                </AnimatedBorder>
              </div>
              <div className="relative w-full flex flex-col gap-4">
                <motion.div
                  className="hidden md:block absolute h-px bg-accent transform -translate-y-1/2"
                  style={{ top: '50%', left: '-2rem', width: '1rem', transformOrigin: 'left' }}
                  initial={{ scaleX: 0 }}
                  animate={educationInView ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 0.35, delay: 0.7 }}
                />
                <motion.div
                  className="hidden md:block absolute w-px bg-accent"
                  style={{ left: '-1rem', top: '22%', height: '56%', transformOrigin: 'top' }}
                  initial={{ scaleY: 0 }}
                  animate={educationInView ? { scaleY: 1 } : { scaleY: 0 }}
                  transition={{ duration: 0.35, delay: 1.05 }}
                />
                <motion.div
                  className="hidden md:block absolute h-px bg-accent"
                  style={{ left: '-1rem', top: '22%', width: '1rem', transformOrigin: 'left' }}
                  initial={{ scaleX: 0 }}
                  animate={educationInView ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 0.3, delay: 1.4 }}
                />
                <motion.div
                  className="hidden md:block absolute h-px bg-accent"
                  style={{ left: '-1rem', top: '78%', width: '1rem', transformOrigin: 'left' }}
                  initial={{ scaleX: 0 }}
                  animate={educationInView ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 0.3, delay: 1.4 }}
                />
                <AnimatedBorder delay={0.8}>
                  <p className="text-muted">
                    <span className="font-bold text-ink">Bois-de-Boulogne</span>
                    <br />
                    Science, Computer Science and Mathematics (Completed)
                  </p>
                </AnimatedBorder>
                <AnimatedBorder delay={1.0}>
                  <p className="text-muted">
                    <span className="font-bold text-ink">Concordia University</span>
                    <br />
                    Bachelor of Electrical Engineering (In progress, 2026-2029)
                  </p>
                </AnimatedBorder>
              </div>
            </div>
            {/* Hobbies */}
            <div ref={hobbiesRef} className="flex flex-col md:flex-row items-center gap-4 md:gap-8">
              <div className="w-full md:w-auto md:min-w-[180px] text-center">
                <AnimatedBorder>
                  <h3 className="text-ink text-2xl font-bold tracking-tight">Interests</h3>
                </AnimatedBorder>
              </div>
              <div className="relative w-full">
                <motion.div
                  className="hidden md:block absolute top-1/2 -left-8 w-8 h-px bg-accent transform -translate-y-1/2"
                  initial={{ scaleX: 0 }}
                  animate={hobbiesInView ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 0.5, delay: 0.7 }}
                  style={{ transformOrigin: 'left' }}
                />
                <AnimatedBorder delay={0.8}>
                  <div className="flex">
                    <ul className="w-1/2 list-disc list-inside text-muted space-y-2">
                      <li>Programming & Robotics</li>
                      <li>Finance</li>
                      <li>Reading</li>
                    </ul>
                    <ul className="w-1/2 list-disc list-inside text-muted space-y-2">
                      <li>Swimming</li>
                      <li>Running</li>
                      <li>Gym</li>
                    </ul>
                  </div>
                </AnimatedBorder>
              </div>
            </div>
            {/* Languages */}
            <div ref={languagesRef} className="flex flex-col md:flex-row items-center gap-4 md:gap-8">
              <div className="w-full md:w-auto md:min-w-[180px] text-center">
                <AnimatedBorder>
                  <h3 className="text-ink text-2xl font-bold tracking-tight">Languages</h3>
                </AnimatedBorder>
              </div>
              <div className="relative w-full">
                <motion.div
                  className="hidden md:block absolute top-1/2 -left-8 w-8 h-px bg-accent transform -translate-y-1/2"
                  style={{ transformOrigin: 'left' }}
                  initial={{ scaleX: 0 }}
                  animate={languagesInView ? { scaleX: 1 } : { scaleX: 0 }}
                  transition={{ duration: 0.5, delay: 0.7 }}
                />
                <AnimatedBorder delay={0.8}>
                  <ul className="list-disc list-inside text-muted space-y-1">
                    <li>French (Read, written, spoken)</li>
                    <li>English (Read, written, spoken)</li>
                    <li>Spanish (Read, written, spoken)</li>
                  </ul>
                </AnimatedBorder>
              </div>
            </div>
          </div>
          <Card className="py-6 px-4 md:px-8 mt-32 mb-12 md:col-span-2">
            <CardHeader>
              <CardTitle className="text-ink text-2xl font-bold tracking-tight">Programming Languages</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-5 mt-4">
                <TechBadge
                  icon={<FileCode className="text-accent" />}
                  name="JavaScript (JS)"
                  description="Web scraping & APIs"
                />
                <TechBadge
                  icon={<FileType2 className="text-accent" />}
                  name="TypeScript (TS)"
                  description="Frontend/Backend dev & APIs (New projects)"
                />
                <TechBadge icon={<Atom className="text-accent" />} name="React" description="Web apps" />
                <TechBadge
                  icon={<Rocket className="text-accent" />}
                  name="Astro"
                  description="Web apps (New projects)"
                />
                <TechBadge
                  icon={<Layout className="text-accent" />}
                  name="HTML/CSS & Tailwind"
                  description="Web layout & styling"
                />
                <TechBadge
                  icon={<Code2 className="text-accent" />}
                  name="C++"
                  description="Low level coding & Robotics"
                />
                <TechBadge icon={<Coffee className="text-accent" />} name="Java" description="Academic projects" />
                <TechBadge
                  icon={
                    <span role="img" aria-label="Python">
                      🐍
                    </span>
                  }
                  name="Python"
                  description="Data pipelines, data science & AI"
                />
                <TechBadge icon={<Shield className="text-accent" />} name="Solidity" description="ETH dev" />
              </div>
            </CardContent>
          </Card>
          <Card className="py-6 px-4 md:px-8 mb-12 md:col-span-2">
            <CardHeader>
              <CardTitle className="text-ink text-2xl font-bold tracking-tight">AI & Data Engineering</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-5 mt-4">
                <TechBadge
                  icon={<Workflow className="text-accent" />}
                  name="Dagster"
                  description="Pipeline orchestration & backfills"
                />
                <TechBadge
                  icon={<FileText className="text-accent" />}
                  name="Docling"
                  description="Filings & PDFs to markdown"
                />
                <TechBadge
                  icon={<Cloud className="text-accent" />}
                  name="Amazon Bedrock"
                  description="LLM extraction from filings"
                />
                <TechBadge
                  icon={<Activity className="text-accent" />}
                  name="Langfuse"
                  description="LLM tracing & evals"
                />
                <TechBadge
                  icon={<Bot className="text-accent" />}
                  name="Claude API"
                  description="Tool-use agents that read reports"
                />
                <TechBadge
                  icon={<Database className="text-accent" />}
                  name="PostgreSQL & Timescale"
                  description="Catalogs & time-series metrics"
                />
                <TechBadge
                  icon={<HardDrive className="text-accent" />}
                  name="AWS S3 & RDS"
                  description="Versioned raw data & databases"
                />
                <TechBadge
                  icon={<Container className="text-accent" />}
                  name="Docker"
                  description="Isolated, batched pipeline runs"
                />
                <TechBadge icon={<Globe className="text-accent" />} name="Cloudflare" description="Pages, DNS & hosting" />
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <FeaturedProjectsSection />

      <section id="projects" className="scroll-mt-14 py-20 relative">
        <div className="container mx-auto px-4 relative z-10">
          <h2 className="text-3xl font-bold tracking-tight text-center text-ink mb-12">Other Projects</h2>
          <div className="flex flex-wrap justify-center gap-8 max-w-5xl mx-auto">
            {projects.map((project) => (
              <div
                key={project.id}
                className="w-full max-w-xs h-[480px] rounded-sm cursor-pointer group"
                style={{ perspective: 1000 }}
                onClick={() => setFlippedCardId(flippedCardId === project.id ? null : project.id)}>
                <motion.div
                  className="relative w-full h-full"
                  style={{ transformStyle: 'preserve-3d' }}
                  initial={false}
                  animate={{ rotateY: flippedCardId === project.id ? 180 : 0 }}
                  transition={{ duration: 0.6 }}>
                  <div
                    className="absolute w-full h-full bg-field border border-rule rounded-sm overflow-hidden flex flex-col"
                    style={{ backfaceVisibility: 'hidden' }}>
                    <div className="h-48 bg-field relative shrink-0">
                      {project.images && project.images.length > 5 ? (
                        <div className="w-full h-full flex">
                          <div className="w-1/2 h-full relative">
                            <Image
                              src={project.images[0]}
                              alt={`${project.title} - Image 1`}
                              layout="fill"
                              objectFit="cover"
                              className="w-full h-full"
                            />
                          </div>
                          <div className="w-1/2 h-full relative">
                            <Image
                              src={project.images[1]}
                              alt={`${project.title} - Image 2`}
                              layout="fill"
                              objectFit="cover"
                              className="w-full h-full"
                            />
                          </div>
                          <div className="w-1/2 h-full relative">
                            <Image
                              src={project.images[2]}
                              alt={`${project.title} - Image 3`}
                              layout="fill"
                              objectFit="cover"
                              className="w-full h-full"
                            />
                          </div>
                        </div>
                      ) : project.image ? (
                        <div className="w-full h-full relative">
                          <Image
                            src={project.image}
                            alt={project.title}
                            layout="fill"
                            objectFit="cover"
                            className="w-full h-full"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-full bg-field border-b border-rule" />
                      )}
                      <span className="absolute top-3 left-3 bg-field border border-rule text-muted font-mono text-[10px] uppercase tracking-[0.16em] px-2 py-1">
                        {project.year}
                      </span>
                    </div>
                    <div className="p-6 flex flex-col flex-grow min-h-0">
                      <div className="min-h-0">
                        <h3 className="text-xl font-semibold tracking-tight text-ink mb-2">{project.title}</h3>
                        <p className="text-muted mb-4 text-sm line-clamp-3">{project.description}</p>
                      </div>
                      <div className="mt-auto pt-2 shrink-0">
                        <div className="flex flex-wrap gap-1.5">
                          {project.tags.map((tag, index) => (
                            <Badge key={index} variant="secondary" className="px-2">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div
                    className="absolute w-full h-full bg-field border border-rule rounded-sm overflow-hidden p-6 flex flex-col items-center justify-center text-center"
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                    <h3 className="text-xl font-semibold tracking-tight text-ink mb-4">{project.title}</h3>
                    <div className="flex flex-col gap-3 w-full max-w-[200px]">
                      {project.links.github.map((link, index) => {
                        const buttonId = `${project.id}-${index}`;
                        const isPrivate = link === '#';

                        if (privateLinkMessageId === buttonId) {
                          return (
                            <Badge
                              key={buttonId}
                              variant="outline"
                              className="inline-flex items-center justify-center py-3 px-2 w-full text-center normal-case tracking-normal"
                              onClick={(e) => e.stopPropagation()}>
                              <FontAwesomeIcon icon={faLock} className="w-4 h-4 mr-1.5 shrink-0" />
                              <span>Sorry, this repository is still private</span>
                            </Badge>
                          );
                        }

                        const buttonContent = (
                          <>
                            {isPrivate ? (
                              <FontAwesomeIcon icon={faLock} className="w-4 h-4" />
                            ) : (
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="w-4 h-4">
                                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                              </svg>
                            )}
                            GitHub {project.links.github.length > 1 ? (index === 0 ? '(Frontend)' : '(Backend)') : ''}
                          </>
                        );

                        if (isPrivate) {
                          return (
                            <button
                              key={buttonId}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPrivateLinkMessageId(buttonId);
                                setTimeout(() => setPrivateLinkMessageId(null), 2000);
                              }}
                              className={buttonVariants({ variant: 'primary', size: 'full' })}>
                              {buttonContent}
                            </button>
                          );
                        }

                        return (
                          <a
                            key={buttonId}
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className={buttonVariants({ variant: 'primary', size: 'full' })}>
                            {buttonContent}
                          </a>
                        );
                      })}
                      {project.links.appstore && (
                        <a
                          href={project.links.appstore}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className={buttonVariants({ variant: 'primary', size: 'full' })}>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-4 h-4">
                            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                          </svg>
                          App Store
                        </a>
                      )}
                      {project.links.website && (
                        <a
                          href={project.links.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className={buttonVariants({ variant: 'primary', size: 'full' })}>
                          <ArrowUpRight className="w-4 h-4" />
                          Visit site
                        </a>
                      )}
                    </div>
                  </div>
                </motion.div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
