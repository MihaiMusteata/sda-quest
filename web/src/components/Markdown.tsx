// Renders restricted Markdown (**bold**, `code`, paragraphs) as React elements.
import { parseBlocks, parseInline, type Inline } from '@sda/content';
import { Fragment } from 'react';

const render = (parts: Inline[]) =>
  parts.map((p, i) =>
    p.t === 'b' ? (
      <b key={i}>{p.v}</b>
    ) : p.t === 'code' ? (
      <code key={i}>{p.v}</code>
    ) : (
      <Fragment key={i}>{p.v}</Fragment>
    ),
  );

export function Md({ text }: { text: string }) {
  return <>{render(parseInline(text))}</>;
}

export function MdBlocks({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {parseBlocks(text).map((b, i) => (
        <p key={i} className={className}>
          {render(b)}
        </p>
      ))}
    </>
  );
}
