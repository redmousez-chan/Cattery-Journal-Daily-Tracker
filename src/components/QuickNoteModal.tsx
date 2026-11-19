import React, { useState } from 'react';
import { Bell, BellOff, Check, ImagePlus, X } from 'lucide-react';
import { DIMENSIONS, formatLocalDateKey } from '../data/dimensions';
import { compressImageFiles } from '../utils/imageAttachment';
import type { BuJoEntry, BuJoEntryType, LifeDimension } from '../types/journal';

interface QuickNoteModalProps {
  isOpen: boolean;
  folders: string[];
  topics: string[];
  onClose: () => void;
  onSave: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
}

const NOTE_TYPES: { id: BuJoEntryType; symbol: string; label: string }[] = [
  { id: 'note', symbol: '—', label: 'โน้ต' },
  { id: 'task', symbol: '•', label: 'งาน' },
  { id: 'priority', symbol: '★', label: 'สำคัญ' },
  { id: 'idea', symbol: '!', label: 'ไอเดีย' },
  { id: 'event', symbol: '○', label: 'นัดหมาย' },
];

export const QuickNoteModal: React.FC<QuickNoteModalProps> = ({
  isOpen,
  folders,
  topics,
  onClose,
  onSave,
}) => {
  const todayKey = formatLocalDateKey();
  const [type, setType] = useState<BuJoEntryType>('note');
  const [content, setContent] = useState('');
  const [folder, setFolder] = useState(folders[0] || 'หน้าหลัก');
  const [topic, setTopic] = useState(topics[0] || 'ทั่วไป');
  const [dimension, setDimension] = useState<LifeDimension>('work');
  const [images, setImages] = useState<string[]>([]);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderDate, setReminderDate] = useState(todayKey);
  const [reminderTime, setReminderTime] = useState('09:00');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && images.length === 0) return;

    onSave({
      date: todayKey,
      type,
      content: content.trim() || 'บันทึกภาพประกอบ',
      topic,
      folder: folder || 'หน้าหลัก',
      dimension,
      images: images.length > 0 ? images : undefined,
      reminderEnabled,
      reminderDate: reminderEnabled ? reminderDate || todayKey : undefined,
      reminderTime: reminderEnabled ? reminderTime || '09:00' : undefined,
    });

    setContent('');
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
            เพิ่มโน้ต / บันทึกใหม่
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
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
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          autoFocus
          placeholder="พิมพ์บันทึก ความคิด สุขภาพ หรือสิ่งที่ต้องทำ..."
          className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
        />

        {/* Image Attachment Picker & Previews */}
        <div className="space-y-2">
          <label className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium cursor-pointer hover:bg-black/5 dark:hover:bg-white/10">
            <ImagePlus className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
            <span>แนบรูปภาพ ({images.length}/4)</span>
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
                  <img src={src} alt="รูปแนบ" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="ลบรูป"
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Folder, Topic & Dimension */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="min-h-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2"
          >
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="min-h-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2"
          >
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={dimension}
            onChange={(e) => setDimension(e.target.value as LifeDimension)}
            className="min-h-[38px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2"
          >
            {DIMENSIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.labelTh}
              </option>
            ))}
          </select>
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
              <span>แจ้งเตือนบันทึกนี้</span>
            </span>
            <span className={reminderEnabled ? 'text-[#2F6B4F] dark:text-[#7AC49D]' : 'text-[#5E6B63]'}>
              {reminderEnabled ? 'เปิดอยู่' : 'ปิด'}
            </span>
          </button>

          {reminderEnabled && (
            <div className="flex items-center gap-2 pt-1 text-xs">
              <input
                type="date"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                aria-label="วันที่แจ้งเตือน"
                className="flex-1 h-8 rounded-lg border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 font-mono-num"
              />
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                aria-label="เวลาแจ้งเตือน"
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
          <span>บันทึกโน้ต</span>
        </button>
      </form>
    </div>
  );
};
