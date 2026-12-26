import type { APIRoute } from 'astro';
import { getPublishedPosts, toSummary, formatDate } from '../lib/posts';
import { site, work, sameAs, knowsAbout } from '../data/site';

// llms.txt: a compact, plain-text map of the site for language models and AI
// search surfaces. It is generated from the same data as the pages.
export const GET: APIRoute = async ({ site: astroSite }) => {
  const base = (astroSite?.href ?? 'https://code-raushan.github.io/').replace(/\/$/, '');
  const posts = (await getPublishedPosts()).map(toSummary);
  const lines: string[] = [];

  lines.push(`# ${site.name}`);
  lines.push('');
  lines.push(`> ${site.description}`);
  lines.push('');
  lines.push('## Identity');
  lines.push('');
  lines.push(`- Name: ${site.name}`);
  lines.push(`- Role: ${site.role}`);
  lines.push(`- Current: ${site.current.title} at ${site.current.company} (${site.current.start} to ${site.current.end})`);
  lines.push(`- Location: ${site.location}`);
  lines.push(`- Email: ${site.email}`);
  lines.push(`- Profiles: ${sameAs.join(', ')}`);
  lines.push(`- Expertise: ${knowsAbout.join(', ')}`);
  lines.push('');
  lines.push('## Pages');
  lines.push('');
  lines.push(`- [Home](${base}/): profile, selected work, experience and links`);
  lines.push(`- [Work](${base}/work/): six case studies from zero to production`);
  lines.push(`- [Writing](${base}/blog/): essays on AI systems and infrastructure`);
  lines.push(`- [Resume](${base}${site.resume}): PDF resume`);
  lines.push('');
  lines.push('## Selected work');
  lines.push('');
  for (const item of work) {
    lines.push(`- [${item.title}](${base}/work/#${item.slug}): ${item.tagline} ${item.summary}`);
  }
  lines.push('');
  lines.push('## Essays');
  lines.push('');
  for (const post of posts) {
    lines.push(
      `- [${post.title}](${base}/blog/${post.slug}/) (${formatDate(post.pubDate, 'long')}): ${post.description}`,
    );
  }
  lines.push('');
  lines.push('## Feeds');
  lines.push('');
  lines.push(`- [RSS](${base}/rss.xml)`);
  lines.push(`- [Sitemap](${base}/sitemap-index.xml)`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
