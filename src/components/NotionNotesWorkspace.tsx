import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  Edit3,
  Folder,
  FolderPlus,
  Hash,
  ImagePlus,
  Layers,
  Pin,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_JOURNAL_TAGS,
  SHOPPING_CATEGORY_META,
  TODO_PRIORITY_META,
  formatLocalDateKey,
  getFolderLabel,
  getTagLabel,
  inferDimensionFromFolder,
} from '../data/dimensions';
import { compressImageFiles } from '../utils/imageAttachment';
import type {
  AppLanguage,
  BuJoEntry,
  BuJoEntryType,
  ShoppingCategory,
  ShoppingItem,
  TodoItem,
  TodoPriority,
} from '../types/journal';

interface NotionNotesWorkspaceProps {
  entries: BuJoEntry[];
  folders: string[];
  availableTags?: string[];
  language?: AppLanguage;
  initialQuery?: string;
  initialFolder?: string;
  todoList?: TodoItem[];
  onAddTodoItem?: (item: {
    title: string;
    dueDate?: string;
    priority?: TodoPriority;
    tags?: string[];
  }) => void;
  onToggleTodoItem?: (id: string) => void;
  onDeleteTodoItem?: (id: string) => void;
  onClearCompletedTodos?: () => void;
  shoppingList?: ShoppingItem[];
  onAddShoppingItem?: (item: {
    name: string;
    quantity?: string;
    estimatedPrice?: number;
    category?: ShoppingCategory;
  }) => void;
  onToggleShoppingItem?: (id: string) => void;
  onDeleteShoppingItem?: (id: string) => void;
  onClearCheckedShoppingItems?: () => void;
  onAddEntry?: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateEntry: (
    id: string,
    patch: Partial<
      Pick<
        BuJoEntry,
        | 'content'
        | 'topic'
        | 'tags'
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
  onAddTag?: (tagName: string) => void;
  onDeleteEntry: (id: string) => void;
  onJumpToDate: (dateKey: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

const TYPE_LABELS: Record<BuJoEntryType, { labelTh: string; labelEn: string; emoji: string }> = {
  task: { labelTh: 'งาน', labelEn: 'Task', emoji: '✅' },
  priority: { labelTh: 'สำคัญ', labelEn: 'Priority', emoji: '⭐' },
  event: { labelTh: 'นัดหมาย', labelEn: 'Event', emoji: '📅' },
  note: { labelTh: 'โน้ต', labelEn: 'Note', emoji: '📝' },
  idea: { labelTh: 'ไอเดีย', labelEn: 'Idea', emoji: '💡' },
  dream: { labelTh: 'ความฝัน', labelEn: 'Dream', emoji: '🌙' },
  meal: { labelTh: 'มื้ออาหาร', labelEn: 'Meal', emoji: '🍲' },
};

interface SmartJournalTemplate {
  id: string;
  emoji: string;
  titleTh: string;
  titleEn: string;
  type: BuJoEntryType;
  folder: string;
  promptTh: string;
  promptEn: string;
}

const SMART_JOURNAL_TEMPLATES: SmartJournalTemplate[] = [
  {
    id: 'tpl-top3',
    emoji: '🎯',
    titleTh: 'Top 3 วันนี้',
    titleEn: 'Top 3 Today',
    type: 'priority',
    folder: 'งานและโปรเจกต์',
    promptTh: 'Top 3 สิ่งสำคัญวันนี้: 1) ...  2) ...  3) ...',
    promptEn: 'Top 3 priorities today: 1) ...  2) ...  3) ...',
  },
  {
    id: 'tpl-health',
    emoji: '🩺',
    titleTh: 'วัดความดัน/สุขภาพ',
    titleEn: 'Health & BP Log',
    type: 'note',
    folder: 'สุขภาพและความดัน',
    promptTh: 'ค่าความดันวันนี้: ___/___ mmHg · ชีพจร ___ · ความรู้สึก: ',
    promptEn: 'BP today: ___/___ mmHg · Pulse ___ · Feeling: ',
  },
  {
    id: 'tpl-gratitude',
    emoji: '🌿',
    titleTh: 'บันทึกขอบคุณ',
    titleEn: 'Gratitude Note',
    type: 'note',
    folder: 'หน้าหลัก',
    promptTh: 'วันนี้เรื่องดีๆ ที่อยากขอบคุณคือ: ',
    promptEn: 'Something I am grateful for today: ',
  },
  {
    id: 'tpl-idea',
    emoji: '💡',
    titleTh: 'จดไอเดียใหม่',
    titleEn: 'New Idea',
    type: 'idea',
    folder: 'คลังไอเดีย',
    promptTh: 'ไอเดียใหม่: ',
    promptEn: 'New idea: ',
  },
  {
    id: 'tpl-routine',
    emoji: '🏠',
    titleTh: 'เช็กลิสต์บ้าน',
    titleEn: 'Home Checklist',
    type: 'task',
    folder: 'บ้านและกิจวัตร',
    promptTh: 'รายการดูแลบ้านสัปดาห์นี้: ',
    promptEn: 'Home care tasks this week: ',
  },
];

const SHOPPING_CATEGORIES: ShoppingCategory[] = ['home', 'food', 'cat', 'other'];

export const NotionNotesWorkspace: React.FC<NotionNotesWorkspaceProps> = ({
  entries,
  folders,
  availableTags = DEFAULT_JOURNAL_TAGS,
  language = 'th',
  initialQuery = '',
  initialFolder,
  todoList = [],
  onAddTodoItem,
  onToggleTodoItem,
  onDeleteTodoItem,
  onClearCompletedTodos,
  shoppingList = [],
  onAddShoppingItem,
  onToggleShoppingItem,
  onDeleteShoppingItem,
  onClearCheckedShoppingItems,
  onAddEntry,
  onUpdateEntry,
  onAddFolder,
  onAddTag,
  onDeleteEntry,
  onJumpToDate,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const [query, setQuery] = useState(initialQuery);
  const [selectedView, setSelectedView] = useState<
    'all' | 'pinned' | 'reminders' | 'todo' | 'shopping' | string
  >(initialFolder || 'all');
  const [typeFilter, setTypeFilter] = useState<BuJoEntryType | 'all'>('all');
  const [selectedTagFilters, setSelectedTagFilters] = useState<string[]>([]);
  const [layoutMode, setLayoutMode] = useState<'timeline' | 'folders'>('timeline');
  const [newFolderInput, setNewFolderInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState('');
  const [draftImages, setDraftImages] = useState<string[]>([]);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftNewTag, setDraftNewTag] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Smart Journal Quick Composer inside workspace
  const [quickText, setQuickText] = useState('');
  const [quickType, setQuickType] = useState<BuJoEntryType>('note');
  const [quickTags, setQuickTags] = useState<string[]>([]);
  const [quickNewTag, setQuickNewTag] = useState('');

  // To-Do List states
  const [todoTitle, setTodoTitle] = useState('');
  const [todoDueDate, setTodoDueDate] = useState('');
  const [todoPriority, setTodoPriority] = useState<TodoPriority>('medium');
  const [todoTags, setTodoTags] = useState<string[]>([]);
  const [todoFilter, setTodoFilter] = useState<'all' | 'active' | 'done'>('all');

  // Shopping List states
  const [shopName, setShopName] = useState('');
  const [shopQty, setShopQty] = useState('');
  const [shopPrice, setShopPrice] = useState('');
  const [shopCategory, setShopCategory] = useState<ShoppingCategory>('home');
  const [shopFilter, setShopFilter] = useState<ShoppingCategory | 'all'>('all');

  useEffect(() => {
    if (initialQuery !== undefined) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (initialFolder) {
      setSelectedView(initialFolder);
    }
  }, [initialFolder]);

  const allFolders = useMemo(() => {
    const set = new Set(folders);
    entries.forEach((e) => {
      if (e.folder) set.add(e.folder);
    });
    return Array.from(set);
  }, [folders, entries]);

  const allTags = useMemo(() => {
    const set = new Set(availableTags);
    entries.forEach((e) => {
      (e.tags || []).forEach((t) => set.add(t));
    });
    todoList.forEach((t) => {
      (t.tags || []).forEach((tg) => set.add(tg));
    });
    return Array.from(set);
  }, [availableTags, entries, todoList]);

  const toggleTagFilter = (tag: string) => {
    setSelectedTagFilters((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const activeFolderForNewNote =
    selectedView !== 'all' &&
    selectedView !== 'pinned' &&
    selectedView !== 'reminders' &&
    selectedView !== 'todo' &&
    selectedView !== 'shopping'
      ? selectedView
      : 'หน้าหลัก';

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    return [...entries]
      .filter((e) => {
        if (selectedView === 'pinned' && !e.pinned) return false;
        if (selectedView === 'reminders' && !e.reminderEnabled) return false;
        if (
          selectedView !== 'all' &&
          selectedView !== 'pinned' &&
          selectedView !== 'reminders' &&
          selectedView !== 'todo' &&
          selectedView !== 'shopping' &&
          (e.folder || 'หน้าหลัก') !== selectedView
        ) {
          return false;
        }
        if (typeFilter !== 'all' && e.type !== typeFilter) return false;
        if (selectedTagFilters.length > 0) {
          const entryTags = e.tags || [];
          if (!selectedTagFilters.every((tf) => entryTags.includes(tf))) {
            return false;
          }
        }
        if (!q) return true;
        const folderLabelEn = getFolderLabel(e.folder || 'หน้าหลัก', 'en').toLowerCase();
        const tagMatches = (e.tags || []).some(
          (tg) =>
            tg.toLowerCase().includes(q) ||
            getTagLabel(tg, 'en').toLowerCase().includes(q)
        );
        return (
          e.content.toLowerCase().includes(q) ||
          e.topic.toLowerCase().includes(q) ||
          (e.folder || '').toLowerCase().includes(q) ||
          folderLabelEn.includes(q) ||
          tagMatches ||
          e.date.includes(q)
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      });
  }, [entries, query, selectedView, typeFilter, selectedTagFilters]);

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

  // To-Do list stats & filtering
  const activeTodoCount = useMemo(
    () => todoList.filter((item) => !item.done).length,
    [todoList]
  );
  const doneTodoCount = todoList.length - activeTodoCount;
  const filteredTodos = useMemo(() => {
    const priorityRank: Record<TodoPriority, number> = { high: 0, medium: 1, low: 2 };
    return [...todoList]
      .filter((item) => {
        if (todoFilter === 'active') return !item.done;
        if (todoFilter === 'done') return item.done;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return Number(a.done) - Number(b.done);
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [todoList, todoFilter]);

  // Shopping list stats & filtering
  const remainingShopCount = useMemo(
    () => shoppingList.filter((item) => !item.checked).length,
    [shoppingList]
  );
  const checkedShopCount = shoppingList.length - remainingShopCount;
  const totalEstimatedBudget = useMemo(
    () =>
      shoppingList
        .filter((item) => !item.checked)
        .reduce((sum, item) => sum + (item.estimatedPrice || 0), 0),
    [shoppingList]
  );
  const filteredShoppingItems = useMemo(() => {
    return [...shoppingList]
      .filter((item) => (shopFilter === 'all' ? true : item.category === shopFilter))
      .sort((a, b) => Number(a.checked) - Number(b.checked));
  }, [shoppingList, shopFilter]);

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderInput.trim();
    if (!trimmed) return;
    onAddFolder(trimmed);
    setSelectedView(trimmed);
    setNewFolderInput('');
    onActionToast?.(
      isEn ? `Created folder "${trimmed}"` : `สร้างโฟลเดอร์ "${trimmed}" แล้ว`,
      isEn ? 'Ready for your notes' : 'พร้อมสำหรับจัดเก็บโน้ตในหมวดนี้'
    );
  };

  const handleApplyTemplate = (tpl: SmartJournalTemplate) => {
    setQuickText(isEn ? tpl.promptEn : tpl.promptTh);
    setQuickType(tpl.type);
    if (
      selectedView === 'all' ||
      selectedView === 'pinned' ||
      selectedView === 'reminders' ||
      selectedView === 'todo' ||
      selectedView === 'shopping'
    ) {
      setSelectedView(tpl.folder);
    }
  };

  const handleQuickAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddEntry || !quickText.trim()) return;
    onAddEntry({
      date: formatLocalDateKey(),
      type: quickType,
      content: quickText.trim(),
      topic: activeFolderForNewNote,
      tags: quickTags.length > 0 ? quickTags : undefined,
      folder: activeFolderForNewNote,
      dimension: inferDimensionFromFolder(activeFolderForNewNote),
      reminderEnabled: false,
    });
    const folderDisplay = getFolderLabel(activeFolderForNewNote, language);
    onActionToast?.(
      isEn ? 'Note saved to Smart Journal' : 'บันทึกโน้ตลง Smart Journal แล้ว',
      isEn ? `Saved in "${folderDisplay}"` : `เพิ่มเข้าไปในโฟลเดอร์ "${folderDisplay}" แล้ว`
    );
    setQuickText('');
    setQuickTags([]);
    setQuickNewTag('');
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddTodoItem || !todoTitle.trim()) return;
    onAddTodoItem({
      title: todoTitle.trim(),
      dueDate: todoDueDate || undefined,
      priority: todoPriority,
      tags: todoTags.length > 0 ? todoTags : undefined,
    });
    onActionToast?.(
      isEn ? 'Added to To-Do List' : 'เพิ่มรายการ To-Do แล้ว',
      todoTitle.trim()
    );
    setTodoTitle('');
    setTodoDueDate('');
    setTodoTags([]);
  };

  const handleAddShopping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddShoppingItem || !shopName.trim()) return;
    const priceNum = Number(shopPrice);
    onAddShoppingItem({
      name: shopName.trim(),
      quantity: shopQty.trim() || undefined,
      estimatedPrice: !Number.isNaN(priceNum) && priceNum > 0 ? priceNum : undefined,
      category: shopCategory,
    });
    onActionToast?.(
      isEn ? `Added "${shopName.trim()}" to Shopping List` : `เพิ่ม "${shopName.trim()}" ลงรายการซื้อของแล้ว`,
      shopQty.trim() ? `${shopQty.trim()}` : undefined
    );
    setShopName('');
    setShopQty('');
    setShopPrice('');
  };

  const renderEntryCard = (entry: BuJoEntry) => {
    const isEditing = editingId === entry.id;
    const folderName = entry.folder || 'หน้าหลัก';
    const folderDisplay = getFolderLabel(folderName, language);
    const typeMeta = TYPE_LABELS[entry.type];

    return (
      <article
        key={entry.id}
        className="rounded-2xl bg-white dark:bg-[#17211C] bujo-dots border border-black/8 dark:border-white/10 p-4 space-y-2.5"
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
              <span>
                {typeMeta.emoji} {isEn ? typeMeta.labelEn : typeMeta.labelTh}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                {folderDisplay}
              </span>
              {entry.pinned && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#C26D27] font-medium">
                    📌 {isEn ? 'Pinned' : 'ปักหมุด'}
                  </span>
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
                    title={isEn ? 'Attach images' : 'แนบรูปภาพ'}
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
                        tags: draftTags,
                      });
                      setEditingId(null);
                      onActionToast?.(isEn ? 'Note updated' : 'อัปเดตโน้ตแล้ว');
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Save' : 'บันทึก'}</span>
                  </button>
                </div>

                {/* Inline Multi-Tag Editor */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(new Set([...allTags, ...draftTags])).map((tag) => {
                      const active = draftTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setDraftTags((prev) =>
                              prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                            )
                          }
                          className={`min-h-[28px] px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                            active
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                              : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                          }`}
                        >
                          #{getTagLabel(tag, language)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 max-w-xs">
                    <input
                      type="text"
                      value={draftNewTag}
                      onChange={(e) => setDraftNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = draftNewTag.trim().replace(/^#/, '');
                          if (!clean) return;
                          onAddTag?.(clean);
                          setDraftTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                          setDraftNewTag('');
                        }
                      }}
                      placeholder={isEn ? '+ Add tag...' : '+ เพิ่มแท็กใหม่...'}
                      className="flex-1 h-8 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = draftNewTag.trim().replace(/^#/, '');
                        if (!clean) return;
                        onAddTag?.(clean);
                        setDraftTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                        setDraftNewTag('');
                      }}
                      className="h-8 px-2.5 rounded-lg border border-black/12 dark:border-white/15 text-xs font-medium"
                    >
                      +
                    </button>
                  </div>
                </div>

                {draftImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {draftImages.map((src, idx) => (
                      <div
                        key={idx}
                        className="relative w-16 h-16 rounded-xl overflow-hidden border border-black/10"
                      >
                        <img
                          src={src}
                          alt={isEn ? 'Attachment' : 'รูปแนบ'}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={isEn ? 'Remove image' : 'ลบรูปแนบ'}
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
                {entry.tags && entry.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    {entry.tags.map((tg) => (
                      <button
                        key={tg}
                        type="button"
                        onClick={() => {
                          if (!selectedTagFilters.includes(tg)) {
                            setSelectedTagFilters((prev) => [...prev, tg]);
                          }
                        }}
                        className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium hover:underline"
                      >
                        #{getTagLabel(tg, language)}
                      </button>
                    ))}
                  </div>
                )}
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
                          alt={isEn ? `Attachment ${idx + 1}` : `รูปแนบ ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateEntry(entry.id, { pinned: !entry.pinned })}
              title={
                entry.pinned
                  ? isEn
                    ? 'Unpin note'
                    : 'เลิกปักหมุด'
                  : isEn
                  ? 'Pin note'
                  : 'ปักหมุดโน้ต'
              }
              aria-label={isEn ? 'Toggle pin' : 'ปักหมุดโน้ต'}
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
              title={
                entry.reminderEnabled
                  ? isEn
                    ? 'Turn off reminder'
                    : 'ปิดการแจ้งเตือน'
                  : isEn
                  ? 'Turn on reminder'
                  : 'เปิดการแจ้งเตือน'
              }
              aria-label={isEn ? 'Toggle reminder' : 'สลับการแจ้งเตือนโน้ต'}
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
                  : isEn
                  ? 'Off'
                  : 'ปิดเตือน'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingId(entry.id);
                setDraftContent(entry.content);
                setDraftImages(entry.images || []);
                setDraftTags(entry.tags || []);
                setDraftNewTag('');
              }}
              title={isEn ? 'Edit note' : 'แก้ไขโน้ต'}
              aria-label={isEn ? 'Edit note' : 'แก้ไขโน้ต'}
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDeleteEntry(entry.id)}
              title={isEn ? 'Delete note' : 'ลบโน้ต'}
              aria-label={isEn ? 'Delete note' : 'ลบโน้ต'}
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-rose-500/10 hover:text-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Single Folder/Category selector & Reminder Time editor */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8 text-xs">
          <div className="flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-[#5E6B63]" />
            <select
              value={folderName}
              onChange={(e) => {
                const nextFolder = e.target.value;
                onUpdateEntry(entry.id, {
                  folder: nextFolder,
                  topic: nextFolder,
                  dimension: inferDimensionFromFolder(nextFolder),
                });
              }}
              aria-label={isEn ? 'Move to folder' : 'ย้ายโฟลเดอร์โน้ต'}
              className="h-8 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2 text-xs"
            >
              {allFolders.map((f) => (
                <option key={f} value={f}>
                  {isEn ? `Folder: ${getFolderLabel(f, 'en')}` : `โฟลเดอร์: ${f}`}
                </option>
              ))}
            </select>
          </div>

          {entry.reminderEnabled && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#2F6B4F] dark:text-[#7AC49D]">
              <span>{isEn ? 'Remind on' : 'แจ้งเตือนวันที่'}</span>
              <input
                type="date"
                value={entry.reminderDate || entry.date}
                onChange={(e) => onUpdateEntry(entry.id, { reminderDate: e.target.value })}
                aria-label={isEn ? 'Reminder date' : 'วันที่แจ้งเตือน'}
                className="h-7 px-2 rounded-lg border border-[#2F6B4F]/30 bg-transparent font-mono-num text-[11px]"
              />
              <span>{isEn ? 'at' : 'เวลา'}</span>
              <input
                type="time"
                value={entry.reminderTime || '09:00'}
                onChange={(e) => onUpdateEntry(entry.id, { reminderTime: e.target.value })}
                aria-label={isEn ? 'Reminder time' : 'เวลาแจ้งเตือน'}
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
      {/* Digital Planner Notebook Index Sidebar */}
      <aside className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-4">
        <div className="flex items-center gap-2 px-1 pb-2 border-b border-black/6 dark:border-white/8">
          <BookOpen className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
          <span className="text-xs font-semibold tracking-wide">
            {isEn ? 'Smart Journal Index' : 'สารบัญ Smart Journal'}
          </span>
        </div>

        <div className="space-y-1">
          {[
            {
              id: 'all',
              label: isEn
                ? `📚 All Notes (${entries.length})`
                : `📚 โน้ตทั้งหมด (${entries.length})`,
            },
            {
              id: 'pinned',
              label: isEn
                ? `📌 Pinned (${entries.filter((e) => e.pinned).length})`
                : `📌 ปักหมุด (${entries.filter((e) => e.pinned).length})`,
            },
            {
              id: 'reminders',
              label: isEn
                ? `🔔 Reminders (${entries.filter((e) => e.reminderEnabled).length})`
                : `🔔 เปิดแจ้งเตือน (${entries.filter((e) => e.reminderEnabled).length})`,
            },
            {
              id: 'todo',
              label: isEn
                ? `✅ To-Do List (${activeTodoCount})`
                : `✅ สิ่งที่ต้องทำ (${activeTodoCount})`,
            },
            {
              id: 'shopping',
              label: isEn
                ? `🛒 Shopping List (${remainingShopCount})`
                : `🛒 รายการซื้อของ (${remainingShopCount})`,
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
          <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] px-2 pb-1">
            {isEn ? 'Notebook Folders' : 'แท็บโฟลเดอร์สมุด'}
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
                  <span className="truncate">{getFolderLabel(folder, language)}</span>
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
              placeholder={isEn ? '+ New folder...' : '+ เพิ่มโฟลเดอร์ใหม่...'}
              className="flex-1 min-w-0 h-9 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5 text-xs"
            />
            <button
              type="submit"
              aria-label={isEn ? 'Create folder' : 'เพิ่มโฟลเดอร์ใหม่'}
              className="h-9 w-9 rounded-xl bg-[#2F6B4F] text-white flex items-center justify-center shrink-0"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </aside>

      {/* Main Smart Journal Workspace OR To-Do List OR Shopping List Workspace */}
      {selectedView === 'todo' ? (
        <div className="lg:col-span-9 space-y-4">
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center">
                  <CheckSquare className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">
                    {isEn ? 'To-Do List' : 'รายการสิ่งที่ต้องทำ (To-Do List)'}
                  </h2>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                    {isEn
                      ? `${activeTodoCount} remaining · ${doneTodoCount} completed`
                      : `คงเหลือ ${activeTodoCount} รายการ · ทำเสร็จแล้ว ${doneTodoCount} รายการ`}
                  </p>
                </div>
              </div>

              {doneTodoCount > 0 && onClearCompletedTodos && (
                <button
                  type="button"
                  onClick={() => {
                    onClearCompletedTodos();
                    onActionToast?.(
                      isEn ? 'Cleared completed tasks' : 'ล้างรายการที่ทำเสร็จแล้ว'
                    );
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-rose-600 hover:border-rose-300"
                >
                  {isEn ? 'Clear completed' : 'ล้างรายการที่เสร็จแล้ว'}
                </button>
              )}
            </div>

            {onAddTodoItem && (
              <form
                onSubmit={handleAddTodo}
                className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={todoTitle}
                    onChange={(e) => setTodoTitle(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Add a task (e.g., Pay electricity bill, Vet appointment)...'
                        : 'พิมพ์สิ่งที่ต้องทำ เช่น จ่ายค่าน้ำไฟ, พาน้องแมวฉีดวัคซีน...'
                    }
                    className="sm:col-span-6 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm"
                  />
                  <input
                    type="date"
                    value={todoDueDate}
                    onChange={(e) => setTodoDueDate(e.target.value)}
                    aria-label={isEn ? 'Due date' : 'วันครบกำหนด'}
                    className="sm:col-span-3 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs font-mono-num"
                  />
                  <select
                    value={todoPriority}
                    onChange={(e) => setTodoPriority(e.target.value as TodoPriority)}
                    aria-label={isEn ? 'Priority' : 'ระดับความสำคัญ'}
                    className="sm:col-span-3 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                  >
                    {(['high', 'medium', 'low'] as TodoPriority[]).map((p) => (
                      <option key={p} value={p}>
                        {isEn ? TODO_PRIORITY_META[p].labelEn : TODO_PRIORITY_META[p].labelTh}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Multi-Tag selector for To-Do */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1 mr-1">
                    <Hash className="w-3 h-3" />
                    <span>{isEn ? 'Tags:' : 'แท็ก:'}</span>
                  </span>
                  {allTags.slice(0, 10).map((tg) => {
                    const active = todoTags.includes(tg);
                    return (
                      <button
                        key={tg}
                        type="button"
                        onClick={() =>
                          setTodoTags((prev) =>
                            prev.includes(tg) ? prev.filter((x) => x !== tg) : [...prev, tg]
                          )
                        }
                        className={`min-h-[28px] px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                          active
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        #{getTagLabel(tg, language)}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="submit"
                  disabled={!todoTitle.trim()}
                  className="w-full sm:w-auto min-h-[42px] px-5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] disabled:opacity-45 inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Add To-Do' : 'เพิ่มลง To-Do List'}</span>
                </button>
              </form>
            )}

            {/* Status filter */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: isEn ? `All (${todoList.length})` : `ทั้งหมด (${todoList.length})` },
                  { id: 'active', label: isEn ? `To Do (${activeTodoCount})` : `ยังไม่เสร็จ (${activeTodoCount})` },
                  { id: 'done', label: isEn ? `Done (${doneTodoCount})` : `เสร็จแล้ว (${doneTodoCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTodoFilter(f.id)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors ${
                    todoFilter === f.id
                      ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTodos.length === 0 ? (
            <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-2">
              <CheckSquare className="w-7 h-7 text-[#5E6B63] mx-auto" />
              <p className="text-sm font-medium">
                {isEn ? 'No tasks here yet' : 'ยังไม่มีรายการสิ่งที่ต้องทำในหมวดนี้'}
              </p>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Add your next task above and check it off as you go.'
                  : 'พิมพ์สิ่งที่ต้องทำด้านบนแล้วค่อยๆ ติ๊กถูกเมื่อทำเสร็จได้เลย'}
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
              {filteredTodos.map((item) => {
                const pMeta = TODO_PRIORITY_META[item.priority] || TODO_PRIORITY_META.medium;
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTodoItem?.(item.id)}
                      className="flex items-start gap-3 min-w-0 flex-1 text-left min-h-[44px]"
                    >
                      <span
                        className={`w-6 h-6 mt-0.5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          item.done
                            ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                            : 'border-black/20 dark:border-white/25'
                        }`}
                      >
                        {item.done && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div
                          className={`text-sm font-medium ${
                            item.done ? 'line-through opacity-50' : ''
                          }`}
                        >
                          {item.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          <span className={`inline-flex items-center gap-1 font-medium ${pMeta.textClass}`}>
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: pMeta.dotColor }}
                            />
                            {isEn ? pMeta.labelEn : pMeta.labelTh}
                          </span>
                          {item.dueDate && (
                            <span className="inline-flex items-center gap-1 font-mono-num">
                              <Calendar className="w-3 h-3" />
                              {item.dueDate}
                            </span>
                          )}
                          {item.tags && item.tags.length > 0 && (
                            <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                              {item.tags.map((tg) => `#${getTagLabel(tg, language)}`).join(' ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {onDeleteTodoItem && (
                      <button
                        type="button"
                        onClick={() => onDeleteTodoItem(item.id)}
                        aria-label={isEn ? 'Delete task' : 'ลบรายการ'}
                        className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-rose-500/10 hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : selectedView === 'shopping' ? (
        <div className="lg:col-span-9 space-y-4">
          {/* Shopping List Header */}
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold">
                    {isEn ? 'Shopping List' : 'รายการซื้อของ (Shopping List)'}
                  </h2>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                    {isEn
                      ? `${remainingShopCount} to buy · ${checkedShopCount} bought`
                      : `ต้องซื้ออีก ${remainingShopCount} รายการ · ซื้อแล้ว ${checkedShopCount} รายการ`}
                    {totalEstimatedBudget > 0 &&
                      (isEn
                        ? ` · Est. ฿${totalEstimatedBudget.toLocaleString('en-US')}`
                        : ` · งบประมาณ ${totalEstimatedBudget.toLocaleString('th-TH')} ฿`)}
                  </p>
                </div>
              </div>

              {checkedShopCount > 0 && onClearCheckedShoppingItems && (
                <button
                  type="button"
                  onClick={() => {
                    onClearCheckedShoppingItems();
                    onActionToast?.(
                      isEn ? 'Cleared bought items' : 'ล้างรายการที่ซื้อแล้วเรียบร้อย'
                    );
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-rose-600 hover:border-rose-300"
                >
                  {isEn ? 'Clear bought items' : 'ล้างรายการที่ซื้อแล้ว'}
                </button>
              )}
            </div>

            {/* Add Shopping Item Form */}
            {onAddShoppingItem && (
              <form
                onSubmit={handleAddShopping}
                className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Item to buy (e.g., Cat litter, Oat milk, Eggs)...'
                        : 'ชื่อของที่ต้องซื้อ เช่น ทรายแมว, ไข่ไก่, น้ำยาล้างจาน...'
                    }
                    className="sm:col-span-5 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={shopQty}
                    onChange={(e) => setShopQty(e.target.value)}
                    placeholder={isEn ? 'Qty (e.g. 2 bags)' : 'จำนวน (เช่น 2 ถุง)'}
                    className="sm:col-span-2 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={shopPrice}
                    onChange={(e) => setShopPrice(e.target.value)}
                    placeholder={isEn ? 'Est. ฿' : 'ราคาประมาณ (฿)'}
                    className="sm:col-span-2 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
                  />
                  <select
                    value={shopCategory}
                    onChange={(e) => setShopCategory(e.target.value as ShoppingCategory)}
                    aria-label={isEn ? 'Shopping category' : 'หมวดหมู่รายการซื้อของ'}
                    className="sm:col-span-3 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
                  >
                    {SHOPPING_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {SHOPPING_CATEGORY_META[cat].emoji}{' '}
                        {isEn
                          ? SHOPPING_CATEGORY_META[cat].labelEn
                          : SHOPPING_CATEGORY_META[cat].labelTh}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={!shopName.trim()}
                  className="w-full sm:w-auto min-h-[42px] px-5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] disabled:opacity-45 inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Add to Shopping List' : 'เพิ่มลงรายการซื้อของ'}</span>
                </button>
              </form>
            )}

            {/* Category filter bar */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShopFilter('all')}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors ${
                  shopFilter === 'all'
                    ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                    : 'bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                {isEn ? `All (${shoppingList.length})` : `ทั้งหมด (${shoppingList.length})`}
              </button>
              {SHOPPING_CATEGORIES.map((cat) => {
                const meta = SHOPPING_CATEGORY_META[cat];
                const cnt = shoppingList.filter((i) => i.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setShopFilter(cat)}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors ${
                      shopFilter === cat
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {meta.emoji} {isEn ? meta.labelEn : meta.labelTh} ({cnt})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shopping Items List */}
          {filteredShoppingItems.length === 0 ? (
            <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-2">
              <ShoppingCart className="w-7 h-7 text-[#5E6B63] mx-auto" />
              <p className="text-sm font-medium">
                {isEn ? 'No items in this shopping list yet' : 'ยังไม่มีรายการซื้อของในหมวดนี้'}
              </p>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Add groceries, home essentials, or cat treats above.'
                  : 'เพิ่มของใช้ในบ้าน อาหาร หรือขนมน้องแมวไว้ด้านบนได้เลย'}
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
              {filteredShoppingItems.map((item) => {
                const catMeta = SHOPPING_CATEGORY_META[item.category] || SHOPPING_CATEGORY_META.other;
                return (
                  <div
                    key={item.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleShoppingItem?.(item.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[44px]"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          item.checked
                            ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                            : 'border-black/20 dark:border-white/25'
                        }`}
                      >
                        {item.checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium truncate ${
                            item.checked ? 'line-through opacity-50' : ''
                          }`}
                        >
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {catMeta.emoji} {isEn ? catMeta.labelEn : catMeta.labelTh}
                          {item.quantity ? ` · ${item.quantity}` : ''}
                          {item.estimatedPrice
                            ? ` · ฿${item.estimatedPrice.toLocaleString(isEn ? 'en-US' : 'th-TH')}`
                            : ''}
                        </div>
                      </div>
                    </button>

                    {onDeleteShoppingItem && (
                      <button
                        type="button"
                        onClick={() => onDeleteShoppingItem(item.id)}
                        aria-label={isEn ? 'Delete item' : 'ลบรายการ'}
                        className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-rose-500/10 hover:text-rose-600 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="lg:col-span-9 space-y-4">
          {/* Search + Single Clean Type Filter Strip */}
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5E6B63] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Search notes or #tags (e.g. #health, ideas, 2026-11)...'
                      : 'ค้นหาโน้ตหรือ #แท็ก เช่น #สุขภาพ, ความดัน, ไอเดีย, 2026-11...'
                  }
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
                  {isEn ? 'By Date' : 'เรียงตามวันที่'}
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
                  <span>{isEn ? 'By Folder' : 'จัดกลุ่มโฟลเดอร์'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as BuJoEntryType | 'all')}
                aria-label={isEn ? 'Filter by note type' : 'กรองตามประเภทโน้ต'}
                className="h-9 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-2.5"
              >
                <option value="all">{isEn ? 'Type: All' : 'ประเภท: ทั้งหมด'}</option>
                {(Object.keys(TYPE_LABELS) as BuJoEntryType[]).map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t].emoji}{' '}
                    {isEn ? TYPE_LABELS[t].labelEn : TYPE_LABELS[t].labelTh}
                  </option>
                ))}
              </select>

              {selectedTagFilters.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTagFilters([])}
                  className="h-9 px-2.5 rounded-xl border border-black/10 dark:border-white/15 text-[11px] text-[#5E6B63] hover:text-rose-600"
                >
                  {isEn ? 'Clear tag filter' : 'ล้างตัวกรองแท็ก'} ({selectedTagFilters.length})
                </button>
              )}

              <span className="text-[#5E6B63] dark:text-[#98A69D] ml-auto font-mono-num">
                {isEn
                  ? `${filteredEntries.length} notes found`
                  : `พบ ${filteredEntries.length} รายการ`}
              </span>
            </div>

            {/* Multi-Tag Filter Bar */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-black/6 dark:border-white/8">
              <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1 mr-1">
                <Hash className="w-3 h-3" />
                <span>{isEn ? 'Filter by tags:' : 'กรองตามแท็ก:'}</span>
              </span>
              {allTags.map((tg) => {
                const active = selectedTagFilters.includes(tg);
                return (
                  <button
                    key={tg}
                    type="button"
                    onClick={() => toggleTagFilter(tg)}
                    className={`min-h-[28px] px-2.5 rounded-xl text-[11px] font-medium border transition-colors ${
                      active
                        ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]'
                    }`}
                  >
                    #{getTagLabel(tg, language)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Smart Journal 1-Click Templates + Quick Note Bar */}
          {onAddEntry && (
            <div className="bg-[#FAF6EC] dark:bg-[#141E19] border border-black/8 dark:border-white/10 rounded-3xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? `Smart Journal Templates (saves to "${getFolderLabel(activeFolderForNewNote, 'en')}")`
                      : `เทมเพลต Smart Journal (แตะเพื่อเริ่มจดในโฟลเดอร์ "${activeFolderForNewNote}")`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {SMART_JOURNAL_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/10 hover:border-[#2F6B4F] text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
                  >
                    <span aria-hidden="true">{tpl.emoji}</span>
                    <span>{isEn ? tpl.titleEn : tpl.titleTh}</span>
                  </button>
                ))}
              </div>

              <form onSubmit={handleQuickAddNote} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    placeholder={
                      isEn
                        ? `Write a quick note in "${getFolderLabel(activeFolderForNewNote, 'en')}" or pick a template...`
                        : `จดโน้ตด่วนลงใน "${activeFolderForNewNote}" หรือเลือกเทมเพลตด้านบน...`
                    }
                    className="flex-1 min-h-[42px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-2xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isEn ? 'Add Note' : 'เพิ่มโน้ต'}</span>
                  </button>
                </div>

                {/* Multi-Tag selector for quick note */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1">
                    <Hash className="w-3 h-3" />
                    <span>{isEn ? 'Tags:' : 'ติดแท็ก:'}</span>
                  </span>
                  {allTags.slice(0, 9).map((tg) => {
                    const active = quickTags.includes(tg);
                    return (
                      <button
                        key={tg}
                        type="button"
                        onClick={() =>
                          setQuickTags((prev) =>
                            prev.includes(tg) ? prev.filter((x) => x !== tg) : [...prev, tg]
                          )
                        }
                        className={`min-h-[28px] px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                          active
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        #{getTagLabel(tg, language)}
                      </button>
                    );
                  })}
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={quickNewTag}
                      onChange={(e) => setQuickNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = quickNewTag.trim().replace(/^#/, '');
                          if (!clean) return;
                          onAddTag?.(clean);
                          setQuickTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                          setQuickNewTag('');
                        }
                      }}
                      placeholder={isEn ? '+ Tag' : '+ แท็กใหม่'}
                      className="w-24 h-7 rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-[11px]"
                    />
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Results */}
          {filteredEntries.length === 0 ? (
            <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-2">
              <Search className="w-7 h-7 text-[#5E6B63] mx-auto" />
              <p className="text-sm font-medium">
                {isEn ? 'No matching notes found' : 'ไม่พบโน้ตที่ตรงกับคำค้นหา'}
              </p>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Try another search term or pick a different folder from the sidebar.'
                  : 'ลองเปลี่ยนคำค้นหาหรือเลือกดูจากโฟลเดอร์อื่นทางด้านซ้าย'}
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
                    <h3 className="text-sm font-semibold">
                      {getFolderLabel(folderName, language)}
                    </h3>
                    <span className="text-xs font-mono-num text-[#5E6B63]">({items.length})</span>
                  </div>
                  <div className="space-y-2.5">{items.map(renderEntryCard)}</div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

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
              aria-label={isEn ? 'Close preview' : 'ปิดภาพตัวอย่าง'}
              className="absolute -top-10 right-0 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt={isEn ? 'Note attachment' : 'ภาพประกอบโน้ต'}
              className="w-full max-h-[82vh] object-contain rounded-2xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
