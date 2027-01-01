import { cn } from '@/lib/utils';
import { CopyButton } from '@/components/dashboard/pro/copy-button';

interface CodeBlockProps {
  value: string;
  /** What the text is, for a screen reader: the block takes focus, so that the keyboard can scroll it. */
  name: string;
  className?: string;
}

/** A block of text that scrolls when it does not fit. */
export function CodeBlock({ value, name, className }: Readonly<CodeBlockProps>) {
  return (
    <code
      tabIndex={0}
      role={'region'}
      aria-label={name}
      className={cn(
        'block max-h-48 overflow-auto rounded-md border border-border bg-code p-3 font-mono text-xs whitespace-pre',
        className,
      )}
    >
      {value}
    </code>
  );
}

/** A block of text to paste, with a button that copies it if it has a label. */
export function Snippet({ value, name, label }: Readonly<{ value: string; name: string; label?: string }>) {
  return (
    <div className={'flex flex-col gap-2'}>
      <CodeBlock value={value} name={name} />
      {label && <CopyButton value={value} label={label} />}
    </div>
  );
}
