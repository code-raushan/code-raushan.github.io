import rss from '@astrojs/rss';
import { getPublishedPosts, toSummary } from '../lib/posts';
import { site } from '../data/site';

export async function GET(context) {
  const posts = (await getPublishedPosts()).map(toSummary);
  return rss({
    title: `${site.name}, Writing`,
    description:
      'Essays on production AI systems: multi-agent orchestration, coding agents, self-hosted video infrastructure and backend engineering.',
    site: context.site,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    items: posts.map((post) => ({
      title: post.title,
      pubDate: post.pubDate,
      description: post.description,
      link: `/blog/${post.slug}/`,
      categories: [post.category, ...post.tags],
      author: `${site.email} (${site.name})`,
    })),
    customData: `<language>en-us</language><copyright>© ${new Date().getFullYear()} ${site.name}</copyright>`,
  });
}
