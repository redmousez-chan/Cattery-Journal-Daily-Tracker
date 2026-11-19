import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Edit3,
  Folder,
  FolderPlus,
  ImagePlus,
  Layers,
  Pin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DIMENSION_MAP, DIMENSIONS } from '../data/dimensions';
import { compressImageFiles } from '../utils/imageAttachment';
import type { BuJoEntry, BuJoEntryType, LifeDimension } from '../types/journal';

interface NotionNotesWorkspaceProps {
  entries: BuJoEntry[];
  folders: string[];
  onUpdateEntry: (
    id: string,
    patch: Partial<
      Pick<
        BuJoEntry,
        | 'content'
        | 'topic'
        | 'folder'
        | 'pinned'
        | 'images'
        | 'reminderEnabled'
        | 'reminderDate'
        | 'reminderTime'
        | 'dimension'
      >
    >
  ) => void;
  onAddFolder: (folderName: string) => void;
  onDeleteEntry: (id: string) => void;
  onJumpToDate: (dateKey: string) => void;
}

const TYPE_LABELS: Record<BuJoEntryType, string> = {
  task: 'งาน',
  priority: 'สำคัญ',
  event: 'นัดหมาย',
  note: 'โน้ต',
  idea: 'ไอเดีย',
  dream: 'ความฝัน',
  meal: 'มื้ออาหาร',
};

export const NotionNotesWorkspace: React.FC<NotionNotesWorkspaceProps> = ({
  entries,
  folders,
  onUpdateEntry,
  onAddFolder,
  onDeleteEntry,
  onJumpToDate,
}) => {
  const [query, setQuery] = useState('');
  const [selectedView, setSelectedView] = useState<'all' | 'pinned' | 'reminders' | string>('all');
  const [typeFilter, setTypeFilter] = useState<BuJoEntryType | 'all'>('all');
  const [dimensionFilter, setDimensionFilter] = useState<LifeDimension | 'all'>('all');
  const [layoutMode, setLayoutMode] = useState<'timeline' | 'folders'>('timeline');
  const [newFolderInput, setNewFolderInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState('');
  const [draftImages, setDraftImages] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const allFolders = useMemo(() => {
    const set = new Set(folders);
    entries.forEach((e) => {
      if (e.folder) set.add(e.folder);
    });
    return Array.from(set);
  }, [folders, entries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...entries]
      .filter((e) => {
        if (selectedView === 'pinned' && !e.pinned) return false;
        if (selectedView === 'reminders' && !e.reminderEnabled) return false;
        if (
          selectedView !== 'all' &&
          selectedView !== 'pinned' &&
          selectedView !== 'reminders' &&
          (e.folder || 'หน้าหลัก') !== selectedView
        ) {
          return false;
        }
        if (typeFilter !== 'all' && e.type !== typeFilter) return false;
        if (dimensionFilter !== 'all' && e.dimension !== dimensionFilter) return false;
        if (!q) return true;
        return (
          e.content.toLowerCase().includes(q) ||
          e.topic.toLowerCase().includes(q) ||
          (e.folder || '').toLowerCase().includes(q) ||
          e.date.includes(q)
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      });
  }, [entries, query, selectedView, typeFilter, dimensionFilter]);

  const groupedByFolder = useMemo(() => {
    const map = new Map<string, BuJoEntry[]>();
    for (const entry of filteredEntries) {
      const f = entry.folder || 'หน้าหลัก';
      const arr = map.get(f) || [];
      arr.push(entry);
      map.set(f, arr);
    }
    return Array.from(map.entries());
  }, [filteredEntries]);

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderInput.trim()) return;
    onAddFolder(newFolderInput.trim());
    setSelectedView(newFolderInput.trim());
    setNewFolderInput('');
  };

  const renderEntryCard = (entry: BuJoEntry) => {
    const isEditing = editingId === entry.id;
    const dim = entry.dimension ? DIMENSION_MAP[entry.dimension] : null;
    const folderName = entry.folder || 'หน้าหลัก';

    return (
      <article
        key={entry.id}
        className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              <button
                type="button"
                onClick={() => onJumpToDate(entry.date)}
                className="font-mono-num font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
              >
                {entry.date}
              </button>
              <span aria-hidden="true">·</span>
              <span>{TYPE_LABELS[entry.type]}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.topic}</span>
              {dim && (
                <>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: dim.accentHex }}>{dim.labelTh}</span>
                </>
              )}
              {entry.pinned && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#C26D27] font-medium">ปักหมุด</span>
                </>
              )}
            </div>

            {isEditing ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    autoFocus
                    className="flex-1 min-h-[40px] rounded-xl border border-black/15 dark:border-white/20 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
                  />
                  <label
                    title="แนบรูปภาพ"
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-black/15 dark:border-white/20 flex items-center justify-center cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <ImagePlus className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        if (!e.target.files) return;
                        const imgs = await compressImageFiles(e.target.files, 4);
                        setDraftImages((prev) => [...prev, ...imgs].slice(0, 4));
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateEntry(entry.id, {
                        content: draftContent.trim() || entry.content,
                        images: draftImages,
                      });
                      setEditingId(null);
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>บันทึก</span>
                  </button>
                </div>

                {draftImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {draftImages.map((src, idx) => (
                      <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-black/10">
                        <img src={src} alt="รูปแนบ" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="ลบรูปแนบ"
                          className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <p
                  className={`text-sm leading-relaxed ${
                    entry.status === 'done' ? 'line-through opacity-60' : 'font-medium'
                  }`}
                >
                  {entry.content}
                </p>
                {entry.images && entry.images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {entry.images.map((src, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPreviewImage(src)}
                        className="w-20 h-20 rounded-xl overflow-hidden border border-black/10 dark:border-white/15 hover:opacity-90 transition-opacity"
                      >
                        <img
                          src={src}
                          alt={`รูปแนบ ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action buttons: Pin, Reminder toggle, Edit, Delete */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateEntry(entry.id, { pinned: !entry.pinned })}
              title={entry.pinned ? 'เลิกปักหมุด' : 'ปักหมุดโน้ต'}
              aria-label="ปักหมุดโน้ต"
              className={`min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center transition-colors ${
                entry.pinned
                  ? 'bg-amber-500/15 text-[#C26D27]'
                  : 'text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateEntry(entry.id, {
                  reminderEnabled: !entry.reminderEnabled,
                  reminderDate: entry.reminderDate || entry.date,
                  reminderTime: entry.reminderTime || entry.time || '09:00',
                })
              }
              title={entry.reminderEnabled ? 'ปิดการแจ้งเตือน' : 'เปิดการแจ้งเตือน'}
              aria-label="สลับการแจ้งเตือนโน้ต"
              className={`min-h-[36px] px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-medium transition-colors ${
                entry.reminderEnabled
                  ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                  : 'text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              {entry.reminderEnabled ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {entry.reminderEnabled
                  ? `${(entry.reminderDate || entry.date).slice(5)} ${entry.reminderTime || '09:00'}`
                  : 'ปิดเตือน'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingId(entry.id);
                setDraftContent(entry.content);
                setDraftImages(entry.images || []);
              }}
              title="แก้ไขโน้ต"
              aria-label="แก้ไขโน้ต"
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDeleteEntry(entry.id)}
              title="ลบโน้ต"
              aria-label="ลบโน้ต"
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-rose-500/10 hover:text-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Folder selector & Reminder Time editor */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8 text-xs">
          <div className="flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-[#5E6B63]" />
            <select
              value={folderName}
              onChange={(e) => onUpdateEntry(entry.id, { folder: e.target.value })}
              aria-label="ย้ายโฟลเดอร์โน้ต"
              className="h-8 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2 text-xs"
            >
              {allFolders.map((f) => (
                <option key={f} value={f}>
                  โฟลเดอร์: {f}
                </option>
              ))}
            </select>
          </div>

          {entry.reminderEnabled && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#2F6B4F] dark:text-[#7AC49D]">
              <span>แจ้งเตือนวันที่</span>
              <input
                type="date"
                value={entry.reminderDate || entry.date}
                onChange={(e) => onUpdateEntry(entry.id, { reminderDate: e.target.value })}
                aria-label="วันที่แจ้งเตือน"
                className="h-7 px-2 rounded-lg border border-[#2F6B4F]/30 bg-transparent font-mono-num text-[11px]"
              />
              <span>เวลา</span>
              <input
                type="time"
                value={entry.reminderTime || '09:00'}
                onChange={(e) => onUpdateEntry(entry.id, { reminderTime: e.target.value })}
                aria-label="เวลาแจ้งเตือน"
                className="h-7 px-2 rounded-lg border border-[#2F6B4F]/30 bg-transparent font-mono-num text-[11px]"
              />
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Notion-style Sidebar: Views & Folders */}
      <aside className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] px-2 pb-1">
            มุมมองด่วน
          </div>
          {[
            { id: 'all', label: `โน้ตและบันทึกทั้งหมด (${entries.length})` },
            {
              id: 'pinned',
              label: `ปักหมุด (${entries.filter((e) => e.pinned).length})`,
            },
            {
              id: 'reminders',
              label: `เปิดแจ้งเตือน (${entries.filter((e) => e.reminderEnabled).length})`,
            },
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setSelectedView(v.id)}
              className={`w-full min-h-[38px] px-3 rounded-xl text-xs font-medium text-left transition-colors ${
                selectedView === v.id
                  ? 'bg-[#2F6B4F] text-white'
                  : 'hover:bg-black/5 dark:hover:bg-white/5 text-[#1A2620] dark:text-[#EDF2EE]'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="space-y-1 pt-2 border-t border-black/6 dark:border-white/8">
          <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] px-2 pb-1">
            โฟลเดอร์จัดระเบียบ (แบบ Notion)
          </div>
          {allFolders.map((folder) => {
            const count = entries.filter((e) => (e.folder || 'หน้าหลัก') === folder).length;
            const active = selectedView === folder;
            return (
              <button
                key={folder}
                type="button"
                onClick={() => setSelectedView(folder)}
                className={`w-full min-h-[38px] px-3 rounded-xl text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{folder}</span>
                </span>
                <span className="text-[11px] font-mono-num opacity-70">{count}</span>
              </button>
            );
          })}

          <form onSubmit={handleCreateFolder} className="pt-2 flex gap-1.5">
            <input
              type="text"
              value={newFolderInput}
              onChange={(e) => setNewFolderInput(e.target.value)}
              placeholder="+ ชื่อโฟลเดอร์ใหม่..."
              className="flex-1 min-w-0 h-9 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-xs"
            />
            <button
              type="submit"
              aria-label="เพิ่มโฟลเดอร์ใหม่"
              className="h-9 w-9 rounded-xl bg-[#2F6B4F] text-white flex items-center justify-center shrink-0"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </aside>

      {/* Main Search & Organized Notes Feed */}
      <div className="lg:col-span-9 space-y-4">
        {/* Search + Filters */}
        <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5E6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาโน้ตย้อนหลัง เช่น ความดัน, ซักผ้า, ไอเดีย, วันที่ 2026-11..."
                className="w-full min-h-[44px] rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-10 pr-4 text-sm"
              />
            </div>

            <div className="inline-flex p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 shrink-0 self-start">
              <button
                type="button"
                onClick={() => setLayoutMode('timeline')}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium ${
                  layoutMode === 'timeline'
                    ? 'bg-white dark:bg-[#17211C] shadow-sm'
                    : 'text-[#5E6B63]'
                }`}
              >
                เรียงตามวันที่
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('folders')}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium flex items-center gap-1 ${
                  layoutMode === 'folders'
                    ? 'bg-white dark:bg-[#17211C] shadow-sm'
                    : 'text-[#5E6B63]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>จัดกลุ่มโฟลเดอร์</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="h-9 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5"
            >
              <option value="all">ประเภท: ทั้งหมด</option>
              {(Object.keys(TYPE_LABELS) as BuJoEntryType[]).map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABELS[t]}
                </option>
              ))}
            </select>

            <select
              value={dimensionFilter}
              onChange={(e) => setDimensionFilter(e.target.value as any)}
              className="h-9 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5"
            >
              <option value="all">มิติชีวิต: ทั้งหมด</option>
              {DIMENSIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.labelTh}
                </option>
              ))}
            </select>

            <span className="text-[#5E6B63] dark:text-[#98A69D] ml-auto font-mono-num">
              พบ {filteredEntries.length} รายการ
            </span>
          </div>
        </div>

        {/* Results */}
        {filteredEntries.length === 0 ? (
          <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-2">
            <Search className="w-7 h-7 text-[#5E6B63] mx-auto" />
            <p className="text-sm font-medium">ไม่พบโน้ตที่ตรงกับคำค้นหา</p>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
              ลองเปลี่ยนคำค้นหาหรือเลือกดูจากโฟลเดอร์อื่นทางด้านซ้าย
            </p>
          </div>
        ) : layoutMode === 'timeline' ? (
          <div className="space-y-3">{filteredEntries.map(renderEntryCard)}</div>
        ) : (
          <div className="space-y-5">
            {groupedByFolder.map(([folderName, items]) => (
              <section key={folderName} className="space-y-2.5">
                <div className="flex items-center gap-2 px-1">
                  <Folder className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                  <h3 className="text-sm font-semibold">{folderName}</h3>
                  <span className="text-xs font-mono-num text-[#5E6B63]">({items.length})</span>
                </div>
                <div className="space-y-2.5">{items.map(renderEntryCard)}</div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Image Lightbox Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              aria-label="ปิดภาพตัวอย่าง"
              className="absolute -top-10 right-0 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt="ภาพประกอบโน้ต"
              className="w-full max-h-[82vh] object-contain rounded-2xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
