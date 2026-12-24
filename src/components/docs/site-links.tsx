import Link from 'next/link';

const LINKS = [
  { href: '/pro', label: 'Pro' },
  { href: '/pro#pricing', label: 'Pricing' },
  { href: '/compare', label: 'Compare' },
  { href: '/blog', label: 'Blog' },
];

/** The site's other pages, under the docs' sidebar, where they stay in sight as its list scrolls. */
export function SiteLinks() {
  return (
    <nav aria-label={'Site'} className={'flex justify-between px-2 pt-2 text-sm text-muted-foreground'}>
      {LINKS.map(({ href, label }) => (
        <Link key={href} href={href} className={'hover:text-foreground'}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
