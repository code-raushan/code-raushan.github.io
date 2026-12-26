// Single source of truth for identity, links and the content on the site.
// Update this file to keep the portfolio, structured data and feeds in sync.

export const site = {
  url: import.meta.env.SITE ?? 'https://code-raushan.github.io',
  name: 'Raushan Kumar',
  shortName: 'Raushan',
  initials: 'RK',
  role: 'Founding Engineer, AI Systems, Backend and Infrastructure',
  tagline:
    'I take products from an empty repository to production and scale: the architecture, the code, the bill and the on-call.',
  description:
    'Raushan Kumar is a founding engineer who builds AI systems, multi-agent platforms and the backend and infrastructure behind them. Portfolio, selected work and engineering writing.',
  location: 'India',
  email: 'raushankumar279878@gmail.com',
  resume: '/Raushan_Kumar_Resume.pdf',
  current: {
    title: 'Founding Engineer',
    company: 'Euron & Euron Systems',
    start: 'Mar 2024',
    end: 'Present',
  },
  socials: {
    github: 'https://github.com/code-raushan',
    githubWork: 'https://github.com/raushansde',
    githubOrg: 'https://github.com/euron-sde-team',
    linkedin: 'https://www.linkedin.com/in/raushan-k/',
    twitter: 'https://twitter.com/raushanksujal',
    x: 'https://x.com/raushanksujal',
  },
};

// Used for rel="me" links and schema.org sameAs. These are the profiles that
// describe the same person, which is what search engines use to connect them.
export const sameAs = [
  site.socials.github,
  site.socials.githubWork,
  site.socials.linkedin,
  site.socials.twitter,
  site.socials.x,
];

export const knowsAbout = [
  'AI agents',
  'Multi-agent orchestration',
  'Retrieval-augmented generation',
  'LLM inference and optimisation',
  'Coding agents',
  'Distributed systems',
  'Backend engineering',
  'Cloud infrastructure',
  'PostgreSQL',
  'TypeScript',
  'Python',
  'Go',
  'AWS',
  'Video streaming',
];

export const nav = [
  { href: '/work/', label: 'Work' },
  { href: '/blog/', label: 'Writing' },
  { href: '/#experience', label: 'Experience' },
  { href: '/#contact', label: 'Contact' },
];

export const stats = [
  { value: '0 to 1', label: 'products shipped, most as sole architect and builder' },
  { value: '~1,600 hrs', label: 'of video moved to a self-hosted pipeline I built' },
  { value: '70+', label: 'open-source repositories published with the team' },
  { value: '30', label: 'domains in one SaaS under an agent control plane' },
];

export const pillars = [
  {
    number: '01',
    title: 'AI systems that finish the job',
    body: 'Multi-agent orchestration, durable long-running tasks, retrieval that cites its sources, coding agents, evals and guardrails. The goal is not a demo turn. It is a result a person can trust.',
  },
  {
    number: '02',
    title: 'Backend and infrastructure that hold up',
    body: 'APIs, Postgres, queues, multi-tenant isolation, metering, Spot capacity and scale to zero. I care about idempotency, failure modes and what the system costs when nobody is using it.',
  },
  {
    number: '03',
    title: 'Ownership from zero to scale',
    body: 'I think in products, not tickets. I own the problem, the design, the infrastructure bill and the on-call, and I ship the first version and the version a hundred teams depend on.',
  },
];

export interface WorkMetric {
  value: string;
  label: string;
}

export interface WorkSection {
  heading: string;
  body: string[];
}

export interface WorkItem {
  slug: string;
  number: string;
  title: string;
  tagline: string;
  role: string;
  period: string;
  summary: string;
  metrics: WorkMetric[];
  stack: string[];
  sections: WorkSection[];
  link?: { label: string; href: string };
  featured?: boolean;
}

export const work: WorkItem[] = [
  {
    slug: 'multi-agent-research',
    number: '01',
    title: 'Multi-agent research and task agent',
    tagline: 'Hand over a goal. Leave. Come back to finished files.',
    role: 'Sole architect and developer, idea to production',
    period: '2026',
    summary:
      'A background agent that takes a goal such as comparing twenty competitors or researching a market, plans it, sends parallel helpers to do the reading, and returns cited documents and spreadsheets. I designed, built, calibrated and launched it alone across API, workers, infrastructure, learner UI and admin console.',
    metrics: [
      { value: '3', label: 'helpers researching in parallel' },
      { value: '8 steps / 5 min', label: 'durable segment size' },
      { value: '0', label: 'idle containers between tasks' },
      { value: '72 hrs', label: 'approval wait holds no compute' },
    ],
    stack: ['Temporal', 'TypeScript', 'PostgreSQL', 'Redis', 'AWS Fargate', 'Playwright', 'S3'],
    featured: true,
    sections: [
      {
        heading: 'The problem',
        body: [
          'Chat answers a question. It does not do a job. A request like "compare the top 20 engineering colleges on fees, placements and cut-offs and give me a spreadsheet" needs dozens of searches, long PDFs, careful notes and a file at the end. It takes five minutes to an hour, and nobody wants to watch a spinner that long.',
          'The promise that shaped everything was simple: hand over a goal, leave, and come back to finished work. If the person can leave, the work must not live in a browser tab, must survive deploys, must stay bounded in time and money, and must be honest about what happened.',
        ],
      },
      {
        heading: 'What I built',
        body: [
          'A durable planner-and-worker system on Temporal. A planner agent decomposes the goal into independent steps and delegates them to helper agents. Each helper runs as its own child workflow with its own retry policy, checkpoint and step budget, so a helper that dies is retried on its own without taking the lead or the others down.',
          'The hard parts were the seams. Agent containers run real browsers on untrusted web pages, so they hold no database or cloud credentials, only a short HMAC token for one task. Every write is fenced by an epoch so a zombie worker that lost its lease cannot overwrite newer work. Side-effect tools are idempotent, approvals are bound to a SHA-256 hash of the exact payload, and an unknown outcome is never retried.',
          'On cost, a frontier model plans and makes decisions while a self-hosted open-weight model does the high-volume research, summaries and writing. Per-task and per-learner spend caps fall back to the self-hosted model instead of failing the task, so paid inference stays a bounded, forecastable line item.',
        ],
      },
      {
        heading: 'Production and scale',
        body: [
          'An orchestrator starts ARM containers from zero on queue depth and stops them when idle. Admission uses Postgres advisory locks and SKIP LOCKED with per-learner fairness and priority aging. Progress streams resume with Last-Event-ID, so a dropped connection does not lose history.',
          'Container sizing, browser context counts and per-learner quotas came from calibration runs on the real GPU and container fleet, not guesses. Chromium, memory retention, segment length and compaction limits were all measured before they were written down.',
        ],
      },
    ],
  },
  {
    slug: 'coding-agent',
    number: '02',
    title: 'Terminal coding agent and harness',
    tagline: 'A coding agent a student can trust on a real repository.',
    role: 'Sole architect and developer, published on PyPI',
    period: '2025 to 2026',
    summary:
      'A terminal coding agent that plans, writes, runs, tests and fixes code on the user\'s machine. I built the Python CLI and harness, the model gateway and the self-hosted serving stack behind it, and I own every release.',
    metrics: [
      { value: 'PyPI', label: 'one-command install on three platforms' },
      { value: '3', label: 'parallel sub-agents for independent work' },
      { value: 'Undo', label: 'rewind restores files and shell edits' },
      { value: 'Included', label: 'free for students inside their learning account' },
    ],
    stack: ['Python', 'vLLM', 'PyTorch', 'Playwright', 'PostgreSQL', 'Redis', 'RTX 3090'],
    featured: true,
    sections: [
      {
        heading: 'The problem',
        body: [
          'Calling a model and writing a file is the easy part. The hard part is a harness someone can trust for sixty steps on their own repository: one that asks before it changes things, can undo a turn, does not loop, does not run out of context, and does not leak a student\'s code or credentials.',
          'Students needed a coding agent that worked on Windows, macOS and Linux, installed with one command, and ran on models their institution could afford to serve.',
        ],
      },
      {
        heading: 'What I built',
        body: [
          'The harness: plan mode, three permission modes, parallel sub-agents (read-only researchers or builders that each own their files), rewind that restores files changed by edits and by shell commands, live steering while a task runs, skills, custom commands, lifecycle hooks, resumable sessions, headless mode for CI and bring-your-own-model for any OpenAI-compatible provider.',
          'Project memory and reuse-first building. On first run the agent maps the codebase and keeps a journal and learned rules that seed every new session. Build requests search permissively licensed GitHub projects first, reuse what fits with licence notices, and report the tokens saved.',
          'Long-task reliability tuned on production telemetry. I measured where slow responses and unfinished tasks actually came from, then redesigned how the agent manages its working memory, moving to an append-only policy with one compaction at a measured ceiling. The writing post goes through the lessons.',
        ],
      },
      {
        heading: 'Production and scale',
        body: [
          'Served by an INT4 Mixture-of-Experts model on vLLM across self-hosted RTX 3090 GPUs, behind a gateway that handles per-user concurrency, quotas, prefix caching and failover. Daily and weekly token allowances, telemetry and release settings are controlled server-side, and the CLI reads them at startup.',
          'Safety was designed in from day zero: untrusted repositories cannot loosen permissions or ship hooks without explicit trust, a security scan runs on the first session and rescans every changed file, secrets never reach grep, and even bypass mode still asks before destructive commands.',
        ],
      },
    ],
    link: { label: 'See the harness notes', href: '/blog/coding-agent-harness/' },
  },
  {
    slug: 'video-pipeline',
    number: '03',
    title: 'Self-hosted video transcoding and delivery',
    tagline: 'A per-minute streaming vendor replaced by Spot, FFmpeg and Postgres.',
    role: 'Sole architect and developer',
    period: '2026',
    summary:
      'An audit found that 78 percent of the streaming vendor account was orphaned content still being paid for. I replaced it with a pipeline built from scratch: direct uploads to object storage, FFmpeg ABR ladders on Spot, encrypted HLS, and Postgres as the only queue.',
    metrics: [
      { value: '78%', label: 'of vendor spend was orphaned content' },
      { value: '~1,600 hrs', label: 'catalogue moved to the new pipeline' },
      { value: '$0', label: 'idle compute cost' },
      { value: '3 rungs', label: 'per orientation, single decode' },
    ],
    stack: ['TypeScript', 'FFmpeg', 'Shaka Packager', 'PostgreSQL', 'AWS EC2 Spot', 'Lambda', 'Cloudflare R2'],
    featured: true,
    link: { label: 'Read the full write-up', href: '/blog/video-transcoding-pipeline/' },
    sections: [
      {
        heading: 'The problem',
        body: [
          'Streaming video by the minute is convenient until the catalogue grows. An audit of the vendor account found 8,797 videos, of which only 1,964 were referenced by the platform. 4,551 were abandoned uploads and 2,280 were fully encoded, playable and referenced by nothing, still generating a bill every month.',
          'The platform needed roughly 1,600 hours of content delivered reliably, encrypted, with resumable playback, without a per-minute vendor and without paying for idle servers.',
        ],
      },
      {
        heading: 'What I built',
        body: [
          'A three-part system: an API for presigned uploads, video state, playback tokens and key delivery; a worker on EC2 Spot (Graviton) that decodes once and encodes every ladder rung in one FFmpeg process, packages AES-128 HLS, uploads to Cloudflare R2 and terminates itself; and an orchestrator Lambda on a one-minute cron that reaps stale jobs and scales workers up from the queue.',
          'Postgres is the only queue. Claims use FOR UPDATE SKIP LOCKED, heartbeats carry stage and progress, a reaper returns dead jobs or fails them after three attempts, and every mutation is guarded by (locked_by, status) so a worker that lost its claim can never clobber the next owner.',
          'Playback uses per-video AES-128 keys wrapped by KMS. The encrypted segments live in a public bucket, which is safe because the ciphertext is worthless without the key, and the key is released only against a short-lived token minted after the platform verifies enrollment. The segments use the cbcs scheme, so a future move to hardware DRM is a packager flag, not a re-encode.',
        ],
      },
      {
        heading: 'Production and scale',
        body: [
          'Captions and downloadable MP4s were decoupled into a second queue so a lecture becomes watchable as soon as the HLS tree is uploaded. Its own smaller Spot pool drains those jobs, and a cancelled lecture aborts in-flight work through the heartbeat guard.',
          'A single decode with aligned four-second keyframes keeps ABR switching clean. The ladder skips rungs that would upscale, caps bitrates to the source with a quality floor, and handles near-static screen recordings without producing one-frame segments that break playback engines.',
        ],
      },
    ],
  },
  {
    slug: 'saas-platform',
    number: '04',
    title: 'Multi-tenant EdTech SaaS',
    tagline: 'One platform, three tiers, any academy.',
    role: 'Founding engineer, architecture to live customer tenants',
    period: '2024 to present',
    summary:
      'The SaaS other institutions run their academies on: a core admin for plans, billing and tenants, a tenant admin for staff and content, white-labelled learner storefronts and a React Native app on customer-owned domains. Built from scratch around plans as configuration, not code forks.',
    metrics: [
      { value: '3 tiers', label: 'one codebase, operator to learner' },
      { value: '34', label: 'currencies across 4 payment gateways' },
      { value: '100%', label: 'features gated by entitlements' },
      { value: 'Live', label: 'customer academies running on it' },
    ],
    stack: ['TypeScript', 'Express', 'Kysely', 'PostgreSQL', 'React Native', 'Cloudflare', 'AWS'],
    featured: false,
    sections: [
      {
        heading: 'The problem',
        body: [
          'Academies do not want a generic LMS. They want their own branded school, their own pricing, their own bundles and their own live cohorts, without a code fork for every customer. The platform had to sell itself to institutions, configure itself per tenant, and keep isolation honest at every layer.',
        ],
      },
      {
        heading: 'What I built',
        body: [
          'Plans as configuration. Published plan versions are immutable and snapshotted into per-tenant entitlements on subscription, with usage counted per tenant or per user over daily, monthly or lifetime windows through CAS-atomic counters and an immutable usage ledger. Every feature ships gated and sellable rather than forked per client.',
          'A complete learning stack: self-paced and live courses with sections, video lectures and resume-where-you-left-off progress; quizzes with a shared question library; assignments with any-file submissions; live classes with attendance; adaptive multi-stage test series with rank prediction; an in-browser code judge; ebooks with a reader; bundles, webinars, short-form video and template-driven certificates.',
          'Creator commerce and payments that never lose a sale. Visual editors with swappable templates for landing pages, a creator Product Hub for calls, workshops, digital products and paid videos, carts, coupons, per-currency price books, and dual fulfilment (webhook worker plus verify fallback, idempotent at every layer) so a captured payment always grants access.',
        ],
      },
      {
        heading: 'Production and scale',
        body: [
          'White-label storefronts and the mobile app run on customer-owned domains with automated Cloudflare-for-SaaS certificates. Tenant and affiliate wallets handle commissions, reversals, withdrawals and invoices. The platform is built on Express, Kysely and Postgres with a clean split between core admin, tenant admin and learner servers.',
          'I also owned the cost side: the video pipeline in the previous case study was built to replace the per-minute vendor underneath this platform, and cut out the 78 percent of spend that was paying for orphaned content.',
        ],
      },
    ],
  },
  {
    slug: 'agent-os',
    number: '05',
    title: 'Agent OS: a natural-language control plane for a SaaS',
    tagline: 'Run a thirty-domain product in plain language, with a typed plan behind every click.',
    role: 'Sole architect and developer',
    period: '2026',
    summary:
      'A LangGraph runtime that lets tenant admins operate an entire SaaS in natural language. An orchestrator emits a typed plan, a deterministic router maps every step to a domain subgraph, and no invented tool name can ever run.',
    metrics: [
      { value: '~475', label: 'permission-checked operations' },
      { value: '30', label: 'product domains' },
      { value: '91', label: 'capabilities classified by blast radius' },
      { value: 'Every release', label: 'gated by CI safety evals' },
    ],
    stack: ['LangGraph', 'Python', 'TypeScript', 'RBAC', 'PostgreSQL', 'JWT'],
    featured: false,
    sections: [
      {
        heading: 'The problem',
        body: [
          'A multi-tenant academy has hundreds of settings, courses, enrollments, coupons, roles and reports. Tenant admins know the outcome they want, not which of thirty admin screens produces it. Letting a model call arbitrary functions on production data is not acceptable unless every action is permission-checked, explainable and reversible.',
        ],
      },
      {
        heading: 'What I built',
        body: [
          'A runtime where the model proposes, and deterministic code decides. The orchestrator emits a typed plan; a router maps each step to a known domain subgraph; independent steps fan out in parallel under step, tool-call and loop caps. Tenant identity is bound into tools from a signed JWT and checked on every operation.',
          'Guardrails sized to the risk. All capabilities are classified by blast radius, the red path requires human approval, every run leaves an audit trail and supports per-run undo. CI evals run tenant-isolation, prompt-injection and jailbreak probes and grounded-answer scoring before a release can ship.',
        ],
      },
      {
        heading: 'Production and scale',
        body: [
          'The control plane sits on top of the same permission model the admin UI uses, so an agent can never do something the signed-in admin could not do themselves. That single rule keeps the security review short and gives the product a recoverable answer to every action.',
        ],
      },
    ],
  },
  {
    slug: 'ai-platform',
    number: '06',
    title: 'AI gateway, chat and RAG platform',
    tagline: 'The model layer underneath everything: routing, metering, retrieval and voice.',
    role: 'Sole architect and developer across gateway, RAG and assistant surfaces',
    period: '2024 to 2026',
    summary:
      'One interface over 50+ priced models with token wallets and atomic metering, tenant-private RAG in Qdrant, a chat assistant that moved from keyword routing to model-decided tools, and realtime voice agents.',
    metrics: [
      { value: '50+', label: 'priced models across text, image, audio' },
      { value: '~140', label: 'keyword gates replaced by one model call' },
      { value: '32k', label: 'self-hosted window fitted for third-party agents' },
      { value: 'Atomic', label: 'per-user token wallets and metering' },
    ],
    stack: ['TypeScript', 'Redis', 'Qdrant', 'OpenAI', 'Anthropic', 'Gemini', 'WebRTC'],
    featured: false,
    sections: [
      {
        heading: 'The problem',
        body: [
          'A product that uses many models needs one place for credentials, pricing, fallbacks, quotas and usage. Without that, every feature invents its own retry logic, its own spend leak and its own idea of what a user is allowed to do.',
        ],
      },
      {
        heading: 'What I built',
        body: [
          'An AI gateway with one interface over 50+ priced models (text, embeddings, image, TTS, STT), capability routing, deterministic fallback and SSE over Redis pub/sub across clustered workers. It shipped as a public model API with per-user token wallets and atomic metering, so usage and invoicing share one ledger.',
          'RAG over tenant-private content: a chunking and embedding pipeline into Qdrant with tenant-scoped filters for citation-backed answers. After evals showed tool-calling retrieval grounded better, I moved retrieval to a tool the model calls.',
          'A chat assistant that replaced about 140 keyword gates with a single model call that reads the whole conversation and chooses tools, validated by replaying real conversations as an eval set before a staged rollout. Context fitting keeps third-party agents on task inside a 32k self-hosted window by pinning the user turn, dropping tool traffic first and compacting tool schemas.',
        ],
      },
      {
        heading: 'Production and scale',
        body: [
          'Also shipped on the same foundation: a realtime voice interview agent using OpenAI Realtime over WebRTC, and an agentic WhatsApp sales assistant. Every surface shares the gateway\'s quotas, traces and fallbacks, which is what made launching the next one fast.',
        ],
      },
    ],
  },
];

export const featuredWork = work.filter((item) => item.featured);

export const experience = [
  {
    role: 'Founding Engineer',
    company: 'Euron & Euron Systems',
    href: 'https://euron.one',
    href2: 'https://euronsystems.com',
    start: 'Mar 2024',
    end: 'Present',
    summary:
      'Sole builder and architect for the AI products and platform behind an AI-native learning ecosystem. I pushed the boundaries of the education experience by building the place where tech students can try the whole craft before they graduate: real courses and code judges, a research agent that does the work, a coding agent in their terminal, and the infrastructure that makes it affordable.',
    bullets: [
      'Built and shipped the multi-agent research workspace, the coding agent and harness, and the self-hosted model serving, gateway, metering and RAG layers beneath them.',
      'Built the multi-tenant EdTech SaaS from scratch, from plans and entitlements to payments, creator commerce, white-label storefronts and a React Native learner app.',
      'Replaced a per-minute video vendor with a self-hosted transcoding and delivery pipeline on Spot, holding idle cost at zero.',
      'Owned the full path for each product: problem framing, architecture, build, production rollout, cost, observability and on-call.',
    ],
    tags: ['AI Systems', 'Multi-tenant SaaS', 'Infrastructure', '0 to 1'],
  },
  {
    role: 'Software Engineer (SDE-1)',
    company: 'iNeuron.ai (Physics Wallah)',
    start: 'Jan 2023',
    end: 'Feb 2024',
    summary:
      'Built learner-facing systems for a large online education platform.',
    bullets: [
      'Built the learner support system end to end with GPT-3-class models classifying tickets and drafting first responses for human review, the first production LLM pipeline on the team.',
      'Designed and shipped the student community feed: schema, ranking, threaded discussion, moderation tooling and front end.',
    ],
    tags: ['LLM Applications', 'Backend', 'Community'],
  },
];

export const education = {
  school: 'Amrita Vishwa Vidyapeetham',
  degree: 'Bachelor\'s Degree, Computer Science (Online)',
  years: '2021 to 2024',
};

export const openSource = {
  org: {
    name: 'euron-sde-team',
    href: 'https://github.com/euron-sde-team',
    blurb:
      'Most of the company products and building blocks are open source under permissively licensed repositories, several with self-hosted and local modes and Terraform for AWS.',
    repos: [
      {
        name: 'euron-video-system',
        href: 'https://github.com/euron-sde-team/euron-video-system',
        lang: 'TypeScript',
        description: 'Self-hosted video transcoding and encrypted HLS delivery on EC2 Spot, with an API-first control plane.',
      },
      {
        name: 'euron-open-multi-tenant-lms',
        href: 'https://github.com/euron-sde-team/euron-open-multi-tenant-lms',
        lang: 'TypeScript',
        description: 'Three-tier multi-tenant LMS: operator console, tenant admin and themed learner storefront.',
      },
      {
        name: 'euron-open-ai-api-gateway',
        href: 'https://github.com/euron-sde-team/euron-open-ai-api-gateway',
        lang: 'TypeScript',
        description: 'One API key for OpenAI, Anthropic, Gemini and compatible providers, with wallets, failover and an admin console.',
      },
      {
        name: 'euron-open-agent-os',
        href: 'https://github.com/euron-sde-team/euron-open-agent-os',
        lang: 'Python',
        description: 'Self-hosted runtime for AI agents with hard budgets, approvals and crash-safe runs.',
      },
      {
        name: 'euron-open-agent-debugger',
        href: 'https://github.com/euron-sde-team/euron-open-agent-debugger',
        lang: 'TypeScript',
        description: 'Trace every agent run, inspect LLM and tool calls, follow delegation, classify failures and replay a run.',
      },
      {
        name: 'euron-open-codejudge',
        href: 'https://github.com/euron-sde-team/euron-open-codejudge',
        lang: 'Python',
        description: 'Coding assessments with an unprivileged nsjail sandbox, hidden tests and ICPC and IOI contests.',
      },
      {
        name: 'euron-open-ai-chat',
        href: 'https://github.com/euron-sde-team/euron-open-ai-chat',
        lang: 'TypeScript',
        description: 'Self-hosted assistant: any model, web search with citations, files, vision, voice and memory.',
      },
      {
        name: 'euron-mcp-hub',
        href: 'https://github.com/euron-sde-team/euron-mcp-hub',
        lang: 'Python',
        description: 'Registry and gateway for Model Context Protocol servers with per-client permissions and audit logs.',
      },
    ],
  },
  personal: {
    name: 'code-raushan',
    href: 'https://github.com/code-raushan',
    blurb:
      'Systems experiments, concurrency and Rust, Go services, local-first AI tools and visual explanations.',
    repos: [
      {
        name: 'video-transcoding-service',
        href: 'https://github.com/code-raushan/video-transcoding-service',
        lang: 'Go',
        description: 'Go service that segments raw video with FFmpeg, stores parts in S3 and runs on ECS with Kafka events.',
      },
      {
        name: 'redis-rs',
        href: 'https://github.com/code-raushan/redis-rs',
        lang: 'Rust',
        description: 'A Redis server implementation in Rust, built to learn networking and event loops from the inside.',
      },
      {
        name: 'local-video-content-generation-system',
        href: 'https://github.com/code-raushan/local-video-content-generation-system',
        lang: 'Python',
        description: 'Local-first Reels studio for Apple Silicon: research, script, voice, stills, edit and human approval gates.',
      },
      {
        name: 'concurrency-in-rust',
        href: 'https://github.com/code-raushan/concurrency-in-rust',
        lang: 'Rust',
        description: 'Spin locks, ticket and CLH locks, bounded queues and a Treiber stack, implemented from first principles.',
      },
      {
        name: 'ai-apprenticeship-tracker',
        href: 'https://github.com/code-raushan/ai-apprenticeship-tracker',
        lang: 'JavaScript',
        description: 'A 24-week AI engineering apprenticeship tracker that uses a GitHub repository as its database.',
      },
    ],
  },
};

export const skillGroups = [
  {
    label: 'AI systems and LLMOps',
    items: [
      'Multi-agent orchestration',
      'Temporal',
      'LangGraph',
      'Tool calling',
      'RAG and hybrid retrieval',
      'Qdrant',
      'Context engineering',
      'Prompt caching',
      'Evals and LLM-as-judge',
      'Guardrails',
      'vLLM',
      'INT4 inference',
    ],
  },
  {
    label: 'Backend and data',
    items: [
      'Python',
      'TypeScript',
      'Go',
      'SQL',
      'Node.js',
      'FastAPI',
      'PostgreSQL',
      'Redis',
      'Kysely',
      'Prisma',
      'BullMQ',
      'Event-driven systems',
    ],
  },
  {
    label: 'Cloud and infrastructure',
    items: [
      'AWS EC2 Spot and Graviton',
      'ECS and Fargate',
      'Lambda',
      'S3',
      'RDS',
      'Cloudflare',
      'R2',
      'Docker',
      'GitHub Actions',
      'CI/CD',
    ],
  },
  {
    label: 'Frontend and media',
    items: [
      'React',
      'Next.js',
      'React Native',
      'Tailwind CSS',
      'FFmpeg',
      'Shaka Packager',
      'HLS and DASH',
      'CMAF',
    ],
  },
];
