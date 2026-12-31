import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Edit3,
  ExternalLink,
  Folder,
  FolderInput,
  FolderPlus,
  Hash,
  ImagePlus,
  LayoutGrid,
  Link2,
  List,
  Lock,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_JOURNAL_TAGS,
  DEFAULT_NOTION_FOLDERS,
  FREQUENT_SHOPPING_GUIDES,
  SHOPPING_CATEGORY_META,
  TODO_PRIORITY_META,
  formatLocalDateKey,
  getFolderLabel,
  getTagLabel,
  inferAutoTags,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
  normalizeVaultFolderName,
} from '../data/dimensions';
import {
  FREE_MAX_COLLECTIONS,
  FREE_MAX_COLLECTION_ITEMS,
  type ProPaywallReason,
} from '../services/proEntitlement';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  BUJO_IMAGE_MAX_WIDTH,
  BUJO_IMAGE_QUALITY,
  compressImageFiles,
} from '../utils/imageAttachment';
import {
  deduplicateShoppingItems,
  mapLocalShoppingItem,
  type UnifiedShoppingDisplayItem,
} from '../utils/shoppingMatcher';
import { EntryEditModal } from './EntryEditModal';
import { RichArticleContent } from './RichArticleContent';
import {
  getArticleDisplaySummary,
  getEntryPreviewImages,
  isRichArticleEntry,
} from '../utils/richTextHtml';
import type { PageTipId } from '../utils/pageTips';
import type {
  AppLanguage,
  BuJoEntry,
  BuJoEntryType,
  DatabaseFieldDef,
  DatabaseFieldType,
  DatabaseTemplateId,
  DatabaseViewMode,
  FamilyRoom,
  FinanceTransaction,
  FolderDatabaseConfig,
  ShoppingCategory,
  ShoppingItem,
  ShoppingScope,
  TodoItem,
  TodoPriority,
} from '../types/journal';

interface NotionNotesWorkspaceProps {
  entries: BuJoEntry[];
  folders: string[];
  folderDatabases?: Record<string, FolderDatabaseConfig>;
  availableTags?: string[];
  transactions?: FinanceTransaction[];
  hideFinancialAmounts?: boolean;
  onOpenFinance?: () => void;
  language?: AppLanguage;
  initialQuery?: string;
  initialFolder?: string;
  initialFolderNonce?: number;
  directFeatureMode?: boolean;
  todoList?: TodoItem[];
  onAddTodoItem?: (item: {
    title: string;
    dueDate?: string;
    priority?: TodoPriority;
    tags?: string[];
  }) => void;
  onUpdateTodoItem?: (
    todoId: string,
    patch: Partial<Pick<TodoItem, 'title' | 'dueDate' | 'priority' | 'tags'>>
  ) => void;
  onToggleTodoItem?: (id: string) => void;
  onDeleteTodoItem?: (id: string) => void;
  onClearCompletedTodos?: () => void;
  shoppingList?: ShoppingItem[];
  onAddShoppingItem?: (item: {
    name: string;
    quantity?: string;
    estimatedPrice?: number;
    category?: ShoppingCategory;
    scope?: ShoppingScope;
    logExpenseNow?: boolean;
    expenseCategory?: string;
  }) => void;
  onUpdateShoppingItem?: (
    itemId: string,
    patch: Partial<Pick<ShoppingItem, 'name' | 'quantity' | 'estimatedPrice' | 'category' | 'scope'>>
  ) => void;
  onToggleShoppingItem?: (id: string) => void;
  onDeleteShoppingItem?: (id: string) => void;
  onClearCheckedShoppingItems?: () => void;
  familyRoom?: FamilyRoom | null;
  onAddFamilyHouseItem?: (item: { title: string; kind: 'shopping' | 'meal' }) => Promise<void> | void;
  onToggleFamilyHouseItem?: (itemId: string) => Promise<void> | void;
  onDeleteFamilyHouseItem?: (itemId: string) => Promise<void> | void;
  onOpenFamilyManage?: () => void;
  onAddEntry?: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onUpdateEntry: (
    id: string,
    patch: Partial<
      Pick<
        BuJoEntry,
        | 'content'
        | 'type'
        | 'date'
        | 'topic'
        | 'tags'
        | 'folder'
        | 'pinned'
        | 'images'
        | 'reminderEnabled'
        | 'reminderDate'
        | 'reminderTime'
        | 'remindBeforeMinutes'
        | 'recurrenceFreq'
        | 'recurrenceWeekdays'
        | 'recurrenceEndType'
        | 'recurrenceCount'
        | 'recurrenceUntil'
        | 'dimension'
        | 'mealPeriod'
        | 'expenseAmount'
        | 'expenseCategory'
        | 'customProps'
      >
    >
  ) => void;
  onToggleEntryDone?: (id: string, nextDone: boolean) => void;
  onAddFolder: (folderName: string) => void;
  onDeleteFolder?: (folderName: string) => void;
  onUpdateFolderDatabase?: (folderName: string, config: FolderDatabaseConfig) => void;
  onAddTag?: (tagName: string) => void;
  onDeleteEntry: (id: string) => void;
  onJumpToDate: (dateKey: string) => void;
  onActiveTipChange?: (tipId: PageTipId | null) => void;
  onActionToast?: (title: string, detail?: string) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

const VIRTUAL_HUB = '__HUB__';
const VIRTUAL_ALL = '__ALL__';
const VIRTUAL_TODO = '__TODO__';
const VIRTUAL_SHOPPING = '__SHOPPING__';
const PAGE_SIZE = 20;
const CORE_FILTER_FOLDERS = ['คลังของสะสม', 'งานและโปรเจกต์', 'สุขภาพ', 'การเงิน', 'คลังไอเดีย'];
const DEFAULT_STARTER_FOLDER_SET = new Set<string>(DEFAULT_NOTION_FOLDERS);
const VIEW_PREFS_STORAGE_KEY = 'cattery_db_view_modes_v1';

function loadSavedViewModePrefs(): Record<string, DatabaseViewMode> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(VIEW_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, DatabaseViewMode> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (val === 'list' || val === 'gallery' || val === 'checklist') {
        result[key] = val;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function saveViewModePrefs(prefs: Record<string, DatabaseViewMode>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VIEW_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function saveDatabaseViewModePref(folderName: string, mode: DatabaseViewMode): void {
  const current = loadSavedViewModePrefs();
  saveViewModePrefs({ ...current, [folderName]: mode });
}

interface DatabaseTemplatePreset {
  id: DatabaseTemplateId;
  emoji: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  defaultFolderTh: string;
  defaultFolderEn: string;
  defaultViewMode: DatabaseViewMode;
  fields: DatabaseFieldDef[];
}

const COLLECTION_STATUS_OPTIONS = ['สะสมแล้ว', 'อยากได้', 'กำลังอ่าน/ดู', 'จบแล้ว'];

const NOTION_FIELD_EN_LABELS: Record<string, string> = {
  'รายละเอียดเพิ่มเติม / ผู้แต่ง / ช่องทาง': 'Details / Creator / Source',
  'ลิงก์อ้างอิง (URL)': 'Reference Link (URL)',
  'สถานะ': 'Status',
  'คะแนนความประทับใจ': 'Rating',
  'ราคา': 'Price',
  'หมวด / ร้าน': 'Category / Store',
  'ความสำคัญ': 'Priority',
  'กำหนดส่ง': 'Due Date',
};

const NOTION_OPTION_EN_LABELS: Record<string, string> = {
  'สะสมแล้ว': 'Collected',
  'อยากได้': 'Wishlist',
  'กำลังอ่าน/ดู': 'In Progress',
  'จบแล้ว': 'Completed',
  'ดูจบแล้ว': 'Watched',
  'กำลังดู': 'Watching',
  'อยากดู': 'Want to Watch',
  'เคยไปแล้ว': 'Visited',
  'อยากไป': 'Want to Visit',
  'บันทึกใหม่': 'New Note',
  'กำลังสรุป': 'Summarizing',
  'เก็บเข้าคลัง': 'Archived',
  'ของใช้': 'Household',
  'อาหาร': 'Food',
  'ของแมว': 'Cat Supplies',
  'ออนไลน์': 'Online',
  'สูง': 'High',
  'ปกติ': 'Medium',
  'ต่ำ': 'Low',
};

function getNotionFieldLabel(name: string, isEn: boolean): string {
  return isEn ? NOTION_FIELD_EN_LABELS[name] || name : name;
}

function getNotionOptionLabel(opt: string, isEn: boolean): string {
  return isEn ? NOTION_OPTION_EN_LABELS[opt] || opt : opt;
}

const COLLECTION_DEFAULT_FIELDS: DatabaseFieldDef[] = [
  { id: 'creator', name: 'รายละเอียดเพิ่มเติม / ผู้แต่ง / ช่องทาง', type: 'text' },
  { id: 'link', name: 'ลิงก์อ้างอิง (URL)', type: 'url' },
  {
    id: 'progress',
    name: 'สถานะ',
    type: 'select',
    options: COLLECTION_STATUS_OPTIONS,
  },
  { id: 'rating', name: 'คะแนนความประทับใจ', type: 'rating' },
];

const DATABASE_TEMPLATES: DatabaseTemplatePreset[] = [
  {
    id: 'collection',
    emoji: '🖼️',
    titleTh: 'คลังของสะสม',
    titleEn: 'Collections',
    descTh: 'เก็บของสะสม หนังสือ ซีรีส์ คาเฟ่ และของที่อยากได้ พร้อมรูปปก ลิงก์ สถานะ และดาวรีวิว',
    descEn: 'Collectibles, books, series, cafes & wishlist items with cover photo, link, status & rating',
    defaultFolderTh: 'คลังของสะสม',
    defaultFolderEn: 'Collections',
    defaultViewMode: 'gallery',
    fields: COLLECTION_DEFAULT_FIELDS,
  },
  {
    id: 'general',
    emoji: '📝',
    titleTh: 'บันทึกทั่วไป',
    titleEn: 'General Notes',
    descTh: 'โน้ต ไอเดีย และความรู้ที่จัดหมวดด้วยแท็กและวันที่ ซิงก์กับสมุดไดอารี่',
    descEn: 'Notes, ideas & knowledge with tags and dates synced with Journal',
    defaultFolderTh: 'คลังความรู้',
    defaultFolderEn: 'Knowledge Base',
    defaultViewMode: 'list',
    fields: [
      {
        id: 'status',
        name: 'สถานะ',
        type: 'select',
        options: ['บันทึกใหม่', 'กำลังสรุป', 'เก็บเข้าคลัง'],
      },
    ],
  },
  {
    id: 'shopping',
    emoji: '🎁',
    titleTh: 'ลิสต์ของอยากได้ (Wishlist)',
    titleEn: 'Wishlist',
    descTh: 'แยกจากช้อปปิ้งลิสต์ของใช้ประจำวัน เก็บของที่อยากได้พร้อมราคาเป้าหมายและลิงก์ร้าน',
    descEn: 'Separate from daily Shopping List — save wishlisted items with target price & store link',
    defaultFolderTh: 'ลิสต์ของอยากได้',
    defaultFolderEn: 'Wishlist',
    defaultViewMode: 'gallery',
    fields: [
      { id: 'price', name: 'ราคาเป้าหมาย', type: 'number', unit: '฿' },
      {
        id: 'status',
        name: 'สถานะ',
        type: 'select',
        options: ['อยากได้', 'รอตัดสินใจ', 'ซื้อแล้ว'],
      },
      { id: 'url', name: 'ลิงก์อ้างอิง / ร้านค้า', type: 'url' },
    ],
  },
  {
    id: 'todo',
    emoji: '✅',
    titleTh: 'To-Do List / โปรเจกต์',
    titleEn: 'To-Do List / Projects',
    descTh: 'ติ๊กงานที่ต้องทำ พร้อมระดับความสำคัญและกำหนดส่ง (ซิงก์กับหน้า To-Do List อัตโนมัติ)',
    descEn: 'Actionable checklist with priority & due date (auto-synced with To-Do List)',
    defaultFolderTh: 'โปรเจกต์ของฉัน',
    defaultFolderEn: 'My Projects',
    defaultViewMode: 'checklist',
    fields: [
      {
        id: 'priority',
        name: 'ความสำคัญ',
        type: 'select',
        options: ['สูง', 'ปกติ', 'ต่ำ'],
      },
      { id: 'due', name: 'กำหนดส่ง', type: 'date' },
    ],
  },
];

export interface CreateDatabaseModalProps {
  isOpen: boolean;
  language?: AppLanguage;
  availableFolders?: Array<{ name: string; label: string; icon?: string; depth?: number }>;
  defaultParentFolderId?: string | null;
  onClose: () => void;
  onCreate: (payload: { name: string; config: FolderDatabaseConfig }) => void;
}

export const CreateDatabaseModal: React.FC<CreateDatabaseModalProps> = ({
  isOpen,
  language = 'th',
  availableFolders = [],
  defaultParentFolderId = null,
  onClose,
  onCreate,
}) => {
  const isEn = language === 'en';
  const [templateId, setTemplateId] = useState<DatabaseTemplateId>('collection');
  const [dbName, setDbName] = useState('');
  const [parentFolderId, setParentFolderId] = useState<string>(defaultParentFolderId || '');

  useEffect(() => {
    if (isOpen) {
      setTemplateId('collection');
      setDbName('');
      setParentFolderId(defaultParentFolderId || '');
    }
  }, [isOpen, defaultParentFolderId]);

  if (!isOpen) return null;

  const defaultFolderNames = new Set(
    DATABASE_TEMPLATES.flatMap((t) => [t.defaultFolderTh, t.defaultFolderEn])
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const preset = DATABASE_TEMPLATES.find((t) => t.id === templateId) || DATABASE_TEMPLATES[0];
    const cleanName = dbName.trim() || (isEn ? preset.defaultFolderEn : preset.defaultFolderTh);
    if (!cleanName) return;
    const resolvedParent =
      parentFolderId && parentFolderId !== cleanName ? parentFolderId : null;
    onCreate({
      name: cleanName,
      config: {
        templateId: preset.id,
        viewMode: preset.defaultViewMode,
        icon: preset.emoji,
        fields: preset.fields.map((f) => ({ ...f })),
        parentFolderId: resolvedParent,
      },
    });
    setDbName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        parentFolderId
          ? isEn
            ? 'Create Subfolder'
            : 'สร้างโฟลเดอร์ย่อย'
          : isEn
          ? 'New Collection'
          : 'สร้างคลังของสะสมใหม่'
      }
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain"
      >
        <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold">
            {parentFolderId
              ? isEn
                ? 'Create Subfolder'
                : 'สร้างโฟลเดอร์ย่อย'
              : isEn
              ? 'New Collection'
              : 'สร้างคลังของสะสมใหม่'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิด'}
            className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {DATABASE_TEMPLATES.map((tpl) => {
            const active = templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setTemplateId(tpl.id);
                  if (!dbName.trim() || defaultFolderNames.has(dbName.trim())) {
                    setDbName(isEn ? tpl.defaultFolderEn : tpl.defaultFolderTh);
                  }
                }}
                className={`p-3.5 rounded-2xl border text-left space-y-1 transition-all ${
                  active
                    ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 ring-1 ring-[#2F6B4F]/30'
                    : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]/50'
                }`}
              >
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  <span>{tpl.emoji}</span>
                  <span>{isEn ? tpl.titleEn : tpl.titleTh}</span>
                </div>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                  {isEn ? tpl.descEn : tpl.descTh}
                </p>
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
            {parentFolderId
              ? isEn
                ? 'Subfolder Name'
                : 'ตั้งชื่อโฟลเดอร์ย่อย'
              : isEn
              ? 'Collection Name'
              : 'ตั้งชื่อคลังของสะสม'}
          </label>
          <input
            type="text"
            value={dbName}
            onChange={(e) => setDbName(e.target.value)}
            placeholder={
              isEn
                ? 'e.g. Books, Recipes, Cafes...'
                : 'เช่น หนังสือ, สูตรอาหาร, คาเฟ่...'
            }
            className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
          />
        </div>

        {availableFolders.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
              {isEn ? 'Parent Folder' : 'อยู่ภายใต้โฟลเดอร์'}
            </label>
            <select
              value={parentFolderId}
              onChange={(e) => setParentFolderId(e.target.value)}
              aria-label={isEn ? 'Parent Folder' : 'อยู่ภายใต้โฟลเดอร์'}
              className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
            >
              <option value="">
                {isEn
                  ? '🗂️ All Folders (Top-level)'
                  : '🗂️ คลังทั้งหมด (ระดับบนสุด)'}
              </option>
              {availableFolders.map((f) => {
                const indent = f.depth && f.depth > 0 ? `${'  '.repeat(f.depth)}└ ` : '';
                return (
                  <option key={f.name} value={f.name}>
                    {`${indent}${f.icon || '📁'} ${f.label}`}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F]"
        >
          {parentFolderId
            ? isEn
              ? 'Create Subfolder'
              : 'สร้างโฟลเดอร์ย่อยนี้'
            : isEn
            ? 'Create Collection'
            : 'สร้างคลังของสะสมนี้'}
        </button>
      </form>
    </div>
  );
};

const FIELD_TYPE_META: Record<
  DatabaseFieldType,
  { labelTh: string; labelEn: string; emoji: string }
> = {
  text: { labelTh: 'ข้อความ', labelEn: 'Text', emoji: 'Aa' },
  url: { labelTh: 'ลิงก์อ้างอิง (URL)', labelEn: 'URL Link', emoji: '🔗' },
  number: { labelTh: 'ตัวเลข / ราคา', labelEn: 'Number / Price', emoji: '#' },
  select: { labelTh: 'สถานะ / แท็ก', labelEn: 'Status / Tag', emoji: '🏷️' },
  date: { labelTh: 'วันที่', labelEn: 'Date', emoji: '📅' },
  rating: { labelTh: 'คะแนนดาว (1-5)', labelEn: 'Star Rating', emoji: '⭐' },
};

function isCollectionTemplate(templateId?: DatabaseTemplateId): boolean {
  return templateId === 'collection' || templateId === 'books_series';
}

function getTemplateTypeLabel(templateId: DatabaseTemplateId | undefined, isEn: boolean): string {
  if (templateId === 'collection' || templateId === 'books_series') {
    return isEn ? 'Collections' : 'คลังของสะสม';
  }
  if (templateId === 'shopping') {
    return isEn ? 'Wishlist' : 'ลิสต์ของอยากได้';
  }
  if (templateId === 'todo') {
    return isEn ? 'To-Do List / Project' : 'To-Do List / โปรเจกต์';
  }
  return isEn ? 'General Notes' : 'บันทึกทั่วไป';
}

/**
 * Ensures legacy `books_series` folders seamlessly inherit the unified
 * Collection & Reviews fields (URL link + expanded status tags) without losing user fields.
 */
function getEffectiveFolderFields(cfg?: FolderDatabaseConfig): DatabaseFieldDef[] {
  if (!cfg) return [];
  const baseFields = cfg.fields || [];
  if (!isCollectionTemplate(cfg.templateId)) {
    return baseFields;
  }
  const byId = new Map<string, DatabaseFieldDef>();
  baseFields.forEach((f) => byId.set(f.id, { ...f }));

  const existingProgress = byId.get('progress');
  if (existingProgress && existingProgress.type === 'select') {
    const mergedOptions = Array.from(
      new Set([...COLLECTION_STATUS_OPTIONS, ...(existingProgress.options || [])])
    );
    byId.set('progress', { ...existingProgress, options: mergedOptions });
  }

  const ordered: DatabaseFieldDef[] = [];
  const seen = new Set<string>();
  for (const def of COLLECTION_DEFAULT_FIELDS) {
    const existing = byId.get(def.id);
    if (existing) {
      ordered.push(existing);
      seen.add(def.id);
    } else if (cfg.templateId === 'books_series') {
      // Automatically upgrade legacy books_series schema with the missing URL field
      ordered.push({ ...def });
      seen.add(def.id);
    }
  }
  baseFields.forEach((f) => {
    if (!seen.has(f.id)) {
      ordered.push(byId.get(f.id) || f);
      seen.add(f.id);
    }
  });
  return ordered;
}

function normalizeSafeExternalUrl(raw?: string | number | boolean): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)
    ? `https://${trimmed}`
    : '';
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function getUrlHostLabel(safeUrl: string): string {
  try {
    return new URL(safeUrl).hostname.replace(/^www\./i, '');
  } catch {
    return safeUrl;
  }
}

const DIRECT_IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp|jfif|svg)$/i;
const DIRECT_IMAGE_HOST_HINTS = [
  'images.unsplash.com',
  'images.pexels.com',
  'i.imgur.com',
  'i.pinimg.com',
  'pbs.twimg.com',
  'lh3.googleusercontent.com',
  'lh4.googleusercontent.com',
  'lh5.googleusercontent.com',
  'lh6.googleusercontent.com',
  'i.redd.it',
  'cdn.pixabay.com',
  'res.cloudinary.com',
  'images.ctfassets.net',
  'upload.wikimedia.org',
  'media.tenor.com',
  'media.giphy.com',
  'img.susercontent.com',
  'cf.shopee.',
  'm.media-amazon.com',
  'img.wongnai.com',
  'picsum.photos',
  'f.ptcdn.info',
];

function isLikelyDirectImageUrl(safeUrl: string): boolean {
  try {
    const parsed = new URL(safeUrl);
    if (DIRECT_IMAGE_EXT_RE.test(parsed.pathname)) return true;
    const host = parsed.hostname.toLowerCase();
    if (
      DIRECT_IMAGE_HOST_HINTS.some(
        (h) => host === h || host.endsWith(`.${h}`) || host.includes(h)
      )
    ) {
      return true;
    }
    const formatParam =
      parsed.searchParams.get('format') ||
      parsed.searchParams.get('fm') ||
      parsed.searchParams.get('ext') ||
      '';
    if (/^(jpe?g|png|webp|gif|avif)$/i.test(formatParam)) return true;
    if (DIRECT_IMAGE_EXT_RE.test(parsed.search)) return true;
    return false;
  } catch {
    return false;
  }
}

function getEntryExternalCoverUrl(
  entry: BuJoEntry,
  entryFields: DatabaseFieldDef[]
): string | null {
  if (!entry.customProps) return null;
  const candidates: string[] = [];
  for (const field of entryFields) {
    if (field.type === 'url') {
      const safe = normalizeSafeExternalUrl(entry.customProps[field.id]);
      if (safe && !candidates.includes(safe)) {
        candidates.push(safe);
      }
    }
  }
  const fallbackLink = normalizeSafeExternalUrl(entry.customProps.link);
  if (fallbackLink && !candidates.includes(fallbackLink)) {
    candidates.push(fallbackLink);
  }
  if (candidates.length === 0) return null;
  return candidates.find((u) => isLikelyDirectImageUrl(u)) || candidates[0];
}

interface ExternalCoverImageProps {
  src: string;
  alt: string;
  fallbackIcon: string;
  variant: 'card' | 'detail';
  isEn?: boolean;
}

const ExternalCoverImage: React.FC<ExternalCoverImageProps> = ({
  src,
  alt,
  fallbackIcon,
  variant,
  isEn = false,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  useEffect(() => {
    setStatus('loading');
    const el = imgRef.current;
    if (el && el.complete) {
      setStatus(el.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [src]);

  if (variant === 'detail') {
    return (
      <>
        {status === 'loaded' ? (
          <div className="relative w-full max-h-[44vh] flex items-center justify-center bg-[#111814] overflow-hidden">
            <img
              ref={imgRef}
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              onLoad={() => setStatus('loaded')}
              onError={() => setStatus('error')}
              className="w-full max-h-[44vh] object-contain"
            />
            <span className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded-lg bg-black/55 backdrop-blur-xs text-white/90 text-[10px] font-medium inline-flex items-center gap-1">
              <Link2 className="w-2.5 h-2.5 shrink-0" />
              <span>{isEn ? 'From URL' : 'ภาพปกจากลิงก์'}</span>
            </span>
          </div>
        ) : (
          <div className="relative h-32 w-full bg-gradient-to-br from-[#EDF5F0] via-[#FAF8F4] to-[#E6F1EA] dark:from-[#132119] dark:via-[#111915] dark:to-[#18261E] flex items-center justify-center overflow-hidden">
            <span className="text-5xl select-none" aria-hidden="true">
              {fallbackIcon}
            </span>
            {status === 'loading' && (
              <img
                ref={imgRef}
                src={src}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onLoad={() => setStatus('loaded')}
                onError={() => setStatus('error')}
                className="absolute w-1 h-1 opacity-0 pointer-events-none"
              />
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="relative w-full h-full">
      {status !== 'loaded' && (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1 select-none">
          <span className="text-3xl sm:text-4xl drop-shadow-2xs" aria-hidden="true">
            {fallbackIcon}
          </span>
        </div>
      )}
      {status !== 'error' && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.03] ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}
    </div>
  );
};

interface ListRowThumbnailProps {
  uploadedSrc?: string | null;
  externalSrc?: string | null;
  fallbackIcon: string;
  alt: string;
  onClick: () => void;
}

const ListRowThumbnail: React.FC<ListRowThumbnailProps> = ({
  uploadedSrc,
  externalSrc,
  fallbackIcon,
  alt,
  onClick,
}) => {
  const effectiveSrc = uploadedSrc || externalSrc || null;
  const isExternal = !uploadedSrc && Boolean(externalSrc);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    effectiveSrc ? (uploadedSrc ? 'loaded' : 'loading') : 'error'
  );

  useEffect(() => {
    if (!effectiveSrc) {
      setStatus('error');
      return;
    }
    setStatus(uploadedSrc ? 'loaded' : 'loading');
    const el = imgRef.current;
    if (el && el.complete) {
      setStatus(el.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [effectiveSrc, uploadedSrc]);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={alt}
      className="relative w-11 h-11 rounded-xl overflow-hidden border border-black/8 dark:border-white/10 bg-gradient-to-br from-[#F4F8F5] via-[#FAF8F4] to-[#EEF4EF] dark:from-[#132019] dark:via-[#111915] dark:to-[#17241D] flex items-center justify-center shrink-0 hover:border-[#2F6B4F]/50 transition-colors"
    >
      {status !== 'loaded' && (
        <span className="text-lg select-none" aria-hidden="true">
          {fallbackIcon}
        </span>
      )}
      {effectiveSrc && status !== 'error' && (
        <img
          ref={imgRef}
          src={effectiveSrc}
          alt={alt}
          loading={isExternal ? 'lazy' : undefined}
          referrerPolicy={isExternal ? 'no-referrer' : undefined}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            status === 'loaded' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}
    </button>
  );
};

interface UrlFieldWithLivePreviewProps {
  value: string;
  onChange: (next: string) => void;
  isEn: boolean;
  hasUploadedCover?: boolean;
  fallbackIcon?: string;
}

const UrlFieldWithLivePreview: React.FC<UrlFieldWithLivePreviewProps> = ({
  value,
  onChange,
  isEn,
  hasUploadedCover = false,
  fallbackIcon = '🖼️',
}) => {
  const safeUrl = normalizeSafeExternalUrl(value);
  const [debouncedUrl, setDebouncedUrl] = useState<string | null>(safeUrl);
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(
    safeUrl ? 'loading' : 'idle'
  );
  const previewImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!safeUrl) {
      setDebouncedUrl(null);
      setPreviewStatus('idle');
      return;
    }
    if (safeUrl === debouncedUrl) {
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedUrl(safeUrl);
      setPreviewStatus('loading');
    }, 220);
    return () => window.clearTimeout(timer);
  }, [safeUrl, debouncedUrl]);

  useEffect(() => {
    if (!debouncedUrl) return;
    const el = previewImgRef.current;
    if (el && el.complete) {
      setPreviewStatus(el.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [debouncedUrl]);

  const looksLikeImage = debouncedUrl ? isLikelyDirectImageUrl(debouncedUrl) : false;

  return (
    <div className="relative space-y-2">
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Link2 className="w-3.5 h-3.5 text-[#5E6B63] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="url"
            inputMode="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              isEn
                ? 'https://... (webpage or direct image URL)'
                : 'วางลิงก์เว็บ ร้านค้า หรือลิงก์รูปภาพโดยตรง (https://...)'
            }
            className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-8 pr-3 text-sm"
          />
        </div>
        {safeUrl && (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25 hover:bg-sky-500/20 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Open' : 'เปิดลิงก์'}</span>
          </a>
        )}
      </div>

      {/* Hidden probe to test any pasted URL seamlessly */}
      {debouncedUrl && previewStatus === 'loading' && (
        <img
          key={debouncedUrl}
          ref={previewImgRef}
          src={debouncedUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onLoad={() => setPreviewStatus('loaded')}
          onError={() => setPreviewStatus('error')}
          className="absolute top-0 left-0 w-1 h-1 opacity-0 pointer-events-none"
        />
      )}

      {/* Live Preview: Loaded Direct Image */}
      {debouncedUrl && previewStatus === 'loaded' && (
        <div className="rounded-2xl border border-[#2F6B4F]/25 bg-[#F4F8F5] dark:bg-[#132019] p-2.5 flex items-center gap-3">
          <div className="w-20 h-16 rounded-xl overflow-hidden bg-black/5 dark:bg-black/30 border border-black/8 dark:border-white/10 shrink-0">
            <img
              src={debouncedUrl}
              alt={isEn ? 'Cover preview from link' : 'ตัวอย่างรูปปกจากลิงก์'}
              referrerPolicy="no-referrer"
              onError={() => setPreviewStatus('error')}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {hasUploadedCover
                  ? isEn
                    ? 'Image URL preview ready'
                    : 'ดึงตัวอย่างรูปจากลิงก์ได้แล้ว'
                  : isEn
                  ? 'Auto cover image ready'
                  : 'ใช้เป็นรูปภาพปกให้อัตโนมัติ'}
              </span>
            </div>
            <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
              {hasUploadedCover
                ? isEn
                  ? 'Your uploaded device photo will still be used as the main cover.'
                  : 'รายการนี้มีรูปที่อัปโหลดจากเครื่องแล้ว ระบบจะใช้รูปจากเครื่องเป็นปกหลัก'
                : isEn
                ? 'This image will appear on your 2-column card and detail view.'
                : 'ภาพนี้จะแสดงเป็นปกในการ์ด 2 คอลัมน์และหน้าดูรายละเอียดทันที'}
            </p>
          </div>
        </div>
      )}

      {/* Subtle Loading Hint (only shown when URL looks like an image) */}
      {debouncedUrl && previewStatus === 'loading' && looksLikeImage && (
        <div className="rounded-xl border border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/5 px-3 py-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#2F6B4F] animate-pulse shrink-0" />
          <span>
            {isEn ? 'Loading image preview from link...' : 'กำลังโหลดตัวอย่างรูปภาพจากลิงก์...'}
          </span>
        </div>
      )}

      {/* Graceful Fallback Notice (only when URL looks like an image but source blocks hotlinking/fails) */}
      {debouncedUrl && previewStatus === 'error' && looksLikeImage && (
        <div className="rounded-xl border border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/5 px-3 py-2 flex items-center gap-2.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
          <span className="w-8 h-8 rounded-lg bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center text-base shrink-0">
            {fallbackIcon}
          </span>
          <span className="leading-snug">
            {isEn
              ? 'This host does not allow direct image display — the category icon will appear instead, and the link stays clickable.'
              : 'เว็บต้นทางไม่อนุญาตให้ดึงรูปโดยตรง — ระบบจะแสดงไอคอนหมวดหมู่แทน และยังกดเปิดลิงก์ได้ตามปกติ'}
          </span>
        </div>
      )}
    </div>
  );
};

function splitEntryTitleAndNote(content: string): { title: string; note: string } {
  const normalized = (content || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return { title: '', note: '' };
  const newlineIdx = normalized.indexOf('\n');
  if (newlineIdx === -1) {
    return { title: normalized, note: '' };
  }
  return {
    title: normalized.slice(0, newlineIdx).trim(),
    note: normalized.slice(newlineIdx + 1).trim(),
  };
}

function getStatusBadgeToneClass(statusText: string): string {
  const s = statusText.trim();
  if (s === 'อยากได้' || s.includes('อยาก')) {
    return 'bg-amber-500/14 text-amber-800 dark:text-amber-300 border border-amber-500/25';
  }
  if (s === 'กำลังอ่าน/ดู' || s.includes('กำลัง')) {
    return 'bg-sky-500/14 text-sky-800 dark:text-sky-300 border border-sky-500/25';
  }
  return 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#86CFA9] border border-[#2F6B4F]/20';
}

function getDefaultFolderConfig(folderName: string): FolderDatabaseConfig {
  const lower = folderName.toLowerCase();
  if (
    lower.includes('คอลเลกชัน') ||
    lower.includes('ของสะสม') ||
    lower.includes('collection') ||
    lower.includes('คาเฟ่') ||
    lower.includes('รีวิว') ||
    lower.includes('หนังสือ') ||
    lower.includes('ซีรีส์') ||
    lower.includes('book') ||
    lower.includes('หนัง')
  ) {
    const preset = DATABASE_TEMPLATES.find((t) => t.id === 'collection')!;
    return {
      templateId: preset.id,
      viewMode: preset.defaultViewMode,
      icon: preset.emoji,
      fields: preset.fields.map((f) => ({ ...f })),
    };
  }
  if (lower.includes('ซื้อ') || lower.includes('shop') || lower.includes('อยากได้')) {
    const preset = DATABASE_TEMPLATES.find((t) => t.id === 'shopping')!;
    return {
      templateId: preset.id,
      viewMode: preset.defaultViewMode,
      icon: preset.emoji,
      fields: preset.fields.map((f) => ({ ...f })),
    };
  }
  return {
    templateId: 'general',
    viewMode: 'list',
    icon: '📁',
    fields: [],
  };
}

export const NotionNotesWorkspace: React.FC<NotionNotesWorkspaceProps> = ({
  entries,
  folders,
  folderDatabases = {},
  availableTags = DEFAULT_JOURNAL_TAGS,
  transactions = [],
  hideFinancialAmounts = false,
  onOpenFinance,
  language = 'th',
  initialQuery,
  initialFolder,
  initialFolderNonce,
  directFeatureMode = false,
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
  familyRoom = null,
  onAddFamilyHouseItem,
  onToggleFamilyHouseItem,
  onDeleteFamilyHouseItem,
  onOpenFamilyManage,
  onAddEntry,
  onUpdateEntry,
  onToggleEntryDone,
  onAddFolder,
  onDeleteFolder,
  onUpdateFolderDatabase,
  onAddTag,
  onDeleteEntry,
  onJumpToDate,
  onActiveTipChange,
  onActionToast,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = language === 'en';
  const todayKey = getLogicalTodayKey();
  const tomorrowKey = useMemo(() => {
    const d = new Date(`${todayKey}T00:00:00`);
    d.setDate(d.getDate() + 1);
    return formatLocalDateKey(d);
  }, [todayKey]);

  const resolveInitialDb = (folderArg?: string): string => {
    if (!folderArg) return VIRTUAL_HUB;
    if (folderArg === 'To-Do List' || folderArg === 'todo') return VIRTUAL_TODO;
    if (folderArg === 'รายการซื้อของ' || folderArg === 'shopping') return VIRTUAL_SHOPPING;
    if (
      folderArg === '__hub__' ||
      folderArg === VIRTUAL_HUB ||
      folderArg === 'collection' ||
      folderArg === 'collections' ||
      folderArg === 'vault' ||
      folderArg === 'คลังข้อมูล'
    ) {
      return VIRTUAL_HUB;
    }
    const normalized = normalizeVaultFolderName(folderArg) || folderArg;
    if (folders.includes(normalized) || normalized === 'คลังของสะสม') {
      return normalized;
    }
    return VIRTUAL_HUB;
  };

  const [activeDb, setActiveDb] = useState<string>(() => resolveInitialDb(initialFolder));

  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [savedViewModes, setSavedViewModes] = useState<Record<string, DatabaseViewMode>>(() =>
    loadSavedViewModePrefs()
  );

  // Modals / Bottom Sheets
  const [showAddItemSheet, setShowAddItemSheet] = useState(false);
  const [editingItemEntryId, setEditingItemEntryId] = useState<string | null>(null);
  const [showCreateDbSheet, setShowCreateDbSheet] = useState(false);
  const [showPropsSheet, setShowPropsSheet] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BuJoEntry | null>(null);
  const [detailEntryId, setDetailEntryId] = useState<string | null>(null);
  const [detailImageIndex, setDetailImageIndex] = useState(0);
  const [editingCustomPropsEntry, setEditingCustomPropsEntry] = useState<BuJoEntry | null>(null);
  const [customPropsEditDraft, setCustomPropsEditDraft] = useState<
    Record<string, string | number | boolean>
  >({});

  // Quick Item Actions Menu (⋯ -> Move / Copy / Delete with Confirm) & Folder Delete Confirm
  const [menuEntry, setMenuEntry] = useState<BuJoEntry | null>(null);
  const [folderPickerAction, setFolderPickerAction] = useState<{
    mode: 'move' | 'copy';
    entry: BuJoEntry;
  } | null>(null);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<BuJoEntry | null>(null);
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState<string | null>(null);
  const [createDbParentId, setCreateDbParentId] = useState<string | null>(null);
  const [movingFolder, setMovingFolder] = useState<string | null>(null);

  const detailEntry = useMemo(
    () => (detailEntryId ? entries.find((e) => e.id === detailEntryId) || null : null),
    [detailEntryId, entries]
  );

  // Support Android System Back Gesture & Escape for Notes bottom sheets & modals
  useEffect(() => {
    if (
      !confirmDeleteEntry &&
      !confirmDeleteFolder &&
      !movingFolder &&
      !folderPickerAction &&
      !menuEntry &&
      !detailEntryId &&
      !editingCustomPropsEntry &&
      !editingEntry &&
      !showPropsSheet &&
      !showCreateDbSheet &&
      !showAddItemSheet
    ) {
      return;
    }
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      if (confirmDeleteEntry) {
        setConfirmDeleteEntry(null);
        e.preventDefault();
        return;
      }
      if (confirmDeleteFolder) {
        setConfirmDeleteFolder(null);
        e.preventDefault();
        return;
      }
      if (movingFolder) {
        setMovingFolder(null);
        e.preventDefault();
        return;
      }
      if (folderPickerAction) {
        setFolderPickerAction(null);
        e.preventDefault();
        return;
      }
      if (menuEntry) {
        setMenuEntry(null);
        e.preventDefault();
        return;
      }
      if (editingCustomPropsEntry) {
        setEditingCustomPropsEntry(null);
        e.preventDefault();
        return;
      }
      if (editingEntry) {
        setEditingEntry(null);
        e.preventDefault();
        return;
      }
      if (showAddItemSheet) {
        setShowAddItemSheet(false);
        setEditingItemEntryId(null);
        e.preventDefault();
        return;
      }
      if (detailEntryId) {
        setDetailEntryId(null);
        e.preventDefault();
        return;
      }
      if (showPropsSheet) {
        setShowPropsSheet(false);
        e.preventDefault();
        return;
      }
      if (showCreateDbSheet) {
        setShowCreateDbSheet(false);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [
    confirmDeleteEntry,
    confirmDeleteFolder,
    movingFolder,
    folderPickerAction,
    menuEntry,
    detailEntryId,
    editingCustomPropsEntry,
    editingEntry,
    showPropsSheet,
    showCreateDbSheet,
    showAddItemSheet,
  ]);

  // Add Custom Property state
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<DatabaseFieldType>('text');
  const [newFieldOptionsText, setNewFieldOptionsText] = useState(() =>
    language === 'en'
      ? 'Collected, Wishlist, In Progress, Completed'
      : 'สะสมแล้ว, อยากได้, กำลังอ่าน/ดู, จบแล้ว'
  );
  const [newFieldUnit, setNewFieldUnit] = useState('');

  // Add / Edit Item Sheet state (for Folder Entries & Collection/Reviews)
  const [itemFolder, setItemFolder] = useState<string>('คลังของสะสม');
  const [itemTitle, setItemTitle] = useState('');
  const [itemNote, setItemNote] = useState('');
  const [itemContent, setItemContent] = useState('');
  const [itemType] = useState<BuJoEntryType>('note');
  const [itemDate, setItemDate] = useState(todayKey);
  const [itemExpense, setItemExpense] = useState('');
  const [itemTags, setItemTags] = useState<string[]>([]);
  const [itemNewTag, setItemNewTag] = useState('');
  const [itemImages, setItemImages] = useState<string[]>([]);
  const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
  const [itemCustomProps, setItemCustomProps] = useState<Record<string, string | number | boolean>>(
    {}
  );

  // Add To-Do Sheet state
  const [todoTitle, setTodoTitle] = useState('');
  const [todoPriority, setTodoPriority] = useState<TodoPriority>('medium');
  const [todoDueDate, setTodoDueDate] = useState('');

  // Add Shopping Sheet state
  const [shopName, setShopName] = useState('');
  const [shopQty, setShopQty] = useState('');
  const [shopPrice, setShopPrice] = useState('');
  const [shopCat, setShopCat] = useState<ShoppingCategory>('home');
  const [shopScope, setShopScope] = useState<ShoppingScope>('personal');
  const [shopLogExpense, setShopLogExpense] = useState(false);
  const [shoppingScopeFilter, setShoppingScopeFilter] = useState<'all' | ShoppingScope>('all');
  const [famHouseTitle, setFamHouseTitle] = useState('');
  const [famHouseKind, setFamHouseKind] = useState<'shopping' | 'meal'>('shopping');

  useEffect(() => {
    if (initialQuery !== undefined) setSearchQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (!initialFolder) return;
    setSavedViewModes(loadSavedViewModePrefs());
    if (initialFolder === 'To-Do List' || initialFolder === 'todo') {
      setActiveDb(VIRTUAL_TODO);
    } else if (initialFolder === 'รายการซื้อของ' || initialFolder === 'shopping') {
      setActiveDb(VIRTUAL_SHOPPING);
    } else if (
      initialFolder === '__hub__' ||
      initialFolder === VIRTUAL_HUB ||
      initialFolder === 'collection' ||
      initialFolder === 'collections' ||
      initialFolder === 'vault' ||
      initialFolder === 'คลังข้อมูล'
    ) {
      setActiveDb(VIRTUAL_HUB);
    } else {
      const normalized = normalizeVaultFolderName(initialFolder) || initialFolder;
      if (folders.includes(normalized) || normalized === 'คลังของสะสม') {
        setActiveDb(normalized);
      } else {
        setActiveDb(VIRTUAL_HUB);
      }
    }
  }, [initialFolder, initialFolderNonce, folders]);

  const isVirtualHub = activeDb === VIRTUAL_HUB;
  const isVirtualTodo = activeDb === VIRTUAL_TODO;
  const isVirtualShopping = activeDb === VIRTUAL_SHOPPING;
  const isVirtualAll = activeDb === VIRTUAL_ALL;
  const isFolderDb = !isVirtualHub && !isVirtualTodo && !isVirtualShopping && !isVirtualAll;

  const activeFolderConfig: FolderDatabaseConfig = useMemo(() => {
    if (!isFolderDb) {
      const defaultVirtualMode: DatabaseViewMode =
        isVirtualAll || isVirtualHub ? 'list' : 'checklist';
      return {
        templateId: isVirtualTodo ? 'todo' : isVirtualShopping ? 'shopping' : 'general',
        viewMode: savedViewModes[activeDb] || defaultVirtualMode,
        fields: [],
      };
    }
    return folderDatabases[activeDb] || getDefaultFolderConfig(activeDb);
  }, [
    activeDb,
    isFolderDb,
    isVirtualTodo,
    isVirtualShopping,
    isVirtualAll,
    isVirtualHub,
    folderDatabases,
    savedViewModes,
  ]);

  const activeViewMode: DatabaseViewMode = useMemo(() => {
    if (isFolderDb) {
      return (
        savedViewModes[activeDb] ??
        folderDatabases[activeDb]?.viewMode ??
        getDefaultFolderConfig(activeDb).viewMode ??
        'list'
      );
    }
    return savedViewModes[activeDb] ?? (isVirtualAll || isVirtualHub ? 'list' : 'checklist');
  }, [activeDb, isFolderDb, isVirtualAll, isVirtualHub, savedViewModes, folderDatabases]);

  const handleSetViewMode = (mode: DatabaseViewMode) => {
    setSavedViewModes((prev) => {
      const next = { ...prev, [activeDb]: mode };
      saveViewModePrefs(next);
      return next;
    });
    if (isFolderDb && onUpdateFolderDatabase) {
      onUpdateFolderDatabase(activeDb, { ...activeFolderConfig, viewMode: mode });
    }
  };

  // Notify parent (PlannerView) which sub-page tip should render at the very top under the Header
  useEffect(() => {
    if (!onActiveTipChange) return;
    if (isVirtualShopping) {
      onActiveTipChange('shopping');
    } else if (isVirtualTodo) {
      onActiveTipChange('todo');
    } else if (
      isVirtualHub ||
      (isFolderDb &&
        (isCollectionTemplate(activeFolderConfig.templateId) ||
          activeDb === 'คลังของสะสม' ||
          activeDb.includes('ของสะสม') ||
          activeDb.includes('คอลเลกชัน') ||
          activeDb.toLowerCase().includes('collection')))
    ) {
      onActiveTipChange('collection');
    } else {
      onActiveTipChange(null);
    }
    return () => {
      onActiveTipChange(null);
    };
  }, [
    onActiveTipChange,
    isVirtualHub,
    isVirtualShopping,
    isVirtualTodo,
    isFolderDb,
    activeFolderConfig.templateId,
    activeDb,
  ]);

  // Reset pagination whenever database, tag, search, or shopping scope filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeDb, selectedTag, searchQuery, shoppingScopeFilter]);

  // Live tag counts derived directly from current entries (updates immediately after any tag edit)
  const liveTagList = useMemo(() => {
    const counts = new Map<string, number>();
    entries.forEach((e) => {
      const entryFolder = normalizeVaultFolderName(e.folder) || 'หน้าหลัก';
      if (!isVirtualAll && !isVirtualHub && entryFolder !== activeDb) return;
      (e.tags || []).forEach((raw) => {
        const clean = raw.trim().replace(/^#+/, '');
        if (!clean) return;
        counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [entries, activeDb, isVirtualAll, isVirtualHub]);

  // Clear selectedTag automatically if it no longer exists after editing/removing tags
  useEffect(() => {
    if (selectedTag && !liveTagList.some((item) => item.tag === selectedTag)) {
      setSelectedTag(null);
    }
  }, [selectedTag, liveTagList]);

  // Filtered items per database + tag (scans ALL folders when in Hub or All view)
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cleanQ = q.replace(/^#/, '');
    return entries
      .filter((e) => {
        const entryFolder = normalizeVaultFolderName(e.folder) || 'หน้าหลัก';
        if (!isVirtualAll && !isVirtualHub && entryFolder !== activeDb) return false;
        if (selectedTag) {
          const normalizedEntryTags = (e.tags || []).map((t) => t.trim().replace(/^#+/, ''));
          if (!normalizedEntryTags.includes(selectedTag)) return false;
        }
        if (!q) return true;
        const propValues = Object.values(e.customProps || {})
          .map((v) => String(v))
          .join(' ');
        const tagText = (e.tags || [])
          .map((t) => `${t} #${t} ${getTagLabel(t, 'en')}`)
          .join(' ');
        const hay = `${e.content} ${e.topic || ''} ${entryFolder} ${getFolderLabel(entryFolder, 'en')} ${e.expenseCategory || ''} ${e.date} ${tagText} ${propValues}`.toLowerCase();
        return hay.includes(q) || (cleanQ.length > 0 && hay.includes(cleanQ));
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      });
  }, [entries, activeDb, isVirtualAll, isVirtualHub, selectedTag, searchQuery]);

  // Single Source of Truth for To-Do List: combines state.todoList + actionable tasks from Diary & To-Do Vault folders
  type UnifiedTodoViewItem =
    | {
        source: 'todo';
        id: string;
        title: string;
        done: boolean;
        priority: TodoPriority;
        dueDate?: string;
        reminderTime?: string;
        sourceLabel?: string;
        todo: TodoItem;
      }
    | {
        source: 'bujo';
        id: string;
        title: string;
        done: boolean;
        priority: TodoPriority;
        dueDate?: string;
        reminderTime?: string;
        sourceLabel: string;
        entry: BuJoEntry;
      };

  const filteredTodos = useMemo<UnifiedTodoViewItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const priorityRank: Record<TodoPriority, number> = { high: 0, medium: 1, low: 2 };
    const list: UnifiedTodoViewItem[] = [];

    for (const t of todoList) {
      if (q && !t.title.toLowerCase().includes(q)) continue;
      list.push({
        source: 'todo',
        id: t.id,
        title: t.title,
        done: t.done,
        priority: t.priority || 'medium',
        dueDate: t.dueDate,
        reminderTime: t.reminderTime,
        todo: t,
      });
    }

    for (const e of entries) {
      if (e.status === 'canceled' || e.status === 'migrated') continue;
      const folderName = normalizeVaultFolderName(e.folder) || 'หน้าหลัก';
      const folderCfg = folderDatabases[folderName];
      const isActionableTask =
        e.type === 'task' || e.type === 'priority' || folderCfg?.templateId === 'todo';
      if (!isActionableTask) continue;

      const title = splitEntryTitleAndNote(e.content).title;
      const sourceLabel =
        folderName === 'หน้าหลัก'
          ? isEn
            ? 'Journal'
            : 'สมุดไดอารี่'
          : getFolderLabel(folderName, language);
      if (q && !`${title} ${sourceLabel} ${e.date}`.toLowerCase().includes(q)) continue;

      const propPriority = String(e.customProps?.priority || '').trim();
      const priority: TodoPriority =
        e.type === 'priority' || propPriority === 'สูง' || propPriority.toLowerCase() === 'high'
          ? 'high'
          : propPriority === 'ต่ำ' || propPriority.toLowerCase() === 'low'
          ? 'low'
          : 'medium';
      const propDue = typeof e.customProps?.due === 'string' && e.customProps.due.trim()
        ? e.customProps.due.trim()
        : e.date;

      list.push({
        source: 'bujo',
        id: `bujo-todo-${e.id}`,
        title,
        done: e.status === 'done',
        priority,
        dueDate: propDue,
        sourceLabel,
        entry: e,
      });
    }

    return list.sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (priorityRank[a.priority] !== priorityRank[b.priority]) {
        return priorityRank[a.priority] - priorityRank[b.priority];
      }
      return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
    });
  }, [todoList, entries, folderDatabases, searchQuery, isEn, language]);

  // Single Source of Truth for Shopping List:
  // Shared items come exclusively from familyRoom.sharedHouseList (when connected),
  // personal items come from shoppingList (excluding legacy mirrored family copies),
  // then deduplicated by id + normalized (scope + houseKind + name).
  const unifiedShoppingList = useMemo<UnifiedShoppingDisplayItem[]>(() => {
    if (familyRoom) {
      const sharedItems: UnifiedShoppingDisplayItem[] = (familyRoom.sharedHouseList || []).map(
        (it) => {
          const creatorName = (it.createdByName || it.addedByName || '').trim() || undefined;
          const checkerName = (it.checkedByName || '').trim() || undefined;
          return {
            id: it.id,
            name: it.title,
            checked: Boolean(it.checked),
            category: it.kind === 'meal' ? 'food' : 'home',
            scope: 'family',
            familyHouseItemId: it.id,
            createdAt: it.createdAt || new Date().toISOString(),
            isFamilyHouseItem: true,
            houseKind: it.kind,
            addedByName: creatorName,
            createdByName: creatorName,
            checkedByName: checkerName,
          };
        }
      );
      const personalItems = shoppingList
        .filter((s) => s.scope !== 'family')
        .map(mapLocalShoppingItem);
      return deduplicateShoppingItems([...sharedItems, ...personalItems]);
    }
    return deduplicateShoppingItems(shoppingList.map(mapLocalShoppingItem));
  }, [familyRoom, shoppingList]);

  const shoppingScopeCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let all = 0;
    let personal = 0;
    let family = 0;
    for (const s of unifiedShoppingList) {
      if (q && !s.name.toLowerCase().includes(q)) continue;
      all += 1;
      if (s.scope === 'family') family += 1;
      else personal += 1;
    }
    return { all, personal, family };
  }, [unifiedShoppingList, searchQuery]);

  const filteredShopping = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedShoppingList.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q)) return false;
      const itemScope: ShoppingScope = s.scope === 'family' ? 'family' : 'personal';
      if (shoppingScopeFilter !== 'all' && itemScope !== shoppingScopeFilter) return false;
      return true;
    });
  }, [unifiedShoppingList, searchQuery, shoppingScopeFilter]);

  // Search income/expense finance transactions alongside journal notes
  const matchedTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || isVirtualTodo || isVirtualShopping) return [];
    return [...transactions]
      .filter((tx) => {
        const typeLabel =
          tx.type === 'income'
            ? 'รายรับ income'
            : tx.type === 'saving'
            ? 'เงินออม ออม saving'
            : 'รายจ่าย expense';
        const hay = `${tx.note || ''} ${tx.category || ''} ${tx.date} ${tx.amount} ${typeLabel}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, searchQuery, isVirtualTodo, isVirtualShopping]);

  // Deduplicated quick folder filter pills under search bar
  const quickFilterFolders = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of [...CORE_FILTER_FOLDERS, ...folders]) {
      const f = normalizeVaultFolderName(raw);
      if (!f || seen.has(f)) continue;
      seen.add(f);
      list.push(f);
    }
    return list;
  }, [folders]);

  const allHubFolders = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const addFolderName = (raw?: string) => {
      const f = normalizeVaultFolderName(raw);
      if (!f || seen.has(f)) return;
      seen.add(f);
      list.push(f);
    };
    addFolderName('คลังของสะสม');
    folders.forEach(addFolderName);
    Object.keys(folderDatabases).forEach(addFolderName);
    entries.forEach((e) => addFolderName(e.folder));
    return list;
  }, [folders, folderDatabases, entries]);

  const folderDirectCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of entries) {
      const f = normalizeVaultFolderName(e.folder) || 'หน้าหลัก';
      counts[f] = (counts[f] || 0) + 1;
    }
    return counts;
  }, [entries]);

  const folderParentMap = useMemo(() => {
    const validSet = new Set(allHubFolders);
    const rawParent: Record<string, string | null> = {};
    for (const f of allHubFolders) {
      const candidate = normalizeVaultFolderName(folderDatabases[f]?.parentFolderId || undefined);
      rawParent[f] = candidate && candidate !== f && validSet.has(candidate) ? candidate : null;
    }
    // Break any cycle defensively
    const safeParent: Record<string, string | null> = {};
    for (const f of allHubFolders) {
      const visited = new Set<string>([f]);
      let curr = rawParent[f];
      let cyclic = false;
      while (curr) {
        if (visited.has(curr)) {
          cyclic = true;
          break;
        }
        visited.add(curr);
        curr = rawParent[curr];
      }
      safeParent[f] = cyclic ? null : rawParent[f];
    }
    return safeParent;
  }, [allHubFolders, folderDatabases]);

  const rootHubFolders = useMemo(
    () => allHubFolders.filter((f) => !folderParentMap[f]),
    [allHubFolders, folderParentMap]
  );

  const childrenByParent = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const f of allHubFolders) {
      const p = folderParentMap[f];
      if (!p) continue;
      if (!map[p]) map[p] = [];
      map[p].push(f);
    }
    return map;
  }, [allHubFolders, folderParentMap]);

  const descendantsByFolder = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const f of allHubFolders) {
      const result: string[] = [];
      const queue = [...(childrenByParent[f] || [])];
      const seen = new Set<string>([f]);
      while (queue.length > 0) {
        const next = queue.shift()!;
        if (seen.has(next)) continue;
        seen.add(next);
        result.push(next);
        const kids = childrenByParent[next];
        if (kids && kids.length > 0) queue.push(...kids);
      }
      map[f] = result;
    }
    return map;
  }, [allHubFolders, childrenByParent]);

  // Total item count per folder including all nested subfolders
  const folderCounts = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const f of allHubFolders) {
      let sum = folderDirectCounts[f] || 0;
      for (const desc of descendantsByFolder[f] || []) {
        sum += folderDirectCounts[desc] || 0;
      }
      totals[f] = sum;
    }
    return totals;
  }, [allHubFolders, folderDirectCounts, descendantsByFolder]);

  const folderPreviewImages = useMemo(() => {
    const directPreviews: Record<string, string> = {};
    for (const e of entries) {
      const f = normalizeVaultFolderName(e.folder) || 'หน้าหลัก';
      if (directPreviews[f]) continue;
      if (e.images && e.images.length > 0) {
        directPreviews[f] = e.images[0];
      }
    }
    const resolved: Record<string, string> = { ...directPreviews };
    for (const f of allHubFolders) {
      if (resolved[f]) continue;
      for (const desc of descendantsByFolder[f] || []) {
        if (directPreviews[desc]) {
          resolved[f] = directPreviews[desc];
          break;
        }
      }
    }
    return resolved;
  }, [entries, allHubFolders, descendantsByFolder]);

  const parentPickerOptions = useMemo(() => {
    const out: Array<{ name: string; label: string; icon?: string; depth: number }> = [];
    const visited = new Set<string>();
    const walk = (parent: string | null, depth: number) => {
      const list = parent === null ? rootHubFolders : childrenByParent[parent] || [];
      for (const name of list) {
        if (visited.has(name)) continue;
        visited.add(name);
        const cfg = folderDatabases[name] || getDefaultFolderConfig(name);
        out.push({
          name,
          label: getFolderLabel(name, language),
          icon: cfg.icon || '📁',
          depth,
        });
        walk(name, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [rootHubFolders, childrenByParent, folderDatabases, language]);

  const activeBreadcrumb = useMemo(() => {
    if (!isFolderDb) return [] as string[];
    const trail: string[] = [];
    const visited = new Set<string>();
    let curr: string | null = activeDb;
    while (curr && !visited.has(curr)) {
      visited.add(curr);
      trail.unshift(curr);
      curr = folderParentMap[curr] || null;
    }
    return trail;
  }, [isFolderDb, activeDb, folderParentMap]);

  const activeSubfolders = useMemo(() => {
    if (!isFolderDb) return [] as string[];
    const kids = childrenByParent[activeDb] || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return kids;
    return kids.filter((name) => {
      const label = getFolderLabel(name, language).toLowerCase();
      return name.toLowerCase().includes(q) || label.includes(q);
    });
  }, [isFolderDb, activeDb, childrenByParent, searchQuery, language]);

  const customUserCollectionsCount = useMemo(
    () => allHubFolders.filter((f) => !DEFAULT_STARTER_FOLDER_SET.has(f)).length,
    [allHubFolders]
  );

  const isCollectionCountLimitReached =
    !isPro && customUserCollectionsCount >= FREE_MAX_COLLECTIONS;

  const openCreateDatabaseDialog = (parentId: string | null) => {
    if (isCollectionCountLimitReached) {
      onRequestPro?.('collections');
      return;
    }
    setCreateDbParentId(parentId);
    setShowCreateDbSheet(true);
  };

  const handleMoveFolderToParent = (folderName: string, targetParentId: string | null) => {
    if (!onUpdateFolderDatabase) return;
    if (folderName === 'หน้าหลัก') return;
    if (targetParentId === folderName) return;
    if (targetParentId && (descendantsByFolder[folderName] || []).includes(targetParentId)) {
      return;
    }
    const baseCfg = folderDatabases[folderName] || getDefaultFolderConfig(folderName);
    onUpdateFolderDatabase(folderName, {
      ...baseCfg,
      parentFolderId: targetParentId,
    });
    setMovingFolder(null);
    const folderLabel = getFolderLabel(folderName, language);
    const parentLabel = targetParentId ? getFolderLabel(targetParentId, language) : '';
    onActionToast?.(
      targetParentId
        ? isEn
          ? `Moved "${folderLabel}" inside "${parentLabel}"`
          : `ย้ายโฟลเดอร์ "${folderLabel}" เข้าไปใน "${parentLabel}" แล้ว`
        : isEn
        ? `Moved "${folderLabel}" to All Folders`
        : `ย้ายโฟลเดอร์ "${folderLabel}" ออกมาที่คลังทั้งหมดแล้ว`
    );
  };

  const handleCreateDatabasePayload = ({
    name: cleanName,
    config,
  }: {
    name: string;
    config: FolderDatabaseConfig;
  }) => {
    if (
      !isPro &&
      !allHubFolders.includes(cleanName) &&
      customUserCollectionsCount >= FREE_MAX_COLLECTIONS
    ) {
      setShowCreateDbSheet(false);
      onRequestPro?.('collections');
      return;
    }
    onAddFolder(cleanName);
    onUpdateFolderDatabase?.(cleanName, config);
    setSavedViewModes((prev) => {
      const next = { ...prev, [cleanName]: config.viewMode };
      saveViewModePrefs(next);
      return next;
    });
    setActiveDb(cleanName);
    setShowCreateDbSheet(false);
    setCreateDbParentId(null);
    const parentLabel = config.parentFolderId
      ? getFolderLabel(config.parentFolderId, language)
      : '';
    onActionToast?.(
      config.parentFolderId
        ? isEn
          ? `Created subfolder "${cleanName}" inside "${parentLabel}"`
          : `สร้างโฟลเดอร์ย่อย "${cleanName}" ใน "${parentLabel}" เรียบร้อยแล้ว`
        : isEn
        ? `Created "${cleanName}" database`
        : `สร้างคลัง "${cleanName}" เรียบร้อยแล้ว`
    );
  };

  const handleAddCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFolderDb || !onUpdateFolderDatabase) return;
    const clean = newFieldName.trim();
    if (!clean) return;
    const field: DatabaseFieldDef = {
      id: `prop-${Date.now().toString(36)}`,
      name: clean,
      type: newFieldType,
      options:
        newFieldType === 'select'
          ? newFieldOptionsText
              .split(/[,،\n]+/)
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined,
      unit: newFieldType === 'number' && newFieldUnit.trim() ? newFieldUnit.trim() : undefined,
    };
    onUpdateFolderDatabase(activeDb, {
      ...activeFolderConfig,
      fields: [...activeFolderConfig.fields, field],
    });
    setNewFieldName('');
    setNewFieldUnit('');
    onActionToast?.(
      isEn ? `Added field "${clean}"` : `เพิ่มคุณสมบัติ "${clean}" แล้ว`
    );
  };

  const handleRemoveCustomField = (fieldId: string) => {
    if (!isFolderDb || !onUpdateFolderDatabase) return;
    onUpdateFolderDatabase(activeDb, {
      ...activeFolderConfig,
      fields: activeFolderConfig.fields.filter((f) => f.id !== fieldId),
    });
  };

  const openAddItemSheet = () => {
    const defaultFolder = isFolderDb
      ? activeDb
      : allHubFolders.includes('คลังของสะสม')
      ? 'คลังของสะสม'
      : allHubFolders[0] || 'หน้าหลัก';
    if (
      !isVirtualTodo &&
      !isVirtualShopping &&
      !isPro &&
      (folderDirectCounts[defaultFolder] || 0) >= FREE_MAX_COLLECTION_ITEMS
    ) {
      onRequestPro?.('collections');
      return;
    }
    setEditingItemEntryId(null);
    setItemFolder(defaultFolder);
    setItemTitle('');
    setItemNote('');
    setItemContent('');
    setItemDate(todayKey);
    setItemExpense('');
    setItemTags(selectedTag ? [selectedTag] : []);
    setItemNewTag('');
    setItemImages([]);
    setItemCustomProps({});
    setShopScope(shoppingScopeFilter === 'family' ? 'family' : 'personal');
    setShowAddItemSheet(true);
  };

  const openEditEntrySmart = (entry: BuJoEntry) => {
    if (isRichArticleEntry(entry)) {
      setEditingEntry(entry);
      return;
    }
    const entryFolder = normalizeVaultFolderName(entry.folder) || 'หน้าหลัก';
    const entryCfg = folderDatabases[entryFolder] || getDefaultFolderConfig(entryFolder);
    if (isCollectionTemplate(entryCfg.templateId)) {
      const { title, note } = splitEntryTitleAndNote(entry.content);
      setEditingItemEntryId(entry.id);
      setItemFolder(entryFolder);
      setItemTitle(title);
      setItemNote(note);
      setItemContent(entry.content);
      setItemDate(entry.date);
      setItemExpense(entry.expenseAmount ? String(entry.expenseAmount) : '');
      setItemTags(entry.tags || []);
      setItemNewTag('');
      setItemImages(entry.images || []);
      setItemCustomProps({ ...(entry.customProps || {}) });
      setShowAddItemSheet(true);
      return;
    }
    setEditingEntry(entry);
  };

  const handleMoveEntryToFolder = (entry: BuJoEntry, targetFolderRaw: string) => {
    const targetFolder = normalizeVaultFolderName(targetFolderRaw) || targetFolderRaw;
    const currentFolder = normalizeVaultFolderName(entry.folder) || 'หน้าหลัก';
    if (targetFolder === currentFolder) {
      setFolderPickerAction(null);
      return;
    }
    if (!isPro && (folderDirectCounts[targetFolder] || 0) >= FREE_MAX_COLLECTION_ITEMS) {
      setFolderPickerAction(null);
      onRequestPro?.('collections');
      return;
    }
    onUpdateEntry(entry.id, {
      folder: targetFolder,
      topic: targetFolder,
      dimension: inferDimensionFromFolder(targetFolder),
    });
    setFolderPickerAction(null);
    setMenuEntry(null);
    onActionToast?.(
      isEn
        ? `Moved to "${getFolderLabel(targetFolder, language)}"`
        : `ย้ายไปยังคลัง "${getFolderLabel(targetFolder, language)}" แล้ว`
    );
  };

  const handleCopyEntryToFolder = (entry: BuJoEntry, targetFolderRaw: string) => {
    if (!onAddEntry) return;
    const targetFolder = normalizeVaultFolderName(targetFolderRaw) || targetFolderRaw;
    if (!isPro && (folderDirectCounts[targetFolder] || 0) >= FREE_MAX_COLLECTION_ITEMS) {
      setFolderPickerAction(null);
      onRequestPro?.('collections');
      return;
    }
    const currentFolder = normalizeVaultFolderName(entry.folder) || 'หน้าหลัก';
    const copyContent =
      targetFolder === currentFolder
        ? (() => {
            const { title, note } = splitEntryTitleAndNote(entry.content);
            const suffix = isEn ? ' (Copy)' : ' (สำเนา)';
            const nextTitle = title.endsWith(suffix) ? title : `${title}${suffix}`;
            return [nextTitle, note].filter(Boolean).join('\n');
          })()
        : entry.content;

    onAddEntry({
      date: todayKey,
      type: entry.type,
      content: copyContent,
      topic: targetFolder,
      folder: targetFolder,
      tags: entry.tags ? [...entry.tags] : undefined,
      dimension: inferDimensionFromFolder(targetFolder),
      images: entry.images && entry.images.length > 0 ? [...entry.images] : undefined,
      expenseAmount: entry.expenseAmount,
      expenseCategory: entry.expenseCategory,
      customProps: entry.customProps ? { ...entry.customProps } : undefined,
    });
    setFolderPickerAction(null);
    setMenuEntry(null);
    onActionToast?.(
      isEn
        ? `Copied to "${getFolderLabel(targetFolder, language)}"`
        : `คัดลอกรายการไปยังคลัง "${getFolderLabel(targetFolder, language)}" แล้ว`
    );
  };

  const handlePickItemImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 4 - itemImages.length);
    if (remaining <= 0) return;
    setIsCompressingPhotos(true);
    try {
      // Auto-compress cover/collection photos to max 700px width at 0.65 JPEG quality
      const compressed = await compressImageFiles(
        files,
        remaining,
        BUJO_IMAGE_MAX_WIDTH,
        BUJO_IMAGE_QUALITY,
        language
      );
      if (compressed.length > 0) {
        setItemImages((prev) => [...prev, ...compressed].slice(0, 4));
      }
    } finally {
      setIsCompressingPhotos(false);
    }
  };

  const editingTargetEntry = useMemo(
    () => (editingItemEntryId ? entries.find((e) => e.id === editingItemEntryId) || null : null),
    [editingItemEntryId, entries]
  );

  const formFolderConfig: FolderDatabaseConfig = useMemo(() => {
    const f = normalizeVaultFolderName(itemFolder) || 'หน้าหลัก';
    return folderDatabases[f] || getDefaultFolderConfig(f);
  }, [itemFolder, folderDatabases]);

  const isFormCollectionMode = isCollectionTemplate(formFolderConfig.templateId);

  const formFields = useMemo(
    () => getEffectiveFolderFields(formFolderConfig),
    [formFolderConfig]
  );

  const handleChangeItemFolderInModal = (nextFolder: string) => {
    const wasCollection = isFormCollectionMode;
    const nextCfg = folderDatabases[nextFolder] || getDefaultFolderConfig(nextFolder);
    const willBeCollection = isCollectionTemplate(nextCfg.templateId);
    if (wasCollection && !willBeCollection) {
      const merged = [itemTitle.trim(), itemNote.trim()].filter(Boolean).join('\n');
      if (merged && !itemContent.trim()) setItemContent(merged);
    } else if (!wasCollection && willBeCollection) {
      if (itemContent.trim() && !itemTitle.trim()) {
        const { title, note } = splitEntryTitleAndNote(itemContent);
        setItemTitle(title);
        setItemNote(note);
      }
    }
    setItemFolder(nextFolder);
  };

  const handleAddItemTag = (raw: string) => {
    const clean = raw.trim().replace(/^#+/, '');
    if (!clean) return;
    if (!itemTags.includes(clean)) {
      setItemTags((prev) => [...prev, clean]);
    }
    onAddTag?.(clean);
    setItemNewTag('');
  };

  const handleSaveNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (isVirtualTodo && !editingTargetEntry) {
      if (!todoTitle.trim() || !onAddTodoItem) return;
      onAddTodoItem({
        title: todoTitle.trim(),
        priority: todoPriority,
        dueDate: todoDueDate || undefined,
      });
      setTodoTitle('');
      setTodoDueDate('');
      setShowAddItemSheet(false);
      onActionToast?.(isEn ? 'Added To-Do item' : 'เพิ่มรายการสิ่งที่ต้องทำแล้ว');
      return;
    }

    if (isVirtualShopping && !editingTargetEntry) {
      if (!shopName.trim() || !onAddShoppingItem) return;
      const numPrice = Number(shopPrice);
      onAddShoppingItem({
        name: shopName.trim(),
        quantity: shopQty.trim() || undefined,
        estimatedPrice: !Number.isNaN(numPrice) && numPrice > 0 ? numPrice : undefined,
        category: shopCat,
        scope: shopScope,
        logExpenseNow: shopLogExpense && numPrice > 0,
        expenseCategory:
          shopCat === 'food'
            ? 'อาหารและเครื่องดื่ม'
            : shopCat === 'cat'
            ? 'ดูแลน้องแมว'
            : 'ของใช้ในบ้าน',
      });
      setShopName('');
      setShopQty('');
      setShopPrice('');
      setShopScope(shoppingScopeFilter === 'family' ? 'family' : 'personal');
      setShopLogExpense(false);
      setShowAddItemSheet(false);
      onActionToast?.(isEn ? 'Added to Shopping List' : 'เพิ่มช้อปปิ้งลิสต์แล้ว');
      return;
    }

    const combinedContent = isFormCollectionMode
      ? [itemTitle.trim(), itemNote.trim()].filter(Boolean).join('\n')
      : itemContent.trim();

    if (!combinedContent && itemImages.length === 0) return;

    const targetFolder = normalizeVaultFolderName(itemFolder) || 'หน้าหลัก';
    const finalContent =
      combinedContent || (isEn ? 'Untitled collection item' : 'รายการคอลเลกชันใหม่');
    const validAmt = Number(itemExpense) > 0 ? Number(itemExpense) : undefined;
    const cleanedProps: Record<string, string | number | boolean> = {};
    Object.entries(itemCustomProps).forEach(([k, v]) => {
      if (v === '' || v === undefined || v === null) return;
      const def = formFields.find((f) => f.id === k);
      if (def?.type === 'rating' && Number(v) <= 0) return;
      if (typeof v === 'string' && !v.trim()) return;
      cleanedProps[k] = typeof v === 'string' ? v.trim() : v;
    });

    const pendingNewTag = itemNewTag.trim().replace(/^#+/, '');
    const explicitTags = Array.from(
      new Set([...itemTags, ...(pendingNewTag ? [pendingNewTag] : [])])
    );

    if (editingTargetEntry) {
      const prevFolder = normalizeVaultFolderName(editingTargetEntry.folder) || 'หน้าหลัก';
      if (
        !isPro &&
        targetFolder !== prevFolder &&
        (folderDirectCounts[targetFolder] || 0) >= FREE_MAX_COLLECTION_ITEMS
      ) {
        onRequestPro?.('collections');
        return;
      }
      onUpdateEntry(editingTargetEntry.id, {
        content: finalContent,
        date: itemDate || editingTargetEntry.date,
        folder: targetFolder,
        topic: targetFolder,
        dimension: inferDimensionFromFolder(targetFolder),
        tags: explicitTags,
        images: itemImages,
        expenseAmount: validAmt ?? 0,
        expenseCategory: validAmt
          ? editingTargetEntry.expenseCategory ||
            inferDefaultExpenseCategory({
              type: editingTargetEntry.type,
              folder: targetFolder,
              topic: targetFolder,
              content: finalContent,
            })
          : undefined,
        customProps: cleanedProps,
      });
      setEditingItemEntryId(null);
      setItemTitle('');
      setItemNote('');
      setItemContent('');
      setItemExpense('');
      setItemTags([]);
      setItemNewTag('');
      setItemImages([]);
      setItemCustomProps({});
      setShowAddItemSheet(false);
      onActionToast?.(
        targetFolder !== prevFolder
          ? isEn
            ? `Saved & moved to "${getFolderLabel(targetFolder, language)}"`
            : `บันทึกและย้ายไปคลัง "${getFolderLabel(targetFolder, language)}" แล้ว`
          : validAmt
          ? isEn
            ? `Updated item & synced ฿${validAmt.toLocaleString('en-US')} to Finance`
            : `อัปเดตรายการและซิงก์รายจ่าย ฿${validAmt.toLocaleString('th-TH')} ไปหน้าการเงินแล้ว`
          : isEn
          ? 'Updated item'
          : 'บันทึกการแก้ไขเรียบร้อยแล้ว'
      );
      return;
    }

    if (!onAddEntry) return;
    if (!isPro && (folderDirectCounts[targetFolder] || 0) >= FREE_MAX_COLLECTION_ITEMS) {
      onRequestPro?.('collections');
      return;
    }
    const finalTags =
      explicitTags.length > 0
        ? explicitTags
        : inferAutoTags({
            type: itemType,
            topic: targetFolder,
            folder: targetFolder,
            content: finalContent,
            expenseAmount: validAmt,
          });

    onAddEntry({
      date: itemDate || todayKey,
      type:
        formFolderConfig.templateId === 'todo' || formFolderConfig.viewMode === 'checklist'
          ? 'task'
          : itemType,
      content: finalContent,
      topic: targetFolder,
      folder: targetFolder,
      tags: finalTags,
      dimension: inferDimensionFromFolder(targetFolder),
      images: itemImages.length > 0 ? itemImages : undefined,
      expenseAmount: validAmt,
      expenseCategory: validAmt
        ? inferDefaultExpenseCategory({
            type: itemType,
            folder: targetFolder,
            topic: targetFolder,
            content: finalContent,
          })
        : undefined,
      customProps: Object.keys(cleanedProps).length > 0 ? cleanedProps : undefined,
    });

    setItemTitle('');
    setItemNote('');
    setItemContent('');
    setItemExpense('');
    setItemTags([]);
    setItemNewTag('');
    setItemImages([]);
    setItemCustomProps({});
    setShowAddItemSheet(false);
    onActionToast?.(
      validAmt
        ? isEn
          ? `Saved to "${getFolderLabel(targetFolder, language)}" & synced ฿${validAmt.toLocaleString('en-US')} to Finance`
          : `บันทึกลงคลัง "${getFolderLabel(targetFolder, language)}" และซิงก์รายจ่าย ฿${validAmt.toLocaleString('th-TH')} ไปหน้าการเงินแล้ว`
        : isEn
        ? `Saved to "${getFolderLabel(targetFolder, language)}"`
        : `บันทึกลงคลัง "${getFolderLabel(targetFolder, language)}" แล้ว`
    );
  };

  const saveCustomPropsEditor = () => {
    if (!editingCustomPropsEntry) return;
    const cleaned: Record<string, string | number | boolean> = {};
    Object.entries(customPropsEditDraft).forEach(([k, v]) => {
      if (v === '' || v === undefined || v === null) return;
      if (typeof v === 'string' && !v.trim()) return;
      cleaned[k] = typeof v === 'string' ? v.trim() : v;
    });
    onUpdateEntry(editingCustomPropsEntry.id, { customProps: cleaned });
    setEditingCustomPropsEntry(null);
    onActionToast?.(isEn ? 'Properties updated' : 'อัปเดตคุณสมบัติเรียบร้อยแล้ว');
  };

  const renderFieldValueBadge = (field: DatabaseFieldDef, rawVal: string | number | boolean | undefined) => {
    if (rawVal === undefined || rawVal === '' || rawVal === null) return null;
    if (field.type === 'rating') {
      const stars = Math.max(0, Math.min(5, Number(rawVal) || 0));
      if (stars <= 0) return null;
      return (
        <span
          key={field.id}
          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#FFF8E6] dark:bg-[#2A2210] text-[#B87D14] dark:text-[#F0C86B] text-[11px] font-medium"
        >
          {'★'.repeat(stars)}
          <span className="opacity-35">{'★'.repeat(5 - stars)}</span>
        </span>
      );
    }
    if (field.type === 'url') {
      const safeUrl = normalizeSafeExternalUrl(rawVal);
      if (!safeUrl) return null;
      return (
        <a
          key={field.id}
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/12 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 text-[11px] font-medium transition-colors"
        >
          <ExternalLink className="w-3 h-3 shrink-0" />
          <span className="max-w-[120px] truncate">{getUrlHostLabel(safeUrl)}</span>
        </a>
      );
    }
    if (field.type === 'number') {
      const num = Number(rawVal);
      const formatted = Number.isFinite(num)
        ? num.toLocaleString(isEn ? 'en-US' : 'th-TH')
        : String(rawVal);
      return (
        <span
          key={field.id}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F4EEF6] dark:bg-[#241926] text-[#7D416E] dark:text-[#DF9FD0] text-[11px] font-mono-num font-medium"
        >
          <span>{getNotionFieldLabel(field.name, isEn)}:</span>
          <span>
            {field.unit === '฿' ? `฿${formatted}` : `${formatted}${field.unit ? ` ${field.unit}` : ''}`}
          </span>
        </span>
      );
    }
    if (field.type === 'select') {
      const textVal = String(rawVal);
      return (
        <span
          key={field.id}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium ${getStatusBadgeToneClass(
            textVal
          )}`}
        >
          {getNotionOptionLabel(textVal, isEn)}
        </span>
      );
    }
    return (
      <span
        key={field.id}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/8 text-[#44524A] dark:text-[#C4D0C8] text-[11px]"
      >
        <span className="text-[#5E6B63] dark:text-[#98A69D]">
          {getNotionFieldLabel(field.name, isEn)}:
        </span>
        <span className={field.type === 'date' ? 'font-mono-num' : ''}>{String(rawVal)}</span>
      </span>
    );
  };

  const renderFieldInput = (
    field: DatabaseFieldDef,
    value: string | number | boolean | undefined,
    onChange: (next: string | number) => void,
    urlPreviewOpts?: { hasUploadedCover?: boolean; fallbackIcon?: string }
  ) => {
    if (field.type === 'rating') {
      const current = Number(value) || 0;
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(current === n ? 0 : n)}
              aria-label={`${n} stars`}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors ${
                n <= current
                  ? 'border-[#D19A15] bg-[#FFF8E6] dark:bg-[#2A2210] text-[#D19A15]'
                  : 'border-black/10 dark:border-white/12 text-[#9AA69E]'
              }`}
            >
              <Star className={`w-4 h-4 ${n <= current ? 'fill-current' : ''}`} />
            </button>
          ))}
          {current > 0 ? (
            <button
              type="button"
              onClick={() => onChange(0)}
              className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] hover:text-rose-600 px-1.5"
            >
              {isEn ? 'Clear' : 'ล้างดาว'}
            </button>
          ) : (
            <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] ml-1">
              {isEn ? 'Optional' : 'ไม่ให้ดาวก็ได้'}
            </span>
          )}
        </div>
      );
    }
    if (field.type === 'url') {
      const strVal = typeof value === 'string' ? value : '';
      return (
        <UrlFieldWithLivePreview
          value={strVal}
          onChange={(next) => onChange(next)}
          isEn={isEn}
          hasUploadedCover={urlPreviewOpts?.hasUploadedCover}
          fallbackIcon={urlPreviewOpts?.fallbackIcon}
        />
      );
    }
    if (field.type === 'select' && field.options && field.options.length > 0) {
      return (
        <div className="flex flex-wrap gap-1.5">
          {field.options.map((opt) => {
            const selected = String(value || '') === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onChange(selected ? '' : opt)}
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                  selected
                    ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                    : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]'
                }`}
              >
                {getNotionOptionLabel(opt, isEn)}
              </button>
            );
          })}
        </div>
      );
    }
    if (field.type === 'number') {
      return (
        <input
          type="number"
          inputMode="decimal"
          step="any"
          value={value !== undefined ? String(value) : ''}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          placeholder={field.unit ? `0 ${field.unit}` : '0'}
          className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num"
        />
      );
    }
    if (field.type === 'date') {
      return (
        <input
          type="date"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
        />
      );
    }
    return (
      <input
        type="text"
        value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`${getNotionFieldLabel(field.name, isEn)}...`}
        className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
      />
    );
  };

  const activeDbTitle = isVirtualHub
    ? isEn
      ? 'All Collections'
      : 'คลังของสะสมทั้งหมด'
    : isVirtualAll
    ? isEn
      ? 'All Notes & Records'
      : 'ทุกรายการรวม'
    : isVirtualTodo
    ? 'To-Do List'
    : isVirtualShopping
    ? isEn
      ? 'Shopping List'
      : 'ช้อปปิ้งลิสต์'
    : getFolderLabel(activeDb, language);

  const isHubShowingFolders = isVirtualHub && !searchQuery.trim() && !selectedTag;

  const activeFields = useMemo(
    () => getEffectiveFolderFields(activeFolderConfig),
    [activeFolderConfig]
  );
  const totalCount = isVirtualTodo
    ? filteredTodos.length
    : isVirtualShopping
    ? filteredShopping.length
    : filteredEntries.length;

  const doneCount = isVirtualTodo
    ? filteredTodos.filter((t) => t.done).length
    : isVirtualShopping
    ? filteredShopping.filter((s) => s.checked).length
    : filteredEntries.filter((e) => e.status === 'done').length;

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIdx = (safePage - 1) * PAGE_SIZE;
  const pageEndIdx = Math.min(totalCount, pageStartIdx + PAGE_SIZE);

  const paginatedTodos = useMemo(
    () => filteredTodos.slice(pageStartIdx, pageStartIdx + PAGE_SIZE),
    [filteredTodos, pageStartIdx]
  );
  const paginatedShopping = useMemo(
    () => filteredShopping.slice(pageStartIdx, pageStartIdx + PAGE_SIZE),
    [filteredShopping, pageStartIdx]
  );
  const paginatedEntries = useMemo(
    () => filteredEntries.slice(pageStartIdx, pageStartIdx + PAGE_SIZE),
    [filteredEntries, pageStartIdx]
  );

  const pageNumbersToShow = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) pages.push('ellipsis');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  return (
    <div className="space-y-4">
      {/* Unified Notion-Style Hub Header / Folder Navigation */}
      <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-3.5 space-y-3 overflow-hidden">
        {!directFeatureMode && (
          isVirtualHub ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
                <div className="min-w-[140px] flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl leading-none shrink-0" aria-hidden="true">
                      🗂️
                    </span>
                    <h2 className="text-base sm:text-lg font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                      {isEn ? 'Collections' : 'คลังของสะสม'}
                    </h2>
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                    {isEn
                      ? `${rootHubFolders.length} folders · ${entries.length} items`
                      : `${rootHubFolders.length} โฟลเดอร์หลัก · ${entries.length} รายการทั้งหมด`}
                    {!isPro && (
                      <span className="ml-1.5 text-amber-700 dark:text-amber-300 font-medium">
                        {isEn
                          ? `· Free: ${customUserCollectionsCount}/${FREE_MAX_COLLECTIONS} custom (max ${FREE_MAX_COLLECTION_ITEMS}/set)`
                          : `· ฟรี: สร้างเพิ่ม ${customUserCollectionsCount}/${FREE_MAX_COLLECTIONS} ชุด (สูงสุด ${FREE_MAX_COLLECTION_ITEMS} รายการ/ชุด)`}
                      </span>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openCreateDatabaseDialog(null)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCollectionCountLimitReached
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-[#2F6B4F] hover:bg-[#25573F]'
                  }`}
                >
                  {isCollectionCountLimitReached ? (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <FolderPlus className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {isCollectionCountLimitReached
                      ? isEn
                        ? 'New Collection · PRO'
                        : 'สร้างคลังเพิ่ม · PRO'
                      : isEn
                      ? '+ New Collection'
                      : '+ สร้างคลังของสะสมใหม่'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setActiveDb(VIRTUAL_HUB);
                    setSearchQuery('');
                    setSelectedTag(null);
                  }}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 border transition-colors whitespace-nowrap ${
                    isHubShowingFolders
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Folders' : 'คลังทั้งหมด'}</span>
                  <span className="font-mono-num opacity-80">({rootHubFolders.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveDb(VIRTUAL_ALL)}
                  className="min-h-[34px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50 transition-colors whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'All Items' : 'ทุกรายการรวม'}</span>
                  <span className="font-mono-num opacity-75">({entries.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveDb(VIRTUAL_TODO)}
                  className="min-h-[34px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50 transition-colors whitespace-nowrap"
                >
                  <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>To-Do List</span>
                  <span className="font-mono-num opacity-75">
                    ({todoList.filter((t) => !t.done).length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveDb(VIRTUAL_SHOPPING)}
                  className="min-h-[34px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50 transition-colors whitespace-nowrap"
                >
                  <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Shopping List' : 'ช้อปปิ้งลิสต์'}</span>
                  <span className="font-mono-num opacity-75">
                    ({unifiedShoppingList.filter((s) => !s.checked).length})
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Interactive Breadcrumb Trail (e.g. คลังทั้งหมด > คลังของสะสม > หนังสือ) */}
              <nav
                aria-label={isEn ? 'Folder path' : 'เส้นทางโฟลเดอร์'}
                className="flex flex-wrap items-center gap-1 text-xs min-w-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTag(null);
                    setActiveDb(VIRTUAL_HUB);
                  }}
                  className="min-h-[32px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/6 border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] font-semibold text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'All Folders' : 'คลังทั้งหมด'}</span>
                </button>

                {isFolderDb ? (
                  activeBreadcrumb.map((crumb, idx) => {
                    const isLast = idx === activeBreadcrumb.length - 1;
                    const crumbLabel = getFolderLabel(crumb, language);
                    return (
                      <React.Fragment key={`crumb-${crumb}`}>
                        <ChevronRight
                          className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D] shrink-0"
                          aria-hidden="true"
                        />
                        {isLast ? (
                          <span className="px-2 py-1 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-semibold break-words">
                            {crumbLabel}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTag(null);
                              setActiveDb(crumb);
                            }}
                            className="min-h-[30px] px-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/8 text-[#4B5851] dark:text-[#C5D1CA] font-medium transition-colors cursor-pointer break-words"
                          >
                            {crumbLabel}
                          </button>
                        )}
                      </React.Fragment>
                    );
                  })
                ) : (
                  <>
                    <ChevronRight
                      className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="px-2 py-1 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-semibold break-words">
                      {activeDbTitle}
                    </span>
                  </>
                )}
              </nav>

              {/* Full Active Folder Title Row (never truncated with ...) */}
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-[140px] flex-1">
                  <span className="text-lg leading-none shrink-0" aria-hidden="true">
                    {isFolderDb
                      ? activeFolderConfig.icon || '📁'
                      : isVirtualTodo
                      ? '✅'
                      : isVirtualShopping
                      ? '🛒'
                      : '📋'}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                    {activeDbTitle}
                  </h2>
                  <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                    ({isFolderDb ? folderCounts[activeDb] ?? totalCount : totalCount})
                  </span>
                </div>

                {isFolderDb && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-[10.5px] font-semibold whitespace-nowrap">
                      {getTemplateTypeLabel(activeFolderConfig.templateId, isEn)}
                    </span>
                    {onUpdateFolderDatabase && activeDb !== 'หน้าหลัก' && (
                      <button
                        type="button"
                        onClick={() => setMovingFolder(activeDb)}
                        title={isEn ? 'Move folder' : 'ย้ายไปไว้ในโฟลเดอร์อื่น'}
                        className="min-h-[30px] px-2.5 rounded-lg border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F] text-[11px] font-medium text-[#4B5851] dark:text-[#C5D1CA] inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <FolderInput className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span>{isEn ? 'Move' : 'ย้ายโฟลเดอร์'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Compact Horizontal Quick Folder Switcher */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
                <button
                  type="button"
                  onClick={() => setActiveDb(VIRTUAL_ALL)}
                  className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border transition-colors whitespace-nowrap ${
                    isVirtualAll
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50'
                  }`}
                >
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'All' : 'ทั้งหมด'}</span>
                  <span className="font-mono-num opacity-75">({entries.length})</span>
                </button>

                {rootHubFolders.map((folder) => {
                  const active =
                    activeDb === folder || (isFolderDb && activeBreadcrumb[0] === folder);
                  const cfg = folderDatabases[folder] || getDefaultFolderConfig(folder);
                  return (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => setActiveDb(folder)}
                      className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50'
                      }`}
                    >
                      <span>{cfg.icon || '📁'}</span>
                      <span className="whitespace-nowrap">{getFolderLabel(folder, language)}</span>
                      <span className="font-mono-num opacity-75">({folderCounts[folder] || 0})</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => openCreateDatabaseDialog(isFolderDb ? activeDb : null)}
                  className="min-h-[34px] px-2.5 rounded-xl border border-dashed border-[#2F6B4F]/45 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-[#2F6B4F]/8 whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? '+ New' : '+ สร้างคลัง'}</span>
                </button>
              </div>
            </div>
          )
        )}

        {/* Database Control Bar: Search + View Switcher + Properties + Add CTA */}
        <div
          data-senior-search-bar="true"
          className={`flex flex-wrap items-center justify-between gap-2 min-w-0 ${
            directFeatureMode ? '' : 'pt-2 border-t border-black/6 dark:border-white/8'
          }`}
        >
          <div
            data-senior-search-group="true"
            className="flex items-center gap-2 flex-1 min-w-0 w-full sm:w-auto"
          >
            <div
              data-senior-search-input-wrap="true"
              className="relative flex-1 min-w-0 max-w-sm"
            >
              <Search className="w-3.5 h-3.5 text-[#5E6B63] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isVirtualShopping
                    ? isEn
                      ? 'Search shopping list...'
                      : 'ค้นหาช้อปปิ้งลิสต์...'
                    : isVirtualHub
                    ? isEn
                      ? 'Search all folders, items, or #tags...'
                      : 'ค้นหาทุกโฟลเดอร์, รายการ หรือ #แท็ก...'
                    : isEn
                    ? 'Search notes, folders, or expenses...'
                    : 'ค้นหาบันทึก, โฟลเดอร์ หรือรายรับ-รายจ่าย...'
                }
                className="w-full min-h-[38px] rounded-xl border border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-[#101714] pl-8 pr-8 text-xs focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isEn ? 'Clear search' : 'ล้างคำค้นหา'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* View Switcher: Gallery (2-Column Grid) vs List (Compact Rows) [+ Checklist for To-Do/Shopping] */}
            {!isHubShowingFolders && (() => {
              const showChecklistOption =
                isVirtualTodo ||
                isVirtualShopping ||
                activeFolderConfig.templateId === 'todo' ||
                activeFolderConfig.templateId === 'shopping' ||
                activeViewMode === 'checklist';
              const viewOptions: ReadonlyArray<{
                id: DatabaseViewMode;
                icon: typeof LayoutGrid;
                labelTh: string;
                labelEn: string;
                titleTh: string;
                titleEn: string;
              }> = showChecklistOption
                ? [
                    {
                      id: 'gallery',
                      icon: LayoutGrid,
                      labelTh: 'โชว์ภาพ',
                      labelEn: 'Gallery',
                      titleTh: 'มุมมองแกลเลอรีโชว์ภาพ (2 คอลัมน์)',
                      titleEn: '2-Column Gallery View',
                    },
                    {
                      id: 'list',
                      icon: List,
                      labelTh: 'รายการ',
                      labelEn: 'List',
                      titleTh: 'มุมมองรายการบรรทัดข้อความ',
                      titleEn: 'Compact List View',
                    },
                    {
                      id: 'checklist',
                      icon: CheckSquare,
                      labelTh: 'เช็กลิสต์',
                      labelEn: 'Checklist',
                      titleTh: 'มุมมองเช็กลิสต์',
                      titleEn: 'Checklist View',
                    },
                  ]
                : [
                    {
                      id: 'gallery',
                      icon: LayoutGrid,
                      labelTh: 'โชว์ภาพ',
                      labelEn: 'Gallery',
                      titleTh: 'มุมมองแกลเลอรีโชว์ภาพ (2 คอลัมน์)',
                      titleEn: '2-Column Gallery View',
                    },
                    {
                      id: 'list',
                      icon: List,
                      labelTh: 'รายการ',
                      labelEn: 'List',
                      titleTh: 'มุมมองรายการบรรทัดข้อความ',
                      titleEn: 'Compact List View',
                    },
                  ];

              return (
                <div
                  data-senior-view-switcher="true"
                  role="group"
                  aria-label={isEn ? 'Switch view mode' : 'สลับมุมมองการแสดงผล'}
                  className="inline-flex p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 shrink-0"
                >
                  {viewOptions.map((v) => {
                    const Icon = v.icon;
                    const active = activeViewMode === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={isEn ? v.titleEn : v.titleTh}
                        onClick={() => handleSetViewMode(v.id)}
                        title={isEn ? v.titleEn : v.titleTh}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap ${
                          active
                            ? 'bg-[#2F6B4F] text-white shadow-xs'
                            : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">{isEn ? v.labelEn : v.labelTh}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto min-w-0">
            {isFolderDb && onUpdateFolderDatabase && (
              <button
                type="button"
                onClick={() => setShowPropsSheet(true)}
                className="flex-1 sm:flex-none min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:border-[#2F6B4F] whitespace-nowrap max-w-full"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span>
                  {isEn
                    ? `Fields (${activeFields.length})`
                    : `คุณสมบัติ (${activeFields.length})`}
                </span>
              </button>
            )}

            {isFolderDb && onUpdateFolderDatabase && (
              <button
                type="button"
                onClick={() => openCreateDatabaseDialog(activeDb)}
                className="flex-1 sm:flex-none min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-[#2F6B4F]/40 bg-[#2F6B4F]/8 hover:bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap max-w-full transition-colors cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? '+ Subfolder' : '+ โฟลเดอร์ย่อย'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={openAddItemSheet}
              className="flex-1 sm:flex-none min-h-[38px] px-3 sm:px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-semibold hover:bg-[#25573F] inline-flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap max-w-full"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Add Item' : 'เพิ่มรายการใหม่'}</span>
            </button>
          </div>
        </div>

        {/* Horizontal 1-Tap Folder Filter Pills Directly Below Search Bar (hidden in Hub & Shopping List) */}
        {!isVirtualShopping && !isVirtualHub && !isFolderDb && (
          <div
            role="group"
            aria-label={isEn ? 'Filter by folder' : 'กรองตามโฟลเดอร์'}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full"
          >
            <button
              type="button"
              onClick={() => setActiveDb(VIRTUAL_ALL)}
              className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                isVirtualAll
                  ? 'bg-[#1A2620] text-white border-[#1A2620] dark:bg-[#EDF2EE] dark:text-[#101714] dark:border-[#EDF2EE]'
                  : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#4B5851] dark:text-[#B9C5BE] hover:border-[#2F6B4F]'
              }`}
            >
              {isEn ? 'All' : 'ทั้งหมด'} ({entries.length})
            </button>
            {quickFilterFolders.map((folder) => {
              const selected = activeDb === folder;
              const count = folderCounts[folder] || 0;
              return (
                <button
                  key={`pill-${folder}`}
                  type="button"
                  onClick={() => setActiveDb(folder)}
                  className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    selected
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#4B5851] dark:text-[#B9C5BE] hover:border-[#2F6B4F]'
                  }`}
                >
                  {getFolderLabel(folder, language)}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>
        )}

        {/* Live Tag Filter Bar (derived immediately from current entries) */}
        {!isVirtualTodo && !isVirtualShopping && liveTagList.length > 0 && (
          <div
            role="group"
            aria-label={isEn ? 'Filter by tag' : 'กรองตามแท็ก'}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full"
          >
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                selectedTag === null
                  ? 'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border-[#2F6B4F]/35 font-semibold'
                  : 'bg-transparent border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F]/40'
              }`}
            >
              {isEn ? 'All Tags' : '#ทุกแท็ก'}
            </button>
            {liveTagList.map(({ tag, count }) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={`tag-filter-${tag}`}
                  type="button"
                  onClick={() => setSelectedTag((prev) => (prev === tag ? null : tag))}
                  className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/40'
                  }`}
                >
                  #{getTagLabel(tag, language)}{' '}
                  <span className="font-mono-num opacity-75">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active Database Schema Hint Strip (for Folder Databases with Custom Properties) */}
        {isFolderDb && activeFields.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
            <span className="font-medium">{isEn ? 'Properties:' : 'ช่องข้อมูล:'}</span>
            {activeFields.map((f) => (
              <span
                key={f.id}
                className="px-2 py-0.5 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8"
              >
                {FIELD_TYPE_META[f.type].emoji} {f.name}
              </span>
            ))}
          </div>
        )}

        {/* Checklist Completion Progress Strip */}
        {activeViewMode === 'checklist' && totalCount > 0 && (
          <div className="flex items-center gap-3 text-xs">
            <div className="flex-1 h-2 rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2F6B4F] transition-all"
                style={{ width: `${Math.round((doneCount / Math.max(1, totalCount)) * 100)}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-[#5E6B63] dark:text-[#98A69D] shrink-0">
              {doneCount}/{totalCount} {isEn ? 'done' : 'เสร็จแล้ว'}
            </span>
            {isVirtualTodo && doneCount > 0 && onClearCompletedTodos && (
              <button
                type="button"
                onClick={onClearCompletedTodos}
                className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline shrink-0"
              >
                {isEn ? 'Clear done' : 'ล้างที่เสร็จแล้ว'}
              </button>
            )}
            {isVirtualShopping && doneCount > 0 && onClearCheckedShoppingItems && (
              <button
                type="button"
                onClick={onClearCheckedShoppingItems}
                className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline shrink-0"
              >
                {isEn ? 'Clear bought' : 'ล้างที่ซื้อแล้ว'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Database Content Canvas (Clean, Full-Space, Zero Inline Forms) */}
      {isHubShowingFolders ? (
        /* All Folders Hub View (Top-Level Root Folder / Database Grid) */
        <div data-senior-grid-2="true" className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {rootHubFolders.map((folder) => {
            const cfg = folderDatabases[folder] || getDefaultFolderConfig(folder);
            const count = folderCounts[folder] || 0;
            const subCount = (childrenByParent[folder] || []).length;
            const previewImg = folderPreviewImages[folder];
            const folderLabel = getFolderLabel(folder, language);
            const canDelete =
              Boolean(onDeleteFolder) && folder !== 'หน้าหลัก' && folder !== 'คลังของสะสม';
            const canMove = Boolean(onUpdateFolderDatabase) && folder !== 'หน้าหลัก';
            return (
              <div
                key={`hub-folder-${folder}`}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedTag(null);
                  setActiveDb(folder);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedTag(null);
                    setActiveDb(folder);
                  }
                }}
                className="group cursor-pointer rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] dark:hover:border-[#7AC49D] hover:shadow-sm active:scale-[0.99] transition-all p-3.5 flex flex-col justify-between gap-3 min-w-0 focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40"
              >
                <div className="space-y-2.5 min-w-0">
                  <div className="flex items-start justify-between gap-1.5">
                    {previewImg ? (
                      <div className="w-11 h-11 rounded-xl overflow-hidden border border-black/10 dark:border-white/15 shrink-0 relative">
                        <img src={previewImg} alt="" className="w-full h-full object-cover" />
                        <span className="absolute bottom-0 right-0 px-1 rounded-tl-md bg-black/55 text-[10px] leading-tight">
                          {cfg.icon || '📁'}
                        </span>
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-[#EEF6F1] dark:bg-[#1A2D23] border border-[#2F6B4F]/15 flex items-center justify-center text-xl shrink-0">
                        {cfg.icon || '📁'}
                      </div>
                    )}

                    <div className="flex items-center gap-0.5 shrink-0">
                      {canMove && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMovingFolder(folder);
                          }}
                          title={isEn ? 'Move to another folder' : 'ย้ายไปไว้ในโฟลเดอร์อื่น'}
                          aria-label={
                            isEn ? `Move ${folderLabel}` : `ย้ายโฟลเดอร์ ${folderLabel}`
                          }
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] hover:bg-[#2F6B4F]/10 transition-colors shrink-0"
                        >
                          <FolderInput className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteFolder(folder);
                          }}
                          aria-label={isEn ? `Delete ${folderLabel}` : `ลบคลัง ${folderLabel}`}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-rose-600 hover:bg-rose-500/10 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug [word-break:keep-all] break-words line-clamp-2">
                      {folderLabel}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FAF8F4] dark:bg-white/6 border border-black/6 dark:border-white/8 text-[10px] font-medium text-[#5E6B63] dark:text-[#98A69D] max-w-full truncate">
                        {getTemplateTypeLabel(cfg.templateId, isEn)}
                      </span>
                      {subCount > 0 && (
                        <span className="inline-block px-1.5 py-0.5 rounded-md bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-[10px] font-semibold whitespace-nowrap">
                          📁 {subCount} {isEn ? 'sub' : 'ย่อย'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 pt-2 border-t border-black/6 dark:border-white/8 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  <span className="font-mono-num font-semibold">
                    {count} {isEn ? (count === 1 ? 'item' : 'items') : 'รายการ'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </div>
              </div>
            );
          })}

          {/* Create New Folder / Database Card */}
          <button
            type="button"
            onClick={() => openCreateDatabaseDialog(null)}
            className="min-h-[144px] rounded-2xl border-2 border-dashed border-[#2F6B4F]/35 dark:border-[#7AC49D]/35 bg-[#FAF8F4]/70 dark:bg-white/[0.02] hover:bg-[#EEF6F1] dark:hover:bg-[#192B22] hover:border-[#2F6B4F] transition-colors p-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
          >
            <span className="w-10 h-10 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center">
              <FolderPlus className="w-5 h-5" />
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#2F6B4F] dark:text-[#7AC49D] leading-snug">
              {isEn ? '+ New Collection' : '+ สร้างคลังของสะสมใหม่'}
            </span>
          </button>
        </div>
      ) : isVirtualTodo ? (
        filteredTodos.length === 0 ? (
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-8 text-center space-y-2">
            <p className="text-sm font-medium">
              {isEn ? 'No to-do items yet' : 'ยังไม่มีรายการสิ่งที่ต้องทำ'}
            </p>
            <button
              type="button"
              onClick={() => setShowAddItemSheet(true)}
              className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Add First To-Do' : 'เพิ่มรายการแรก'}</span>
            </button>
          </div>
        ) : (
          <div
            className={
              activeViewMode === 'gallery'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
                : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden'
            }
          >
            {paginatedTodos.map((item) => {
              const pMeta = TODO_PRIORITY_META[item.priority];
              const handleToggle = () => {
                if (item.source === 'todo') {
                  onToggleTodoItem?.(item.todo.id);
                } else {
                  onToggleEntryDone?.(item.entry.id, !item.done);
                }
              };
              const handleDelete = () => {
                if (item.source === 'todo') {
                  onDeleteTodoItem?.(item.todo.id);
                } else {
                  setConfirmDeleteEntry(item.entry);
                }
              };
              const canDelete = item.source === 'todo' ? Boolean(onDeleteTodoItem) : true;

              if (activeViewMode === 'gallery') {
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 flex flex-col justify-between gap-3 ${
                      item.done ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleToggle}
                        className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            item.done
                              ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                              : 'border-black/20 dark:border-white/25'
                          }`}
                        >
                          {item.done && <Check className="w-3 h-3" />}
                        </span>
                        <span
                          className={`text-sm font-medium whitespace-normal break-words leading-snug ${
                            item.done ? 'line-through' : ''
                          }`}
                        >
                          {item.title}
                        </span>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {item.source === 'bujo' && (
                          <button
                            type="button"
                            onClick={() => openEditEntrySmart(item.entry)}
                            aria-label={isEn ? 'Edit' : 'แก้ไข'}
                            className="p-1.5 rounded-lg text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={handleDelete}
                            aria-label={isEn ? 'Delete' : 'ลบ'}
                            className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1.5 bg-black/5 dark:bg-white/8 ${pMeta.textClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${pMeta.dotColor}`} />
                        {isEn ? pMeta.labelEn : pMeta.labelTh}
                      </span>
                      {item.sourceLabel && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                          {item.sourceLabel}
                        </span>
                      )}
                      {item.dueDate && (
                        <span className="px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/8 font-mono-num">
                          📅 {item.dueDate}
                        </span>
                      )}
                      {item.reminderTime && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num font-semibold">
                          ⏰ {item.reminderTime}
                          {isEn ? '' : ' น.'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              }
              return (
                <div
                  key={item.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] ${
                    item.done ? 'opacity-65' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={handleToggle}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        item.done
                          ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                          : 'border-black/20 dark:border-white/25'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <div className={`text-sm font-medium leading-snug break-words ${item.done ? 'line-through' : ''}`}>
                        {item.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        <span className={`inline-flex items-center gap-1 ${pMeta.textClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${pMeta.dotColor}`} />
                          {isEn ? pMeta.labelEn : pMeta.labelTh}
                        </span>
                        {item.sourceLabel && (
                          <span className="px-1.5 py-0.2 rounded bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                            {item.sourceLabel}
                          </span>
                        )}
                        {item.dueDate && <span className="font-mono-num">📅 {item.dueDate}</span>}
                        {item.reminderTime && (
                          <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                            ⏰ {item.reminderTime}
                            {isEn ? '' : ' น.'}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.source === 'bujo' && (
                      <button
                        type="button"
                        onClick={() => openEditEntrySmart(item.entry)}
                        aria-label={isEn ? 'Edit' : 'แก้ไข'}
                        className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:text-[#2F6B4F] hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={handleDelete}
                        aria-label={isEn ? 'Delete' : 'ลบ'}
                        className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : isVirtualShopping ? (
        <div className="space-y-4">
          {/* Personal vs Shared Household Scope Filter Tabs */}
          <div
            role="tablist"
            data-shopping-scope-tabs="true"
            data-no-elderly-wrap="true"
            aria-label={isEn ? 'Filter shopping list by scope' : 'กรองช้อปปิ้งลิสต์ตามประเภท'}
            className="grid grid-cols-3 gap-1 sm:gap-1.5 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-1"
          >
            {(
              [
                {
                  id: 'all' as const,
                  emoji: '',
                  label: isEn ? 'All' : 'ทั้งหมด',
                  count: shoppingScopeCounts.all,
                  activeClass: 'bg-[#2F6B4F] text-white shadow-xs',
                },
                {
                  id: 'personal' as const,
                  emoji: '👤',
                  label: isEn ? 'Personal' : 'ส่วนตัว',
                  count: shoppingScopeCounts.personal,
                  activeClass: 'bg-[#2F6B4F] text-white shadow-xs',
                },
                {
                  id: 'family' as const,
                  emoji: '🏠',
                  label: isEn ? 'Shared' : 'ส่วนกลาง',
                  count: shoppingScopeCounts.family,
                  activeClass: 'bg-amber-500 text-white shadow-xs',
                },
              ]
            ).map((tab) => {
              const active = shoppingScopeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-senior-keep-size="true"
                  onClick={() => setShoppingScopeFilter(tab.id)}
                  className={`w-full min-w-0 min-h-[36px] px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                    active
                      ? tab.activeClass
                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {tab.emoji && (
                    <span className="hidden sm:inline shrink-0" aria-hidden="true">
                      {tab.emoji}
                    </span>
                  )}
                  <span>{tab.label}</span>
                  <span
                    data-scope-count="true"
                    data-senior-keep-size="true"
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-num shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#A4B3AA]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Shared Household Controls & Quick-Add (shown inside the "ส่วนกลาง" tab only) */}
          {shoppingScopeFilter === 'family' && familyRoom && (
            <div className="rounded-2xl bg-gradient-to-br from-[#FFFBF2] via-white to-[#F4FAF6] dark:from-[#221D13]/85 dark:via-[#17211C] dark:to-[#15221B] border border-amber-400/40 p-3.5 space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 flex-nowrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold whitespace-nowrap shrink-0">
                    🏠 {isEn ? 'Shared Home' : 'ส่วนกลางบ้าน'}
                  </span>
                  {onOpenFamilyManage && (
                    <button
                      type="button"
                      onClick={onOpenFamilyManage}
                      className="min-h-[32px] px-2.5 rounded-xl bg-white/90 dark:bg-[#101714] border border-black/10 dark:border-white/12 text-[11px] font-medium inline-flex items-center justify-center gap-1 hover:border-[#2F6B4F] whitespace-nowrap shrink-0"
                    >
                      <Settings className="w-3 h-3 shrink-0" />
                      <span>{isEn ? 'Manage Home' : 'จัดการบ้าน'}</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                  {isEn
                    ? 'Shared household items & family meal ideas'
                    : 'ของใช้ในบ้าน & มื้ออาหารส่วนกลาง'}
                </p>
              </div>

              {onAddFamilyHouseItem && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!famHouseTitle.trim()) return;
                    await onAddFamilyHouseItem({
                      title: famHouseTitle.trim(),
                      kind: famHouseKind,
                    });
                    setFamHouseTitle('');
                  }}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                >
                  <div className="inline-flex rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/12 p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFamHouseKind('shopping')}
                      className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                        famHouseKind === 'shopping'
                          ? 'bg-amber-500 text-white'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      🛒 {isEn ? 'Buy' : 'ของใช้'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFamHouseKind('meal')}
                      className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                        famHouseKind === 'meal'
                          ? 'bg-amber-500 text-white'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      🍽️ {isEn ? 'Meal' : 'มื้ออาหาร'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={famHouseTitle}
                    onChange={(e) => setFamHouseTitle(e.target.value)}
                    placeholder={
                      famHouseKind === 'shopping'
                        ? isEn
                          ? 'Add item to buy...'
                          : 'เพิ่มของที่ต้องซื้อ...'
                        : isEn
                        ? 'Add meal idea...'
                        : 'เพิ่มไอเดียมื้ออาหาร...'
                    }
                    className="flex-1 min-w-[160px] min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-amber-400/40 text-xs sm:text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    + {isEn ? 'Add' : 'เพิ่ม'}
                  </button>
                </form>
              )}
            </div>
          )}

          {filteredShopping.length === 0 ? (
            <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-8 text-center space-y-2.5">
              <p className="text-sm font-medium">
                {shoppingScopeFilter === 'personal'
                  ? isEn
                    ? 'No personal shopping list items yet'
                    : 'ยังไม่มีช้อปปิ้งลิสต์ส่วนตัว'
                  : shoppingScopeFilter === 'family'
                  ? isEn
                    ? 'No shared household items yet'
                    : 'ยังไม่มีรายการของใช้หรือมื้ออาหารส่วนกลาง'
                  : isEn
                  ? 'No shopping list items yet'
                  : 'ยังไม่มีช้อปปิ้งลิสต์'}
              </p>
              <button
                type="button"
                onClick={openAddItemSheet}
                className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isEn ? 'Add Shopping List' : 'เพิ่มช้อปปิ้งลิสต์'}</span>
              </button>
            </div>
          ) : (
            <div
              className={
                activeViewMode === 'gallery'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
                  : 'bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden'
              }
            >
              {paginatedShopping.map((item) => {
                const cat = SHOPPING_CATEGORY_META[item.category] || SHOPPING_CATEGORY_META.other;
                const itemScope: ShoppingScope = item.scope === 'family' ? 'family' : 'personal';
                const isMealHouseItem = itemScope === 'family' && item.houseKind === 'meal';
                const scopeBadgeLabel =
                  itemScope === 'family'
                    ? isMealHouseItem
                      ? isEn
                        ? '🍽️ Family Meal'
                        : '🍽️ มื้ออาหารบ้าน'
                      : isEn
                      ? '🏠 Household'
                      : '🏠 ของใช้ในบ้าน'
                    : isEn
                    ? '👤 Personal'
                    : '👤 ส่วนตัว';
                const scopeBadgeClass =
                  itemScope === 'family'
                    ? 'bg-amber-500/14 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                    : 'bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#86CFA9] border border-[#2F6B4F]/20';
                const showCategorySeparately = !(
                  itemScope === 'family' && (item.category === 'home' || isMealHouseItem)
                );
                const creatorLabel = (item.createdByName || item.addedByName || '').trim();
                const checkerLabel = (item.checkedByName || '').trim();
                const familyAttributionText =
                  itemScope === 'family'
                    ? item.checked
                      ? checkerLabel
                        ? isEn
                          ? `Bought by ${checkerLabel}`
                          : `ซื้อแล้วโดย ${checkerLabel}`
                        : ''
                      : creatorLabel
                      ? isEn
                        ? `by ${creatorLabel}`
                        : `โดย ${creatorLabel}`
                      : ''
                    : '';
                const handleToggleItem = () => {
                  if (item.isFamilyHouseItem && onToggleFamilyHouseItem) {
                    void onToggleFamilyHouseItem(item.id);
                  } else {
                    onToggleShoppingItem?.(item.id);
                  }
                };
                const canDeleteItem = item.isFamilyHouseItem
                  ? Boolean(onDeleteFamilyHouseItem || onDeleteShoppingItem)
                  : Boolean(onDeleteShoppingItem);
                const handleDeleteItem = () => {
                  if (item.isFamilyHouseItem && onDeleteFamilyHouseItem) {
                    void onDeleteFamilyHouseItem(item.id);
                  } else {
                    onDeleteShoppingItem?.(item.id);
                  }
                };

                if (activeViewMode === 'gallery') {
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 flex flex-col justify-between gap-3 ${
                        item.checked ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={handleToggleItem}
                          className="flex items-start gap-2.5 text-left min-w-0 flex-1"
                        >
                          <span
                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              item.checked
                                ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                                : 'border-black/20 dark:border-white/25'
                            }`}
                          >
                            {item.checked && <Check className="w-3 h-3" />}
                          </span>
                          <span
                            className={`text-sm font-medium whitespace-normal break-words leading-snug ${
                              item.checked ? 'line-through' : ''
                            }`}
                          >
                            {item.name}
                          </span>
                        </button>
                        {canDeleteItem && (
                          <button
                            type="button"
                            onClick={handleDeleteItem}
                            aria-label={isEn ? 'Delete' : 'ลบ'}
                            className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                          <span
                            className={`px-2 py-0.5 rounded-lg font-medium whitespace-nowrap shrink-0 ${scopeBadgeClass}`}
                          >
                            {scopeBadgeLabel}
                          </span>
                          {familyAttributionText && (
                            <span className="text-[10px] sm:text-[11px] text-[#7D8A82] dark:text-[#8E9E95] truncate">
                              · {familyAttributionText}
                            </span>
                          )}
                        </span>
                        {showCategorySeparately && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FAF8F4] dark:bg-white/5 whitespace-nowrap">
                            {cat.emoji} {isEn ? cat.labelEn : cat.labelTh}
                          </span>
                        )}
                        {item.quantity && (
                          <span className="px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/8">
                            {item.quantity}
                          </span>
                        )}
                        {item.estimatedPrice && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#F4EEF6] dark:bg-[#241926] text-[#7D416E] dark:text-[#DF9FD0] font-mono-num font-medium">
                            ฿{item.estimatedPrice.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={item.id}
                    data-no-elderly-wrap="true"
                    className={`px-4 py-3 flex items-start justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] ${
                      item.checked ? 'opacity-60' : ''
                    }`}
                  >
                    <button
                      type="button"
                      data-no-elderly-wrap="true"
                      onClick={handleToggleItem}
                      className="flex items-start gap-3 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0 ${
                          item.checked
                            ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                            : 'border-black/20 dark:border-white/25'
                        }`}
                      >
                        {item.checked && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-medium whitespace-normal break-words leading-snug ${
                            item.checked ? 'line-through' : ''
                          }`}
                        >
                          {item.name}
                          {item.quantity ? ` (${item.quantity})` : ''}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-1">
                          <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full">
                            <span
                              className={`px-2 py-0.5 rounded-md font-medium whitespace-nowrap shrink-0 ${scopeBadgeClass}`}
                            >
                              {scopeBadgeLabel}
                            </span>
                            {familyAttributionText && (
                              <span className="text-[10px] sm:text-[11px] text-[#7D8A82] dark:text-[#8E9E95] truncate">
                                · {familyAttributionText}
                              </span>
                            )}
                          </span>
                          {showCategorySeparately && (
                            <span className="whitespace-nowrap">
                              {cat.emoji} {isEn ? cat.labelEn : cat.labelTh}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.estimatedPrice && (
                        <span className="text-xs font-mono-num font-semibold text-[#7D416E] dark:text-[#DF9FD0]">
                          ฿{item.estimatedPrice.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                        </span>
                      )}
                      {canDeleteItem && (
                        <button
                          type="button"
                          onClick={handleDeleteItem}
                          aria-label={isEn ? 'Delete' : 'ลบ'}
                          className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {isFolderDb && activeSubfolders.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  📁 {isEn ? 'Subfolders' : 'โฟลเดอร์ย่อย'} ({activeSubfolders.length})
                </span>
                {onUpdateFolderDatabase && (
                  <button
                    type="button"
                    onClick={() => openCreateDatabaseDialog(activeDb)}
                    className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>{isEn ? '+ Subfolder' : '+ โฟลเดอร์ย่อย'}</span>
                  </button>
                )}
              </div>
              <div data-senior-grid-2="true" className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {activeSubfolders.map((sub) => {
                  const subCfg = folderDatabases[sub] || getDefaultFolderConfig(sub);
                  const subTotal = folderCounts[sub] || 0;
                  const nestedCount = (childrenByParent[sub] || []).length;
                  const subPreview = folderPreviewImages[sub];
                  const subLabel = getFolderLabel(sub, language);
                  const canDeleteSub =
                    Boolean(onDeleteFolder) && sub !== 'หน้าหลัก' && sub !== 'คลังของสะสม';
                  const canMoveSub = Boolean(onUpdateFolderDatabase) && sub !== 'หน้าหลัก';
                  return (
                    <div
                      key={`sub-folder-${sub}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedTag(null);
                        setActiveDb(sub);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedTag(null);
                          setActiveDb(sub);
                        }
                      }}
                      className="group cursor-pointer rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 hover:border-[#2F6B4F] dark:hover:border-[#7AC49D] hover:shadow-sm active:scale-[0.99] transition-all p-3.5 flex flex-col justify-between gap-2.5 min-w-0 focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-start justify-between gap-1.5">
                          {subPreview ? (
                            <div className="w-10 h-10 rounded-xl overflow-hidden border border-black/10 dark:border-white/15 shrink-0 relative">
                              <img src={subPreview} alt="" className="w-full h-full object-cover" />
                              <span className="absolute bottom-0 right-0 px-1 rounded-tl-md bg-black/55 text-[10px] leading-tight">
                                {subCfg.icon || '📁'}
                              </span>
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-[#EEF6F1] dark:bg-[#1A2D23] border border-[#2F6B4F]/15 flex items-center justify-center text-lg shrink-0">
                              {subCfg.icon || '📁'}
                            </div>
                          )}
                          <div className="flex items-center gap-0.5 shrink-0">
                            {canMoveSub && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMovingFolder(sub);
                                }}
                                title={isEn ? 'Move to another folder' : 'ย้ายไปไว้ในโฟลเดอร์อื่น'}
                                aria-label={isEn ? `Move ${subLabel}` : `ย้ายโฟลเดอร์ ${subLabel}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-[#2F6B4F] dark:hover:text-[#7AC49D] hover:bg-[#2F6B4F]/10 transition-colors shrink-0"
                              >
                                <FolderInput className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDeleteSub && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteFolder(sub);
                                }}
                                aria-label={isEn ? `Delete ${subLabel}` : `ลบโฟลเดอร์ ${subLabel}`}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:text-rose-600 hover:bg-rose-500/10 transition-colors shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words line-clamp-2">
                            {subLabel}
                          </h3>
                          {nestedCount > 0 && (
                            <span className="inline-block px-1.5 py-0.5 rounded-md bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-[10px] font-semibold">
                              📁 {nestedCount} {isEn ? 'sub' : 'ย่อย'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-1 pt-2 border-t border-black/6 dark:border-white/8 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        <span className="font-mono-num font-semibold">
                          {subTotal} {isEn ? (subTotal === 1 ? 'item' : 'items') : 'รายการ'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isFolderDb && activeSubfolders.length > 0 && filteredEntries.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-1 pt-1">
              <span className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                📄{' '}
                {isEn
                  ? `Items in "${activeDbTitle}" (${filteredEntries.length})`
                  : `รายการใน "${activeDbTitle}" (${filteredEntries.length})`}
              </span>
            </div>
          )}

          {filteredEntries.length === 0 && matchedTransactions.length === 0 ? (
            isFolderDb && activeSubfolders.length > 0 ? (
              <div className="bg-white/75 dark:bg-[#17211C]/75 border border-dashed border-black/10 dark:border-white/12 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? `No loose items directly inside "${activeDbTitle}" yet`
                    : `ยังไม่มีรายการที่วางอยู่นอกโฟลเดอร์ย่อยใน "${activeDbTitle}"`}
                </span>
                <button
                  type="button"
                  onClick={openAddItemSheet}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Add Item' : 'เพิ่มรายการใหม่'}</span>
                </button>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-8 text-center space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 mx-auto flex items-center justify-center text-lg">
                  {activeFolderConfig.icon || <Folder className="w-5 h-5 text-[#2F6B4F]" />}
                </div>
                <p className="text-sm font-medium">
                  {searchQuery
                    ? isEn
                      ? 'No matching items found'
                      : 'ไม่พบรายการที่ค้นหา'
                    : isEn
                    ? `No records in "${activeDbTitle}" yet`
                    : `ยังไม่มีรายการใน "${activeDbTitle}"`}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {isFolderDb && onUpdateFolderDatabase && (
                    <button
                      type="button"
                      onClick={() => openCreateDatabaseDialog(activeDb)}
                      className="min-h-[40px] px-4 rounded-xl border border-[#2F6B4F]/40 bg-[#2F6B4F]/8 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderPlus className="w-4 h-4" />
                      <span>{isEn ? '+ Subfolder' : '+ โฟลเดอร์ย่อย'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openAddItemSheet}
                    className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isEn ? 'Add First Item' : 'เพิ่มรายการแรก'}</span>
                  </button>
                </div>
              </div>
            )
          ) : filteredEntries.length === 0 ? null : activeViewMode === 'gallery' ? (
            /* Catdex-Inspired 2-Column Gallery Card Grid */
            <div
          data-senior-grid-2="true"
          className="grid grid-cols-2 gap-3 sm:gap-3.5"
        >
          {paginatedEntries.map((entry) => {
            const entryFolder = entry.folder || 'หน้าหลัก';
            const entryCfg = isFolderDb
              ? activeFolderConfig
              : folderDatabases[entryFolder] || getDefaultFolderConfig(entryFolder);
            const entryFields = getEffectiveFolderFields(entryCfg);
            const isDone = entry.status === 'done';
            const articleSummary = getArticleDisplaySummary(entry);
            const fallbackSplit = splitEntryTitleAndNote(entry.content);
            const cardTitle = articleSummary.isArticle
              ? articleSummary.title || fallbackSplit.title
              : fallbackSplit.title;
            const cardNote = articleSummary.isArticle
              ? articleSummary.previewText
              : fallbackSplit.note;
            const entryPreviewImages = getEntryPreviewImages(entry);
            const coverPhoto = entryPreviewImages.length > 0 ? entryPreviewImages[0] : null;
            const photoCount = entryPreviewImages.length;
            const externalCoverUrl = !coverPhoto
              ? getEntryExternalCoverUrl(entry, entryFields)
              : null;

            const statusField = entryFields.find((f) => f.type === 'select');
            const ratingField = entryFields.find((f) => f.type === 'rating');
            const urlField = entryFields.find((f) => f.type === 'url');
            const creatorField = entryFields.find((f) => f.id === 'creator' || f.type === 'text');

            const statusVal = statusField ? String(entry.customProps?.[statusField.id] || '').trim() : '';
            const ratingVal = ratingField
              ? Math.max(0, Math.min(5, Number(entry.customProps?.[ratingField.id]) || 0))
              : 0;
            const safeLinkUrl = urlField
              ? normalizeSafeExternalUrl(entry.customProps?.[urlField.id])
              : null;
            const creatorVal = creatorField
              ? String(entry.customProps?.[creatorField.id] || '').trim()
              : '';
            const subtitleText = cardNote || creatorVal;
            const fallbackIcon = articleSummary.isArticle ? '📖' : entryCfg.icon || '🖼️';

            return (
              <article
                key={entry.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setDetailImageIndex(0);
                  setDetailEntryId(entry.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetailImageIndex(0);
                    setDetailEntryId(entry.id);
                  }
                }}
                className={`group cursor-pointer rounded-2xl bg-white dark:bg-[#17211C] border border-[#2F6B4F]/20 dark:border-white/12 shadow-2xs hover:border-[#2F6B4F]/60 hover:shadow-sm hover:-translate-y-0.5 active:scale-[0.99] transition-all overflow-hidden flex flex-col focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/45 ${
                  isDone ? 'opacity-70' : ''
                }`}
              >
                {/* Top Rounded Cover Image (Uploaded Photo, Auto-Detected URL Image, or Soft Category Icon) */}
                <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-[#F4F8F5] via-[#FAF8F4] to-[#EEF4EF] dark:from-[#132019] dark:via-[#111915] dark:to-[#17241D] overflow-hidden border-b border-black/5 dark:border-white/8">
                  {coverPhoto ? (
                    <img
                      src={coverPhoto}
                      alt={cardTitle}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : externalCoverUrl ? (
                    <ExternalCoverImage
                      src={externalCoverUrl}
                      alt={cardTitle}
                      fallbackIcon={fallbackIcon}
                      variant="card"
                      isEn={isEn}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1 select-none">
                      <span className="text-3xl sm:text-4xl drop-shadow-2xs" aria-hidden="true">
                        {fallbackIcon}
                      </span>
                    </div>
                  )}

                  {/* Subtle top-left photo counter badge when >1 image */}
                  {photoCount > 1 && (
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-lg bg-black/55 backdrop-blur-xs text-white text-[10px] font-mono-num font-semibold">
                      1/{photoCount}
                    </span>
                  )}

                  {/* Top-Right Pin & Quick Actions (⋯) */}
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateEntry(entry.id, { pinned: !entry.pinned });
                      }}
                      aria-label={entry.pinned ? 'Unpin' : 'Pin'}
                      className={`w-7 h-7 rounded-full backdrop-blur-xs flex items-center justify-center transition-colors ${
                        entry.pinned
                          ? 'bg-[#2F6B4F] text-white shadow-xs'
                          : 'bg-white/85 dark:bg-[#17211C]/85 text-[#5E6B63] dark:text-[#98A69D] opacity-90 hover:opacity-100 hover:text-[#2F6B4F]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuEntry(entry);
                      }}
                      aria-label={isEn ? 'Item actions' : 'จัดการรายการ (ย้าย คัดลอก ลบ)'}
                      className="w-7 h-7 rounded-full bg-white/85 dark:bg-[#17211C]/85 backdrop-blur-xs text-[#324039] dark:text-[#D5DFD9] hover:text-[#2F6B4F] flex items-center justify-center transition-colors shadow-2xs"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Card Body: Title + Short Note + Optional Status / Stars / Link */}
                <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2 min-w-0">
                  <div className="space-y-1 min-w-0">
                    {(isVirtualAll || isVirtualHub) && entry.folder && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] truncate max-w-full">
                        <span aria-hidden="true">{entryCfg.icon || '📁'}</span>
                        <span className="truncate">{getFolderLabel(entry.folder, language)}</span>
                      </div>
                    )}
                    <h4
                      className={`text-[13px] sm:text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug line-clamp-2 break-words ${
                        isDone ? 'line-through' : ''
                      }`}
                    >
                      {cardTitle}
                    </h4>

                    {subtitleText && (
                      <p className="text-[11px] sm:text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug line-clamp-2 break-words">
                        {subtitleText}
                      </p>
                    )}
                  </div>

                  {/* Clean Optional Metadata Strip (only renders values actually filled in) */}
                  {(statusVal || ratingVal > 0 || safeLinkUrl) && (
                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                      <div className="flex flex-wrap items-center gap-1 min-w-0">
                        {statusVal && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-tight max-w-full truncate ${getStatusBadgeToneClass(
                              statusVal
                            )}`}
                          >
                            {statusVal}
                          </span>
                        )}
                        {ratingVal > 0 && (
                          <span
                            aria-label={`${ratingVal} out of 5 stars`}
                            className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#FFF8E6] dark:bg-[#2A2210] text-[#B87D14] dark:text-[#F0C86B] text-[10px] font-semibold leading-tight tracking-tight"
                          >
                            {'★'.repeat(ratingVal)}
                          </span>
                        )}
                      </div>

                      {safeLinkUrl && (
                        <a
                          href={safeLinkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={getUrlHostLabel(safeLinkUrl)}
                          aria-label={isEn ? 'Open link' : 'เปิดลิงก์อ้างอิง'}
                          className="w-6 h-6 rounded-lg bg-sky-500/12 text-sky-700 dark:text-sky-300 hover:bg-sky-500/22 inline-flex items-center justify-center shrink-0 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Compact Horizontal List / Checklist View (1 Item Per Row) */
        <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
          {paginatedEntries.map((entry) => {
            const entryFolder = entry.folder || 'หน้าหลัก';
            const entryCfg = isFolderDb
              ? activeFolderConfig
              : folderDatabases[entryFolder] || getDefaultFolderConfig(entryFolder);
            const entryFields = getEffectiveFolderFields(entryCfg);
            const isDone = entry.status === 'done';
            const articleSummary = getArticleDisplaySummary(entry);
            const fallbackSplit = splitEntryTitleAndNote(entry.content);
            const rowTitle = articleSummary.isArticle
              ? articleSummary.title || fallbackSplit.title
              : fallbackSplit.title;
            const rowNote = articleSummary.isArticle
              ? articleSummary.previewText
              : fallbackSplit.note;
            const rowPreviewImages = getEntryPreviewImages(entry);
            const uploadedThumb = rowPreviewImages.length > 0 ? rowPreviewImages[0] : null;
            const externalThumb = !uploadedThumb
              ? getEntryExternalCoverUrl(entry, entryFields)
              : null;

            const statusField = entryFields.find((f) => f.type === 'select');
            const ratingField = entryFields.find((f) => f.type === 'rating');
            const urlField = entryFields.find((f) => f.type === 'url');
            const creatorField = entryFields.find((f) => f.id === 'creator' || f.type === 'text');

            const statusVal = statusField
              ? String(entry.customProps?.[statusField.id] || '').trim()
              : '';
            const ratingVal = ratingField
              ? Math.max(0, Math.min(5, Number(entry.customProps?.[ratingField.id]) || 0))
              : 0;
            const safeLinkUrl = urlField
              ? normalizeSafeExternalUrl(entry.customProps?.[urlField.id])
              : null;
            const creatorVal = creatorField
              ? String(entry.customProps?.[creatorField.id] || '').trim()
              : '';
            const extraFields = entryFields.filter(
              (f) =>
                f.id !== statusField?.id &&
                f.id !== ratingField?.id &&
                f.id !== urlField?.id &&
                f.id !== creatorField?.id
            );
            const compactDetailLine = [creatorVal, rowNote].filter(Boolean).join(' · ');
            const fallbackIcon = articleSummary.isArticle ? '📖' : entryCfg.icon || '📝';

            return (
              <div
                key={entry.id}
                className={`px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2.5 sm:gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors ${
                  isDone ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {activeViewMode === 'checklist' && (
                    <button
                      type="button"
                      onClick={() => onToggleEntryDone?.(entry.id, !isDone)}
                      aria-label={isDone ? 'Mark open' : 'Mark done'}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        isDone
                          ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                          : 'border-black/20 dark:border-white/25 hover:border-[#2F6B4F]'
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3" />}
                    </button>
                  )}

                  {/* Left Small Thumbnail or Category Icon */}
                  <ListRowThumbnail
                    uploadedSrc={uploadedThumb}
                    externalSrc={externalThumb}
                    fallbackIcon={fallbackIcon}
                    alt={rowTitle}
                    onClick={() => {
                      setDetailImageIndex(0);
                      setDetailEntryId(entry.id);
                    }}
                  />

                  {/* Center: Title + Creator/Details + Optional Status / Rating / Metadata */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDetailImageIndex(0);
                        setDetailEntryId(entry.id);
                      }}
                      className="text-left block w-full min-w-0"
                    >
                      <div
                        className={`text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words ${
                          isDone ? 'line-through' : ''
                        }`}
                      >
                        {entry.pinned && <span className="mr-1 text-[#2F6B4F] dark:text-[#7AC49D]">📌</span>}
                        {rowTitle}
                      </div>
                      {compactDetailLine && (
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug mt-0.5 line-clamp-2 break-words">
                          {compactDetailLine}
                        </div>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {statusVal && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-medium ${getStatusBadgeToneClass(
                            statusVal
                          )}`}
                        >
                          {statusVal}
                        </span>
                      )}
                      {ratingVal > 0 && (
                        <span
                          aria-label={`${ratingVal} out of 5 stars`}
                          className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#FFF8E6] dark:bg-[#2A2210] text-[#B87D14] dark:text-[#F0C86B] text-[11px] font-semibold tracking-tight"
                        >
                          {'★'.repeat(ratingVal)}
                        </span>
                      )}
                      {extraFields.map((f) => renderFieldValueBadge(f, entry.customProps?.[f.id]))}
                      {entry.expenseAmount && entry.expenseAmount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#F4EEF6] dark:bg-[#241926] text-[#7D416E] dark:text-[#DF9FD0] text-[11px] font-mono-num">
                          ฿{entry.expenseAmount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onJumpToDate(entry.date)}
                        className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] hover:underline"
                      >
                        {entry.date}
                        {(isVirtualAll || isVirtualHub) && entry.folder
                          ? ` · ${getFolderLabel(entry.folder, language)}`
                          : ''}
                      </button>
                      {entry.tags && entry.tags.length > 0 && (
                        <span className="inline-flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#2F6B4F] dark:text-[#7AC49D]">
                          {entry.tags.map((tg) => (
                            <button
                              key={tg}
                              type="button"
                              onClick={() => setSelectedTag((prev) => (prev === tg ? null : tg))}
                              className="hover:underline font-medium"
                            >
                              #{getTagLabel(tg, language)}
                            </button>
                          ))}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Direct Open Link Button + Quick Actions (⋯ Move / Copy / Delete) */}
                <div className="flex items-center gap-1 shrink-0">
                  {safeLinkUrl && (
                    <a
                      href={safeLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title={getUrlHostLabel(safeLinkUrl)}
                      aria-label={isEn ? 'Open link' : 'เปิดลิงก์อ้างอิง'}
                      className="min-h-[34px] px-2 sm:px-2.5 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 border border-sky-500/20 inline-flex items-center justify-center gap-1 text-[11px] font-semibold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">{isEn ? 'Link' : 'ลิงก์'}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditEntrySmart(entry)}
                    aria-label={isEn ? 'Edit' : 'แก้ไข'}
                    className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuEntry(entry)}
                    aria-label={isEn ? 'More actions' : 'ย้าย คัดลอก หรือลบ'}
                    className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:text-[#2F6B4F] hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
          )}
        </div>
      )}

      {/* Pagination Bar (20 Items Per Page) */}
      {!isHubShowingFolders && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 text-xs">
          <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? `Showing ${pageStartIdx + 1}–${pageEndIdx} of ${totalCount} items`
              : `แสดง ${pageStartIdx + 1}–${pageEndIdx} จาก ${totalCount} รายการ`}
            {totalPages > 1 && (
              <span className="ml-1.5">
                · {isEn ? `Page ${safePage}/${totalPages}` : `หน้า ${safePage}/${totalPages}`}
              </span>
            )}
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label={isEn ? 'Previous page' : 'หน้าก่อนหน้า'}
                className="min-h-[32px] min-w-[32px] px-2 rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-35 hover:border-[#2F6B4F] shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {pageNumbersToShow.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span key={`el-${idx}`} className="px-1.5 text-[#5E6B63] dark:text-[#98A69D]">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    className={`min-h-[32px] min-w-[32px] px-2 rounded-lg font-mono-num font-semibold transition-colors shrink-0 ${
                      item === safePage
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 hover:border-[#2F6B4F]'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label={isEn ? 'Next page' : 'หน้าถัดไป'}
                className="min-h-[32px] min-w-[32px] px-2 rounded-lg border border-black/10 dark:border-white/12 flex items-center justify-center disabled:opacity-35 hover:border-[#2F6B4F] shrink-0"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Matched Income & Expense Transactions when Searching */}
      {matchedTransactions.length > 0 && (
        <section className="bg-white dark:bg-[#17211C] border border-[#E4C2DA]/70 dark:border-[#A86296]/30 rounded-3xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#8E4A7D] dark:text-[#DFA0CE]">
              <Wallet className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? `Matching Income & Expenses (${matchedTransactions.length})`
                  : `รายการรายรับ-รายจ่ายที่ตรงกัน (${matchedTransactions.length})`}
              </span>
            </div>
            {onOpenFinance && (
              <button
                type="button"
                onClick={onOpenFinance}
                className="text-xs font-semibold text-[#8E4A7D] dark:text-[#DFA0CE] hover:underline whitespace-nowrap"
              >
                {isEn ? 'Open Finance →' : 'เปิดหน้าการเงิน →'}
              </button>
            )}
          </div>

          <div className="divide-y divide-black/6 dark:divide-white/8">
            {matchedTransactions.slice(0, 12).map((tx) => {
              const isIncome = tx.type === 'income';
              const isSaving = tx.type === 'saving';
              const sign = isIncome ? '+' : isSaving ? '★ ' : '-';
              return (
                <div
                  key={tx.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-[#1A2620] dark:text-white leading-snug break-words">
                      {tx.note || tx.category}
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num leading-snug break-words">
                      {tx.date} · {tx.category}
                    </div>
                  </div>
                  <span
                    className={`font-mono-num font-semibold shrink-0 ${
                      isIncome
                        ? 'text-[#2F6B4F] dark:text-[#7AC49D]'
                        : isSaving
                        ? 'text-[#2C6E9B] dark:text-[#7FBCE4]'
                        : 'text-[#8E4A7D] dark:text-[#DFA0CE]'
                    }`}
                  >
                    {sign}฿
                    {hideFinancialAmounts
                      ? '••••'
                      : tx.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Bottom Sheet 1: Add / Edit Item (+ เพิ่มรายการใหม่) */}
      {showAddItemSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setShowAddItemSheet(false);
            setEditingItemEntryId(null);
          }}
        >
          <form
            onSubmit={handleSaveNewItem}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div
              data-no-elderly-wrap="true"
              className="flex items-center justify-between gap-2 min-w-0"
            >
              <h3 className="text-base font-semibold min-w-0 flex-1 leading-snug whitespace-normal break-words">
                {editingTargetEntry
                  ? isEn
                    ? `Edit Item · ${getFolderLabel(itemFolder, language)}`
                    : `แก้ไขรายการ · ${getFolderLabel(itemFolder, language)}`
                  : isVirtualShopping
                  ? isEn
                    ? 'Add Shopping List'
                    : 'เพิ่มช้อปปิ้งลิสต์'
                  : isVirtualTodo
                  ? isEn
                    ? 'Add To-Do List'
                    : 'เพิ่ม To-Do List'
                  : isEn
                  ? `Add to ${getFolderLabel(itemFolder, language)}`
                  : `เพิ่มรายการใหม่ · ${getFolderLabel(itemFolder, language)}`}
              </h3>
              <div className="flex items-center gap-1 shrink-0">
                {editingTargetEntry && (
                  <button
                    type="button"
                    onClick={() => setMenuEntry(editingTargetEntry)}
                    aria-label={isEn ? 'Item actions' : 'ย้าย คัดลอก หรือลบรายการ'}
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:text-[#2F6B4F] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowAddItemSheet(false);
                    setEditingItemEntryId(null);
                  }}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isVirtualTodo && !editingTargetEntry ? (
              <div className="space-y-3">
                <input
                  type="text"
                  autoFocus
                  value={todoTitle}
                  onChange={(e) => setTodoTitle(e.target.value)}
                  placeholder={isEn ? 'What needs to be done?' : 'พิมพ์สิ่งที่ต้องทำ...'}
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Priority' : 'ความสำคัญ'}
                    </label>
                    <select
                      value={todoPriority}
                      onChange={(e) => setTodoPriority(e.target.value as TodoPriority)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm"
                    >
                      {(['high', 'medium', 'low'] as const).map((p) => (
                        <option key={p} value={p}>
                          {isEn ? TODO_PRIORITY_META[p].labelEn : TODO_PRIORITY_META[p].labelTh}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Due Date' : 'กำหนดส่ง'}
                    </label>
                    <input
                      type="date"
                      value={todoDueDate}
                      onChange={(e) => setTodoDueDate(e.target.value)}
                      className="w-full min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num"
                    />
                  </div>
                </div>
              </div>
            ) : isVirtualShopping && !editingTargetEntry ? (
              <div className="space-y-3">
                <input
                  type="text"
                  autoFocus
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={isEn ? 'e.g. Cat litter, eggs...' : 'เช่น ทรายแมว, ไข่ไก่...'}
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
                />
                {/* Personal vs Shared Household Scope Selector */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Shopping Type' : 'ประเภทการซื้อ'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShopScope('personal')}
                      aria-pressed={shopScope === 'personal'}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-normal text-center leading-snug transition-colors ${
                        shopScope === 'personal'
                          ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white shadow-xs'
                          : 'bg-[#FAF8F4] dark:bg-[#101714] border-black/10 dark:border-white/15 text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F]/50'
                      }`}
                    >
                      <span>👤 {isEn ? 'Personal' : 'ส่วนตัว'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShopScope('family')}
                      aria-pressed={shopScope === 'family'}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-normal text-center leading-snug transition-colors ${
                        shopScope === 'family'
                          ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                          : 'bg-[#FAF8F4] dark:bg-[#101714] border-black/10 dark:border-white/15 text-[#1A2620] dark:text-[#EDF2EE] hover:border-amber-500/60'
                      }`}
                    >
                      <span>🏠 {isEn ? 'Shared (Home)' : 'ส่วนกลาง (บ้าน)'}</span>
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(FREQUENT_SHOPPING_GUIDES[shopCat] || []).slice(0, 6).map((g) => {
                    const label = isEn ? g.nameEn : g.nameTh;
                    const defaultQty = isEn ? g.defaultQtyEn : g.defaultQtyTh;
                    return (
                      <button
                        key={g.nameTh}
                        type="button"
                        onClick={() => {
                          setShopName(label);
                          if (defaultQty) setShopQty(defaultQty);
                        }}
                        className="min-h-[30px] px-2.5 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-[11px] hover:border-[#2F6B4F]"
                      >
                        + {label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={shopQty}
                    onChange={(e) => setShopQty(e.target.value)}
                    placeholder={isEn ? 'Qty' : 'จำนวน'}
                    className="min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={shopPrice}
                    onChange={(e) => setShopPrice(e.target.value)}
                    placeholder={isEn ? 'Price (฿)' : 'ราคา (฿)'}
                    className="min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
                  />
                  <select
                    value={shopCat}
                    onChange={(e) => setShopCat(e.target.value as ShoppingCategory)}
                    className="min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs"
                  >
                    {(Object.keys(SHOPPING_CATEGORY_META) as ShoppingCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {SHOPPING_CATEGORY_META[k].emoji}{' '}
                        {isEn ? SHOPPING_CATEGORY_META[k].labelEn : SHOPPING_CATEGORY_META[k].labelTh}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shopLogExpense}
                    onChange={(e) => setShopLogExpense(e.target.checked)}
                    className="w-4 h-4 accent-[#2F6B4F]"
                  />
                  <span>
                    {isEn
                      ? 'Also record price into Finance expenses now'
                      : 'บันทึกราคาลงรายจ่ายในหน้าการเงินทันที'}
                  </span>
                </label>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Folder / Database Selector Dropdown (Defaults to active folder; allows saving or moving anywhere) */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                    📁 {isEn ? 'Collection / Folder' : 'คลังของสะสม / โฟลเดอร์'}
                  </label>
                  <select
                    value={itemFolder}
                    onChange={(e) => handleChangeItemFolderInModal(e.target.value)}
                    aria-label={isEn ? 'Select collection or folder' : 'เลือกคลังของสะสมหรือโฟลเดอร์'}
                    className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE]"
                  >
                    {allHubFolders.map((folderName) => {
                      const cfg = folderDatabases[folderName] || getDefaultFolderConfig(folderName);
                      return (
                        <option key={folderName} value={folderName}>
                          {cfg.icon || '📁'} {getFolderLabel(folderName, language)}
                        </option>
                      );
                    })}
                  </select>
                  {editingTargetEntry && (
                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? 'Change folder to move this item to another vault when saved.'
                        : 'เปลี่ยนโฟลเดอร์เพื่อย้ายรายการนี้ไปเก็บในคลังอื่นได้ทันที'}
                    </p>
                  )}
                </div>

                {/* Photo Picker (Cover / Collectible Image with auto-compression 800px, quality 0.75) */}
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn ? 'Cover / Item Photo' : 'รูปภาพปก / รูปของสะสม'}
                      <span className="ml-1.5 text-[11px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                        ({isEn ? 'optional · auto 800px' : 'ไม่บังคับ · ย่อขนาดอัตโนมัติ'})
                      </span>
                    </span>
                    <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {itemImages.length}/4
                    </span>
                  </div>

                  {itemImages.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {itemImages.map((src, idx) => (
                        <div
                          key={idx}
                          className="relative w-16 h-16 rounded-xl overflow-hidden border border-black/10 dark:border-white/15 bg-black/5"
                        >
                          <img src={src} alt="" className="w-full h-full object-cover" />
                          {idx === 0 && (
                            <span className="absolute bottom-0.5 left-0.5 px-1 py-0.2 rounded bg-black/65 text-white text-[9px] font-semibold">
                              {isEn ? 'Cover' : 'ปก'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setItemImages((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label={isEn ? 'Remove photo' : 'ลบรูป'}
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {itemImages.length < 4 && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="min-h-[40px] px-3 rounded-xl border border-dashed border-[#2F6B4F]/40 bg-white dark:bg-[#17211C] hover:border-[#2F6B4F] text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                        <ImagePlus className="w-4 h-4 shrink-0" />
                        <span>
                          {isCompressingPhotos
                            ? isEn
                              ? 'Optimizing...'
                              : 'กำลังย่อรูป...'
                            : isEn
                            ? 'From Album'
                            : 'เลือกจากอัลบั้ม'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={isCompressingPhotos}
                          className="hidden"
                          onChange={async (e) => {
                            await handlePickItemImages(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>

                      <label className="min-h-[40px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] hover:border-[#2F6B4F] text-xs font-medium text-[#324039] dark:text-[#C5D1CA] flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                        <Camera className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        <span>{isEn ? 'Take Photo' : 'ถ่ายภาพ'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          disabled={isCompressingPhotos}
                          className="hidden"
                          onChange={async (e) => {
                            await handlePickItemImages(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* Title & Impression Inputs (Unified for Collection & Reviews) */}
                {isFormCollectionMode ? (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                        {isEn ? 'Item / Title Name' : 'ชื่อรายการ / ชื่อเรื่อง'}
                      </label>
                      <input
                        type="text"
                        autoFocus
                        value={itemTitle}
                        onChange={(e) => setItemTitle(e.target.value)}
                        placeholder={
                          isEn
                            ? 'e.g. Labubu Macaron, Atomic Habits, Cozy Cafe...'
                            : 'เช่น โมเดลแมว, หนังสือที่ชอบ, ซีรีส์เรื่องโปรด, คาเฟ่...'
                        }
                        className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Impression / Notes (optional)' : 'บันทึกความประทับใจ (ไม่บังคับ)'}
                      </label>
                      <textarea
                        rows={2}
                        value={itemNote}
                        onChange={(e) => setItemNote(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Write your short review, story, or memory...'
                            : 'เล่าความประทับใจ รีวิวสั้นๆ หรือความทรงจำเกี่ยวกับสิ่งนี้...'
                        }
                        className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-3 text-sm"
                      />
                    </div>
                  </div>
                ) : (
                  <textarea
                    rows={2}
                    autoFocus
                    value={itemContent}
                    onChange={(e) => setItemContent(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Write note or item title...'
                        : 'พิมพ์ชื่อรายการ หรือเนื้อหาที่ต้องการเก็บ...'
                    }
                    className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-3 text-sm"
                  />
                )}

                {/* Dynamic Optional Properties (Details/Creator, URL Link, Status Tag, Star Rating, etc.) */}
                {formFields.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-black/6 dark:border-white/8">
                    {formFields.map((field) => (
                      <div key={field.id} className="space-y-1">
                        <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                          {FIELD_TYPE_META[field.type].emoji} {getNotionFieldLabel(field.name, isEn)}{' '}
                          <span className="text-[10px] opacity-75">
                            ({isEn ? 'optional' : 'ไม่บังคับ'})
                          </span>
                        </label>
                        {renderFieldInput(
                          field,
                          itemCustomProps[field.id],
                          (val) => setItemCustomProps((prev) => ({ ...prev, [field.id]: val })),
                          {
                            hasUploadedCover: itemImages.length > 0,
                            fallbackIcon: formFolderConfig.icon || '🖼️',
                          }
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-black/6 dark:border-white/8">
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Date' : 'วันที่'}
                    </label>
                    <input
                      type="date"
                      value={itemDate}
                      onChange={(e) => setItemDate(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Linked Expense ฿ (optional)' : 'รายจ่ายพ่วง บาท (ไม่บังคับ)'}
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={itemExpense}
                      onChange={(e) => setItemExpense(e.target.value)}
                      placeholder="0"
                      className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
                    />
                    <p className="mt-1 text-[10px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                      {isEn ? 'Auto-syncs with Finance & Reports' : 'ซิงก์ไปหน้าการเงิน & รายงานอัตโนมัติ'}
                    </p>
                  </div>
                </div>

                {/* #Tags Picker for Cross-Vault Search */}
                <div className="space-y-2 pt-2 border-t border-black/6 dark:border-white/8">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] inline-flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>{isEn ? 'Tags (optional)' : 'แท็ก # (ไม่บังคับ)'}</span>
                    </span>
                    {itemTags.length > 0 && (
                      <span className="text-[11px] font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                        {itemTags.length} {isEn ? 'selected' : 'แท็ก'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(new Set([...availableTags, ...itemTags])).map((tag) => {
                      const active = itemTags.includes(tag);
                      return (
                        <button
                          key={`modal-tag-${tag}`}
                          type="button"
                          onClick={() =>
                            setItemTags((prev) =>
                              prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                            )
                          }
                          className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-medium border transition-colors ${
                            active
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                              : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#4B5851] dark:text-[#B9C5BE] hover:border-[#2F6B4F]'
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
                      value={itemNewTag}
                      onChange={(e) => setItemNewTag(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddItemTag(itemNewTag);
                        }
                      }}
                      placeholder={isEn ? 'Add new #tag...' : 'เพิ่ม #แท็กใหม่...'}
                      className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddItemTag(itemNewTag)}
                      disabled={!itemNewTag.trim()}
                      className="min-h-[36px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] disabled:opacity-40 whitespace-nowrap"
                    >
                      + {isEn ? 'Add' : 'เพิ่ม'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isCompressingPhotos}
              className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F] disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>
                {editingTargetEntry
                  ? isEn
                    ? 'Save Changes'
                    : 'บันทึกการแก้ไข'
                  : isEn
                  ? 'Save Item'
                  : 'บันทึกรายการ'}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* Bottom Sheet 2: Create New Database / Subfolder From Templates */}
      <CreateDatabaseModal
        isOpen={showCreateDbSheet}
        language={language}
        availableFolders={parentPickerOptions}
        defaultParentFolderId={createDbParentId}
        onClose={() => {
          setShowCreateDbSheet(false);
          setCreateDbParentId(null);
        }}
        onCreate={handleCreateDatabasePayload}
      />

      {/* Bottom Sheet 3: Custom Properties Manager (+ เพิ่มคุณสมบัติ) */}
      {showPropsSheet && isFolderDb && onUpdateFolderDatabase && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPropsSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold break-words">
                  {isEn ? 'Custom Properties' : 'ปรับแต่งคุณสมบัติ'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words">{activeDbTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPropsSheet(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Existing Fields */}
            <div className="space-y-2">
              {activeFields.length === 0 ? (
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-2">
                  {isEn
                    ? 'No custom fields yet. Add one below (e.g. Price, Status, Star Rating).'
                    : 'ยังไม่มีคุณสมบัติเสริม เพิ่มด้านล่างได้เลย เช่น ราคา, สถานะ, คะแนนดาว'}
                </p>
              ) : (
                activeFields.map((f) => (
                  <div
                    key={f.id}
                    className="px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold">
                        {FIELD_TYPE_META[f.type].emoji} {f.name}
                      </span>
                      <span className="ml-2 text-[#5E6B63] dark:text-[#98A69D]">
                        ({isEn ? FIELD_TYPE_META[f.type].labelEn : FIELD_TYPE_META[f.type].labelTh})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomField(f.id)}
                      aria-label={isEn ? 'Remove field' : 'ลบคุณสมบัติ'}
                      className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Add New Field Form */}
            <form
              onSubmit={handleAddCustomField}
              className="pt-3 border-t border-black/8 dark:border-white/10 space-y-3"
            >
              <div className="text-xs font-semibold">
                {isEn ? '+ Add New Property' : '+ เพิ่มคุณสมบัติใหม่'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  placeholder={isEn ? 'e.g. Price, Status, Rating' : 'เช่น ราคา, สถานะ, คะแนน'}
                  className="min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
                />
                <select
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value as DatabaseFieldType)}
                  className="min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                >
                  {(Object.keys(FIELD_TYPE_META) as DatabaseFieldType[]).map((t) => (
                    <option key={t} value={t}>
                      {FIELD_TYPE_META[t].emoji}{' '}
                      {isEn ? FIELD_TYPE_META[t].labelEn : FIELD_TYPE_META[t].labelTh}
                    </option>
                  ))}
                </select>
              </div>

              {newFieldType === 'select' && (
                <input
                  type="text"
                  value={newFieldOptionsText}
                  onChange={(e) => setNewFieldOptionsText(e.target.value)}
                  placeholder={isEn ? 'e.g. To Read, Finished' : 'คั่นด้วยจุลภาค เช่น รออ่าน, จบแล้ว'}
                  className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
                />
              )}

              {newFieldType === 'number' && (
                <input
                  type="text"
                  value={newFieldUnit}
                  onChange={(e) => setNewFieldUnit(e.target.value)}
                  placeholder={isEn ? 'Unit (e.g. ฿, pages)' : 'หน่วย เช่น ฿, หน้า, ตอน'}
                  className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
                />
              )}

              <button
                type="submit"
                disabled={!newFieldName.trim()}
                className="w-full min-h-[42px] rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] disabled:opacity-45"
              >
                {isEn ? 'Add Property' : 'เพิ่มคุณสมบัตินี้'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Bottom Sheet 4: Edit Custom Properties on an Existing Entry */}
      {editingCustomPropsEntry && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingCustomPropsEntry(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[85dvh] overflow-y-auto overscroll-contain"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold leading-snug break-words">{editingCustomPropsEntry.content}</h3>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Update Custom Properties' : 'แก้ไขค่าคุณสมบัติของรายการนี้'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCustomPropsEntry(null)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {getEffectiveFolderFields(
                folderDatabases[editingCustomPropsEntry.folder || 'หน้าหลัก'] ||
                  getDefaultFolderConfig(editingCustomPropsEntry.folder || 'หน้าหลัก')
              ).map((field) => (
                <div key={field.id} className="space-y-1">
                  <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                    {FIELD_TYPE_META[field.type].emoji} {getNotionFieldLabel(field.name, isEn)}
                  </label>
                  {renderFieldInput(
                    field,
                    customPropsEditDraft[field.id],
                    (val) => setCustomPropsEditDraft((prev) => ({ ...prev, [field.id]: val })),
                    {
                      hasUploadedCover: Boolean(editingCustomPropsEntry.images?.length),
                      fallbackIcon:
                        (
                          folderDatabases[editingCustomPropsEntry.folder || 'หน้าหลัก'] ||
                          getDefaultFolderConfig(editingCustomPropsEntry.folder || 'หน้าหลัก')
                        ).icon || '🖼️',
                    }
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={saveCustomPropsEditor}
              className="w-full min-h-[44px] rounded-xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F]"
            >
              {isEn ? 'Save Changes' : 'บันทึกคุณสมบัติ'}
            </button>
          </div>
        </div>
      )}

      {/* Expanded Gallery Photo & Full Detail Modal */}
      {detailEntry && (() => {
        const detailFolder = detailEntry.folder || 'หน้าหลัก';
        const detailCfg = folderDatabases[detailFolder] || getDefaultFolderConfig(detailFolder);
        const detailFields = getEffectiveFolderFields(detailCfg);
        const detailArticleSummary = getArticleDisplaySummary(detailEntry);
        const detailFallbackSplit = splitEntryTitleAndNote(detailEntry.content);
        const detailTitle = detailArticleSummary.isArticle
          ? detailArticleSummary.title || detailFallbackSplit.title
          : detailFallbackSplit.title;
        const detailNote = detailArticleSummary.isArticle
          ? detailArticleSummary.previewText
          : detailFallbackSplit.note;
        const imgs = detailEntry.images || [];
        const safeImgIdx = imgs.length > 0 ? Math.min(detailImageIndex, imgs.length - 1) : 0;
        const detailExternalCoverUrl =
          imgs.length === 0 ? getEntryExternalCoverUrl(detailEntry, detailFields) : null;

        const statusField = detailFields.find((f) => f.type === 'select');
        const ratingField = detailFields.find((f) => f.type === 'rating');
        const urlField = detailFields.find((f) => f.type === 'url');
        const otherFields = detailFields.filter(
          (f) => f.id !== statusField?.id && f.id !== ratingField?.id && f.id !== urlField?.id
        );

        const statusVal = statusField
          ? String(detailEntry.customProps?.[statusField.id] || '').trim()
          : '';
        const ratingVal = ratingField
          ? Math.max(0, Math.min(5, Number(detailEntry.customProps?.[ratingField.id]) || 0))
          : 0;
        const safeUrl = urlField
          ? normalizeSafeExternalUrl(detailEntry.customProps?.[urlField.id])
          : null;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setDetailEntryId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/10 dark:border-white/12 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
            >
              {/* Top Expanded Cover Image (Uploaded, Auto-Detected URL, or Category Banner) */}
              <div className="relative bg-[#111814] shrink-0">
                {imgs.length > 0 ? (
                  <div className="relative w-full max-h-[44vh] flex items-center justify-center bg-[#111814] overflow-hidden">
                    <img
                      src={imgs[safeImgIdx]}
                      alt={detailTitle}
                      className="w-full max-h-[44vh] object-contain"
                    />
                  </div>
                ) : detailExternalCoverUrl ? (
                  <ExternalCoverImage
                    src={detailExternalCoverUrl}
                    alt={detailTitle}
                    fallbackIcon={detailCfg.icon || '🖼️'}
                    variant="detail"
                    isEn={isEn}
                  />
                ) : (
                  <div className="h-32 w-full bg-gradient-to-br from-[#EDF5F0] via-[#FAF8F4] to-[#E6F1EA] dark:from-[#132119] dark:via-[#111915] dark:to-[#18261E] flex items-center justify-center">
                    <span className="text-5xl select-none" aria-hidden="true">
                      {detailCfg.icon || '🖼️'}
                    </span>
                  </div>
                )}

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateEntry(detailEntry.id, { pinned: !detailEntry.pinned })}
                    aria-label={detailEntry.pinned ? 'Unpin' : 'Pin'}
                    className={`w-9 h-9 rounded-full backdrop-blur-sm flex items-center justify-center transition-colors ${
                      detailEntry.pinned
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-black/45 text-white hover:bg-black/65'
                    }`}
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailEntryId(null)}
                    aria-label={isEn ? 'Close' : 'ปิด'}
                    className="w-9 h-9 rounded-full bg-black/45 text-white hover:bg-black/65 backdrop-blur-sm flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Multi-Photo Thumbnail Strip */}
                {imgs.length > 1 && (
                  <div className="flex items-center gap-1.5 px-3 py-2 bg-black/75 overflow-x-auto no-scrollbar">
                    {imgs.map((src, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setDetailImageIndex(idx)}
                        className={`w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                          idx === safeImgIdx
                            ? 'border-[#7AC49D] opacity-100'
                            : 'border-transparent opacity-60 hover:opacity-90'
                        }`}
                      >
                        <img src={src} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Scrollable Details Body */}
              <div className="p-5 pb-safe space-y-4 overflow-y-auto overscroll-contain flex-1">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <span>{detailCfg.icon || '📁'}</span>
                      <span>{getFolderLabel(detailFolder, language)}</span>
                    </span>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDetailEntryId(null);
                        onJumpToDate(detailEntry.date);
                      }}
                      className="font-mono-num hover:underline"
                    >
                      {detailEntry.date}
                    </button>
                  </div>

                  <h3 className="text-lg font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                    {detailTitle}
                  </h3>

                  {/* Status + Star Rating Row (only if provided) */}
                  {(statusVal || ratingVal > 0) && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {statusVal && (
                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold ${getStatusBadgeToneClass(
                            statusVal
                          )}`}
                        >
                          {statusVal}
                        </span>
                      )}
                      {ratingVal > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-xl bg-[#FFF8E6] dark:bg-[#2A2210] text-[#B87D14] dark:text-[#F0C86B] text-xs font-semibold">
                          {'★'.repeat(ratingVal)}
                          <span className="opacity-30">{'★'.repeat(5 - ratingVal)}</span>
                          <span className="ml-1 font-mono-num">{ratingVal}/5</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Impression / Full Review Note or Formatted Rich Article */}
                {detailArticleSummary.isArticle ? (
                  <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4">
                    <RichArticleContent
                      html={detailEntry.contentHtml}
                      fallbackText={detailNote || detailEntry.content}
                    />
                  </div>
                ) : detailNote ? (
                  <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3.5 text-sm text-[#2A3630] dark:text-[#DDE7E1] leading-relaxed whitespace-pre-wrap break-words">
                    {detailNote}
                  </div>
                ) : null}

                {/* Other Filled Fields (Author / Channel / Platform / Price / Custom) */}
                {otherFields.some((f) => {
                  const v = detailEntry.customProps?.[f.id];
                  return v !== undefined && v !== '' && v !== null;
                }) && (
                  <div className="space-y-1.5">
                    {otherFields.map((f) => {
                      const raw = detailEntry.customProps?.[f.id];
                      if (raw === undefined || raw === '' || raw === null) return null;
                      return (
                        <div
                          key={f.id}
                          className="flex items-start justify-between gap-3 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-white/5 text-xs"
                        >
                          <span className="text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                            {FIELD_TYPE_META[f.type].emoji} {f.name}
                          </span>
                          <span className="font-medium text-[#1A2620] dark:text-[#EDF2EE] text-right break-words">
                            {f.type === 'number'
                              ? f.unit === '฿'
                                ? `฿${Number(raw).toLocaleString(isEn ? 'en-US' : 'th-TH')}`
                                : `${Number(raw).toLocaleString(isEn ? 'en-US' : 'th-TH')}${
                                    f.unit ? ` ${f.unit}` : ''
                                  }`
                              : String(raw)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Direct Open Link Card (only if URL is provided) */}
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-sky-500/10 hover:bg-sky-500/16 border border-sky-500/25 text-sky-800 dark:text-sky-300 flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <Link2 className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-medium truncate">{getUrlHostLabel(safeUrl)}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap">
                      <span>{isEn ? 'Open Link' : 'เปิดลิงก์'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </span>
                  </a>
                )}

                {/* Linked Expense & Tags */}
                {(detailEntry.expenseAmount || (detailEntry.tags && detailEntry.tags.length > 0)) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {detailEntry.expenseAmount && detailEntry.expenseAmount > 0 && (
                      <span className="px-2.5 py-1 rounded-xl bg-[#F4EEF6] dark:bg-[#241926] text-[#7D416E] dark:text-[#DF9FD0] font-mono-num font-medium">
                        💸 ฿{detailEntry.expenseAmount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                      </span>
                    )}
                    {(detailEntry.tags || []).map((tg) => (
                      <span
                        key={tg}
                        className="px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
                      >
                        #{getTagLabel(tg, language)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="px-4 sm:px-5 py-3.5 border-t border-black/6 dark:border-white/8 bg-[#FAF8F4]/70 dark:bg-[#121A16] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteEntry(detailEntry)}
                    className="min-h-[40px] px-3 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Delete' : 'ลบ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuEntry(detailEntry)}
                    aria-label={isEn ? 'More actions' : 'ย้ายหรือคัดลอกรายการ'}
                    className="min-h-[40px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-[#324039] dark:text-[#D5DFD9] hover:border-[#2F6B4F] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                    <span>{isEn ? 'Manage' : 'จัดการ'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const target = detailEntry;
                    setDetailEntryId(null);
                    openEditEntrySmart(target);
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Edit Item' : 'แก้ไขรายการ'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Full Entry Edit Modal */}
      <EntryEditModal
        entry={editingEntry}
        folders={allHubFolders}
        availableTags={availableTags}
        language={language}
        tomorrowKey={tomorrowKey}
        onClose={() => setEditingEntry(null)}
        onAddTag={onAddTag}
        onOpenActionsMenu={(entry) => setMenuEntry(entry)}
        onSave={(id, patch) => {
          onUpdateEntry(id, patch);
          onActionToast?.(isEn ? 'Entry updated' : 'บันทึกการแก้ไขเรียบร้อยแล้ว');
        }}
        onDelete={(id) => {
          onDeleteEntry(id);
          onActionToast?.(isEn ? 'Entry deleted' : 'ลบรายการแล้ว');
        }}
      />

      {/* Quick Action Sheet (⋯ Move / Copy / Delete) */}
      {menuEntry && (() => {
        const menuTitle = splitEntryTitleAndNote(menuEntry.content).title;
        const menuFolder = normalizeVaultFolderName(menuEntry.folder) || 'หน้าหลัก';
        const menuCfg = folderDatabases[menuFolder] || getDefaultFolderConfig(menuFolder);
        return (
          <div
            className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setMenuEntry(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 border border-black/10 dark:border-white/12 shadow-2xl space-y-3"
            >
              <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1">
                    <span aria-hidden="true">{menuCfg.icon || '📁'}</span>
                    <span>{getFolderLabel(menuFolder, language)}</span>
                  </div>
                  <h4 className="text-sm font-bold text-[#1A2620] dark:text-white line-clamp-2 break-words mt-0.5">
                    {menuTitle}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuEntry(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = menuEntry;
                    setMenuEntry(null);
                    setDetailEntryId(null);
                    openEditEntrySmart(target);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:bg-[#EAF4EE] dark:hover:bg-[#1E3127] text-left flex items-center gap-3 text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] transition-colors"
                >
                  <Edit3 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <span>{isEn ? 'Edit item' : 'แก้ไขรายการ'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = menuEntry;
                    setMenuEntry(null);
                    setFolderPickerAction({ mode: 'move', entry: target });
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:bg-[#EAF4EE] dark:hover:bg-[#1E3127] text-left flex items-center gap-3 text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] transition-colors"
                >
                  <FolderInput className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div>{isEn ? 'Move to another vault' : 'ย้ายไปคลังอื่น'}</div>
                    <div className="text-[11px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Choose destination folder' : 'เลือกโฟลเดอร์ปลายทางที่ต้องการ'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = menuEntry;
                    setMenuEntry(null);
                    setFolderPickerAction({ mode: 'copy', entry: target });
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:bg-[#EAF4EE] dark:hover:bg-[#1E3127] text-left flex items-center gap-3 text-sm font-medium text-[#1A2620] dark:text-[#EDF2EE] transition-colors"
                >
                  <Copy className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div>{isEn ? 'Copy item' : 'คัดลอกรายการ'}</div>
                    <div className="text-[11px] font-normal text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Duplicate in current or another folder' : 'ทำสำเนาไว้คลังเดิม หรือส่งไปคลังอื่น'}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = menuEntry;
                    setMenuEntry(null);
                    setConfirmDeleteEntry(target);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-rose-500/8 hover:bg-rose-500/15 text-left flex items-center gap-3 text-sm font-semibold text-rose-600 dark:text-rose-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Delete item' : 'ลบรายการ'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Move / Copy Folder Picker Modal */}
      {folderPickerAction && (() => {
        const { mode, entry } = folderPickerAction;
        const currentFolder = normalizeVaultFolderName(entry.folder) || 'หน้าหลัก';
        const currentLabel = getFolderLabel(currentFolder, language);
        const itemTitlePreview = splitEntryTitleAndNote(entry.content).title;
        return (
          <div
            className="fixed inset-0 z-[75] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setFolderPickerAction(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 pb-safe border border-black/10 dark:border-white/12 shadow-2xl space-y-3.5 max-h-[85dvh] flex flex-col"
            >
              <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden shrink-0" />
              <div className="flex items-start justify-between gap-2 shrink-0">
                <div className="min-w-0 flex-1">
                  <h4 className="text-base font-bold text-[#1A2620] dark:text-white">
                    {mode === 'move'
                      ? isEn
                        ? 'Move to Another Vault'
                        : 'ย้ายไปคลังอื่น'
                      : isEn
                      ? 'Copy Item'
                      : 'คัดลอกรายการ'}
                  </h4>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                    {itemTitlePreview}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFolderPickerAction(null)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {mode === 'copy' && (
                <button
                  type="button"
                  onClick={() => handleCopyEntryToFolder(entry, currentFolder)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-xs shrink-0"
                >
                  <Copy className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {isEn
                      ? `Duplicate in "${currentLabel}"`
                      : `คัดลอกไว้ในคลังเดิม (${currentLabel})`}
                  </span>
                </button>
              )}

              <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                {mode === 'move'
                  ? isEn
                    ? 'Select destination collection:'
                    : 'เลือกคลังของสะสมปลายทาง:'
                  : isEn
                  ? 'Or copy into another collection:'
                  : 'หรือคัดลอกไปยังคลังของสะสมอื่น:'}
              </div>

              <div className="space-y-1.5 overflow-y-auto overscroll-contain pr-0.5 flex-1">
                {allHubFolders.map((folderName) => {
                  const cfg = folderDatabases[folderName] || getDefaultFolderConfig(folderName);
                  const isCurrent = folderName === currentFolder;
                  const count = folderCounts[folderName] || 0;
                  const disabled = mode === 'move' && isCurrent;
                  return (
                    <button
                      key={`picker-${folderName}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (mode === 'move') {
                          handleMoveEntryToFolder(entry, folderName);
                        } else {
                          handleCopyEntryToFolder(entry, folderName);
                        }
                      }}
                      className={`w-full min-h-[48px] px-3 py-2 rounded-2xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                        disabled
                          ? 'bg-black/[0.03] dark:bg-white/[0.03] border-black/6 dark:border-white/8 opacity-55 cursor-not-allowed'
                          : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F] hover:bg-[#EAF4EE]/60 dark:hover:bg-[#1B2D24]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-9 h-9 rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center text-lg shrink-0">
                          {cfg.icon || '📁'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words">
                            {getFolderLabel(folderName, language)}
                          </div>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                            {getTemplateTypeLabel(cfg.templateId, isEn)} · {count}{' '}
                            {isEn ? 'items' : 'รายการ'}
                          </div>
                        </div>
                      </div>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] text-[10px] font-semibold shrink-0 whitespace-nowrap">
                          {isEn ? 'Current' : 'คลังปัจจุบัน'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Entry Confirmation Modal */}
      {confirmDeleteEntry && (
        <div
          className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDeleteEntry(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe bg-white dark:bg-[#17211C] rounded-3xl p-5 border border-black/10 dark:border-white/12 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
              <span className="w-9 h-9 rounded-2xl bg-rose-500/12 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </span>
              <h4 className="text-base font-bold">
                {isEn ? 'Confirm Delete Item?' : 'ยืนยันการลบรายการ?'}
              </h4>
            </div>
            <p className="text-sm text-[#324039] dark:text-[#D5DFD9] break-words leading-relaxed">
              {isEn
                ? `Are you sure you want to delete "${splitEntryTitleAndNote(confirmDeleteEntry.content).title}"?`
                : `ต้องการลบรายการ "${splitEntryTitleAndNote(confirmDeleteEntry.content).title}" ใช่ไหม?`}
            </p>
            {confirmDeleteEntry.expenseAmount && confirmDeleteEntry.expenseAmount > 0 && (
              <div className="rounded-xl bg-rose-500/8 border border-rose-500/20 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                {isEn
                  ? `Linked expense (฿${confirmDeleteEntry.expenseAmount.toLocaleString('en-US')}) in Finance will also be removed.`
                  : `รายจ่ายพ่วงจำนวน ฿${confirmDeleteEntry.expenseAmount.toLocaleString('th-TH')} ในหน้าการเงินจะถูกลบออกด้วย`}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteEntry(null)}
                className="min-h-[40px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = confirmDeleteEntry.id;
                  onDeleteEntry(targetId);
                  if (detailEntryId === targetId) setDetailEntryId(null);
                  if (editingEntry?.id === targetId) setEditingEntry(null);
                  if (editingItemEntryId === targetId) {
                    setShowAddItemSheet(false);
                    setEditingItemEntryId(null);
                  }
                  setConfirmDeleteEntry(null);
                  onActionToast?.(isEn ? 'Item deleted' : 'ลบรายการเรียบร้อยแล้ว');
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                {isEn ? 'Delete' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Folder to Another Folder Modal */}
      {movingFolder && onUpdateFolderDatabase && (
        <div
          className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Move Folder' : 'ย้ายโฟลเดอร์'}
          onClick={() => setMovingFolder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sm:my-auto w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 pb-safe border border-black/10 dark:border-white/12 shadow-2xl space-y-3.5 max-h-[85dvh] overflow-y-auto overscroll-contain"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h4 className="text-base font-bold break-words">
                  {isEn
                    ? `Move "${getFolderLabel(movingFolder, language)}"`
                    : `ย้ายโฟลเดอร์ "${getFolderLabel(movingFolder, language)}"`}
                </h4>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                  {isEn
                    ? 'Choose a destination folder to place this folder inside'
                    : 'เลือกโฟลเดอร์ปลายทางที่ต้องการนำโฟลเดอร์นี้ไปไว้ด้านใน'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMovingFolder(null)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {(() => {
                const currentParent = folderParentMap[movingFolder] || null;
                const forbidden = new Set<string>([
                  movingFolder,
                  ...(descendantsByFolder[movingFolder] || []),
                ]);
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => handleMoveFolderToParent(movingFolder, null)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        currentParent === null
                          ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                          : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]/60'
                      }`}
                    >
                      <span className="text-sm font-semibold flex items-center gap-2 min-w-0">
                        <span>🗂️</span>
                        <span className="break-words">
                          {isEn ? 'All Folders (Top-level)' : 'คลังทั้งหมด (ระดับบนสุด)'}
                        </span>
                      </span>
                      {currentParent === null && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#2F6B4F]/15 shrink-0">
                          {isEn ? 'Current' : 'ตำแหน่งปัจจุบัน'}
                        </span>
                      )}
                    </button>

                    {parentPickerOptions
                      .filter((opt) => !forbidden.has(opt.name))
                      .map((opt) => {
                        const isCurrent = currentParent === opt.name;
                        return (
                          <button
                            key={`move-dest-${opt.name}`}
                            type="button"
                            onClick={() => handleMoveFolderToParent(movingFolder, opt.name)}
                            style={{ paddingLeft: `${14 + Math.min(opt.depth, 3) * 16}px` }}
                            className={`w-full min-h-[46px] pr-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isCurrent
                                ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                                : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]/60'
                            }`}
                          >
                            <span className="text-sm font-medium flex items-center gap-2 min-w-0">
                              <span className="shrink-0">
                                {opt.depth > 0 ? '└ ' : ''}
                                {opt.icon || '📁'}
                              </span>
                              <span className="break-words">{opt.label}</span>
                            </span>
                            {isCurrent && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#2F6B4F]/15 shrink-0">
                                {isEn ? 'Current' : 'ตำแหน่งปัจจุบัน'}
                              </span>
                            )}
                          </button>
                        );
                      })}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Delete Folder Confirmation Modal */}
      {confirmDeleteFolder && onDeleteFolder && (
        <div
          className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDeleteFolder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto w-full max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain pb-safe bg-white dark:bg-[#17211C] rounded-3xl p-5 border border-black/10 dark:border-white/12 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
              <span className="w-9 h-9 rounded-2xl bg-rose-500/12 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </span>
              <h4 className="text-base font-bold">
                {isEn ? 'Delete Collection?' : 'ยืนยันการลบคลังของสะสม?'}
              </h4>
            </div>
            <p className="text-sm text-[#324039] dark:text-[#D5DFD9] break-words leading-relaxed">
              {isEn
                ? `Delete folder "${getFolderLabel(confirmDeleteFolder, language)}"? Existing items inside will be safely moved to Main.`
                : `ต้องการลบโฟลเดอร์ "${getFolderLabel(confirmDeleteFolder, language)}" ใช่ไหม? รายการที่มีอยู่ข้างในจะถูกย้ายไปเก็บไว้ที่โฟลเดอร์หน้าหลักอย่างปลอดภัย`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteFolder(null)}
                className="min-h-[40px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDeleteFolder;
                  const parentOfDeleted = folderParentMap[target] || null;
                  onDeleteFolder(target);
                  if (activeDb === target) setActiveDb(parentOfDeleted || VIRTUAL_HUB);
                  setSavedViewModes((prev) => {
                    const next = { ...prev };
                    delete next[target];
                    return next;
                  });
                  setConfirmDeleteFolder(null);
                  onActionToast?.(
                    isEn
                      ? `Deleted folder "${getFolderLabel(target, language)}"`
                      : `ลบโฟลเดอร์ "${getFolderLabel(target, language)}" แล้ว`
                  );
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                {isEn ? 'Delete Folder' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
