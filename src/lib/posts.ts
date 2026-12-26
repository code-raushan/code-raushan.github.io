import { getCollection, type CollectionEntry } from 'astro:content';

export type PostEntry = CollectionEntry<'blog'>;

export interface PostSummary {
  slug: string;
  title: string;
  description: string;
  pubDate: Date;
  updatedDate?: Date;
  category: string;
  tags: string[];
  readingTime: number;
}

export async function getPublishedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}

/** Rough reading time: prose at ~215 wpm, code at half weight. */
export function readingTimeOf(body: string | undefined): number {
  if (!body) return 1;
  const codeBlocks = body.match(/```[\s\S]*?```/g) ?? [];
  const codeWords = codeBlocks.join(' ').split(/\s+/).filter(Boolean).length;
  const prose = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`\-[\]()|]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round((prose + codeWords * 0.45) / 215));
}

export function toSummary(post: PostEntry): PostSummary {
  return {
    slug: post.id,
    title: post.data.title,
    description: post.data.description,
    pubDate: post.data.pubDate,
    updatedDate: post.data.updatedDate,
    category: post.data.category,
    tags: post.data.tags,
    readingTime: readingTimeOf(post.body),
  };
}

export function formatDate(date: Date, style: 'short' | 'long' = 'short'): string {
  const options: Intl.DateTimeFormatOptions =
    style === 'long'
      ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }
      : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}
