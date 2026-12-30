import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Highlighter, List } from 'lucide-react';
import {
  ARTICLE_HIGHLIGHT_COLORS,
  ARTICLE_TEXT_COLORS,
  MAX_ARTICLE_INLINE_IMAGES,
  hasRichHtmlContent,
  matchArticleHighlightColorId,
  matchArticleTextColorId,
  normalizeSafeInlineImageSrc,
  sanitizeRichTextHtml,
  stripHtmlToPlainText,
  type ArticleHighlightColorId,
  type ArticleTextColorId,
} from '../utils/richTextHtml';
import { ImageMarkupModal } from './ImageMarkupModal';

export interface RichArticleEditorHandle {
  focus: () => void;
  getSanitizedHtml: () => string;
}

export interface RichFormatState {
  heading: boolean;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  bulletList: boolean;
  textColor: ArticleTextColorId;
  highlightColor: ArticleHighlightColorId;
}

interface RichArticleEditorProps {
  initialHtml: string;
  placeholder: string;
  isEn?: boolean;
  compact?: boolean;
  onChangeHtml: (sanitizedHtml: string, plainText: string) => void;
  onFormatStateChange?: (state: RichFormatState) => void;
  renderToolbarExternally?: boolean;
}

export const DEFAULT_RICH_FORMAT_STATE: RichFormatState = {
  heading: false,
  bold: false,
  italic: false,
  underline: false,
  bulletList: false,
  textColor: 'default',
  highlightColor: 'none',
};

export interface RichFormattingToolbarProps {
  formats: RichFormatState;
  onCommand: (cmd: 'heading' | 'bold' | 'italic' | 'underline' | 'bulletList') => void;
  onTextColor?: (colorId: ArticleTextColorId) => void;
  onHighlightColor?: (colorId: ArticleHighlightColorId) => void;
  isEn?: boolean;
  className?: string;
}

/**
 * Compact 7-button Google Keep-style formatting toolbar:
 * H, B, I, U, •, A (Text Color popover), Highlighter (Pastel Highlight popover)
 * Uses an overflow-x-auto track for buttons while floating color popovers sit cleanly above without clipping.
 */
export const RichFormattingToolbar: React.FC<RichFormattingToolbarProps> = ({
  formats,
  onCommand,
  onTextColor,
  onHighlightColor,
  isEn = false,
  className = '',
}) => {
  const [openPalette, setOpenPalette] = useState<'text' | 'highlight' | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openPalette) return;
    const handleOutsidePointer = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpenPalette(null);
      }
    };
    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer);
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
    };
  }, [openPalette]);

  const buttons: {
    id: 'heading' | 'bold' | 'italic' | 'underline' | 'bulletList';
    label: string;
    active: boolean;
    content: React.ReactNode;
  }[] = [
    {
      id: 'heading',
      label: isEn ? 'Heading / Normal text' : 'สลับหัวข้อใหญ่ / ข้อความปกติ',
      active: formats.heading,
      content: <span className="text-[15px] font-extrabold leading-none">H</span>,
    },
    {
      id: 'bold',
      label: isEn ? 'Bold' : 'ตัวหนา',
      active: formats.bold,
      content: <span className="text-[15px] font-black leading-none">B</span>,
    },
    {
      id: 'italic',
      label: isEn ? 'Italic' : 'ตัวเอียง',
      active: formats.italic,
      content: <span className="text-[15px] italic font-serif font-bold leading-none">I</span>,
    },
    {
      id: 'underline',
      label: isEn ? 'Underline' : 'ขีดเส้นใต้',
      active: formats.underline,
      content: (
        <span className="text-[15px] font-bold underline underline-offset-2 leading-none">U</span>
      ),
    },
    {
      id: 'bulletList',
      label: isEn ? 'Bullet list' : 'รายการจุด (Bullet)',
      active: formats.bulletList,
      content: <List className="w-[17px] h-[17px]" />,
    },
  ];

  const activeTextOption =
    ARTICLE_TEXT_COLORS.find((c) => c.id === formats.textColor) || ARTICLE_TEXT_COLORS[0];
  const activeHighlightOption =
    ARTICLE_HIGHLIGHT_COLORS.find((c) => c.id === formats.highlightColor) ||
    ARTICLE_HIGHLIGHT_COLORS[0];

  return (
    <div ref={wrapperRef} className={`relative min-w-0 ${className}`}>
      {/* Floating Popover Above Toolbar (outside overflow-x-auto so it never gets clipped) */}
      {openPalette === 'text' && onTextColor && (
        <div
          role="dialog"
          aria-label={isEn ? 'Choose text color' : 'เลือกสีตัวอักษร'}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute bottom-full left-0 mb-2 z-30 rounded-2xl bg-white dark:bg-[#1B2620] border border-black/10 dark:border-white/15 shadow-lg px-2.5 py-2 flex items-center gap-2 max-w-[calc(100vw-2rem)] overflow-x-auto no-scrollbar"
        >
          {ARTICLE_TEXT_COLORS.map((c) => {
            const selected = formats.textColor === c.id;
            return (
              <button
                key={c.id}
                type="button"
                title={isEn ? c.labelEn : c.labelTh}
                aria-label={isEn ? c.labelEn : c.labelTh}
                aria-pressed={selected}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.preventDefault();
                  onTextColor(c.id);
                  setOpenPalette(null);
                }}
                className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center transition-transform active:scale-95 ${
                  selected
                    ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-white dark:ring-offset-[#1B2620]'
                    : 'hover:scale-110'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full border ${
                    c.id === 'default'
                      ? 'bg-[#1A2620] dark:bg-[#EDF2EE] border-black/20 dark:border-white/30'
                      : 'border-black/15 dark:border-white/20'
                  }`}
                  style={c.id === 'default' ? undefined : { backgroundColor: c.swatchHex }}
                />
              </button>
            );
          })}
        </div>
      )}

      {openPalette === 'highlight' && onHighlightColor && (
        <div
          role="dialog"
          aria-label={isEn ? 'Choose highlight color' : 'เลือกสีไฮไลท์'}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute bottom-full left-0 mb-2 z-30 rounded-2xl bg-white dark:bg-[#1B2620] border border-black/10 dark:border-white/15 shadow-lg px-2.5 py-2 flex items-center gap-2 max-w-[calc(100vw-2rem)] overflow-x-auto no-scrollbar"
        >
          {ARTICLE_HIGHLIGHT_COLORS.map((c) => {
            const selected = formats.highlightColor === c.id;
            return (
              <button
                key={c.id}
                type="button"
                title={isEn ? c.labelEn : c.labelTh}
                aria-label={isEn ? c.labelEn : c.labelTh}
                aria-pressed={selected}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.preventDefault();
                  onHighlightColor(c.id);
                  setOpenPalette(null);
                }}
                className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center transition-transform active:scale-95 ${
                  selected
                    ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-white dark:ring-offset-[#1B2620]'
                    : 'hover:scale-110'
                }`}
              >
                {c.id === 'none' ? (
                  <span className="relative w-6 h-6 rounded-full border border-black/25 dark:border-white/30 bg-white dark:bg-[#121614] overflow-hidden flex items-center justify-center">
                    <span className="w-7 h-[1.5px] bg-rose-500 -rotate-45 block" />
                  </span>
                ) : (
                  <span
                    className="w-6 h-6 rounded-full border border-black/15 dark:border-white/20"
                    style={{ backgroundColor: c.swatchHex }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Horizontally Scrollable Formatting Button Track */}
      <div
        role="toolbar"
        aria-label={isEn ? 'Text formatting' : 'แถบเครื่องมือจัดรูปแบบ'}
        className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full py-0.5"
      >
        {buttons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            title={btn.label}
            aria-label={btn.label}
            aria-pressed={btn.active}
            onMouseDown={(e) => {
              // Keep focus & selection inside contentEditable when tapping formatting buttons
              e.preventDefault();
            }}
            onClick={(e) => {
              e.preventDefault();
              setOpenPalette(null);
              onCommand(btn.id);
            }}
            className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              btn.active
                ? 'bg-[var(--accent)] text-white shadow-2xs'
                : 'text-[#324039] dark:text-[#D5DFD9] hover:bg-black/6 dark:hover:bg-white/10'
            }`}
          >
            {btn.content}
          </button>
        ))}

        {/* Text Color Trigger (A) */}
        {onTextColor && (
          <button
            type="button"
            title={isEn ? 'Text color' : 'สีตัวอักษร'}
            aria-label={isEn ? 'Text color' : 'สีตัวอักษร'}
            aria-expanded={openPalette === 'text'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.preventDefault();
              setOpenPalette((prev) => (prev === 'text' ? null : 'text'));
            }}
            className={`min-w-[36px] min-h-[36px] rounded-xl flex flex-col items-center justify-center gap-0.5 shrink-0 transition-colors ${
              openPalette === 'text' || formats.textColor !== 'default'
                ? 'bg-[var(--accent)]/14 text-[#1A2620] dark:text-white ring-1 ring-[var(--accent)]/35'
                : 'text-[#324039] dark:text-[#D5DFD9] hover:bg-black/6 dark:hover:bg-white/10'
            }`}
          >
            <span className="text-[14px] font-extrabold leading-none">A</span>
            <span
              className={`w-4 h-[3px] rounded-full ${
                activeTextOption.id === 'default' ? 'bg-[#1A2620] dark:bg-[#EDF2EE]' : ''
              }`}
              style={
                activeTextOption.id === 'default'
                  ? undefined
                  : { backgroundColor: activeTextOption.swatchHex }
              }
            />
          </button>
        )}

        {/* Highlight Color Trigger (Highlighter) */}
        {onHighlightColor && (
          <button
            type="button"
            title={isEn ? 'Highlight color' : 'สีไฮไลท์'}
            aria-label={isEn ? 'Highlight color' : 'สีไฮไลท์'}
            aria-expanded={openPalette === 'highlight'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.preventDefault();
              setOpenPalette((prev) => (prev === 'highlight' ? null : 'highlight'));
            }}
            className={`min-w-[36px] min-h-[36px] rounded-xl flex flex-col items-center justify-center gap-0.5 shrink-0 transition-colors ${
              openPalette === 'highlight' || formats.highlightColor !== 'none'
                ? 'bg-[var(--accent)]/14 text-[#1A2620] dark:text-white ring-1 ring-[var(--accent)]/35'
                : 'text-[#324039] dark:text-[#D5DFD9] hover:bg-black/6 dark:hover:bg-white/10'
            }`}
          >
            <Highlighter className="w-[15px] h-[15px]" />
            <span
              className={`w-4 h-[3px] rounded-full ${
                activeHighlightOption.id === 'none'
                  ? 'bg-black/15 dark:bg-white/25'
                  : 'border border-black/10'
              }`}
              style={
                activeHighlightOption.id === 'none'
                  ? undefined
                  : { backgroundColor: activeHighlightOption.swatchHex }
              }
            />
          </button>
        )}
      </div>
    </div>
  );
};

export interface RichArticleEditorImperative extends RichArticleEditorHandle {
  applyCommand: (cmd: 'heading' | 'bold' | 'italic' | 'underline' | 'bulletList') => void;
  applyTextColor: (colorId: ArticleTextColorId) => void;
  applyHighlightColor: (colorId: ArticleHighlightColorId) => void;
  insertInlineImages: (dataUrls: string[]) => void;
}

export const RichArticleEditor = React.forwardRef<
  RichArticleEditorImperative,
  RichArticleEditorProps
>(
  (
    {
      initialHtml,
      placeholder,
      isEn = false,
      compact = false,
      onChangeHtml,
      onFormatStateChange,
      renderToolbarExternally = false,
    },
    ref
  ) => {
    const editorRef = useRef<HTMLDivElement | null>(null);
    const savedRangeRef = useRef<Range | null>(null);
    const editingImgElRef = useRef<HTMLImageElement | null>(null);
    const [markupImageSrc, setMarkupImageSrc] = useState<string | null>(null);
    const [isEmpty, setIsEmpty] = useState<boolean>(
      () => !hasRichHtmlContent(initialHtml)
    );
    const [formats, setFormats] = useState<RichFormatState>(DEFAULT_RICH_FORMAT_STATE);

    // Populate initial sanitized HTML once when mounted / reset
    useEffect(() => {
      const el = editorRef.current;
      if (!el) return;
      const safe = sanitizeRichTextHtml(initialHtml);
      if (el.innerHTML !== safe) {
        el.innerHTML = safe;
      }
      // Ensure hydrated inline images carry consistent cursor & tooltip affordances
      el.querySelectorAll('img').forEach((img) => {
        img.className = 'rounded-xl my-3 max-w-full cursor-pointer block';
        img.title = isEn ? 'Tap to draw or add text' : 'แตะเพื่อวาดหรือเขียนข้อความทับ';
      });
      setIsEmpty(!hasRichHtmlContent(safe));
    }, [initialHtml, isEn]);

    const captureCurrentSelection = useCallback(() => {
      const el = editorRef.current;
      if (!el || typeof window === 'undefined') return;
      const sel = window.getSelection();
      if (
        sel &&
        sel.rangeCount > 0 &&
        (el.contains(sel.anchorNode) || el === sel.anchorNode)
      ) {
        savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      }
    }, []);

    const restoreSavedSelection = useCallback(() => {
      const el = editorRef.current;
      if (!el || typeof window === 'undefined') return;
      const sel = window.getSelection();
      const currentlyInside =
        sel &&
        sel.rangeCount > 0 &&
        (el.contains(sel.anchorNode) || el === sel.anchorNode);
      if (currentlyInside) return;
      if (savedRangeRef.current && sel) {
        try {
          sel.removeAllRanges();
          sel.addRange(savedRangeRef.current);
        } catch {
          // Ignore stale range errors
        }
      }
    }, []);

    const readCurrentFormatState = useCallback((): RichFormatState => {
      const el = editorRef.current;
      if (!el || typeof document === 'undefined') return DEFAULT_RICH_FORMAT_STATE;

      const sel = window.getSelection();
      const insideEditor =
        sel &&
        sel.rangeCount > 0 &&
        (el.contains(sel.anchorNode) || el === sel.anchorNode);

      if (!insideEditor) return DEFAULT_RICH_FORMAT_STATE;

      // Walk ancestors to detect H2 heading, text color, and highlight color
      let heading = false;
      let textColor: ArticleTextColorId = 'default';
      let highlightColor: ArticleHighlightColorId = 'none';
      let cursor: Node | null = sel.anchorNode;

      while (cursor && cursor !== el) {
        if (cursor.nodeType === Node.ELEMENT_NODE) {
          const elem = cursor as HTMLElement;
          if (!heading && /^H[1-6]$/.test(elem.tagName)) {
            heading = true;
          }
          if (textColor === 'default') {
            const matchedTc =
              matchArticleTextColorId(elem.getAttribute('data-tc')) ||
              matchArticleTextColorId(elem.getAttribute('color')) ||
              matchArticleTextColorId(elem.style?.color);
            if (matchedTc) textColor = matchedTc;
          }
          if (highlightColor === 'none') {
            const matchedBg =
              matchArticleHighlightColorId(elem.getAttribute('data-bg')) ||
              matchArticleHighlightColorId(elem.style?.backgroundColor);
            if (matchedBg) highlightColor = matchedBg;
          }
        }
        cursor = cursor.parentNode;
      }

      let bold = false;
      let italic = false;
      let underline = false;
      let bulletList = false;

      try {
        bold = document.queryCommandState('bold');
        italic = document.queryCommandState('italic');
        underline = document.queryCommandState('underline');
        bulletList = document.queryCommandState('insertUnorderedList');
      } catch {
        // Ignore queryCommandState exceptions in unsupported environments
      }

      return {
        heading,
        bold,
        italic,
        underline,
        bulletList,
        textColor,
        highlightColor,
      };
    }, []);

    const syncFormatState = useCallback(() => {
      captureCurrentSelection();
      const next = readCurrentFormatState();
      setFormats((prev) => {
        if (
          prev.heading === next.heading &&
          prev.bold === next.bold &&
          prev.italic === next.italic &&
          prev.underline === next.underline &&
          prev.bulletList === next.bulletList &&
          prev.textColor === next.textColor &&
          prev.highlightColor === next.highlightColor
        ) {
          return prev;
        }
        return next;
      });
      onFormatStateChange?.(next);
    }, [captureCurrentSelection, onFormatStateChange, readCurrentFormatState]);

    useEffect(() => {
      const handleSelectionChange = () => {
        syncFormatState();
      };
      document.addEventListener('selectionchange', handleSelectionChange);
      return () => {
        document.removeEventListener('selectionchange', handleSelectionChange);
      };
    }, [syncFormatState]);

    const emitChange = useCallback(() => {
      const el = editorRef.current;
      if (!el) return;
      const sanitized = sanitizeRichTextHtml(el.innerHTML);
      const plain = stripHtmlToPlainText(sanitized);
      setIsEmpty(!hasRichHtmlContent(sanitized));
      onChangeHtml(sanitized, plain);
    }, [onChangeHtml]);

    const applyCommand = useCallback(
      (cmd: 'heading' | 'bold' | 'italic' | 'underline' | 'bulletList') => {
        const el = editorRef.current;
        if (!el) return;
        el.focus();
        restoreSavedSelection();

        try {
          if (cmd === 'heading') {
            const current = readCurrentFormatState();
            if (current.heading) {
              document.execCommand('formatBlock', false, 'P');
            } else {
              if (current.bulletList) {
                document.execCommand('insertUnorderedList', false);
              }
              document.execCommand('formatBlock', false, 'H2');
            }
          } else if (cmd === 'bold') {
            document.execCommand('bold', false);
          } else if (cmd === 'italic') {
            document.execCommand('italic', false);
          } else if (cmd === 'underline') {
            document.execCommand('underline', false);
          } else if (cmd === 'bulletList') {
            document.execCommand('insertUnorderedList', false);
          }
        } catch {
          // Ignore browser command fallback issues
        }

        emitChange();
        syncFormatState();
      },
      [emitChange, readCurrentFormatState, restoreSavedSelection, syncFormatState]
    );

    const applyTextColor = useCallback(
      (colorId: ArticleTextColorId) => {
        const el = editorRef.current;
        if (!el) return;
        el.focus();
        restoreSavedSelection();

        const isDark =
          typeof document !== 'undefined' &&
          document.documentElement.classList.contains('dark');
        const option =
          ARTICLE_TEXT_COLORS.find((c) => c.id === colorId) || ARTICLE_TEXT_COLORS[0];
        const targetHex =
          option.id === 'default'
            ? isDark
              ? '#EDF2EE'
              : '#1A2620'
            : isDark
            ? option.darkHex
            : option.hex;

        try {
          document.execCommand('styleWithCSS', false, 'true');
        } catch {
          // Optional browser hint
        }
        try {
          document.execCommand('foreColor', false, targetHex);
        } catch {
          // Ignore browser command fallback issues
        }

        emitChange();
        syncFormatState();
      },
      [emitChange, restoreSavedSelection, syncFormatState]
    );

    const applyHighlightColor = useCallback(
      (colorId: ArticleHighlightColorId) => {
        const el = editorRef.current;
        if (!el) return;
        el.focus();
        restoreSavedSelection();

        const isDark =
          typeof document !== 'undefined' &&
          document.documentElement.classList.contains('dark');
        const option =
          ARTICLE_HIGHLIGHT_COLORS.find((c) => c.id === colorId) ||
          ARTICLE_HIGHLIGHT_COLORS[0];
        const targetBg =
          option.id === 'none'
            ? 'transparent'
            : isDark
            ? option.darkHex
            : option.hex;

        try {
          document.execCommand('styleWithCSS', false, 'true');
        } catch {
          // Optional browser hint
        }
        try {
          const applied = document.execCommand('hiliteColor', false, targetBg);
          if (!applied) {
            document.execCommand('backColor', false, targetBg);
          }
        } catch {
          try {
            document.execCommand('backColor', false, targetBg);
          } catch {
            // Ignore browser command fallback issues
          }
        }

        emitChange();
        syncFormatState();
      },
      [emitChange, restoreSavedSelection, syncFormatState]
    );

    const insertInlineImages = useCallback(
      (dataUrls: string[]) => {
        const el = editorRef.current;
        if (!el || dataUrls.length === 0) return;

        const existingCount = el.querySelectorAll('img').length;
        const remaining = Math.max(0, MAX_ARTICLE_INLINE_IMAGES - existingCount);
        if (remaining === 0) return;

        const safeUrls = dataUrls
          .map((u) => normalizeSafeInlineImageSrc(u))
          .filter(Boolean)
          .slice(0, remaining);
        if (safeUrls.length === 0) return;

        const saved = savedRangeRef.current;
        const hasValidSavedRange =
          Boolean(saved) &&
          el.contains(saved!.startContainer) &&
          el.contains(saved!.endContainer);

        el.focus();

        const sel = window.getSelection();
        let range: Range;

        if (hasValidSavedRange && saved) {
          range = saved.cloneRange();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } else if (
          sel &&
          sel.rangeCount > 0 &&
          (el.contains(sel.anchorNode) || el === sel.anchorNode)
        ) {
          range = sel.getRangeAt(0);
        } else {
          range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
        }

        range.deleteContents();

        for (const safeUrl of safeUrls) {
          const img = document.createElement('img');
          img.src = safeUrl;
          img.alt = '';
          img.setAttribute('data-inline-img', '1');
          img.className = 'rounded-xl my-3 max-w-full cursor-pointer block';
          img.title = isEn ? 'Tap to draw or add text' : 'แตะเพื่อวาดหรือเขียนข้อความทับ';

          range.insertNode(img);
          range.setStartAfter(img);
          range.collapse(true);

          if (img.parentNode === el) {
            const nextPara = document.createElement('p');
            nextPara.appendChild(document.createElement('br'));
            range.insertNode(nextPara);
            range.setStart(nextPara, 0);
            range.collapse(true);
          } else {
            const br = document.createElement('br');
            range.insertNode(br);
            range.setStartAfter(br);
            range.collapse(true);
            if (!br.nextSibling) {
              const trailingBr = document.createElement('br');
              range.insertNode(trailingBr);
              range.setStartBefore(trailingBr);
              range.collapse(true);
            }
          }
        }

        if (sel) {
          sel.removeAllRanges();
          sel.addRange(range);
        }
        savedRangeRef.current = range.cloneRange();

        emitChange();
        syncFormatState();
      },
      [emitChange, isEn, restoreSavedSelection, syncFormatState]
    );

    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          const el = editorRef.current;
          if (!el) return;
          el.focus();
        },
        getSanitizedHtml: () => {
          const el = editorRef.current;
          if (!el) return '';
          return sanitizeRichTextHtml(el.innerHTML);
        },
        applyCommand,
        applyTextColor,
        applyHighlightColor,
        insertInlineImages,
      }),
      [applyCommand, applyHighlightColor, applyTextColor, insertInlineImages]
    );

    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const plainText = e.clipboardData.getData('text/plain');
      if (!plainText) return;
      // Insert plain text cleanly so external website styles/scripts never pollute the editor
      if (typeof document.execCommand === 'function') {
        document.execCommand('insertText', false, plainText);
      } else {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          range.deleteContents();
          range.insertNode(document.createTextNode(plainText));
          range.collapse(false);
        }
      }
      emitChange();
      syncFormatState();
    };

    const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const el = editorRef.current;
      const target = e.target as HTMLElement | null;
      if (el && target && target.tagName === 'IMG' && el.contains(target)) {
        e.preventDefault();
        e.stopPropagation();
        const imgEl = target as HTMLImageElement;
        const safeSrc = normalizeSafeInlineImageSrc(imgEl.getAttribute('src'));
        if (safeSrc) {
          editingImgElRef.current = imgEl;
          setMarkupImageSrc(safeSrc);
        }
      }
    };

    const handleConfirmMarkup = (mergedDataUrl: string) => {
      const safeMerged = normalizeSafeInlineImageSrc(mergedDataUrl);
      const targetImg = editingImgElRef.current;
      if (safeMerged && targetImg && editorRef.current?.contains(targetImg)) {
        targetImg.src = safeMerged;
        emitChange();
      }
      editingImgElRef.current = null;
      setMarkupImageSrc(null);
    };

    const handleDeleteMarkedImage = () => {
      const targetImg = editingImgElRef.current;
      if (targetImg && editorRef.current?.contains(targetImg)) {
        targetImg.remove();
        emitChange();
      }
      editingImgElRef.current = null;
      setMarkupImageSrc(null);
    };

    return (
      <div className="relative flex flex-col flex-1 min-h-0">
        {isEmpty && (
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute top-0 left-0 right-0 text-[15px] leading-[1.75] text-[#8E9B93] dark:text-[#66756D]"
          >
            {placeholder}
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={isEn ? 'Article content' : 'เนื้อหาบทความ'}
          onInput={() => {
            emitChange();
            syncFormatState();
          }}
          onClick={handleEditorClick}
          onKeyUp={syncFormatState}
          onMouseUp={syncFormatState}
          onFocus={syncFormatState}
          onPaste={handlePaste}
          className={`w-full ${
            compact ? 'min-h-[120px] max-h-[240px] overflow-y-auto' : 'min-h-[260px]'
          } flex-1 outline-none text-[15px] leading-[1.75] text-[#1A2620] dark:text-[#EDF2EE] break-words [&_h2]:text-lg [&_h2]:sm:text-[19px] [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:mt-3.5 [&_h2]:mb-1 [&_h2]:text-[#14201A] dark:[&_h2]:text-white [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_ol]:space-y-1 [&_p]:my-1 [&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic [&_u]:underline [&_u]:underline-offset-2 [&_img]:rounded-xl [&_img]:my-3 [&_img]:max-w-full [&_img]:h-auto [&_img]:cursor-pointer [&_img]:block [&_img]:border [&_img]:border-black/10 dark:[&_img]:border-white/15 [&_img]:transition-shadow [&_img]:hover:ring-2 [&_img]:hover:ring-[var(--accent)]/60 [&_span[data-tc='rose']]:text-[#B44354] dark:[&_span[data-tc='rose']]:text-[#F08C9B] [&_span[data-tc='terracotta']]:text-[#C2632A] dark:[&_span[data-tc='terracotta']]:text-[#F2A679] [&_span[data-tc='forest']]:text-[#2F6B4F] dark:[&_span[data-tc='forest']]:text-[#7AC49D] [&_span[data-tc='blue']]:text-[#2C5FA8] dark:[&_span[data-tc='blue']]:text-[#86B8F5] [&_span[data-tc='purple']]:text-[#6E499E] dark:[&_span[data-tc='purple']]:text-[#C8A6F5] [&_span[data-bg='yellow']]:bg-[#FEF08A]/85 dark:[&_span[data-bg='yellow']]:bg-[#524518]/90 [&_span[data-bg='green']]:bg-[#BBF7D0]/85 dark:[&_span[data-bg='green']]:bg-[#1C4532]/90 [&_span[data-bg='blue']]:bg-[#BAE6FD]/85 dark:[&_span[data-bg='blue']]:bg-[#183D54]/90 [&_span[data-bg='pink']]:bg-[#FBCFE8]/85 dark:[&_span[data-bg='pink']]:bg-[#52233C]/90 [&_span[data-bg]]:px-0.5 [&_span[data-bg]]:rounded-[4px]`}
        />

        {!renderToolbarExternally && (
          <div className="pt-3 border-t border-black/8 dark:border-white/10 mt-3">
            <RichFormattingToolbar
              formats={formats}
              onCommand={applyCommand}
              onTextColor={applyTextColor}
              onHighlightColor={applyHighlightColor}
              isEn={isEn}
            />
          </div>
        )}

        <ImageMarkupModal
          imageSrc={markupImageSrc}
          isEn={isEn}
          onCancel={() => {
            editingImgElRef.current = null;
            setMarkupImageSrc(null);
          }}
          onConfirm={handleConfirmMarkup}
          onDeleteImage={handleDeleteMarkedImage}
        />
      </div>
    );
  }
);

RichArticleEditor.displayName = 'RichArticleEditor';
