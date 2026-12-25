// Every word on the portfolio lives here. Edit this file only — the components just read it.
// Voice (from the "Main Character" design system): lowercase, short, a bit cheeky. Glyphs ✦ ↗ → ● over emoji.

// Files in /public: write them as `${base}name.png` so they keep working if the site ever moves to a sub-path.
const base = import.meta.env.BASE_URL

export type Accent = 'sage' | 'rose' | 'sky' | 'peach'

export interface Project {
  title: string
  year: string
  description: string
  url: string
  /** Wide cards span 2 columns on laptop+. Two wide cards per four looks best. */
  wide?: boolean
  /** Screenshot path (put files in /public, e.g. `${base}work/brew.png`). Without one, a CSS-art thumb is drawn. */
  image?: string
  accent: Accent
}

export const data = {
  meta: {
    title: 'Riya Pal — portfolio',
    description: 'Riya Pal — Python & React developer bridging legacy technology with agentic AI (LangChain, LangGraph, Pydantic AI).',
  },

  nav: {
    logo: 'RP',
    status: 'open to work',
    links: [
      { label: 'work', href: '#work' },
      { label: 'about', href: '#about' },
      { label: 'contact', href: '#contact' },
    ],
  },

  hero: {
    kicker: 'AI Engineer / Software Developer',
    firstName: 'Riya',
    lastName: 'Pal', // gets the accent colour
    rolePrefix: 'a',
    // 3–5, each under 18 chars; start each with a consonant so "a ___" reads right
    roles: ['python developer', 'gen ai engineer', 'react developer', 'problem solver'],
    roleSuffix: 'bridging legacy tech with agentic ai.',
    photo: `${base}hero.webp`, // full-bleed behind the hero; the subject sits on the right
    primaryCta: { label: 'see my work →', href: '#work' },
    secondaryCta: { label: 'say hi', href: '#contact' },
    /** Shown under the buttons; steps on as the visitor plays with the snow. */
    snowHints: {
      build: 'roll the snow, stack two balls for a snowman',
      throw: 'now knock it over with a snowball',
      done: 'nice shot ✦',
    },
  },

  /** Line above the track title in the hero's music card. */
  music: { paused: 'on repeat', playing: 'now playing' },

  // Shown in the nav and the hero. While url is empty, clicking shows the "soon" message.
  // When ready: put the PDF at public/resume.pdf and set url: `${base}resume.pdf`.
  resume: {
    label: 'resume ↗',
    url: `${base}resume.pdf`,
    soon: 'resume dropping soon ✦ check back',
  },

  marquee: {
    skills: ['Python', 'React', 'TypeScript', 'Web Development', 'Agentic AI', 'Multi-Agent AI', 'LangChain', 'LangGraph', 'Pydantic AI'],
    shoutouts: ["let's build smarter automation", 'open to work', 'agents that ship', 'dm me'],
  },

  about: {
    heading: 'a bit about me',
    photo: `${base}profile.png`, // file in /public; empty shows the placeholder art
    photoLabel: 'your photo here',
    bio: 'Bridging Legacy Technology with Agentic AI — Exploring New Possibilities, Unlocking Smarter Automation.',
    bioMore: "I connect the systems companies already run with AI agents that can actually use them — turning scattered docs, code and data into knowledge graphs, and building assistants that answer with real sources. Less rip-and-replace, more making what's there smarter.",
    currently: [
      { label: 'building', value: 'ai agents in python with langgraph & langchain' },
      { label: 'working on', value: 'graphrag over neo4j + qdrant' },
      { label: 'exploring', value: 'mcp servers & multi-agent workflows' },
      { label: 'learning', value: 'agent evals, tracing & guardrails' },
    ],
    toolkit: ['Python', 'React', 'TypeScript', 'Web Development', 'Agentic AI', 'Multi-Agent AI', 'LangChain', 'LangGraph', 'Pydantic AI'],
    timeZone: 'Asia/Kolkata', // IANA name, drives the local-time tile
  },

  work: {
    heading: 'selected work',
    projects: [
      {
        title: 'Multi-Agent Trip Planner',
        year: '2026',
        description: 'Chat in, full trip plan out: travel, hotel, weather-aware days and budget. An 11-node LangGraph graph with parallel agents, a critic loop, MCP tools and an A2A weather agent; 91% on a 45-scenario eval.',
        url: 'https://github.com/Riya6395/Trip-planner-multi-agent',
        wide: true,
        accent: 'sky',
      },
      {
        title: 'Enterprise Knowledge Graph',
        year: '2026',
        description: 'AI knowledge assistant: ingests PDFs, docs & GitHub into a Neo4j graph + Qdrant index, then answers with GraphRAG and cites its sources.',
        url: 'https://github.com/Riya6395/enterprise-knowledge-graph',
        accent: 'sage',
      },
    ] satisfies Project[],
    more: { label: 'explore more ↗', url: 'https://github.com/Riya6395' },
  },

  contact: {
    kicker: 'got an idea?',
    cta: "let's talk",
    email: 'riyapal963993@gmail.com',
    copyLabel: 'copy email',
    copiedMessage: 'copied ✦ talk soon',
    socials: [
      { label: 'linkedin', url: 'https://www.linkedin.com/in/riya-pal-84933a219/' },
      { label: 'github', url: 'https://github.com/Riya6395' },
    ],
  },

  footer: {
    text: `© ${new Date().getFullYear()} riya pal — made with too much chai & zero chill`,
    backToTop: 'back to top ↑',
  },
}
