import React from 'react';

// http(s):// links and bare www. links. Trailing punctuation is not part of the URL.
const URL_RE = /((?:https?:\/\/|www\.)[^\s<>"'`]+)/gi;
const TRAILING = /[.,;:!?)\]}'"”’]+$/;

const toHref = (raw: string): string | null => {
  const href = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(href);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
};

/**
 * Turns plain text into React nodes where every valid URL is a real <a>.
 * Text is rendered by React (escaped), so this cannot inject HTML.
 * Because links are derived from the stored text at render time they survive refreshes.
 */
export const linkify = (text: string): React.ReactNode[] => {
  if (!text) return [];
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(URL_RE.source, 'gi');
  let key = 0;
  while ((m = re.exec(text)) !== null) {
    let raw = m[0];
    const trail = raw.match(TRAILING);
    let tail = '';
    if (trail) { tail = trail[0]; raw = raw.slice(0, raw.length - tail.length); }
    const href = toHref(raw);
    if (m.index > last) out.push(text.slice(last, m.index));
    if (href) {
      out.push(
        <a key={`l${key++}`} href={href} target="_blank" rel="noopener noreferrer"
          className="text-blue-600 underline underline-offset-2 hover:text-blue-800 break-all">
          {raw}
        </a>
      );
    } else out.push(raw);
    if (tail) out.push(tail);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

export const Linkified: React.FC<{ text: string; className?: string }> = ({ text, className }) => (
  <p className={`whitespace-pre-wrap break-words ${className || ''}`}>{linkify(text)}</p>
);
