/** The first link on a page, shown when it has the keyboard's focus: past the header, to the page's `<main id="main">`. */
export function SkipLink() {
  return (
    <a
      href={'#main'}
      className={
        'sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-2 focus:ring-ring'
      }
    >
      Skip to content
    </a>
  );
}
