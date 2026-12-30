import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { List } from 'lucide-react';
import { sanitizeRichTextHtml, stripHtmlToPlainText } from '../utils/richTextHtml';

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

const DEFAULT_FORMAT_STATE: RichFormatState = {
  heading: false,
  bold: false,
  italic: false,
  underline: false,
  bulletList: false,
};

export interface RichFormattingToolbarProps {
  formats: RichFormatState;
  onCommand: (cmd: 'heading' | 'bold' | 'italic' | 'underline' | 'bulletList') => void;
  isEn?: boolean;
  className?: string;
}

/**
 * Compact 5-button Google Keep-style formatting toolbar: H, B, I, U, •
 */
export const RichFormattingToolbar: React.FC<RichFormattingToolbarProps> = ({
  formats,
  onCommand,
  isEn = false,
  className = '',
}) => {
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

  return (
    <div
      role="toolbar"
      aria-label={isEn ? 'Text formatting' : 'แถบเครื่องมือจัดรูปแบบ'}
      className={`inline-flex items-center gap-1 ${className}`}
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
            onCommand(btn.id);
          }}
          className={`min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center transition-colors ${
            btn.active
              ? 'bg-[var(--accent)] text-white shadow-2xs'
              : 'text-[#324039] dark:text-[#D5DFD9] hover:bg-black/6 dark:hover:bg-white/10'
          }`}
        >
          {btn.content}
        </button>
      ))}
    </div>
  );
};

export interface RichArticleEditorImperative extends RichArticleEditorHandle {
  applyCommand: (cmd: 'heading' | 'bold' | 'italic' | 'underline' | 'bulletList') => void;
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
    const [isEmpty, setIsEmpty] = useState<boolean>(
      () => stripHtmlToPlainText(initialHtml).length === 0
    );
    const [formats, setFormats] = useState<RichFormatState>(DEFAULT_FORMAT_STATE);

    // Populate initial sanitized HTML once when mounted / reset
    useEffect(() => {
      const el = editorRef.current;
      if (!el) return;
      const safe = sanitizeRichTextHtml(initialHtml);
      if (el.innerHTML !== safe) {
        el.innerHTML = safe;
      }
      setIsEmpty(stripHtmlToPlainText(safe).length === 0);
    }, [initialHtml]);

    const readCurrentFormatState = useCallback((): RichFormatState => {
      const el = editorRef.current;
      if (!el || typeof document === 'undefined') return DEFAULT_FORMAT_STATE;

      const sel = window.getSelection();
      const insideEditor =
        sel &&
        sel.rangeCount > 0 &&
        (el.contains(sel.anchorNode) || el === sel.anchorNode);

      if (!insideEditor) return DEFAULT_FORMAT_STATE;

      // Detect whether caret is inside an H2 heading
      let heading = false;
      let cursor: Node | null = sel.anchorNode;
      while (cursor && cursor !== el) {
        if (
          cursor.nodeType === Node.ELEMENT_NODE &&
          /^H[1-6]$/.test((cursor as HTMLElement).tagName)
        ) {
          heading = true;
          break;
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

      return { heading, bold, italic, underline, bulletList };
    }, []);

    const syncFormatState = useCallback(() => {
      const next = readCurrentFormatState();
      setFormats((prev) => {
        if (
          prev.heading === next.heading &&
          prev.bold === next.bold &&
          prev.italic === next.italic &&
          prev.underline === next.underline &&
          prev.bulletList === next.bulletList
        ) {
          return prev;
        }
        return next;
      });
      onFormatStateChange?.(next);
    }, [onFormatStateChange, readCurrentFormatState]);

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
      setIsEmpty(plain.length === 0);
      onChangeHtml(sanitized, plain);
    }, [onChangeHtml]);

    const applyCommand = useCallback(
      (cmd: 'heading' | 'bold' | 'italic' | 'underline' | 'bulletList') => {
        const el = editorRef.current;
        if (!el) return;
        el.focus();

        try {
          if (cmd === 'heading') {
            const current = readCurrentFormatState();
            if (current.heading) {
              document.execCommand('formatBlock', false, 'P');
            } else {
              // If inside a bullet list, exit list first so heading applies cleanly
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
      [emitChange, readCurrentFormatState, syncFormatState]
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
      }),
      [applyCommand]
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
          onKeyUp={syncFormatState}
          onMouseUp={syncFormatState}
          onFocus={syncFormatState}
          onPaste={handlePaste}
          className={`w-full ${
            compact ? 'min-h-[120px] max-h-[240px] overflow-y-auto' : 'min-h-[260px]'
          } flex-1 outline-none text-[15px] leading-[1.75] text-[#1A2620] dark:text-[#EDF2EE] break-words [&_h2]:text-lg [&_h2]:sm:text-[19px] [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:mt-3.5 [&_h2]:mb-1 [&_h2]:text-[#14201A] dark:[&_h2]:text-white [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_ol]:space-y-1 [&_p]:my-1 [&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic [&_u]:underline [&_u]:underline-offset-2`}
        />

        {!renderToolbarExternally && (
          <div className="pt-3 border-t border-black/8 dark:border-white/10 mt-3">
            <RichFormattingToolbar
              formats={formats}
              onCommand={applyCommand}
              isEn={isEn}
            />
          </div>
        )}
      </div>
    );
  }
);

RichArticleEditor.displayName = 'RichArticleEditor';
