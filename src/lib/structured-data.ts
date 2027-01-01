import type { Post } from '@/lib/blog';
import { absoluteUrl } from '@/lib/blog';
import { docsVersionOf, slugsWithinVersion } from '@/lib/docs-versions';

/** A blog post as schema.org describes one. */
export function blogPosting(post: Pick<Post, 'title' | 'description' | 'date' | 'updated' | 'author' | 'url'>) {
  return {
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    author: { '@type': 'Person', name: post.author },
    publisher: {
      '@type': 'Organization',
      name: 'Tenantry',
      url: absoluteUrl('/'),
      logo: absoluteUrl('/apple-icon.png'),
    },
    image: absoluteUrl('/opengraph-image'),
    mainEntityOfPage: absoluteUrl(post.url),
  };
}

const PRODUCTS: Record<string, string> = { core: 'Tenantry Core', pro: 'Tenantry Pro' };

/** Where a docs page is, as schema.org breadcrumbs: Docs, its product, the API reference, the page. */
export function docsBreadcrumbs(page: { slugs: string[]; title: string; url: string }) {
  const { base } = docsVersionOf(page.slugs);
  const [product, ...rest] = slugsWithinVersion(page.slugs);
  const trail = [{ name: 'Docs', path: base }];
  if (product in PRODUCTS) trail.push({ name: PRODUCTS[product], path: `${base}/${product}` });
  if (rest[0] === 'api') trail.push({ name: 'API reference', path: `${base}/${product}/api` });
  if (trail.at(-1)!.path !== page.url) trail.push({ name: page.title, path: page.url });

  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: absoluteUrl(path),
    })),
  };
}
