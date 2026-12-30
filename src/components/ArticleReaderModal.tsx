import React, { useState } from 'react';
import { CalendarDays, Edit3, Folder, X } from 'lucide-react';
import { getFolderLabel, getTagLabel } from '../data/dimensions';
import { getArticleDisplaySummary } from '../utils/richTextHtml';
import { RichArticleContent } from './RichArticleContent';
import type { AppLanguage, BuJoEntry } from '../types/journal';

interface ArticleReaderModalProps {
  entry: BuJoEntry | null;
  language?: AppLanguage;
  onClose: () => void;
  onEdit?: (entry: BuJoEntry) => void;
  onPreviewImage?: (src: string) => void;
}

function formatSlashDate(ymd: string): string {
  const parts = (ymd || '').split('-');
  if (parts.length !== 3) return ymd;
  const [y, m, d] = parts;
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
}

/**
 * Clean, distraction-free full-screen/sheet reader for long-form rich articles.
 */
export const ArticleReaderModal: React.FC<ArticleReaderModalProps> = ({
  entry,
  language = 'th',
  onClose,
  onEdit,
  onPreviewImage,
}) => {
  const isEn = language === 'en';
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  if (!entry) return null;

  const summary = getArticleDisplaySummary(entry);
  const folderName = entry.folder || 'หน้าหลัก';
  const images = entry.images || [];
  const tags = entry.tags || [];

  return (
    <div
      className="fixed inset-0 z-[55] bg-[#FAF8F4] dark:bg-[#121614] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={summary.title || (isEn ? 'Read Article' : 'อ่านบทความ')}
    >
      {/* Top Reader Bar */}
      <header className="shrink-0 w-full border-b border-black/6 dark:border-white/8 bg-[#FAF8F4]/95 dark:bg-[#121614]/95 backdrop-blur-sm pt-safe-header">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าอ่าน'}
            className="min-w-[40px] min-h-[40px] -ml-1 rounded-xl flex items-center justify-center text-[#324039] dark:text-[#D5DFD9] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <span className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5 truncate">
            <span aria-hidden="true">📖</span>
            <span>{isEn ? 'Article' : 'บทความ'}</span>
          </span>

          {onEdit ? (
            <button
              type="button"
              onClick={() => {
                const target = entry;
                onClose();
                onEdit(target);
              }}
              className="min-h-[36px] px-3 rounded-xl bg-[var(--accent)]/12 dark:bg-[var(--accent)]/20 text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:bg-[var(--accent)]/20 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
            </button>
          ) : (
            <div className="w-10" />
          )}
        </div>
      </header>

      {/* Scrollable Reading Surface */}
      <main className="flex-1 overflow-y-auto overscroll-contain">
        <article className="max-w-2xl mx-auto px-5 sm:px-8 py-6 pb-16 space-y-5">
          {/* Meta Strip: Date & Folder */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
            <span className="inline-flex items-center gap-1 font-mono-num">
              <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              <span>{formatSlashDate(entry.date)}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-medium">
              <Folder className="w-3.5 h-3.5 shrink-0" />
              <span>{getFolderLabel(folderName, language)}</span>
            </span>
          </div>

          {/* Bold Title */}
          {summary.title && (
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#1A2620] dark:text-white leading-snug break-words">
              {summary.title}
            </h1>
          )}

          {/* Attached Images */}
          {images.length > 0 && (
            <div
              className={`grid gap-2.5 ${
                images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {images.map((src, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (onPreviewImage) {
                      onPreviewImage(src);
                    } else {
                      setLightboxSrc(src);
                    }
                  }}
                  className="rounded-2xl overflow-hidden border border-black/8 dark:border-white/10 bg-white dark:bg-[#17211C] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                >
                  <img
                    src={src}
                    alt={summary.title || (isEn ? `Photo ${idx + 1}` : `รูปประกอบ ${idx + 1}`)}
                    className={`w-full object-cover ${
                      images.length === 1 ? 'max-h-[340px]' : 'aspect-[4/3]'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}

          {/* Formatted Rich Text Body */}
          <div className="pt-1">
            <RichArticleContent
              html={entry.contentHtml}
              fallbackText={summary.previewText || entry.content}
              onImageClick={(src) => {
                if (onPreviewImage) {
                  onPreviewImage(src);
                } else {
                  setLightboxSrc(src);
                }
              }}
            />
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="pt-4 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center gap-1.5">
              {tags.map((tg) => (
                <span
                  key={tg}
                  className="px-2.5 py-1 rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-xs font-medium"
                >
                  #{getTagLabel(tg, language)}
                </span>
              ))}
            </div>
          )}
        </article>
      </main>

      {/* Simple local lightbox when no parent preview handler is supplied */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <img
            src={lightboxSrc}
            alt=""
            className="max-w-full max-h-[88dvh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
