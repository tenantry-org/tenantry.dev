/** Structured data for search engines, as schema.org JSON. The data is the site's own: nothing a reader supplies. */
export function JsonLd({ data }: Readonly<{ data: Record<string, unknown> }>) {
  return (
    <script
      type={'application/ld+json'}
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replaceAll('<', '\\u003c'),
      }}
    />
  );
}
