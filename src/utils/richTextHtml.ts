import type { BuJoEntry } from '../types/journal';

const ALLOWED_TAGS = new Set([
  'h2',
  'p',
  'div',
  'br',
  'b',
  'strong',
  'i',
  'em',
  'u',
  'ul',
  'ol',
  'li',
]);

const DROP_WITH_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'link',
  'meta',
  'noscript',
  'template',
  'head',
  'title',
  'textarea',
  'form',
  'input',
  'button',
  'select',
]);

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeSanitizedNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtmlText(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as HTMLElement;
  let tag = el.tagName.toLowerCase();

  if (DROP_WITH_CONTENT_TAGS.has(tag)) {
    return '';
  }

  // Normalize heading levels (h1-h6) to h2 so formatting stays clean and predictable
  if (/^h[1-6]$/.test(tag)) {
    tag = 'h2';
  }

  if (tag === 'br') {
    return '<br />';
  }

  const childrenHtml = Array.from(el.childNodes)
    .map((child) => serializeSanitizedNode(child))
    .join('');

  if (!ALLOWED_TAGS.has(tag)) {
    // Preserve inline formatting inferred from browser execCommand <span style="...">
    if (tag === 'span' || tag === 'font') {
      const style = (el.getAttribute('style') || '').toLowerCase();
      let wrapped = childrenHtml;
      if (/font-weight\s*:\s*(bold|[6-9]00)/.test(style)) {
        wrapped = `<strong>${wrapped}</strong>`;
      }
      if (/font-style\s*:\s*italic/.test(style)) {
        wrapped = `<em>${wrapped}</em>`;
      }
      if (/text-decoration[^;]*underline/.test(style)) {
        wrapped = `<u>${wrapped}</u>`;
      }
      return wrapped;
    }
    return childrenHtml;
  }

  // Normalize b -> strong, i -> em for clean semantic output
  const normalizedTag = tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag;

  // Strip ALL attributes so no event handlers, styles, or unsafe URLs survive
  return `<${normalizedTag}>${childrenHtml}</${normalizedTag}>`;
}

/**
 * Strictly sanitizes user-authored rich text HTML using an inert DOMParser
 * and a minimal formatting allowlist (h2, p, div, br, strong, em, u, ul, ol, li)
 * with zero attributes permitted.
 */
export function sanitizeRichTextHtml(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) return '';

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return escapeHtmlText(rawHtml);
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const serialized = Array.from(doc.body.childNodes)
      .map((child) => serializeSanitizedNode(child))
      .join('')
      .trim();

    // If the resulting sanitized HTML has no visible text at all, return empty
    const plainCheck = stripHtmlToPlainText(serialized).trim();
    if (!plainCheck) return '';

    return serialized;
  } catch {
    return escapeHtmlText(rawHtml.replace(/<[^>]*>/g, ''));
  }
}

/**
 * Converts plain multi-line text into clean sanitized paragraph HTML
 * when promoting a quick note into the full-screen article editor.
 */
export function plainTextToRichHtml(text: string): string {
  const trimmed = (text || '').trim();
  if (!trimmed) return '';
  return trimmed
    .split(/\r?\n/)
    .map((line) => {
      const clean = line.trim();
      return clean ? `<p>${escapeHtmlText(clean)}</p>` : '<p><br /></p>';
    })
    .join('');
}

function collectPlainText(node: Node, out: string[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    out.push(node.textContent || '');
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (DROP_WITH_CONTENT_TAGS.has(tag)) return;

  if (tag === 'br') {
    out.push('\n');
    return;
  }

  if (tag === 'li') {
    if (out.length > 0 && !out[out.length - 1].endsWith('\n')) {
      out.push('\n');
    }
    out.push('• ');
    Array.from(el.childNodes).forEach((child) => collectPlainText(child, out));
    out.push('\n');
    return;
  }

  const isBlock =
    tag === 'p' ||
    tag === 'div' ||
    tag === 'ul' ||
    tag === 'ol' ||
    /^h[1-6]$/.test(tag);

  if (isBlock && out.length > 0 && !out[out.length - 1].endsWith('\n')) {
    out.push('\n');
  }

  Array.from(el.childNodes).forEach((child) => collectPlainText(child, out));

  if (isBlock && out.length > 0 && !out[out.length - 1].endsWith('\n')) {
    out.push('\n');
  }
}

/**
 * Strips all HTML tags into readable multi-line plain text (preserving bullets and line breaks)
 * for card previews, search indexing, and diary canvas export.
 */
export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  if (!/[<>]/.test(html)) {
    return html.trim();
  }

  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const chunks: string[] = [];
      Array.from(doc.body.childNodes).forEach((child) => collectPlainText(child, chunks));
      return chunks
        .join('')
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    } catch {
      // Fallback below
    }
  }

  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|ul|ol)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function isRichArticleEntry(
  entry?: Pick<BuJoEntry, 'type' | 'contentHtml' | 'title'> | null
): boolean {
  if (!entry) return false;
  return (
    entry.type === 'article' ||
    Boolean(entry.contentHtml && entry.contentHtml.trim().length > 0)
  );
}

/**
 * Extracts a clean display title and stripped preview body for list/diary cards.
 */
export function getArticleDisplaySummary(
  entry: Pick<BuJoEntry, 'type' | 'title' | 'content' | 'contentHtml'>
): {
  isArticle: boolean;
  title: string;
  previewText: string;
  plainFullText: string;
} {
  const isArticle = isRichArticleEntry(entry);
  const explicitTitle = (entry.title || '').trim();
  const plainBody = entry.contentHtml
    ? stripHtmlToPlainText(entry.contentHtml)
    : stripHtmlToPlainText(entry.content || '');

  if (!isArticle) {
    return {
      isArticle: false,
      title: '',
      previewText: plainBody,
      plainFullText: plainBody,
    };
  }

  if (explicitTitle) {
    // Avoid duplicating title if legacy content starts with the same title
    let cleanedPreview = plainBody;
    if (!entry.contentHtml && cleanedPreview.startsWith(explicitTitle)) {
      cleanedPreview = cleanedPreview.slice(explicitTitle.length).trim();
    }
    return {
      isArticle: true,
      title: explicitTitle,
      previewText: cleanedPreview,
      plainFullText: cleanedPreview ? `${explicitTitle}\n${cleanedPreview}` : explicitTitle,
    };
  }

  const lines = plainBody
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const fallbackTitle = lines[0] || '';
  const fallbackPreview = lines.slice(1).join('\n');

  return {
    isArticle: true,
    title: fallbackTitle,
    previewText: fallbackPreview,
    plainFullText: plainBody,
  };
}
