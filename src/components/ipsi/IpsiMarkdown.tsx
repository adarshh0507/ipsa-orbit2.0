'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Copy } from 'lucide-react';

// A small, safe renderer for IPSI's answers. It understands exactly what IPSI is told to write:
// **bold**, *italic*, `code`, fenced code blocks, "-" and numbered lists, and [links](/student/...).
// It builds React elements (never raw HTML), and only app-internal or https links are clickable.

const INLINE = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`|\[[^\]\n]+?\]\([^)\s]+?\)|\*[^*\s][^*\n]*?\*)/g;

function Inline({ text }: { text: string }) {
  const parts = text.split(INLINE).filter((p) => p !== '');
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={i} className="font-semibold text-ink">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <code key={i} className="rounded-md bg-page px-1.5 py-0.5 font-mono text-[0.85em] text-accent">
              {part.slice(1, -1)}
            </code>
          );
        }
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
        if (link) {
          const [, label, href] = link;
          const cls = 'font-semibold text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent';
          if (href.startsWith('/') && !href.startsWith('//')) {
            return (
              <Link key={i} href={href} className={cls}>
                {label}
              </Link>
            );
          }
          if (href.startsWith('https://')) {
            return (
              <a key={i} href={href} target="_blank" rel="noopener noreferrer" className={cls}>
                {label}
              </a>
            );
          }
          return <React.Fragment key={i}>{label}</React.Fragment>;
        }
        if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
          return <em key={i}>{part.slice(1, -1)}</em>;
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </>
  );
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard can be blocked; nothing else to do */
    }
  };
  return (
    <div className="my-2 overflow-hidden rounded-xl border border-line bg-page">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 normal-case tracking-normal hover:text-ink"
          aria-label="Copy code"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="ipsi-scroll overflow-x-auto p-3 font-mono text-[12.5px] leading-relaxed text-ink-soft">
        <code>{code}</code>
      </pre>
    </div>
  );
}

type Block =
  | { kind: 'p'; lines: string[] }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[]; start: number }
  | { kind: 'code'; lang: string; code: string };

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    const fence = /^\s*```\s*([\w+#-]*)\s*$/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) body.push(lines[i++]);
      i++; // closing fence (or the end while the answer is still arriving)
      blocks.push({ kind: 'code', lang: fence[1], code: body.join('\n') });
      continue;
    }

    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*•]\s+/, ''));
      blocks.push({ kind: 'ul', items });
      continue;
    }

    const num = /^\s*(\d+)[.)]\s+/.exec(line);
    if (num) {
      const items: string[] = [];
      const start = Number(num[1]);
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      blocks.push({ kind: 'ol', items, start });
      continue;
    }

    if (line.trim() === '') {
      i++;
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^\s*```/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      para.push(lines[i++]);
    }
    blocks.push({ kind: 'p', lines: para });
  }
  return blocks;
}

const Caret = () => <span aria-hidden="true" className="ipsi-caret" />;

export const IpsiMarkdown: React.FC<{ text: string; caret?: boolean }> = ({ text, caret = false }) => {
  const blocks = parseBlocks(text);
  const lastIndex = blocks.length - 1;
  return (
    <div className="space-y-2 break-words text-[14.5px] leading-relaxed text-ink-soft">
      {blocks.map((b, i) => {
        if (b.kind === 'code') return <CodeBlock key={i} code={b.code} lang={b.lang} />;
        if (b.kind === 'ul') {
          return (
            <ul key={i} className="space-y-1 pl-1">
              {b.items.map((item, j) => (
                <li key={j} className="flex gap-2">
                  <span aria-hidden="true" className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="min-w-0">
                    <Inline text={item} />
                    {caret && i === lastIndex && j === b.items.length - 1 && <Caret />}
                  </span>
                </li>
              ))}
            </ul>
          );
        }
        if (b.kind === 'ol') {
          return (
            <ol key={i} start={b.start} className="space-y-1 pl-1">
              {b.items.map((item, j) => (
                <li key={j} className="flex gap-2">
                  <span aria-hidden="true" className="w-5 shrink-0 text-right font-semibold text-accent">
                    {b.start + j}.
                  </span>
                  <span className="min-w-0">
                    <Inline text={item} />
                    {caret && i === lastIndex && j === b.items.length - 1 && <Caret />}
                  </span>
                </li>
              ))}
            </ol>
          );
        }
        return (
          <p key={i}>
            {b.lines.map((l, j) => (
              <React.Fragment key={j}>
                {j > 0 && <br />}
                <Inline text={l} />
                {caret && i === lastIndex && j === b.lines.length - 1 && <Caret />}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
