import React, { useMemo } from 'react';
import { sanitizeRichTextHtml } from '../utils/richTextHtml';

interface RichArticleContentProps {
  html?: string;
  fallbackText?: string;
  className?: string;
}

function renderDomNodeToReact(node: Node, keyPrefix: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const children = Array.from(el.childNodes).map((child, idx) =>
    renderDomNodeToReact(child, `${keyPrefix}-${idx}`)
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
        <strong key={keyPrefix} className="font-bold text-[#14201A] dark:text-white">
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
 * so headings, bold, italic, underline, and bullet points look clean in both Light and Dark mode.
 */
export const RichArticleContent: React.FC<RichArticleContentProps> = ({
  html,
  fallbackText,
  className = '',
}) => {
  const renderedNodes = useMemo(() => {
    const cleanHtml = sanitizeRichTextHtml(html || '');
    if (!cleanHtml) return null;
    if (typeof window === 'undefined' || typeof DOMParser === 'undefined') return null;

    const parser = new DOMParser();
    const doc = parser.parseFromString(cleanHtml, 'text/html');
    return Array.from(doc.body.childNodes).map((child, idx) =>
      renderDomNodeToReact(child, `n-${idx}`)
    );
  }, [html]);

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
