# Raushan Kumar, Portfolio and Writing

Personal portfolio and engineering blog for **Raushan Kumar**, built with
[Astro](https://astro.build). Static output, self-hosted fonts, light and dark
themes that follow the system by default, full structured data and feeds.

- Live site: https://code-raushan.github.io/
- Writing: https://code-raushan.github.io/blog/
- RSS: https://code-raushan.github.io/rss.xml

## Why `code-raushan.github.io` and not `raushan.github.io`

GitHub Pages user sites live at `<github-username>.github.io`. The personal
account is `code-raushan`, so the site is served at
`https://code-raushan.github.io/`. `raushan.github.io` belongs to a different
GitHub account and cannot be pointed at this repository.

When you buy a custom domain later (for example `raushan.dev`), the switch is
two small changes:

1. Add the domain in the repository under **Settings, Pages, Custom domain**
   (and create the DNS records GitHub asks for).
2. Set a repository variable `SITE_URL` to `https://your-domain` under
   **Settings, Secrets and variables, Actions, Variables**. The deploy workflow
   passes it into the build, and canonical URLs, Open Graph, JSON-LD, the
   sitemap, `robots.txt`, RSS and `llms.txt` all move to the new origin.

`astro.config.mjs` defaults to `https://code-raushan.github.io` when `SITE_URL`
is not set, so local builds need no configuration.

## Writing a new post

Every post is one Markdown file in `src/content/blog/`. The file name is the
URL slug, so `src/content/blog/my-new-post.md` becomes
`/blog/my-new-post/`.

````md
---
title: "A clear, specific title"
description: "One or two sentences used for the blog card, search results, social cards and RSS."
pubDate: 2026-12-20
category: "AI Systems"
tags: ["Agents", "PostgreSQL"]
featured: true
---

Opening paragraphs.

## First section

Body text. Inline code like `FOR UPDATE SKIP LOCKED` works, and so do tables,
lists and links.

```sql
SELECT 1;
```

> [!INSIGHT] This renders as a highlighted callout. Other types: NOTE, LESSON,
> WARNING, TIP.
````

The schema lives in `src/content.config.ts`. `draft: true` keeps a post out of
the build. Reading time is computed from the body (prose at about 215 words per
minute, code at half weight). Posts are ordered newest first.

### Diagrams inside a post

Architecture diagrams are plain inline SVG so they follow the light and dark
themes through CSS variables and need no client-side JavaScript. Use this
skeleton:

```html
<figure class="diagram">
  <div class="diagram-canvas">
    <svg viewBox="0 0 1000 600" role="img" aria-label="Describe the diagram for screen readers.">
      <title>Diagram title</title>
      <rect x="20" y="20" width="200" height="80" rx="12" class="dg-box" />
      <text x="36" y="52" class="dg-title">Box title</text>
      <text x="36" y="72" class="dg-sub">Supporting line</text>
    </svg>
  </div>
  <figcaption><b>Figure 1.</b> What the reader should take away.</figcaption>
</figure>
```

**Important:** leave no blank lines inside the `<figure>` block. Markdown ends
an HTML block at a blank line, and the lines after it get parsed as an indented
code block. The published diagram would look broken.

Shared SVG helper classes are in `src/styles/global.css` under "Figures and
diagrams": `dg-box`, `dg-box-soft`, `dg-box-accent`, `dg-box-warm`, `dg-lane`,
`dg-line`, `dg-line-accent`, `dg-dash`, `dg-title`, `dg-title-sm`, `dg-sub`,
`dg-mono`, `dg-mono-accent`, `dg-arrow`, `dg-dot`, `dg-dot-warm`.

### House style

- No em dashes in posts. Commas, colons and parentheses read better.
- Round measured numbers in essays (write "about 80 percent", not "77.8
  percent"). Keep configuration constants exact where they define the system.
- Posts are written to stand alone. Do not name employers or internal products.
- The three published posts are already in `src/content/blog/`.

## Changing the rest of the site

- **Identity, links, experience, case studies, skills, open source:** all in
  `src/data/site.ts`. That file feeds the pages, the structured data and
  `llms.txt`.
- **Colors, type, spacing:** design tokens are at the top of
  `src/styles/global.css` (`:root` for light, `html[data-theme='dark']` for
  dark).
- **Home page:** `src/pages/index.astro`.
- **Case studies:** `src/pages/work.astro`.
- **Blog index and post layout:** `src/pages/blog/index.astro` and
  `src/pages/blog/[slug].astro`.
- **Head, meta tags, JSON-LD, theme and client scripts:** `src/layouts/BaseLayout.astro`.

## Commands

```bash
npm install          # install dependencies (Node 22 or newer; CI uses Node 24)
npm run dev          # local dev server at http://localhost:4321
npm run build        # static production build into dist/
npm run preview      # preview the production build
```

## Social cards (Open Graph images)

The 1200x630 PNG cards in `public/og/` are committed to the repository. To
regenerate them after changing a headline or adding a post:

```bash
pip install playwright          # once, if Playwright is not installed
python3 scripts/og/render.py    # or: npm run og
```

The script uses a local Chrome or Chromium (`CHROME_PATH` overrides the
location) and the fonts already in `node_modules`. Edit the card copy in
`scripts/og/render.py`. The reading times on the three essay cards are written
by hand there, so update them if the essays change.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: install, build,
upload the `dist/` artifact and deploy it to GitHub Pages. The repository's
Pages source is set to **GitHub Actions** (Settings, Pages, Build and
deployment, Source: GitHub Actions).

Manual deploy from a workstation:

```bash
npm run build
# then push to main, or run the workflow from the Actions tab
```

## SEO, identity and discoverability

The site ships with:

- **Entity graph:** `Person` JSON-LD with `sameAs` links to both GitHub
  profiles (`code-raushan` and `raushansde`), LinkedIn, X, `jobTitle`,
  `worksFor`, `alumniOf` and `knowsAbout`, plus `WebSite` on every page.
- **Page schema:** `ProfilePage` on the home page, `CollectionPage` and
  `ItemList` on Work, `Blog` on Writing, `BlogPosting` and `BreadcrumbList` on
  every post.
- **Crawl and discovery:** canonical URLs, `robots.txt` with the sitemap,
  `sitemap-index.xml`, RSS at `/rss.xml`, `llms.txt` and per-page Open Graph and
  Twitter cards with generated images.
- **Identity links:** `<link rel="me">` in the head to the same profiles, and
  visible links on the home page and footer.
- **Performance:** static HTML, no client framework, self-hosted variable fonts
  with `font-display: swap`, optimized avatar, minimal inline JavaScript.

### One-time steps outside the repository

1. **Google Search Console:** add a URL prefix property for
   `https://code-raushan.github.io/` (not a Domain property, which would need
   DNS access to `github.io`). Choose HTML tag verification and copy only the
   `content` value. In the repository, go to **Settings, Secrets and variables,
   Actions, Variables** and add it as `GOOGLE_SITE_VERIFICATION`. Add
   `BING_SITE_VERIFICATION` the same way from Bing Webmaster Tools. Push any
   commit or re-run the Deploy workflow; the verification meta tags will be
   emitted on every page. Then submit
   `https://code-raushan.github.io/sitemap-index.xml` and use URL Inspection to
   request indexing for the home page, Work, Writing and each essay.
2. **Bing Webmaster Tools:** add the site directly or import from Search
   Console. Bing also powers some AI search surfaces.
3. **Profile links:** the repository already links the portfolio to both
   GitHub profiles and sets `rel="me"`. Keep the public website field on both
   GitHub accounts and the LinkedIn contact info pointing at the same domain
   so search engines can connect the entities.
4. **LinkedIn:** add the portfolio under Contact info, Website. Share the first
   essay from the LinkedIn profile.
5. **GitHub profile README:** the `code-raushan/code-raushan` repository links
   to the portfolio, Writing and these essays, which gives the site a strong
   crawlable link from the profile.
6. **Freshness:** publish essays on a steady cadence and resubmit the sitemap
   in Search Console after adding a new one.

## Repository layout

```
astro.config.mjs          site URL, sitemap, Markdown + Shiki + callouts
src/
  content.config.ts       blog collection schema
  content/blog/           essays in Markdown (the only files needed for a new post)
  data/site.ts            identity, work, experience, open source, skills
  lib/                    post helpers, remark callout plugin
  layouts/BaseLayout.astro  head, SEO, JSON-LD, theme + client scripts
  components/             header, footer, icons, post cards, motifs
  pages/                  home, work, blog index, post route, 404, rss, robots, llms.txt
  styles/global.css       design tokens, components, prose, responsive, print
public/
  og/                     1200x630 social cards
  Raushan_Kumar_Resume.pdf
  favicon, icons, manifest, avatar.jpg
scripts/og/render.py      regenerates the social cards
.github/workflows/deploy.yml
```
