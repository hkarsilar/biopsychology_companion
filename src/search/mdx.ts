/** Turns the source of a lesson into plain text for the search box. */

/** Parts of a lesson whose title is worth finding */
const TITLED = new Set(['Hook', 'Notice', 'FinePrint', 'UnderTheHood', 'TryIt', 'Yourself']);

/** Where a tag ends: a > inside quotes or braces does not count. */
function endOfTag(s: string, from: number): number {
  let quote = '';
  let deep = 0;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === '`' || (c === "'" && deep > 0)) quote = c;
    else if (c === '{') deep++;
    else if (c === '}') deep--;
    else if (c === '>' && deep === 0) return i;
  }
  throw new Error(`A tag never ends: ${s.slice(from, from + 60)}`);
}

export interface Faq {
  q: string;
  a: string;
}
export interface Section {
  /** Empty for the text before the first heading */
  title: string;
  text: string;
}

const attribute = (tag: string, name: string): string | undefined => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

/** Takes the tags out. The questions and answers at the end of a lesson are kept apart. */
function withoutTags(mdx: string): { text: string; faqs: Faq[] } {
  const faqs: Faq[] = [];
  let out = '';
  let open: { q: string; from: number } | null = null;
  for (let i = 0; i < mdx.length; ) {
    const c = mdx[i];
    if (c === '{') {
      // {/* a remark */}, {' '} and other code
      let deep = 0;
      let j = i;
      for (; j < mdx.length; j++) {
        if (mdx[j] === '{') deep++;
        else if (mdx[j] === '}' && --deep === 0) break;
      }
      out += ' ';
      i = j + 1;
    } else if (c === '<' && /[A-Za-z/]/.test(mdx[i + 1] ?? '')) {
      const end = endOfTag(mdx, i);
      const tag = mdx.slice(i, end + 1);
      const name = tag.match(/^<\/?([A-Za-z][\w.-]*)/)?.[1] ?? '';
      i = end + 1;
      if (name === 'Faq' && !tag.startsWith('</')) open = { q: attribute(tag, 'q') ?? '', from: out.length };
      else if (name === 'Faq' && open) {
        faqs.push({ q: open.q, a: tidy(out.slice(open.from)) });
        out = out.slice(0, open.from);
        open = null;
      } else if (TITLED.has(name) && !tag.startsWith('</')) {
        const t = attribute(tag, 'title')?.replace(/^\d+\. /, '');
        if (t) out += `${t}${/[.!?…]$/.test(t) ? '' : '.'}\n`;
      } else if (/^(p|li|div|td|tr|br|section|ul|ol|details|summary)$/.test(name)) out += ' ';
    } else {
      out += c;
      i++;
    }
  }
  return { text: out, faqs };
}

/** Takes the signs of Markdown out */
export function tidy(text: string): string {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*\|[\s:|-]+\|\s*$/gm, ' ')
    // The cells of a table, one line for each row
    .replace(/^\s*\|(.+)\|\s*$/gm, (_, row: string) => `${row.split('|').map((c) => c.trim()).filter(Boolean).join(' · ')}.`)
    .replace(/^#{1,6} (.*)$/gm, (_, t: string) => (/[.!?…]$/.test(t) ? t : `${t}.`))
    .replace(/^\s*(?:[-*+]|\d+\.) /gm, '')
    .replace(/^> ?/gm, '')
    .replace(/(\*\*|__|`)/g, '')
    .replace(/(^|[\s("“‘/])[*_]([^*_]+)[*_]/g, '$1$2')
    .replace(/\\([*_<>{}|])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:!?])(?=\s|$)/g, '$1')
    .trim();
}

export function read(mdx: string): { sections: Section[]; faqs: Faq[] } {
  const { text, faqs } = withoutTags(mdx.replace(/^import .*$/gm, ''));
  const bits = text.split(/^## (.+)$/m);
  const sections: Section[] = [];
  for (let i = 0; i < bits.length; i += 2) sections.push({ title: i ? tidy(bits[i - 1]) : '', text: tidy(bits[i]) });
  return { sections, faqs };
}

/** The place of a question on its page */
export const faqId = (q: string): string =>
  `q-${q
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
    .replace(/-$/, '')}`;
