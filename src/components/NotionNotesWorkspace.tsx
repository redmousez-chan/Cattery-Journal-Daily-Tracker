import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Database,
  Edit3,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  Pin,
  Plus,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_JOURNAL_TAGS,
  FREQUENT_SHOPPING_GUIDES,
  SHOPPING_CATEGORY_META,
  TODO_PRIORITY_META,
  formatLocalDateKey,
  getFolderLabel,
  getTagLabel,
  inferAutoTags,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import { EntryEditModal } from './EntryEditModal';
import type {
  AppLanguage,
  BuJoEntry,
  BuJoEntryType,
  DatabaseFieldDef,
  DatabaseFieldType,
  DatabaseTemplateId,
  DatabaseViewMode,
  FinanceTransaction,
  FolderDatabaseConfig,
  ShoppingCategory,
  ShoppingItem,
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
    logExpenseNow?: boolean;
    expenseCategory?: string;
  }) => void;
  onUpdateShoppingItem?: (
    itemId: string,
    patch: Partial<Pick<ShoppingItem, 'name' | 'quantity' | 'estimatedPrice' | 'category'>>
  ) => void;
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
  onActionToast?: (title: string, detail?: string) => void;
}

const VIRTUAL_ALL = '__ALL__';
const VIRTUAL_TODO = '__TODO__';
const VIRTUAL_SHOPPING = '__SHOPPING__';
const PAGE_SIZE = 20;
const CORE_FILTER_FOLDERS = ['งานและโปรเจกต์', 'สุขภาพ', 'การเงิน', 'คลังไอเดีย'];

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

const DATABASE_TEMPLATES: DatabaseTemplatePreset[] = [
  {
    id: 'general',
    emoji: '📝',
    titleTh: 'บันทึกทั่วไป',
    titleEn: 'General Notes',
    descTh: 'โน้ต ไอเดีย และความรู้ที่จัดหมวดด้วยแท็กและวันที่',
    descEn: 'Notes, ideas & knowledge with tags and dates',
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
    id: 'books_series',
    emoji: '📚',
    titleTh: 'รีวิวหนังสือ / ซีรีส์',
    titleEn: 'Book & Series Reviews',
    descTh: 'เก็บชื่อเรื่อง ผู้แต่ง/ช่องทาง สถานะ และให้คะแนนดาว 1–5',
    descEn: 'Track titles, author/platform, status, and 1–5 star ratings',
    defaultFolderTh: 'รีวิวหนังสือ & ซีรีส์',
    defaultFolderEn: 'Books & Series',
    defaultViewMode: 'gallery',
    fields: [
      { id: 'creator', name: 'ผู้แต่ง / ช่องทาง', type: 'text' },
      {
        id: 'progress',
        name: 'สถานะ',
        type: 'select',
        options: ['อยากอ่าน/ดู', 'กำลังอ่าน/ดู', 'จบแล้ว'],
      },
      { id: 'rating', name: 'คะแนนรีวิว', type: 'rating' },
    ],
  },
  {
    id: 'shopping',
    emoji: '🛒',
    titleTh: 'เช็กลิสต์ซื้อของ',
    titleEn: 'Shopping Checklist',
    descTh: 'ลิสต์ของที่อยากได้ พร้อมราคาโดยประมาณและร้านค้า',
    descEn: 'Wishlist & shopping tracker with price and store',
    defaultFolderTh: 'ลิสต์ของอยากได้',
    defaultFolderEn: 'Wishlist & Shopping',
    defaultViewMode: 'checklist',
    fields: [
      { id: 'price', name: 'ราคา', type: 'number', unit: '฿' },
      {
        id: 'store',
        name: 'หมวด / ร้าน',
        type: 'select',
        options: ['ของใช้', 'อาหาร', 'ของแมว', 'ออนไลน์'],
      },
    ],
  },
  {
    id: 'todo',
    emoji: '✅',
    titleTh: 'สิ่งที่ต้องทำ / โปรเจกต์',
    titleEn: 'Project & To-Do Tracker',
    descTh: 'ติ๊กงานที่ต้องทำ พร้อมระดับความสำคัญและกำหนดส่ง',
    descEn: 'Actionable checklist with priority and due date',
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

const FIELD_TYPE_META: Record<
  DatabaseFieldType,
  { labelTh: string; labelEn: string; emoji: string }
> = {
  text: { labelTh: 'ข้อความ', labelEn: 'Text', emoji: 'Aa' },
  number: { labelTh: 'ตัวเลข / ราคา', labelEn: 'Number / Price', emoji: '#' },
  select: { labelTh: 'สถานะ / แท็ก', labelEn: 'Status / Tag', emoji: '🏷️' },
  date: { labelTh: 'วันที่', labelEn: 'Date', emoji: '📅' },
  rating: { labelTh: 'คะแนนดาว (1-5)', labelEn: 'Star Rating', emoji: '⭐' },
};

function getDefaultFolderConfig(folderName: string): FolderDatabaseConfig {
  const lower = folderName.toLowerCase();
  if (lower.includes('หนังสือ') || lower.includes('ซีรีส์') || lower.includes('book') || lower.includes('หนัง')) {
    const preset = DATABASE_TEMPLATES.find((t) => t.id === 'books_series')!;
    return {
      templateId: preset.id,
      viewMode: preset.defaultViewMode,
      icon: preset.emoji,
      fields: preset.fields,
    };
  }
  if (lower.includes('ซื้อ') || lower.includes('shop') || lower.includes('อยากได้')) {
    const preset = DATABASE_TEMPLATES.find((t) => t.id === 'shopping')!;
    return {
      templateId: preset.id,
      viewMode: preset.defaultViewMode,
      icon: preset.emoji,
      fields: preset.fields,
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
  onToggleEntryDone,
  onAddFolder,
  onDeleteFolder,
  onUpdateFolderDatabase,
  onAddTag,
  onDeleteEntry,
  onJumpToDate,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const todayKey = getLogicalTodayKey();
  const tomorrowKey = useMemo(() => {
    const d = new Date(`${todayKey}T00:00:00`);
    d.setDate(d.getDate() + 1);
    return formatLocalDateKey(d);
  }, [todayKey]);

  const [activeDb, setActiveDb] = useState<string>(() => {
    if (initialFolder === 'To-Do List') return VIRTUAL_TODO;
    if (initialFolder === 'รายการซื้อของ') return VIRTUAL_SHOPPING;
    if (initialFolder && folders.includes(initialFolder)) return initialFolder;
    return VIRTUAL_ALL;
  });

  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [localViewModes, setLocalViewModes] = useState<Record<string, DatabaseViewMode>>({
    [VIRTUAL_ALL]: 'list',
    [VIRTUAL_TODO]: 'checklist',
    [VIRTUAL_SHOPPING]: 'checklist',
  });

  // Modals / Bottom Sheets
  const [showAddItemSheet, setShowAddItemSheet] = useState(false);
  const [showCreateDbSheet, setShowCreateDbSheet] = useState(false);
  const [showPropsSheet, setShowPropsSheet] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BuJoEntry | null>(null);
  const [editingCustomPropsEntry, setEditingCustomPropsEntry] = useState<BuJoEntry | null>(null);
  const [customPropsEditDraft, setCustomPropsEditDraft] = useState<
    Record<string, string | number | boolean>
  >({});

  // Support Android System Back Gesture & Escape for Notes bottom sheets & modals
  useEffect(() => {
    if (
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
      if (showPropsSheet) {
        setShowPropsSheet(false);
        e.preventDefault();
        return;
      }
      if (showCreateDbSheet) {
        setShowCreateDbSheet(false);
        e.preventDefault();
        return;
      }
      if (showAddItemSheet) {
        setShowAddItemSheet(false);
        e.preventDefault();
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [editingCustomPropsEntry, editingEntry, showPropsSheet, showCreateDbSheet, showAddItemSheet]);

  // Create Database state
  const [newDbTemplateId, setNewDbTemplateId] = useState<DatabaseTemplateId>('books_series');
  const [newDbName, setNewDbName] = useState('');

  // Add Custom Property state
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<DatabaseFieldType>('text');
  const [newFieldOptionsText, setNewFieldOptionsText] = useState('รอทำ, กำลังทำ, เสร็จแล้ว');
  const [newFieldUnit, setNewFieldUnit] = useState('');

  // Add Item Sheet state (for Folder Entries)
  const [itemContent, setItemContent] = useState('');
  const [itemType] = useState<BuJoEntryType>('note');
  const [itemDate, setItemDate] = useState(todayKey);
  const [itemExpense, setItemExpense] = useState('');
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
  const [shopLogExpense, setShopLogExpense] = useState(false);

  useEffect(() => {
    if (initialQuery !== undefined) setSearchQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (!initialFolder) return;
    if (initialFolder === 'To-Do List') setActiveDb(VIRTUAL_TODO);
    else if (initialFolder === 'รายการซื้อของ') setActiveDb(VIRTUAL_SHOPPING);
    else if (folders.includes(initialFolder)) setActiveDb(initialFolder);
  }, [initialFolder, folders]);

  const isVirtualTodo = activeDb === VIRTUAL_TODO;
  const isVirtualShopping = activeDb === VIRTUAL_SHOPPING;
  const isVirtualAll = activeDb === VIRTUAL_ALL;
  const isFolderDb = !isVirtualTodo && !isVirtualShopping && !isVirtualAll;

  const activeFolderConfig: FolderDatabaseConfig = useMemo(() => {
    if (!isFolderDb) {
      return {
        templateId: isVirtualTodo ? 'todo' : isVirtualShopping ? 'shopping' : 'general',
        viewMode: localViewModes[activeDb] || (isVirtualAll ? 'list' : 'checklist'),
        fields: [],
      };
    }
    return folderDatabases[activeDb] || getDefaultFolderConfig(activeDb);
  }, [activeDb, isFolderDb, isVirtualTodo, isVirtualShopping, isVirtualAll, folderDatabases, localViewModes]);

  const activeViewMode: DatabaseViewMode = isFolderDb
    ? activeFolderConfig.viewMode || 'list'
    : localViewModes[activeDb] || (isVirtualAll ? 'list' : 'checklist');

  const handleSetViewMode = (mode: DatabaseViewMode) => {
    if (isFolderDb && onUpdateFolderDatabase) {
      onUpdateFolderDatabase(activeDb, { ...activeFolderConfig, viewMode: mode });
    } else {
      setLocalViewModes((prev) => ({ ...prev, [activeDb]: mode }));
    }
  };

  // Reset pagination whenever database, tag, or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeDb, selectedTag, searchQuery]);

  // Live tag counts derived directly from current entries (updates immediately after any tag edit)
  const liveTagList = useMemo(() => {
    const counts = new Map<string, number>();
    entries.forEach((e) => {
      if (!isVirtualAll && (e.folder || 'หน้าหลัก') !== activeDb) return;
      (e.tags || []).forEach((raw) => {
        const clean = raw.trim().replace(/^#+/, '');
        if (!clean) return;
        counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [entries, activeDb, isVirtualAll]);

  // Clear selectedTag automatically if it no longer exists after editing/removing tags
  useEffect(() => {
    if (selectedTag && !liveTagList.some((item) => item.tag === selectedTag)) {
      setSelectedTag(null);
    }
  }, [selectedTag, liveTagList]);

  // Filtered items per database + tag
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (!isVirtualAll && (e.folder || 'หน้าหลัก') !== activeDb) return false;
        if (selectedTag) {
          const normalizedEntryTags = (e.tags || []).map((t) => t.trim().replace(/^#+/, ''));
          if (!normalizedEntryTags.includes(selectedTag)) return false;
        }
        if (!q) return true;
        const propValues = Object.values(e.customProps || {})
          .map((v) => String(v))
          .join(' ');
        const hay = `${e.content} ${e.topic || ''} ${e.folder || ''} ${e.date} ${(e.tags || []).join(' ')} ${propValues}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      });
  }, [entries, activeDb, isVirtualAll, selectedTag, searchQuery]);

  const filteredTodos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return todoList.filter((t) => (!q ? true : t.title.toLowerCase().includes(q)));
  }, [todoList, searchQuery]);

  const filteredShopping = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shoppingList.filter((s) => (!q ? true : s.name.toLowerCase().includes(q)));
  }, [shoppingList, searchQuery]);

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
    for (const f of [...CORE_FILTER_FOLDERS, ...folders]) {
      if (!f || seen.has(f)) continue;
      seen.add(f);
      list.push(f);
    }
    return list;
  }, [folders]);

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of entries) {
      const f = e.folder || 'หน้าหลัก';
      counts[f] = (counts[f] || 0) + 1;
    }
    return counts;
  }, [entries]);

  const handleCreateDatabase = (e: React.FormEvent) => {
    e.preventDefault();
    const preset = DATABASE_TEMPLATES.find((t) => t.id === newDbTemplateId) || DATABASE_TEMPLATES[0];
    const cleanName = newDbName.trim() || (isEn ? preset.defaultFolderEn : preset.defaultFolderTh);
    if (!cleanName) return;
    onAddFolder(cleanName);
    onUpdateFolderDatabase?.(cleanName, {
      templateId: preset.id,
      viewMode: preset.defaultViewMode,
      icon: preset.emoji,
      fields: preset.fields.map((f) => ({ ...f })),
    });
    setActiveDb(cleanName);
    setNewDbName('');
    setShowCreateDbSheet(false);
    onActionToast?.(
      isEn ? `Created "${cleanName}" database` : `สร้างคลัง "${cleanName}" เรียบร้อยแล้ว`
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

  const handleSaveNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (isVirtualTodo) {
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

    if (isVirtualShopping) {
      if (!shopName.trim() || !onAddShoppingItem) return;
      const numPrice = Number(shopPrice);
      onAddShoppingItem({
        name: shopName.trim(),
        quantity: shopQty.trim() || undefined,
        estimatedPrice: !Number.isNaN(numPrice) && numPrice > 0 ? numPrice : undefined,
        category: shopCat,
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
      setShopLogExpense(false);
      setShowAddItemSheet(false);
      onActionToast?.(isEn ? 'Added to Shopping List' : 'เพิ่มรายการซื้อของแล้ว');
      return;
    }

    if (!itemContent.trim() || !onAddEntry) return;
    const targetFolder = isFolderDb ? activeDb : 'หน้าหลัก';
    const validAmt = Number(itemExpense) > 0 ? Number(itemExpense) : undefined;
    const cleanedProps: Record<string, string | number | boolean> = {};
    Object.entries(itemCustomProps).forEach(([k, v]) => {
      if (v !== '' && v !== undefined && v !== null) cleanedProps[k] = v;
    });
    const autoTags = inferAutoTags({
      type: itemType,
      topic: targetFolder,
      folder: targetFolder,
      content: itemContent.trim(),
      expenseAmount: validAmt,
    });

    onAddEntry({
      date: itemDate || todayKey,
      type: activeViewMode === 'checklist' ? 'task' : itemType,
      content: itemContent.trim(),
      topic: targetFolder,
      folder: targetFolder,
      tags: autoTags,
      dimension: inferDimensionFromFolder(targetFolder),
      expenseAmount: validAmt,
      expenseCategory: validAmt
        ? inferDefaultExpenseCategory({
            type: itemType,
            folder: targetFolder,
            topic: targetFolder,
            content: itemContent.trim(),
          })
        : undefined,
      customProps: Object.keys(cleanedProps).length > 0 ? cleanedProps : undefined,
    });

    setItemContent('');
    setItemExpense('');
    setItemCustomProps({});
    setShowAddItemSheet(false);
    onActionToast?.(
      isEn ? `Saved to "${targetFolder}"` : `บันทึกลงคลัง "${getFolderLabel(targetFolder, language)}" แล้ว`
    );
  };

  const openCustomPropsEditor = (entry: BuJoEntry) => {
    setEditingCustomPropsEntry(entry);
    setCustomPropsEditDraft({ ...(entry.customProps || {}) });
  };

  const saveCustomPropsEditor = () => {
    if (!editingCustomPropsEntry) return;
    onUpdateEntry(editingCustomPropsEntry.id, { customProps: customPropsEditDraft });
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
          <span>{field.name}:</span>
          <span>
            {field.unit === '฿' ? `฿${formatted}` : `${formatted}${field.unit ? ` ${field.unit}` : ''}`}
          </span>
        </span>
      );
    }
    if (field.type === 'select') {
      return (
        <span
          key={field.id}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#86CFA9] text-[11px] font-medium"
        >
          {String(rawVal)}
        </span>
      );
    }
    return (
      <span
        key={field.id}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/8 text-[#44524A] dark:text-[#C4D0C8] text-[11px]"
      >
        <span className="text-[#5E6B63] dark:text-[#98A69D]">{field.name}:</span>
        <span className={field.type === 'date' ? 'font-mono-num' : ''}>{String(rawVal)}</span>
      </span>
    );
  };

  const renderFieldInput = (
    field: DatabaseFieldDef,
    value: string | number | boolean | undefined,
    onChange: (next: string | number) => void
  ) => {
    if (field.type === 'rating') {
      const current = Number(value) || 0;
      return (
        <div className="flex items-center gap-1">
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
        </div>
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
                {opt}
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
        placeholder={`${field.name}...`}
        className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
      />
    );
  };

  const activeDbTitle = isVirtualAll
    ? isEn
      ? 'All Notes & Records'
      : 'บันทึกทั้งหมด'
    : isVirtualTodo
    ? isEn
      ? 'To-Do Tracker'
      : 'สิ่งที่ต้องทำ (To-Do)'
    : isVirtualShopping
    ? isEn
      ? 'Shopping Checklist'
      : 'เช็กลิสต์ซื้อของ'
    : getFolderLabel(activeDb, language);

  const activeFields = activeFolderConfig.fields || [];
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
      {/* Compact Horizontal Database / Folder Switcher Strip */}
      <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-3.5 space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          <button
            type="button"
            onClick={() => setActiveDb(VIRTUAL_ALL)}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border transition-colors ${
              isVirtualAll
                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isEn ? 'All' : 'ทั้งหมด'}</span>
            <span className="font-mono-num opacity-75">({entries.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDb(VIRTUAL_TODO)}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border transition-colors ${
              isVirtualTodo
                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{isEn ? 'To-Do' : 'สิ่งที่ต้องทำ'}</span>
            <span className="font-mono-num opacity-75">
              ({todoList.filter((t) => !t.done).length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDb(VIRTUAL_SHOPPING)}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 border transition-colors ${
              isVirtualShopping
                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{isEn ? 'Shopping' : 'เช็กลิสต์ซื้อของ'}</span>
            <span className="font-mono-num opacity-75">
              ({shoppingList.filter((s) => !s.checked).length})
            </span>
          </button>

          {folders.map((folder) => {
            const active = activeDb === folder;
            const cfg = folderDatabases[folder];
            return (
              <div key={folder} className="inline-flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveDb(folder)}
                  className={`min-h-[38px] px-3 text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                    folder !== 'หน้าหลัก' && onDeleteFolder ? 'rounded-l-xl border-r-0' : 'rounded-xl'
                  } ${
                    active
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-[#2F6B4F]/50'
                  }`}
                >
                  <span>{cfg?.icon || '📁'}</span>
                  <span>{getFolderLabel(folder, language)}</span>
                  <span className="font-mono-num opacity-75">({folderCounts[folder] || 0})</span>
                </button>
                {folder !== 'หน้าหลัก' && onDeleteFolder && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeDb === folder) setActiveDb(VIRTUAL_ALL);
                      onDeleteFolder(folder);
                      onActionToast?.(
                        isEn ? `Removed "${folder}"` : `ลบคลัง "${folder}" แล้ว`
                      );
                    }}
                    aria-label={isEn ? `Delete ${folder}` : `ลบโฟลเดอร์ ${folder}`}
                    className={`min-h-[38px] px-2 rounded-r-xl border text-xs transition-colors ${
                      active
                        ? 'bg-[#25573F] text-white/80 hover:text-white border-[#2F6B4F]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#5E6B63] hover:text-rose-600'
                    }`}
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setShowCreateDbSheet(true)}
            className="min-h-[38px] px-3 rounded-xl border border-dashed border-[#2F6B4F]/45 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-[#2F6B4F]/8"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{isEn ? '+ New Database' : '+ สร้างคลัง / เทมเพลต'}</span>
          </button>
        </div>

        {/* Database Control Bar: Search + 3-Way View Switcher + Properties + Add CTA */}
        <div
          data-senior-search-bar="true"
          className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8 min-w-0"
        >
          <div
            data-senior-search-group="true"
            className="flex items-center gap-2 flex-1 min-w-[200px]"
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
                  isEn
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

            {/* 3-Way View Switcher: List / Gallery / Checklist */}
            <div
              data-senior-view-switcher="true"
              className="inline-flex p-0.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 shrink-0"
            >
              {(
                [
                  { id: 'list', icon: List, labelTh: 'รายการ', labelEn: 'List' },
                  { id: 'gallery', icon: LayoutGrid, labelTh: 'การ์ด', labelEn: 'Gallery' },
                  { id: 'checklist', icon: CheckSquare, labelTh: 'เช็กลิสต์', labelEn: 'Checklist' },
                ] as const
              ).map((v) => {
                const Icon = v.icon;
                const active = activeViewMode === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSetViewMode(v.id)}
                    title={isEn ? v.labelEn : v.labelTh}
                    className={`min-h-[34px] px-2 sm:px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D] shadow-xs'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{isEn ? v.labelEn : v.labelTh}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {isFolderDb && onUpdateFolderDatabase && (
              <button
                type="button"
                onClick={() => setShowPropsSheet(true)}
                className="min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#2F6B4F] whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span>
                  {isEn
                    ? `Fields (${activeFields.length})`
                    : `+ คุณสมบัติ (${activeFields.length})`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setItemDate(todayKey);
                setShowAddItemSheet(true);
              }}
              className="min-h-[38px] px-3 sm:px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Add Item' : 'เพิ่มรายการใหม่'}</span>
            </button>
          </div>
        </div>

        {/* Horizontal 1-Tap Folder Filter Pills Directly Below Search Bar */}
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
      {isVirtualTodo ? (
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
                        onClick={() => onToggleTodoItem?.(item.id)}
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
                        <span className={`text-sm font-medium ${item.done ? 'line-through' : ''}`}>
                          {item.title}
                        </span>
                      </button>
                      {onDeleteTodoItem && (
                        <button
                          type="button"
                          onClick={() => onDeleteTodoItem(item.id)}
                          aria-label={isEn ? 'Delete' : 'ลบ'}
                          className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1.5 bg-black/5 dark:bg-white/8 ${pMeta.textClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${pMeta.dotColor}`} />
                        {isEn ? pMeta.labelEn : pMeta.labelTh}
                      </span>
                      {item.dueDate && (
                        <span className="px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/8 font-mono-num">
                          📅 {item.dueDate}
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
                    onClick={() => onToggleTodoItem?.(item.id)}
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
                      <div className={`text-sm font-medium truncate ${item.done ? 'line-through' : ''}`}>
                        {item.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        <span className={`inline-flex items-center gap-1 ${pMeta.textClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${pMeta.dotColor}`} />
                          {isEn ? pMeta.labelEn : pMeta.labelTh}
                        </span>
                        {item.dueDate && <span className="font-mono-num">📅 {item.dueDate}</span>}
                      </div>
                    </div>
                  </button>
                  {onDeleteTodoItem && (
                    <button
                      type="button"
                      onClick={() => onDeleteTodoItem(item.id)}
                      aria-label={isEn ? 'Delete' : 'ลบ'}
                      className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : isVirtualShopping ? (
        filteredShopping.length === 0 ? (
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-8 text-center space-y-2">
            <p className="text-sm font-medium">
              {isEn ? 'Your shopping checklist is empty' : 'ยังไม่มีรายการซื้อของ'}
            </p>
            <button
              type="button"
              onClick={() => setShowAddItemSheet(true)}
              className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Add Item' : 'เพิ่มรายการซื้อของ'}</span>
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
                        onClick={() => onToggleShoppingItem?.(item.id)}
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
                        <span className={`text-sm font-medium ${item.checked ? 'line-through' : ''}`}>
                          {item.name}
                        </span>
                      </button>
                      {onDeleteShoppingItem && (
                        <button
                          type="button"
                          onClick={() => onDeleteShoppingItem(item.id)}
                          aria-label={isEn ? 'Delete' : 'ลบ'}
                          className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-lg bg-[#FAF8F4] dark:bg-white/5">
                        {cat.emoji} {isEn ? cat.labelEn : cat.labelTh}
                      </span>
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
                  className={`px-4 py-3 flex items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] ${
                    item.checked ? 'opacity-60' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleShoppingItem?.(item.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        item.checked
                          ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                          : 'border-black/20 dark:border-white/25'
                      }`}
                    >
                      {item.checked && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <div className={`text-sm font-medium truncate ${item.checked ? 'line-through' : ''}`}>
                        {item.name}
                        {item.quantity ? ` (${item.quantity})` : ''}
                      </div>
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {cat.emoji} {isEn ? cat.labelEn : cat.labelTh}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.estimatedPrice && (
                      <span className="text-xs font-mono-num font-semibold text-[#7D416E] dark:text-[#DF9FD0]">
                        ฿{item.estimatedPrice.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                      </span>
                    )}
                    {onDeleteShoppingItem && (
                      <button
                        type="button"
                        onClick={() => onDeleteShoppingItem(item.id)}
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
      ) : filteredEntries.length === 0 && matchedTransactions.length === 0 ? (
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
          <button
            type="button"
            onClick={() => setShowAddItemSheet(true)}
            className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Add First Item' : 'เพิ่มรายการแรก'}</span>
          </button>
        </div>
      ) : filteredEntries.length === 0 ? null : activeViewMode === 'gallery' ? (
        /* Gallery Card Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {paginatedEntries.map((entry) => {
            const entryFields = isFolderDb
              ? activeFields
              : (folderDatabases[entry.folder || 'หน้าหลัก']?.fields || []);
            const isDone = entry.status === 'done';
            return (
              <article
                key={entry.id}
                className={`bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-[#2F6B4F]/45 transition-colors ${
                  isDone ? 'opacity-70' : ''
                }`}
              >
                <div className="space-y-2.5">
                  {entry.images && entry.images.length > 0 && (
                    <img
                      src={entry.images[0]}
                      alt=""
                      className="w-full h-32 object-cover rounded-xl border border-black/6"
                    />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-medium leading-snug min-w-0 flex-1 break-words ${isDone ? 'line-through' : ''}`}>
                      {entry.content}
                    </p>
                    <button
                      type="button"
                      onClick={() => onUpdateEntry(entry.id, { pinned: !entry.pinned })}
                      aria-label={entry.pinned ? 'Unpin' : 'Pin'}
                      className={`p-1 rounded-lg shrink-0 ${
                        entry.pinned ? 'text-[#2F6B4F]' : 'text-[#9AA69E] hover:text-[#2F6B4F]'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Custom Properties Display */}
                  {entryFields.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {entryFields.map((f) => renderFieldValueBadge(f, entry.customProps?.[f.id]))}
                    </div>
                  )}

                  {entry.expenseAmount && entry.expenseAmount > 0 && (
                    <div className="text-[11px] font-mono-num text-[#7D416E] dark:text-[#DF9FD0]">
                      💸 ฿{entry.expenseAmount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                    </div>
                  )}

                  {entry.tags && entry.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#2F6B4F] dark:text-[#7AC49D]">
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
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/6 dark:border-white/8 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  <button
                    type="button"
                    onClick={() => onJumpToDate(entry.date)}
                    className="font-mono-num hover:underline"
                  >
                    {entry.date}
                    {isVirtualAll && entry.folder ? ` · ${getFolderLabel(entry.folder, language)}` : ''}
                  </button>
                  <div className="flex items-center gap-1">
                    {entryFields.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openCustomPropsEditor(entry)}
                        title={isEn ? 'Edit properties' : 'แก้คุณสมบัติ'}
                        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#2F6B4F] dark:text-[#7AC49D]"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingEntry(entry)}
                      aria-label={isEn ? 'Edit' : 'แก้ไข'}
                      className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEntry(entry.id);
                        onActionToast?.(isEn ? 'Item deleted' : 'ลบรายการแล้ว');
                      }}
                      aria-label={isEn ? 'Delete' : 'ลบ'}
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* List or Checklist View */
        <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
          {paginatedEntries.map((entry) => {
            const entryFields = isFolderDb
              ? activeFields
              : (folderDatabases[entry.folder || 'หน้าหลัก']?.fields || []);
            const isDone = entry.status === 'done';
            return (
              <div
                key={entry.id}
                className={`px-4 py-3 flex items-start justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] ${
                  isDone ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {activeViewMode === 'checklist' && (
                    <button
                      type="button"
                      onClick={() => onToggleEntryDone?.(entry.id, !isDone)}
                      aria-label={isDone ? 'Mark open' : 'Mark done'}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        isDone
                          ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                          : 'border-black/20 dark:border-white/25 hover:border-[#2F6B4F]'
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3" />}
                    </button>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className={`text-sm font-medium leading-snug ${isDone ? 'line-through' : ''}`}>
                      {entry.pinned && <span className="mr-1 text-[#2F6B4F]">📌</span>}
                      {entry.content}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {entryFields.map((f) => renderFieldValueBadge(f, entry.customProps?.[f.id]))}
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
                        {isVirtualAll && entry.folder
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

                <div className="flex items-center gap-1 shrink-0">
                  {entryFields.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openCustomPropsEditor(entry)}
                      title={isEn ? 'Edit properties' : 'แก้คุณสมบัติ'}
                      className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/10"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingEntry(entry)}
                    aria-label={isEn ? 'Edit' : 'แก้ไข'}
                    className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteEntry(entry.id);
                      onActionToast?.(isEn ? 'Item deleted' : 'ลบรายการแล้ว');
                    }}
                    aria-label={isEn ? 'Delete' : 'ลบ'}
                    className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar (20 Items Per Page) */}
      {totalCount > 0 && (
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
                    <div className="font-medium text-[#1A2620] dark:text-white truncate">
                      {tx.note || tx.category}
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num truncate">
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

      {/* Bottom Sheet 1: Add New Item (+ เพิ่มรายการใหม่) */}
      {showAddItemSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowAddItemSheet(false)}
        >
          <form
            onSubmit={handleSaveNewItem}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold">
                {isEn ? `Add to ${activeDbTitle}` : `เพิ่มรายการใหม่ · ${activeDbTitle}`}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddItemSheet(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isVirtualTodo ? (
              <div className="space-y-3">
                <input
                  type="text"
                  autoFocus
                  value={todoTitle}
                  onChange={(e) => setTodoTitle(e.target.value)}
                  placeholder={isEn ? 'What needs to be done?' : 'พิมพ์สิ่งที่ต้องทำ...'}
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Priority' : 'ความสำคัญ'}
                    </label>
                    <select
                      value={todoPriority}
                      onChange={(e) => setTodoPriority(e.target.value as TodoPriority)}
                      className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                    >
                      {(['high', 'medium', 'low'] as const).map((p) => (
                        <option key={p} value={p}>
                          {isEn ? TODO_PRIORITY_META[p].labelEn : TODO_PRIORITY_META[p].labelTh}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      {isEn ? 'Due Date' : 'กำหนดส่ง'}
                    </label>
                    <input
                      type="date"
                      value={todoDueDate}
                      onChange={(e) => setTodoDueDate(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
                    />
                  </div>
                </div>
              </div>
            ) : isVirtualShopping ? (
              <div className="space-y-3">
                <input
                  type="text"
                  autoFocus
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={isEn ? 'Item to buy...' : 'ชื่อของที่ต้องซื้อ เช่น ทรายแมว, ไข่ไก่...'}
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
                />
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
                <textarea
                  rows={2}
                  autoFocus
                  value={itemContent}
                  onChange={(e) => setItemContent(e.target.value)}
                  placeholder={
                    activeFolderConfig.templateId === 'books_series'
                      ? isEn
                        ? 'Book or series title & short review...'
                        : 'ชื่อหนังสือ / ซีรีส์ และความประทับใจสั้นๆ...'
                      : isEn
                      ? 'Write note or item title...'
                      : 'พิมพ์ชื่อรายการ หรือเนื้อหาที่ต้องการเก็บ...'
                  }
                  className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-3 text-sm"
                />

                {/* Dynamic Custom Properties Inputs */}
                {activeFields.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-black/6 dark:border-white/8">
                    {activeFields.map((field) => (
                      <div key={field.id} className="space-y-1">
                        <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                          {FIELD_TYPE_META[field.type].emoji} {field.name}
                        </label>
                        {renderFieldInput(field, itemCustomProps[field.id], (val) =>
                          setItemCustomProps((prev) => ({ ...prev, [field.id]: val }))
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
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F] flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isEn ? 'Save Item' : 'บันทึกรายการ'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Bottom Sheet 2: Create New Database From Templates */}
      {showCreateDbSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCreateDbSheet(false)}
        >
          <form
            onSubmit={handleCreateDatabase}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold">
                {isEn ? 'Create Custom Database' : 'สร้างฐานข้อมูลใหม่จากเทมเพลต'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateDbSheet(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DATABASE_TEMPLATES.map((tpl) => {
                const active = newDbTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setNewDbTemplateId(tpl.id);
                      if (!newDbName.trim()) {
                        setNewDbName(isEn ? tpl.defaultFolderEn : tpl.defaultFolderTh);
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
                {isEn ? 'Database Name' : 'ตั้งชื่อคลังข้อมูล'}
              </label>
              <input
                type="text"
                value={newDbName}
                onChange={(e) => setNewDbName(e.target.value)}
                placeholder={isEn ? 'e.g. Books 2025, Cafe List...' : 'เช่น รีวิวหนังสือ, คาเฟ่ที่อยากไป...'}
                className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F]"
            >
              {isEn ? 'Create Database' : 'สร้างคลังข้อมูลนี้'}
            </button>
          </form>
        </div>
      )}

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
            className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold break-words">
                  {isEn ? 'Custom Properties' : 'ปรับแต่งคุณสมบัติ (Fields)'}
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
                  placeholder={isEn ? 'Field name (e.g. Rating)' : 'ชื่อช่อง เช่น ราคา, สถานะ, คะแนน'}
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
                  placeholder={isEn ? 'Options separated by commas' : 'ตัวเลือกคั่นด้วยลูกน้ำ เช่น รออ่าน, จบแล้ว'}
                  className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs"
                />
              )}

              {newFieldType === 'number' && (
                <input
                  type="text"
                  value={newFieldUnit}
                  onChange={(e) => setNewFieldUnit(e.target.value)}
                  placeholder={isEn ? 'Optional unit (e.g. ฿, pages)' : 'หน่วย (ไม่บังคับ) เช่น ฿, หน้า, ตอน'}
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
            className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold truncate">{editingCustomPropsEntry.content}</h3>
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
              {(
                folderDatabases[editingCustomPropsEntry.folder || 'หน้าหลัก']?.fields ||
                activeFields
              ).map((field) => (
                <div key={field.id} className="space-y-1">
                  <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                    {FIELD_TYPE_META[field.type].emoji} {field.name}
                  </label>
                  {renderFieldInput(field, customPropsEditDraft[field.id], (val) =>
                    setCustomPropsEditDraft((prev) => ({ ...prev, [field.id]: val }))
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

      {/* Full Entry Edit Modal */}
      <EntryEditModal
        entry={editingEntry}
        folders={folders}
        availableTags={availableTags}
        language={language}
        tomorrowKey={tomorrowKey}
        onClose={() => setEditingEntry(null)}
        onAddTag={onAddTag}
        onSave={(id, patch) => {
          onUpdateEntry(id, patch);
          onActionToast?.(isEn ? 'Entry updated' : 'บันทึกการแก้ไขเรียบร้อยแล้ว');
        }}
        onDelete={(id) => {
          onDeleteEntry(id);
          onActionToast?.(isEn ? 'Entry deleted' : 'ลบรายการแล้ว');
        }}
      />
    </div>
  );
};
