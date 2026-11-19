import React, { useMemo, useState } from 'react';
import { Bell, BellOff, Check, Folder, Hash, ImagePlus, Plus, X } from 'lucide-react';
import {
  DEFAULT_JOURNAL_TAGS,
  formatLocalDateKey,
  getFolderLabel,
  getTagLabel,
  inferDimensionFromFolder,
} from '../data/dimensions';
import { compressImageFiles } from '../utils/imageAttachment';
import type { AppLanguage, BuJoEntry, BuJoEntryType } from '../types/journal';

interface QuickNoteModalProps {
  isOpen: boolean;
  folders: string[];
  availableTags?: string[];
  topics?: string[];
  language?: AppLanguage;
  onClose: () => void;
  onAddTag?: (tagName: string) => void;
  onSave: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
}

const NOTE_TYPES: { id: BuJoEntryType; symbol: string; labelTh: string; labelEn: string }[] = [
  { id: 'note', symbol: '—', labelTh: 'โน้ต', labelEn: 'Note' },
  { id: 'task', symbol: '•', labelTh: 'งาน', labelEn: 'Task' },
  { id: 'priority', symbol: '★', labelTh: 'สำคัญ', labelEn: 'Priority' },
  { id: 'idea', symbol: '!', labelTh: 'ไอเดีย', labelEn: 'Idea' },
  { id: 'event', symbol: '○', labelTh: 'นัดหมาย', labelEn: 'Event' },
];

export const QuickNoteModal: React.FC<QuickNoteModalProps> = ({
  isOpen,
  folders,
  availableTags = DEFAULT_JOURNAL_TAGS,
  language = 'th',
  onClose,
  onAddTag,
  onSave,
}) => {
  const isEn = language === 'en';
  const todayKey = formatLocalDateKey();
  const [type, setType] = useState<BuJoEntryType>('note');
  const [content, setContent] = useState('');
  const [folder, setFolder] = useState(folders[0] || 'หน้าหลัก');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderDate, setReminderDate] = useState(todayKey);
  const [reminderTime, setReminderTime] = useState('09:00');

  const tagOptions = useMemo(
    () => Array.from(new Set([...availableTags, ...selectedTags])),
    [availableTags, selectedTags]
  );

  if (!isOpen) return null;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const clean = newTagInput.trim().replace(/^#/, '');
    if (!clean) return;
    onAddTag?.(clean);
    setSelectedTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setNewTagInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && images.length === 0) return;

    const chosenFolder = folder || 'หน้าหลัก';
    onSave({
      date: todayKey,
      type,
      content: content.trim() || (isEn ? 'Photo note' : 'บันทึกภาพประกอบ'),
      topic: chosenFolder,
      tags: selectedTags.length > 0 ? selectedTags : undefined,
      folder: chosenFolder,
      dimension: inferDimensionFromFolder(chosenFolder),
      images: images.length > 0 ? images : undefined,
      reminderEnabled,
      reminderDate: reminderEnabled ? reminderDate || todayKey : undefined,
      reminderTime: reminderEnabled ? reminderTime || '09:00' : undefined,
    });

    setContent('');
    setSelectedTags([]);
    setNewTagInput('');
    setImages([]);
    setReminderEnabled(false);
    setReminderDate(todayKey);
    setReminderTime('09:00');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-note-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 id="quick-note-title" className="text-base font-semibold">
            {isEn ? 'Add Note / Entry' : 'เพิ่มโน้ต / บันทึกใหม่'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {NOTE_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setType(t.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 ${
                type === t.id
                  ? 'bg-[#2F6B4F] text-white'
                  : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10'
              }`}
            >
              <span className="font-mono-num">{t.symbol}</span>
              <span>{isEn ? t.labelEn : t.labelTh}</span>
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          autoFocus
          placeholder={
            isEn
              ? 'Write a note, thought, health log, or task...'
              : 'พิมพ์บันทึก ความคิด สุขภาพ หรือสิ่งที่ต้องทำ...'
          }
          className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
        />

        {/* Single Unified Folder / Category Picker (replaces 3 duplicate dropdowns) */}
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
            <Folder className="w-3.5 h-3.5" />
            <span>{isEn ? 'Folder / Category' : 'หมวดหมู่ / โฟลเดอร์'}</span>
          </label>
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs sm:text-sm"
          >
            {folders.map((f) => (
              <option key={f} value={f}>
                {getFolderLabel(f, language)}
              </option>
            ))}
          </select>
        </div>

        {/* Multi-Tag Selector (Pick 1 or more tags + add custom tag) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
            <span className="flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5" />
              <span>
                {isEn ? 'Tags (select multiple)' : 'แท็กจัดหมวดหมู่ (เลือกได้หลายแท็ก)'}
              </span>
            </span>
            {selectedTags.length > 0 && (
              <span className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num">
                {selectedTags.length} {isEn ? 'selected' : 'แท็ก'}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tagOptions.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`min-h-[32px] px-2.5 rounded-xl text-[11px] font-medium border transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]'
                  }`}
                >
                  #{getTagLabel(tag, language)}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomTag();
                }
              }}
              placeholder={isEn ? '+ Create new tag...' : '+ เพิ่มแท็กใหม่...'}
              className="flex-1 h-9 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
            />
            <button
              type="button"
              onClick={handleAddCustomTag}
              disabled={!newTagInput.trim()}
              className="h-9 px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] disabled:opacity-40 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Add' : 'เพิ่ม'}</span>
            </button>
          </div>
        </div>

        {/* Image Attachment Picker & Previews */}
        <div className="space-y-2">
          <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/10">
            <ImagePlus className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
            <span>
              {isEn ? `Attach photos (${images.length}/4)` : `แนบรูปภาพ (${images.length}/4)`}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={async (e) => {
                if (!e.target.files) return;
                const imgs = await compressImageFiles(e.target.files, 4);
                setImages((prev) => [...prev, ...imgs].slice(0, 4));
                e.target.value = '';
              }}
            />
          </label>

          {images.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {images.map((src, idx) => (
                <div
                  key={idx}
                  className="relative w-16 h-16 rounded-xl overflow-hidden border border-black/10 dark:border-white/15"
                >
                  <img src={src} alt={isEn ? 'Attachment' : 'รูปแนบ'} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label={isEn ? 'Remove photo' : 'ลบรูป'}
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Optional Reminder Toggle + Date */}
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-2">
          <button
            type="button"
            onClick={() => setReminderEnabled((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium"
          >
            <span className="flex items-center gap-1.5">
              {reminderEnabled ? (
                <Bell className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
              ) : (
                <BellOff className="w-3.5 h-3.5 text-[#5E6B63]" />
              )}
              <span>{isEn ? 'Reminder Notification' : 'แจ้งเตือนบันทึกนี้'}</span>
            </span>
            <span className={reminderEnabled ? 'text-[#2F6B4F] dark:text-[#7AC49D]' : 'text-[#5E6B63]'}>
              {reminderEnabled ? (isEn ? 'On' : 'เปิดอยู่') : isEn ? 'Off' : 'ปิด'}
            </span>
          </button>

          {reminderEnabled && (
            <div className="flex items-center gap-2 pt-1 text-xs">
              <input
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                aria-label={isEn ? 'Reminder date' : 'วันที่แจ้งเตือน'}
                className="flex-1 h-8 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 font-mono-num"
              />
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                aria-label={isEn ? 'Reminder time' : 'เวลาแจ้งเตือน'}
                className="w-28 h-8 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 font-mono-num"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full min-h-[44px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-[#25573F]"
        >
          <Check className="w-4 h-4" />
          <span>{isEn ? 'Save Note' : 'บันทึกโน้ต'}</span>
        </button>
      </form>
    </div>
  );
};
