import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy } from 'lucide-react';
import { SourceDetailsCard } from '@/features/chat/components/SourceDetailsCard';
import { formatSourceTitle } from '@/features/chat/components/sourceFormatters';

function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(url, 'https://example.invalid');
    return (
      parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function CitationPillButton({ oneBasedIndex, citations = [], onCitationClick }) {
  const citationIdx = oneBasedIndex - 1;
  const hasCitation = citationIdx >= 0 && citationIdx < citations.length;
  const citation = hasCitation ? citations[citationIdx] : null;

  const buttonRef = useRef(null);
  const closeTimerRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [cardIndex, setCardIndex] = useState(citationIdx);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  useEffect(() => {
    setCardIndex(citationIdx);
  }, [citationIdx]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openHoverCard = () => {
    if (!hasCitation || !buttonRef.current) return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    const rect = buttonRef.current.getBoundingClientRect();
    const cardWidth = 320;
    const clampedLeft = Math.max(
      12,
      Math.min(rect.left + rect.width / 2 - cardWidth / 2, window.innerWidth - cardWidth - 12)
    );
    const openBelow = rect.top < 230;
    setCoords({
      top: openBelow ? rect.bottom + 6 : rect.top - 6,
      left: clampedLeft,
      openBelow,
    });
    setCardIndex(citationIdx);
    setHovered(true);
  };

  const scheduleClose = () => {
    closeTimerRef.current = setTimeout(() => setHovered(false), 140);
  };

  const cancelClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  };

  const shortTitle = citation ? formatSourceTitle(citation, citationIdx) : '';

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={!hasCitation}
        onMouseEnter={openHoverCard}
        onMouseLeave={scheduleClose}
        onFocus={openHoverCard}
        onBlur={scheduleClose}
        onClick={() => hasCitation && onCitationClick?.(citationIdx, citation)}
        title={
          citation ? `${shortTitle} (Chunk ${citation.chunk_index})` : `Source ${oneBasedIndex}`
        }
        aria-label={`Citation ${oneBasedIndex}${shortTitle ? `: ${shortTitle}` : ''}`}
        className="mx-0.5 inline-flex h-[18px] min-w-[1.15rem] items-center justify-center rounded-md border border-[var(--theme-primary-05)]/35 bg-[var(--theme-primary-01)] px-1 text-[10px] font-bold text-[var(--theme-primary-05)] transition-all hover:scale-105 hover:border-[var(--theme-primary-05)] hover:bg-[var(--theme-primary-05)] hover:text-white disabled:cursor-default disabled:opacity-50 dark:text-[var(--theme-primary-04)] dark:hover:text-white"
      >
        {oneBasedIndex}
      </button>

      {hovered &&
        citation &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: coords.openBelow ? 'none' : 'translateY(-100%)',
              zIndex: 60,
            }}
          >
            <SourceDetailsCard
              citations={citations}
              currentIndex={cardIndex}
              onPrev={() => setCardIndex((prev) => Math.max(0, prev - 1))}
              onNext={() => setCardIndex((prev) => Math.min(citations.length - 1, prev + 1))}
              onInspectDocument={(cit, idx) => {
                setHovered(false);
                onCitationClick?.(idx, cit);
              }}
            />
          </div>,
          document.body
        )}
    </>
  );
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-zinc-800 bg-[#0d1117] text-zinc-100 shadow-sm dark:border-white/10">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-[#161b22] px-3 py-1.5 text-[11px] text-zinc-300">
        <span className="font-mono font-semibold tracking-wide text-[var(--theme-primary-04)] uppercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-300">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const INLINE_TOKEN_RE =
  /(\[Source\s+\d+(?:,\s*\d+)*\]|`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|(?<!\*)\*[^*\n]+\*(?!\*)|\[[^\]]+\]\([^)]+\))/g;

function renderInline(text, { citations = [], onCitationClick, keyPrefix = 'in' }) {
  if (!text) return null;
  const parts = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      parts.push(text.slice(lastIndex, idx));
    }
    const token = match[0];

    if (token.startsWith('[Source ')) {
      const nums = token.match(/\d+/g) || [];
      parts.push(
        <span key={`${keyPrefix}-cit-${idx}`} className="inline-flex items-center">
          {nums.map((rawNum) => (
            <CitationPillButton
              key={`${keyPrefix}-cit-${idx}-${rawNum}`}
              oneBasedIndex={Number(rawNum)}
              citations={citations}
              onCitationClick={onCitationClick}
            />
          ))}
        </span>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-code-${idx}`}
          className="rounded-md bg-[var(--background-tint-02)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-[var(--text-05)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[') && token.includes('](')) {
      const splitAt = token.indexOf('](');
      const label = token.slice(1, splitAt);
      const href = token.slice(splitAt + 2, -1).trim();
      if (isSafeHttpUrl(href)) {
        parts.push(
          <a
            key={`${keyPrefix}-a-${idx}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--theme-primary-05)] underline decoration-[var(--theme-primary-04)]/50 underline-offset-2 hover:text-[var(--theme-primary-04)]"
          >
            {label}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else {
      parts.push(token);
    }

    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function isTableDivider(line) {
  return /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function parseBlocks(content) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', text: quoteLines.join(' ') });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length) {
        const curTrim = lines[i].trim();
        if (/^[-*+]\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^[-*+]\s+/, ''));
          i += 1;
        } else if (!curTrim && i + 1 < lines.length && /^[-*+]\s+/.test(lines[i + 1].trim())) {
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    const olStartMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (olStartMatch) {
      const start = Number(olStartMatch[1]) || 1;
      const items = [];
      while (i < lines.length) {
        const rawLine = lines[i];
        const curTrim = rawLine.trim();
        const olMatch = curTrim.match(/^(\d+)\.\s+(.+)$/);
        if (olMatch) {
          items.push({
            number: Number(olMatch[1]) || items.length + start,
            text: olMatch[2],
            subItems: [],
          });
          i += 1;
          continue;
        }
        // Absorb indented sub-bullets directly underneath the current numbered item
        if (/^(?:\s{2,}|\t)[-*+]\s+/.test(rawLine) && items.length > 0) {
          items[items.length - 1].subItems.push(curTrim.replace(/^[-*+]\s+/, ''));
          i += 1;
          continue;
        }
        // Allow a single blank line inside a numbered list if the next line continues the list
        if (
          !curTrim &&
          i + 1 < lines.length &&
          (/^\d+\.\s+/.test(lines[i + 1].trim()) || /^(?:\s{2,}|\t)[-*+]\s+/.test(lines[i + 1]))
        ) {
          i += 1;
          continue;
        }
        break;
      }
      blocks.push({ type: 'ol', start, items });
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim()) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

export function MarkdownRenderer({ content, citations = [], onCitationClick }) {
  if (!content) return null;
  const blocks = parseBlocks(content);

  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocks.map((block, idx) => {
        const inlineProps = { citations, onCitationClick, keyPrefix: `b-${idx}` };

        if (block.type === 'code') {
          return <CodeBlock key={`b-${idx}`} language={block.language} code={block.code} />;
        }

        if (block.type === 'hr') {
          return <hr key={`b-${idx}`} className="my-2 border-[var(--border-01)]" />;
        }

        if (block.type === 'heading') {
          const headingSizes = {
            1: 'text-base font-bold',
            2: 'text-[15px] font-bold',
            3: 'text-sm font-bold',
            4: 'text-xs font-bold uppercase tracking-wide',
          };
          return (
            <h4
              key={`b-${idx}`}
              className={`mt-2 text-[var(--text-05)] ${headingSizes[block.level] || headingSizes[3]}`}
            >
              {renderInline(block.text, inlineProps)}
            </h4>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={`b-${idx}`}
              className="border-l-2 border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] py-1.5 pr-3 pl-3 text-xs italic text-[var(--text-04)]"
            >
              {renderInline(block.text, inlineProps)}
            </blockquote>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={`b-${idx}`} className="list-disc space-y-1 pl-5">
              {block.items.map((item, itemIdx) => (
                <li key={`b-${idx}-li-${itemIdx}`}>
                  {renderInline(item, { ...inlineProps, keyPrefix: `b-${idx}-li-${itemIdx}` })}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol
              key={`b-${idx}`}
              start={block.start || 1}
              className="list-decimal space-y-1.5 pl-5"
            >
              {block.items.map((item, itemIdx) => {
                const text = typeof item === 'string' ? item : item.text;
                const value = typeof item === 'object' && item.number ? item.number : undefined;
                const subItems = typeof item === 'object' ? item.subItems || [] : [];
                return (
                  <li key={`b-${idx}-ol-${itemIdx}`} value={value}>
                    <div>
                      {renderInline(text, { ...inlineProps, keyPrefix: `b-${idx}-ol-${itemIdx}` })}
                    </div>
                    {subItems.length > 0 && (
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {subItems.map((sub, subIdx) => (
                          <li key={`b-${idx}-ol-${itemIdx}-sub-${subIdx}`}>
                            {renderInline(sub, {
                              ...inlineProps,
                              keyPrefix: `b-${idx}-ol-${itemIdx}-sub-${subIdx}`,
                            })}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={`b-${idx}`}
              className="my-2 overflow-x-auto rounded-xl border border-[var(--border-01)]"
            >
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="bg-[var(--background-tint-02)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
                  <tr>
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={`th-${hIdx}`}
                        className="border-b border-[var(--border-01)] px-3 py-2 font-semibold"
                      >
                        {renderInline(header, { ...inlineProps, keyPrefix: `b-${idx}-th-${hIdx}` })}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-01)]">
                  {block.rows.map((row, rIdx) => (
                    <tr key={`tr-${rIdx}`} className="hover:bg-[var(--background-tint-01)]">
                      {row.map((cell, cIdx) => (
                        <td key={`td-${rIdx}-${cIdx}`} className="px-3 py-2 text-[var(--text-04)]">
                          {renderInline(cell, {
                            ...inlineProps,
                            keyPrefix: `b-${idx}-td-${rIdx}-${cIdx}`,
                          })}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p key={`b-${idx}`} className="break-words">
            {renderInline(block.text, inlineProps)}
          </p>
        );
      })}
    </div>
  );
}
