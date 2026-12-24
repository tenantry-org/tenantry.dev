import type { MetadataRoute } from 'next';
import { absoluteUrl, publishedPosts } from '@/lib/blog';
import { source } from '@/lib/source';

// The public pages: the home page, the Pro page, the comparison, the blog, the latest docs (an older version's pages name the latest as canonical)
// and the legal pages. Account, checkout and dashboard pages are not for search engines.
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/', '/pro', '/compare', '/blog', '/legal/terms', '/legal/privacy', '/legal/refunds', '/legal/eula'];
  const docs = source
    .getPages()
    .filter((page) => !/^\/docs\/v\d/.test(page.url))
    .map((page) => ({ url: absoluteUrl(page.url), lastModified: page.data.lastModified }));

  return [
    ...pages.map((path) => ({ url: absoluteUrl(path) })),
    ...publishedPosts().map((post) => ({ url: absoluteUrl(post.url), lastModified: post.updated ?? post.date })),
    ...docs,
  ];
}
