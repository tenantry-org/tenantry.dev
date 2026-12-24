import type { Metadata } from 'next';
import Link from 'next/link';
import { SimpleHeader } from '@/components/shared/simple-header';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found | Tenantry' };

export default function NotFound() {
  return (
    <div className={'flex min-h-screen flex-col bg-surface'}>
      <SimpleHeader />
      <main id={'main'} className={'flex flex-1 flex-col items-center justify-center gap-6 px-4 py-20 text-center'}>
        <h1 className={'text-2xl font-bold tracking-tight'}>Page not found</h1>
        <p className={'text-muted-foreground'}>There is no page at this address.</p>
        <div className={'flex flex-wrap justify-center gap-3'}>
          <Button asChild={true}>
            <Link href={'/docs'}>Documentation</Link>
          </Button>
          <Button asChild={true} variant={'outline'}>
            <Link href={'/'}>Home page</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
