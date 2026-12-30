import type { BuJoEntry } from '../types/journal';

export type ArticleTextColorId =
  | 'default'
  | 'rose'
  | 'terracotta'
  | 'forest'
  | 'blue'
  | 'purple';

export type ArticleHighlightColorId =
  | 'none'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'pink';

export interface ArticleTextColorOption {
  id: ArticleTextColorId;
  labelTh: string;
  labelEn: string;
  hex: string; // Light mode text color ('' = default)
  darkHex: string; // Dark mode text color ('' = default)
  swatchHex: string;
  readerClass: string;
}

export interface ArticleHighlightColorOption {
  id: ArticleHighlightColorId;
  labelTh: string;
  labelEn: string;
  hex: string; // Light mode pastel highlight ('' = none)
  darkHex: string; // Dark mode soft highlight ('' = none)
  swatchHex: string;
  readerClass: string;
}

export const ARTICLE_TEXT_COLORS: ArticleTextColorOption[] = [
  {
    id: 'default',
    labelTh: 'ค่าเริ่มต้น',
    labelEn: 'Default',
    hex: '',
    darkHex: '',
    swatchHex: '#1A2620',
    readerClass: '',
  },
  {
    id: 'rose',
    labelTh: 'แดงตุ่น',
    labelEn: 'Muted Rose',
    hex: '#B44354',
    darkHex: '#F08C9B',
    swatchHex: '#B44354',
    readerClass: 'text-[#B44354] dark:text-[#F08C9B]',
  },
  {
    id: 'terracotta',
    labelTh: 'ส้มอิฐ',
    labelEn: 'Terracotta',
    hex: '#C2632A',
    darkHex: '#F2A679',
    swatchHex: '#C2632A',
    readerClass: 'text-[#C2632A] dark:text-[#F2A679]',
  },
  {
    id: 'forest',
    labelTh: 'เขียวป่า',
    labelEn: 'Forest Green',
    hex: '#2F6B4F',
    darkHex: '#7AC49D',
    swatchHex: '#2F6B4F',
    readerClass: 'text-[#2F6B4F] dark:text-[#7AC49D]',
  },
  {
    id: 'blue',
    labelTh: 'น้ำเงิน',
    labelEn: 'Ocean Blue',
    hex: '#2C5FA8',
    darkHex: '#86B8F5',
    swatchHex: '#2C5FA8',
    readerClass: 'text-[#2C5FA8] dark:text-[#86B8F5]',
  },
  {
    id: 'purple',
    labelTh: 'ม่วง',
    labelEn: 'Plum Purple',
    hex: '#6E499E',
    darkHex: '#C8A6F5',
    swatchHex: '#6E499E',
    readerClass: 'text-[#6E499E] dark:text-[#C8A6F5]',
  },
];

export const ARTICLE_HIGHLIGHT_COLORS: ArticleHighlightColorOption[] = [
  {
    id: 'none',
    labelTh: 'ไม่ใส่สี',
    labelEn: 'No Highlight',
    hex: '',
    darkHex: '',
    swatchHex: 'transparent',
    readerClass: '',
  },
  {
    id: 'yellow',
    labelTh: 'เหลือง',
    labelEn: 'Pastel Yellow',
    hex: '#FEF08A',
    darkHex: '#524518',
    swatchHex: '#FEF08A',
    readerClass: 'bg-[#FEF08A]/85 dark:bg-[#524518]/90 px-0.5 rounded-[4px]',
  },
  {
    id: 'green',
    labelTh: 'เขียว',
    labelEn: 'Pastel Green',
    hex: '#BBF7D0',
    darkHex: '#1C4532',
    swatchHex: '#BBF7D0',
    readerClass: 'bg-[#BBF7D0]/85 dark:bg-[#1C4532]/90 px-0.5 rounded-[4px]',
  },
  {
    id: 'blue',
    labelTh: 'ฟ้า',
    labelEn: 'Pastel Blue',
    hex: '#BAE6FD',
    darkHex: '#183D54',
    swatchHex: '#BAE6FD',
    readerClass: 'bg-[#BAE6FD]/85 dark:bg-[#183D54]/90 px-0.5 rounded-[4px]',
  },
  {
    id: 'pink',
    labelTh: 'ชมพู',
    labelEn: 'Pastel Pink',
    hex: '#FBCFE8',
    darkHex: '#52233C',
    swatchHex: '#FBCFE8',
    readerClass: 'bg-[#FBCFE8]/85 dark:bg-[#52233C]/90 px-0.5 rounded-[4px]',
  },
];

const TEXT_COLOR_ID_SET = new Set<string>(ARTICLE_TEXT_COLORS.map((c) => c.id));
const HIGHLIGHT_COLOR_ID_SET = new Set<string>(ARTICLE_HIGHLIGHT_COLORS.map((c) => c.id));

function normalizeCssColorToHex(raw: string | null | undefined): string {
  const s = (raw || '').trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'inherit' || s === 'initial' || s === 'none') {
    return '';
  }
  if (/^#[0-9a-f]{6}$/.test(s)) {
    return s;
  }
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  const rgbMatch = s.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9.]+))?\s*\)$/
  );
  if (rgbMatch) {
    if (rgbMatch[4] !== undefined && Number(rgbMatch[4]) === 0) return '';
    const r = Math.min(255, Math.max(0, Number(rgbMatch[1])));
    const g = Math.min(255, Math.max(0, Number(rgbMatch[2])));
    const b = Math.min(255, Math.max(0, Number(rgbMatch[3])));
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  return '';
}

export function matchArticleTextColorId(
  raw: string | null | undefined
): ArticleTextColorId | null {
  const trimmed = (raw || '').trim().toLowerCase();
  if (!trimmed) return null;
  if (TEXT_COLOR_ID_SET.has(trimmed)) {
    return trimmed === 'default' ? null : (trimmed as ArticleTextColorId);
  }
  const hex = normalizeCssColorToHex(trimmed);
  if (!hex) return null;
  // Treat default body ink colors as reset (no custom color)
  if (hex === '#1a2620' || hex === '#edf2ee' || hex === '#000000' || hex === '#ffffff') {
    return null;
  }
  const found = ARTICLE_TEXT_COLORS.find(
    (c) =>
      c.id !== 'default' &&
      (c.hex.toLowerCase() === hex || c.darkHex.toLowerCase() === hex)
  );
  return found ? found.id : null;
}

export function matchArticleHighlightColorId(
  raw: string | null | undefined
): ArticleHighlightColorId | null {
  const trimmed = (raw || '').trim().toLowerCase();
  if (!trimmed) return null;
  if (HIGHLIGHT_COLOR_ID_SET.has(trimmed)) {
    return trimmed === 'none' ? null : (trimmed as ArticleHighlightColorId);
  }
  const hex = normalizeCssColorToHex(trimmed);
  if (!hex) return null;
  const found = ARTICLE_HIGHLIGHT_COLORS.find(
    (c) =>
      c.id !== 'none' &&
      (c.hex.toLowerCase() === hex || c.darkHex.toLowerCase() === hex)
  );
  return found ? found.id : null;
}

function extractCssProperty(styleText: string, propName: string): string {
  const declarations = styleText.split(';');
  for (const decl of declarations) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const key = decl.slice(0, idx).trim().toLowerCase();
    if (key === propName) {
      return decl.slice(idx + 1).trim();
    }
  }
  return '';
}

export const MAX_ARTICLE_INLINE_IMAGES = 4;
const MAX_INLINE_IMAGE_DATA_URL_LENGTH = 2_500_000;
const SAFE_RASTER_DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Validates and normalizes an inline article image source.
 * Strictly allows raster base64 data URIs (jpeg/png/webp/gif) only — blocks svg, scripts, and external URLs.
 */
export function normalizeSafeInlineImageSrc(raw: string | null | undefined): string {
  if (!raw) return '';
  const compact = raw.trim().replace(/\s+/g, '');
  if (!compact || compact.length > MAX_INLINE_IMAGE_DATA_URL_LENGTH) return '';
  if (!SAFE_RASTER_DATA_URL_RE.test(compact)) return '';
  return compact;
}

export function isSafeInlineImageDataUrl(raw: string | null | undefined): boolean {
  return normalizeSafeInlineImageSrc(raw).length > 0;
}

export function countInlineImagesInHtml(html: string | null | undefined): number {
  if (!html) return 0;
  const matches = html.match(/<img\b/gi);
  return matches ? matches.length : 0;
}

export function hasRichHtmlContent(html: string | null | undefined): boolean {
  if (!html) return false;
  return stripHtmlToPlainText(html).trim().length > 0 || countInlineImagesInHtml(html) > 0;
}

/**
 * Extracts validated raster base64 data-URI images embedded as <img src="..."> inside rich HTML.
 */
export function extractInlineImagesFromHtml(html: string | null | undefined): string[] {
  if (!html || !/<img\b/i.test(html)) return [];
  const results: string[] = [];
  const seen = new Set<string>();

  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      doc.body.querySelectorAll('img').forEach((img) => {
        const safeSrc = normalizeSafeInlineImageSrc(img.getAttribute('src'));
        if (safeSrc && !seen.has(safeSrc)) {
          seen.add(safeSrc);
          results.push(safeSrc);
        }
      });
      return results;
    } catch {
      // Fallback below
    }
  }

  const imgSrcRe = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = imgSrcRe.exec(html)) !== null) {
    const safeSrc = normalizeSafeInlineImageSrc(match[1]);
    if (safeSrc && !seen.has(safeSrc)) {
      seen.add(safeSrc);
      results.push(safeSrc);
    }
  }
  return results;
}

/**
 * Returns deduplicated preview image sources combining both entry.images attachments
 * and inline <img src="..."> embedded inside entry.contentHtml (or entry.content).
 */
export function getEntryPreviewImages(
  entry?: Pick<BuJoEntry, 'images' | 'contentHtml' | 'content'> | null
): string[] {
  if (!entry) return [];
  const seen = new Set<string>();
  const combined: string[] = [];

  for (const src of entry.images || []) {
    const trimmed = (src || '').trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      combined.push(trimmed);
    }
  }

  const htmlSource =
    entry.contentHtml || (/<img\b/i.test(entry.content || '') ? entry.content : '');
  for (const inlineSrc of extractInlineImagesFromHtml(htmlSource)) {
    if (!seen.has(inlineSrc)) {
      seen.add(inlineSrc);
      combined.push(inlineSrc);
    }
  }

  return combined;
}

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

  if (tag === 'img') {
    const safeSrc = normalizeSafeInlineImageSrc(el.getAttribute('src'));
    if (!safeSrc) return '';
    return `<img src="${safeSrc}" data-inline-img="1" />`;
  }

  const childrenHtml = Array.from(el.childNodes)
    .map((child) => serializeSanitizedNode(child))
    .join('');

  if (!ALLOWED_TAGS.has(tag)) {
    // Preserve inline formatting & allowlisted palette colors from execCommand (<span style>, <font color>, <mark>)
    if (tag === 'span' || tag === 'font' || tag === 'mark') {
      const style = el.getAttribute('style') || '';
      const styleLower = style.toLowerCase();
      let wrapped = childrenHtml;

      if (/font-weight\s*:\s*(bold|[6-9]00)/.test(styleLower)) {
        wrapped = `<strong>${wrapped}</strong>`;
      }
      if (/font-style\s*:\s*italic/.test(styleLower)) {
        wrapped = `<em>${wrapped}</em>`;
      }
      if (/text-decoration[^;]*underline/.test(styleLower)) {
        wrapped = `<u>${wrapped}</u>`;
      }

      const matchedTc =
        matchArticleTextColorId(el.getAttribute('data-tc')) ||
        matchArticleTextColorId(el.getAttribute('color')) ||
        matchArticleTextColorId(extractCssProperty(style, 'color'));

      const matchedBg =
        matchArticleHighlightColorId(el.getAttribute('data-bg')) ||
        matchArticleHighlightColorId(extractCssProperty(style, 'background-color')) ||
        matchArticleHighlightColorId(extractCssProperty(style, 'background'));

      if (matchedTc || matchedBg) {
        const attrs: string[] = [];
        if (matchedTc) attrs.push(`data-tc="${matchedTc}"`);
        if (matchedBg) attrs.push(`data-bg="${matchedBg}"`);
        return `<span ${attrs.join(' ')}>${wrapped}</span>`;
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
 * and a minimal formatting allowlist (h2, p, div, br, strong, em, u, ul, ol, li,
 * plus span with closed palette data-tc / data-bg tokens only). Zero inline style or event attributes survive.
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

    // If the resulting sanitized HTML has neither visible text nor inline images, return empty
    const plainCheck = stripHtmlToPlainText(serialized).trim();
    const hasInlineImg = countInlineImagesInHtml(serialized) > 0;
    if (!plainCheck && !hasInlineImg) return '';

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

  if (tag === 'br' || tag === 'img') {
    if (out.length > 0 && !out[out.length - 1].endsWith('\n')) {
      out.push('\n');
    }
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
