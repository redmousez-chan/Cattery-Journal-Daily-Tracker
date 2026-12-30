import React, { useMemo } from 'react';
import {
  ARTICLE_HIGHLIGHT_COLORS,
  ARTICLE_TEXT_COLORS,
  matchArticleHighlightColorId,
  matchArticleTextColorId,
  normalizeSafeInlineImageSrc,
  sanitizeRichTextHtml,
} from '../utils/richTextHtml';

interface RichArticleContentProps {
  html?: string;
  fallbackText?: string;
  className?: string;
  onImageClick?: (src: string) => void;
}

const TEXT_COLOR_CLASS_MAP = new Map(
  ARTICLE_TEXT_COLORS.map((c) => [c.id, c.readerClass])
);
const HIGHLIGHT_COLOR_CLASS_MAP = new Map(
  ARTICLE_HIGHLIGHT_COLORS.map((c) => [c.id, c.readerClass])
);

function renderDomNodeToReact(
  node: Node,
  keyPrefix: string,
  onImageClick?: (src: string) => void
): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === 'img') {
    const safeSrc = normalizeSafeInlineImageSrc(el.getAttribute('src'));
    if (!safeSrc) return null;
    return (
      <img
        key={keyPrefix}
        src={safeSrc}
        alt=""
        onClick={onImageClick ? () => onImageClick(safeSrc) : undefined}
        className={`rounded-xl my-3 max-w-full h-auto block border border-black/8 dark:border-white/10 ${
          onImageClick ? 'cursor-pointer hover:opacity-95 transition-opacity' : ''
        }`}
      />
    );
  }

  const children = Array.from(el.childNodes).map((child, idx) =>
    renderDomNodeToReact(child, `${keyPrefix}-${idx}`, onImageClick)
  );

  switch (tag) {
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return (
        <h2
          key={keyPrefix}
          className="text-lg sm:text-[19px] font-bold text-[#1A2620] dark:text-white leading-snug mt-4 mb-1.5 first:mt-0"
        >
          {children}
        </h2>
      );
    case 'p':
      return (
        <p key={keyPrefix} className="my-1.5 leading-[1.75] first:mt-0 last:mb-0">
          {children.length > 0 ? children : <br />}
        </p>
      );
    case 'div':
      return (
        <div key={keyPrefix} className="my-1 leading-[1.75]">
          {children.length > 0 ? children : <br />}
        </div>
      );
    case 'br':
      return <br key={keyPrefix} />;
    case 'b':
    case 'strong':
      return (
        <strong key={keyPrefix} className="font-bold">
          {children}
        </strong>
      );
    case 'i':
    case 'em':
      return (
        <em key={keyPrefix} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={keyPrefix} className="underline underline-offset-2 decoration-[1.5px]">
          {children}
        </u>
      );
    case 'span': {
      const tc = matchArticleTextColorId(el.getAttribute('data-tc'));
      const bg = matchArticleHighlightColorId(el.getAttribute('data-bg'));
      const classes = [
        tc ? TEXT_COLOR_CLASS_MAP.get(tc) || '' : '',
        bg ? HIGHLIGHT_COLOR_CLASS_MAP.get(bg) || '' : '',
      ]
        .filter(Boolean)
        .join(' ');
      if (!classes) {
        return <React.Fragment key={keyPrefix}>{children}</React.Fragment>;
      }
      return (
        <span key={keyPrefix} className={classes}>
          {children}
        </span>
      );
    }
    case 'ul':
      return (
        <ul
          key={keyPrefix}
          className="list-disc pl-5 my-2 space-y-1 marker:text-[var(--accent)]"
        >
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol
          key={keyPrefix}
          className="list-decimal pl-5 my-2 space-y-1 marker:text-[var(--accent)]"
        >
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={keyPrefix} className="leading-[1.7] pl-0.5">
          {children}
        </li>
      );
    default:
      return <React.Fragment key={keyPrefix}>{children}</React.Fragment>;
  }
}

/**
 * Safely renders sanitized article HTML into native React elements (no raw HTML injection)
 * including headings, bold, italic, underline, bullet lists, allowlisted colors/highlights, and inline images.
 */
export const RichArticleContent: React.FC<RichArticleContentProps> = ({
  html,
  fallbackText,
  className = '',
  onImageClick,
}) => {
  const renderedNodes = useMemo(() => {
    const cleanHtml = sanitizeRichTextHtml(html || '');
    if (!cleanHtml) return null;
    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') return null;

    const parser = new DOMParser();
    const doc = parser.parseFromString(cleanHtml, 'text/html');
    return Array.from(doc.body.childNodes).map((child, idx) =>
      renderDomNodeToReact(child, `n-${idx}`, onImageClick)
    );
  }, [html, onImageClick]);

  if (!renderedNodes) {
    if (!fallbackText) return null;
    return (
      <div
        className={`text-[15px] leading-[1.75] text-[#223029] dark:text-[#E2EAE5] whitespace-pre-wrap break-words ${className}`}
      >
        {fallbackText}
      </div>
    );
  }

  return (
    <div
      className={`text-[15px] text-[#223029] dark:text-[#E2EAE5] break-words ${className}`}
    >
      {renderedNodes}
    </div>
  );
};
