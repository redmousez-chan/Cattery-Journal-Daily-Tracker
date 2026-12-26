import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Hash, Loader2, Mic, Plus, RotateCcw, Settings, Sparkles, X } from 'lucide-react';
import { DismissibleHint } from './DismissibleHint';
import {
  EXPENSE_CATEGORIES,
  getFinanceCategoryLabel,
  getTagLabel,
  inferAutoTags,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  SMART_VOICE_CATEGORY_META,
  WORK_VOICE_REGEX,
  cleanShoppingTitle,
  cleanTodoTitle,
  detectShoppingScope,
  extractRelaxedMoneyAmount,
  inferShoppingCategory,
  mapSmartCategoryToBuJoMeta,
  parseSmartVoiceTranscript,
  splitIntoClauses,
  type ParsedVoiceItem,
  type SmartVoiceCategory,
} from '../utils/smartVoiceParser';
import {
  addDaysYmd,
  formatRecurrenceBadge,
  formatRemindBeforeLabel,
  getWeekdayOfYmd,
} from '../utils/recurrence';
import {
  ReminderRecurrencePanel,
  type ReminderRecurrenceValue,
} from './ReminderRecurrencePanel';
import {
  GOOGLE_SPEECH_UNAVAILABLE_EN,
  GOOGLE_SPEECH_UNAVAILABLE_TH,
  checkMicrophonePermission,
  extractSpeechErrorMessage,
  isCapacitorNativeRuntime,
  isNativeSpeechAvailable,
  openAppPermissionSettings,
  requestMicrophonePermission,
  startNativeSpeechRecognition,
  stopAndCleanupNativeSpeech,
  type NativeSpeechSession,
} from '../services/nativeSpeechService';
import {
  isMediaRecorderSupported,
  startAudioRecorder,
  transcribeAudioViaGemini,
  type AudioRecorderSession,
} from '../services/geminiAudioService';
import { auth as firebaseAuth } from '../services/firebaseCloudSync';
import type {
  AppLanguage,
  BuJoEntry,
  BuJoEntryType,
  BuJoRecurrenceEndType,
  BuJoRecurrenceFreq,
  FinanceTransaction,
  ShoppingCategory,
  ShoppingScope,
  TodoPriority,
} from '../types/journal';

export interface VoiceShoppingDraft {
  name: string;
  estimatedPrice?: number;
  category: ShoppingCategory;
  scope: ShoppingScope;
}

export interface VoiceTodoDraft {
  title: string;
  dueDate?: string;
  reminderTime?: string;
  priority?: TodoPriority;
  tags?: string[];
}

export interface VoiceBatchPayload {
  entries: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>[];
  transactions: Omit<FinanceTransaction, 'id'>[];
  shoppingItems: VoiceShoppingDraft[];
  todoItems: VoiceTodoDraft[];
  summaryCategories: SmartVoiceCategory[];
}

interface VoiceNoteModalProps {
  isOpen: boolean;
  language?: AppLanguage;
  onClose: () => void;
  onSave: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onSaveBatch?: (payload: VoiceBatchPayload) => void;
  onErrorToast?: (title: string, detail?: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

type VoiceMode = 'auto' | 'shopping' | 'task' | 'note' | 'idea' | 'dream';

const VOICE_MODES: { id: VoiceMode; emoji: string; labelTh: string; labelEn: string }[] = [
  { id: 'auto', emoji: '✨', labelTh: 'อัตโนมัติ (AI)', labelEn: 'Auto (AI)' },
  { id: 'shopping', emoji: '🛒', labelTh: 'ช้อปปิ้งลิสต์', labelEn: 'Shopping List' },
  { id: 'task', emoji: '✅', labelTh: 'To-Do List', labelEn: 'To-Do List' },
  { id: 'note', emoji: '📝', labelTh: 'โน้ต', labelEn: 'Note' },
  { id: 'idea', emoji: '💡', labelTh: 'ไอเดีย', labelEn: 'Idea' },
  { id: 'dream', emoji: '🌙', labelTh: 'ความฝัน', labelEn: 'Dream' },
];

const OVERRIDE_CATEGORIES: SmartVoiceCategory[] = [
  'shopping',
  'task',
  'expense',
  'income',
  'event',
  'meal',
  'note',
  'idea',
  'dream',
];

const SHOPPING_CATEGORY_LABELS: Record<ShoppingCategory, { emoji: string; th: string; en: string }> = {
  home: { emoji: '🏠', th: 'ของใช้ในบ้าน', en: 'Home' },
  food: { emoji: '🍎', th: 'อาหารและเครื่องดื่ม', en: 'Food & Drinks' },
  cat: { emoji: '🐱', th: 'ของใช้น้องแมว', en: 'Cat Supplies' },
  other: { emoji: '📦', th: 'อื่นๆ', en: 'Other' },
};

function inferTodoPriorityFromText(text: string): TodoPriority {
  if (/(?:ด่วน|เร่งด่วน|สำคัญมาก|วันนี้ต้องเสร็จ|urgent|asap|high priority)/i.test(text)) {
    return 'high';
  }
  return 'medium';
}

export const VoiceNoteModal: React.FC<VoiceNoteModalProps> = ({
  isOpen,
  language = 'th',
  onClose,
  onSave,
  onSaveBatch,
  onErrorToast,
}) => {
  const isEn = language === 'en';
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('auto');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptionBadge, setTranscriptionBadge] = useState<
    null | { kind: 'gemini' | 'fallback'; text: string }
  >(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [permissionDeniedKind, setPermissionDeniedKind] = useState<
    null | 'denied' | 'permanently_denied'
  >(null);
  const [nativeSpeechReady, setNativeSpeechReady] = useState(false);
  const [openingSettings, setOpeningSettings] = useState(false);
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, SmartVoiceCategory>>({});
  const [amountOverrides, setAmountOverrides] = useState<Record<string, number | undefined>>({});
  const [shoppingScopeOverrides, setShoppingScopeOverrides] = useState<Record<string, ShoppingScope>>({});
  const [manualShoppingScope, setManualShoppingScope] = useState<ShoppingScope | null>(null);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [tagOverrides, setTagOverrides] = useState<Record<string, string[]>>({});
  const [scheduleOverrides, setScheduleOverrides] = useState<
    Record<string, ReminderRecurrenceValue & { reminderDate?: string }>
  >({});
  const [editingScheduleItemId, setEditingScheduleItemId] = useState<string | null>(null);
  const [addingTagItemId, setAddingTagItemId] = useState<string | null>(null);
  const [newTagDraft, setNewTagDraft] = useState('');
  const [manualTagOverrides, setManualTagOverrides] = useState<string[] | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const nativeSessionRef = useRef<NativeSpeechSession | null>(null);
  const mediaRecorderRef = useRef<AudioRecorderSession | null>(null);
  const isStartingRef = useRef(false);
  const isSavingRef = useRef(false);
  const sessionBaseTranscriptRef = useRef('');
  const liveDraftRef = useRef('');
  const transcriptionRequestIdRef = useRef(0);

  const isNativeRuntime = useMemo(() => isCapacitorNativeRuntime(), []);
  const isSecureEnv = typeof window === 'undefined' ? true : window.isSecureContext !== false;
  const webSpeechSupported = Boolean(getSpeechRecognitionCtor()) && isSecureEnv;
  const mediaRecorderSupported = useMemo(
    () => isSecureEnv && isMediaRecorderSupported(),
    [isSecureEnv]
  );
  const speechSupported =
    isNativeRuntime || nativeSpeechReady || webSpeechSupported || mediaRecorderSupported;

  const stopSpeechEnginesOnly = useCallback(() => {
    if (nativeSessionRef.current) {
      const activeNative = nativeSessionRef.current;
      nativeSessionRef.current = null;
      void activeNative.stop().catch(() => {
        // ignore stop errors
      });
    } else if (isNativeRuntime) {
      void stopAndCleanupNativeSpeech();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, [isNativeRuntime]);

  const stopActiveEngines = useCallback(() => {
    isStartingRef.current = false;
    transcriptionRequestIdRef.current += 1;
    setIsRequestingPermission(false);
    setIsTranscribing(false);
    stopSpeechEnginesOnly();
    if (mediaRecorderRef.current) {
      const activeRecorder = mediaRecorderRef.current;
      mediaRecorderRef.current = null;
      activeRecorder.cancel();
    }
    setIsListening(false);
    setInterimText('');
  }, [stopSpeechEnginesOnly]);

  useEffect(() => {
    if (isOpen) {
      isSavingRef.current = false;
      setVoiceMode('auto');
      setTranscript('');
      setInterimText('');
      setCategoryOverrides({});
      setAmountOverrides({});
      setShoppingScopeOverrides({});
      setManualShoppingScope(null);
      setRemovedIds([]);
      setTagOverrides({});
      setScheduleOverrides({});
      setEditingScheduleItemId(null);
      setAddingTagItemId(null);
      setNewTagDraft('');
      setManualTagOverrides(null);
      setPermissionDeniedKind(null);
      setTranscriptionBadge(null);
      setIsTranscribing(false);
      setErrorMsg('');

      let active = true;
      void (async () => {
        const nativeAvail = await isNativeSpeechAvailable();
        if (active) {
          setNativeSpeechReady(nativeAvail);
        }
        const perm = await checkMicrophonePermission();
        if (active && perm.state === 'granted') {
          setPermissionDeniedKind(null);
          setErrorMsg('');
        }
      })();

      // Automatically clear permission warning if user returns after enabling Mic in Android/iOS Settings
      const handleVisibilityChange = () => {
        if (document.visibilityState !== 'visible') return;
        void checkMicrophonePermission().then((perm) => {
          if (active && perm.state === 'granted') {
            setPermissionDeniedKind(null);
            setErrorMsg('');
          }
        });
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        active = false;
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    } else {
      stopActiveEngines();
      setTranscript('');
      setInterimText('');
      setErrorMsg('');
      setPermissionDeniedKind(null);
      setTranscriptionBadge(null);
    }
  }, [isOpen, stopActiveEngines]);

  useEffect(() => {
    return () => {
      stopActiveEngines();
    };
  }, [stopActiveEngines]);

  const combinedText = useMemo(() => {
    const base = transcript.trim();
    const interim = interimText.trim();
    if (!interim) return base;
    if (!base) return interim;
    // Prevent duplicating interim text if Android Chrome already folded it into transcript
    const normBase = base.replace(/\s+/g, '').toLowerCase();
    const normInterim = interim.replace(/\s+/g, '').toLowerCase();
    if (normBase.endsWith(normInterim) || normBase === normInterim) {
      return base;
    }
    return `${base} ${interim}`;
  }, [transcript, interimText]);

  const autoParsedItems = useMemo<ParsedVoiceItem[]>(() => {
    if (voiceMode !== 'auto' || !combinedText.trim()) return [];
    const base = parseSmartVoiceTranscript(combinedText, language);
    return base
      .filter((item) => !removedIds.includes(item.id))
      .map((item) => {
        const override = categoryOverrides[item.id];
        const nextCat = override || item.category;
        const sourceRaw = item.rawContent || item.content;
        const scopeOverride = shoppingScopeOverrides[item.id];
        const hasAmountOverride = Object.prototype.hasOwnProperty.call(amountOverrides, item.id);
        const manualAmount = amountOverrides[item.id];

        if (nextCat === 'shopping') {
          return {
            ...item,
            category: 'shopping',
            content: cleanShoppingTitle(sourceRaw),
            amount: hasAmountOverride ? manualAmount : item.amount,
            shoppingScope: scopeOverride || item.shoppingScope || detectShoppingScope(sourceRaw),
            shoppingCategory: item.shoppingCategory || inferShoppingCategory(sourceRaw),
          };
        }
        if (nextCat === 'task') {
          return {
            ...item,
            category: 'task',
            content: cleanTodoTitle(sourceRaw),
            amount: undefined,
            expenseCategory: undefined,
          };
        }
        if (nextCat === 'expense') {
          const resolvedAmount = hasAmountOverride
            ? manualAmount
            : item.amount ?? extractRelaxedMoneyAmount(sourceRaw);
          return {
            ...item,
            category: 'expense',
            content: sourceRaw,
            amount: resolvedAmount,
            expenseCategory:
              item.expenseCategory || inferDefaultExpenseCategory({ content: sourceRaw }),
          };
        }
        if (nextCat === 'income') {
          const resolvedAmount = hasAmountOverride
            ? manualAmount
            : item.amount ?? extractRelaxedMoneyAmount(sourceRaw);
          return {
            ...item,
            category: 'income',
            content: sourceRaw,
            amount: resolvedAmount,
            expenseCategory: 'รายรับ',
          };
        }
        if (nextCat === 'meal') {
          const resolvedAmount = hasAmountOverride ? manualAmount : item.amount;
          return {
            ...item,
            category: 'meal',
            content: sourceRaw,
            amount: resolvedAmount,
            expenseCategory: resolvedAmount
              ? item.expenseCategory || 'อาหารและเครื่องดื่ม'
              : undefined,
          };
        }
        if (override && override !== item.category) {
          return {
            ...item,
            category: override,
            content: sourceRaw,
            amount: undefined,
            expenseCategory: undefined,
          };
        }
        return item;
      });
  }, [
    voiceMode,
    combinedText,
    language,
    removedIds,
    categoryOverrides,
    amountOverrides,
    shoppingScopeOverrides,
  ]);

  const todayKey = getLogicalTodayKey();

  const getEffectiveScheduleForItem = useCallback(
    (item: ParsedVoiceItem): ReminderRecurrenceValue & { reminderDate: string } => {
      const ov = scheduleOverrides[item.id];
      const fallbackDate = item.reminderDate || todayKey;
      if (ov) {
        return {
          ...ov,
          reminderDate: ov.reminderDate || fallbackDate,
        };
      }
      const hasAutoRecurrence = Boolean(
        item.recurrenceFreq && item.recurrenceFreq !== 'none'
      );
      const hasAutoReminder = Boolean(
        item.reminderTime || item.reminderDate || hasAutoRecurrence
      );
      const freq: BuJoRecurrenceFreq = item.recurrenceFreq || 'none';
      const endType: BuJoRecurrenceEndType = item.recurrenceEndType || 'never';
      return {
        reminderEnabled: hasAutoReminder,
        reminderDate: fallbackDate,
        reminderTime: item.reminderTime || '08:00',
        remindBeforeMinutes: item.remindBeforeMinutes ?? 0,
        recurrenceFreq: freq,
        recurrenceWeekdays:
          item.recurrenceWeekdays && item.recurrenceWeekdays.length > 0
            ? item.recurrenceWeekdays
            : [getWeekdayOfYmd(fallbackDate)],
        recurrenceEndType: endType,
        recurrenceCount:
          item.recurrenceCount && item.recurrenceCount > 0 ? item.recurrenceCount : 7,
        recurrenceUntil: item.recurrenceUntil || addDaysYmd(fallbackDate, 7),
      };
    },
    [scheduleOverrides, todayKey]
  );

  const computeAutoTagsForItem = (item: ParsedVoiceItem): string[] => {
    if (item.category === 'shopping') return [];
    const meta = mapSmartCategoryToBuJoMeta(item.category, item.content);
    const validAmount = item.amount && item.amount > 0 ? item.amount : undefined;
    const schedule = getEffectiveScheduleForItem(item);
    const isAppointment =
      /(?:นัดหมาย|นัดหมอ|นัดคุย|นัดกิน|นัดเจอ|นัดประชุม|ประชุม|หาหมอ|พบหมอ|หมอฟัน|สัมภาษณ์|วันเกิด|meeting|appointment|dentist|interview)/i.test(
        item.content
      );
    const isPureReminder = item.category === 'event' && !isAppointment;

    const inferred = inferAutoTags({
      type: isPureReminder ? 'note' : meta.type,
      topic: isPureReminder && meta.topic === 'แจ้งเตือน' ? 'ทั่วไป' : meta.topic,
      folder: meta.folder,
      content: item.content,
      expenseAmount: validAmount,
    });

    const tagSet = new Set(inferred.filter((t) => t !== 'บันทึกเสียง'));
    if (
      schedule.reminderEnabled ||
      item.category === 'event' ||
      /แจ้งเตือน|เตือนให้|ฝากเตือน|ช่วยเตือน|ตั้งเตือน|remind/i.test(item.content)
    ) {
      tagSet.add('แจ้งเตือน');
    }

    // Never attach #งาน or #ต้องทำ unnecessarily on non-work reminders (e.g. taking medicine)
    if (item.category === 'event' && !WORK_VOICE_REGEX.test(item.content)) {
      tagSet.delete('งาน');
      tagSet.delete('ต้องทำ');
    }
    if (isPureReminder) {
      tagSet.delete('นัดหมาย');
    }

    const topicTags = Array.from(tagSet);
    return topicTags.length > 0 ? topicTags : ['บันทึกเสียง'];
  };

  const getEffectiveTagsForItem = (item: ParsedVoiceItem): string[] => {
    if (tagOverrides[item.id] !== undefined) {
      return tagOverrides[item.id];
    }
    return computeAutoTagsForItem(item);
  };

  const handleRemoveItemTag = (item: ParsedVoiceItem, tagToRemove: string) => {
    const current = getEffectiveTagsForItem(item);
    setTagOverrides((prev) => ({
      ...prev,
      [item.id]: current.filter((t) => t !== tagToRemove),
    }));
  };

  const handleAddItemTag = (item: ParsedVoiceItem) => {
    const clean = newTagDraft.trim().replace(/^#/, '');
    if (!clean) return;
    const current = getEffectiveTagsForItem(item);
    if (!current.includes(clean)) {
      setTagOverrides((prev) => ({
        ...prev,
        [item.id]: [...current, clean],
      }));
    }
    setNewTagDraft('');
    setAddingTagItemId(null);
  };

  const computeManualAutoTags = (): string[] => {
    if (voiceMode === 'auto' || voiceMode === 'shopping' || !combinedText.trim()) return [];
    const entryType: BuJoEntryType = voiceMode;
    const folder =
      entryType === 'task'
        ? 'งาน'
        : entryType === 'idea'
        ? 'คลังไอเดีย'
        : 'หน้าหลัก';
    const topic =
      entryType === 'idea'
        ? 'ไอเดีย'
        : entryType === 'dream'
        ? 'ความฝัน'
        : entryType === 'task'
        ? 'งาน'
        : 'บันทึกเสียง';
    const inferred = inferAutoTags({
      type: entryType,
      topic,
      folder,
      content: combinedText.trim(),
    });
    const topicTags = inferred.filter((t) => t !== 'บันทึกเสียง');
    return topicTags.length > 0 ? topicTags : ['บันทึกเสียง'];
  };

  const effectiveManualTags =
    manualTagOverrides !== null ? manualTagOverrides : computeManualAutoTags();

  const manualShoppingDrafts = useMemo<VoiceShoppingDraft[]>(() => {
    if (voiceMode !== 'shopping' || !combinedText.trim()) return [];
    const clauses = splitIntoClauses(combinedText.trim());
    return clauses
      .map((clause) => {
        const parsed = parseSmartVoiceTranscript(clause, language)[0];
        const name = cleanShoppingTitle(clause);
        return {
          name,
          estimatedPrice: parsed?.amount && parsed.amount > 0 ? parsed.amount : undefined,
          category: inferShoppingCategory(clause),
          scope: manualShoppingScope || detectShoppingScope(clause),
        };
      })
      .filter((d) => d.name.trim().length > 0);
  }, [voiceMode, combinedText, language, manualShoppingScope]);

  const manualTaskPreview = useMemo(() => {
    if (voiceMode !== 'task' || !combinedText.trim()) return null;
    const parsed = parseSmartVoiceTranscript(combinedText.trim(), language)[0];
    return {
      title: cleanTodoTitle(combinedText.trim()),
      dueDate: parsed?.reminderDate,
      reminderTime: parsed?.reminderTime,
    };
  }, [voiceMode, combinedText, language]);

  if (!isOpen) return null;

  const commitTranscriptToMultiItemParser = (rawFullText: string) => {
    const cleanFull = rawFullText.trim();
    if (!cleanFull) return;
    setTranscript(cleanFull);
    setInterimText('');
    setErrorMsg('');
    setRemovedIds([]);
    setCategoryOverrides({});
    setAmountOverrides({});

    const parsed = parseSmartVoiceTranscript(cleanFull, language);
    if (voiceMode === 'auto' && parsed.length > 0) {
      setTranscriptionBadge({
        kind: 'gemini',
        text: isEn
          ? `AI Auto-Split found ${parsed.length} ${parsed.length === 1 ? 'item' : 'items'} — review or tap Save below`
          : `แยกอัตโนมัติได้ ${parsed.length} รายการ — ตรวจสอบหรือกดบันทึกได้เลย`,
      });
    } else {
      setTranscriptionBadge({
        kind: 'fallback',
        text: isEn
          ? 'Voice transcript ready — tap below to edit before saving'
          : 'ถอดเสียงเรียบร้อย — แตะแก้ไขข้อความก่อนบันทึกได้ทันที',
      });
    }
  };

  const stopListening = async () => {
    isStartingRef.current = false;
    setIsRequestingPermission(false);
    setIsListening(false);

    // Stop live speech recognition first and preserve whatever real-time draft was captured
    stopSpeechEnginesOnly();

    const basePrefix = sessionBaseTranscriptRef.current;
    const sessionDraft = liveDraftRef.current.trim();
    const preservedLiveText =
      sessionDraft
        ? [basePrefix, sessionDraft].filter(Boolean).join(' ').trim()
        : combinedText.trim();

    if (preservedLiveText) {
      liveDraftRef.current = '';
      commitTranscriptToMultiItemParser(preservedLiveText);
    } else {
      setInterimText('');
    }

    const activeRecorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (!activeRecorder) return;

    const clip = await activeRecorder.stop();
    if (!clip) return;

    const requestId = ++transcriptionRequestIdRef.current;
    setIsTranscribing(true);
    setErrorMsg('');

    let firebaseIdToken = '';
    const signedInUser = firebaseAuth?.currentUser || null;
    if (signedInUser) {
      try {
        firebaseIdToken = await signedInUser.getIdToken();
      } catch {
        firebaseIdToken = '';
      }
    }

    const result = await transcribeAudioViaGemini({
      audioBase64: clip.base64,
      mimeType: clip.mimeType,
      language,
      voiceMode,
      draftTranscript: sessionDraft,
      appSecret: import.meta.env.VITE_APP_API_SECRET || '',
      authToken: firebaseIdToken || undefined,
    });

    // Ignore stale response if user edited, cleared, restarted, saved, or closed the modal
    if (transcriptionRequestIdRef.current !== requestId) {
      return;
    }

    setIsTranscribing(false);

    if (result.ok && result.transcript) {
      const merged = [basePrefix, result.transcript].filter(Boolean).join(' ').trim();
      setTranscript(merged);
      setInterimText('');
      setRemovedIds([]);
      setTranscriptionBadge({
        kind: 'gemini',
        text: isEn
          ? 'Transcribed with Gemini AI — tap below to edit numbers or text before saving'
          : 'ถอดความด้วย Gemini AI แล้ว — แตะแก้ไขข้อความหรือตัวเลขก่อนบันทึกได้ทันที',
      });
      return;
    }

    // Show clear user-friendly Thai/English feedback for auth, size limit, or server error
    if (result.fallbackReason === 'unauthorized' || result.statusCode === 401) {
      console.error('[VoiceNote] Gemini transcription unauthorized', {
        statusCode: result.statusCode,
        fallbackReason: result.fallbackReason,
      });
      setErrorMsg(
        signedInUser
          ? isEn
            ? 'Could not verify authorization for Gemini AI right now. Please sign in again and retry.'
            : 'ไม่สามารถยืนยันสิทธิ์การใช้งานระบบถอดเสียงอัตโนมัติได้ กรุณาเข้าสู่ระบบใหม่อีกครั้งค่ะ'
          : isEn
          ? 'Automatic voice transcription is temporarily unavailable. Please sign in or try again later.'
          : 'ระบบถอดเสียงอัตโนมัติไม่พร้อมใช้งานชั่วคราว กรุณาเข้าสู่ระบบหรือลองใหม่อีกครั้งค่ะ'
      );
    } else if (result.fallbackReason === 'payload_too_large' || result.statusCode === 413) {
      setErrorMsg(
        isEn
          ? 'Audio clip exceeds the 1.5 MB limit. Please record a shorter clip and try again.'
          : 'ไฟล์เสียงมีขนาดเกิน 1.5 MB กรุณาอัดเสียงเป็นช่วงสั้นลงแล้วลองใหม่อีกครั้งค่ะ'
      );
    } else if (result.errorMessage) {
      setErrorMsg(result.errorMessage);
    }

    // Graceful fallback: preserve SpeechRecognition draft cleanly in the editable textarea
    if (preservedLiveText) {
      setTranscriptionBadge({
        kind: 'fallback',
        text:
          result.fallbackReason === 'offline'
            ? isEn
              ? 'Offline mode — showing live speech draft (tap to edit before saving)'
              : 'ออฟไลน์ — แสดงข้อความจากระบบรับเสียงในเครื่อง (แตะแก้ไขก่อนบันทึกได้)'
            : isEn
            ? 'Showing live speech draft — tap to check numbers before saving'
            : 'แสดงข้อความจากระบบรับเสียงในเครื่อง — แตะตรวจสอบหรือแก้ตัวเลขก่อนบันทึกได้',
      });
    } else if (!result.errorMessage && result.fallbackReason === 'empty') {
      setErrorMsg(
        isEn
          ? 'Could not hear speech clearly. Please speak closer to the mic or type below.'
          : 'ไม่ได้ยินเสียงพูดชัดเจน ลองพูดใกล้ไมค์อีกครั้งหรือพิมพ์ข้อความด้านล่างได้เลยค่ะ'
      );
    } else if (!result.errorMessage && result.fallbackReason === 'offline') {
      setErrorMsg(
        isEn
          ? 'Offline and no on-device speech draft was detected. Please type below or try again when online.'
          : 'ขณะนี้ออฟไลน์และไม่พบข้อความชั่วคราว กรุณาพิมพ์ด้านล่างหรือลองพูดใหม่เมื่อต่ออินเทอร์เน็ตค่ะ'
      );
    }
  };

  const showPermissionDeniedFeedback = (
    kind: 'denied' | 'permanently_denied',
    detail?: string
  ) => {
    setPermissionDeniedKind(kind);
    const baseMsg =
      kind === 'permanently_denied'
        ? isEn
          ? isNativeRuntime
            ? 'Microphone permission is blocked in system settings. Tap "Open App Settings" below to enable Microphone access.'
            : 'Microphone permission is blocked by your browser. Enable Microphone access in site settings or type below.'
          : isNativeRuntime
          ? 'สิทธิ์ไมโครโฟนถูกปฏิเสธหรือปิดไว้ถาวร กรุณากดปุ่ม "เปิดหน้าตั้งค่าแอป" ด้านล่างเพื่ออนุญาตสิทธิ์ไมโครโฟนค่ะ'
          : 'เบราว์เซอร์บล็อกสิทธิ์ไมโครโฟนไว้ กรุณากดไอคอนรูปแม่กุญแจข้างแถบที่อยู่เพื่ออนุญาตไมโครโฟน หรือพิมพ์ด้านล่างแทนค่ะ'
        : isEn
        ? 'Microphone permission was not granted. Please allow microphone access to record your voice, or type below.'
        : 'ยังไม่ได้อนุญาตสิทธิ์ไมโครโฟน กรุณากดอนุญาตสิทธิ์ไมโครโฟนเพื่อเริ่มพูด หรือเปิดหน้าตั้งค่าแอปด้านล่างค่ะ';
    if (detail) {
      console.error('[VoiceNote] Microphone permission feedback', { kind, detail });
    }
    const devDetail = import.meta.env.DEV && detail ? detail : '';
    const fullMsg = devDetail ? `${baseMsg} (${devDetail})` : baseMsg;
    setErrorMsg(fullMsg);
    onErrorToast?.(
      isEn ? 'Microphone permission required' : 'ไม่สามารถเข้าถึงไมโครโฟนได้',
      devDetail || baseMsg
    );
  };

  const handleOpenAppSettings = async () => {
    setOpeningSettings(true);
    try {
      const opened = await openAppPermissionSettings();
      if (!opened) {
        setErrorMsg(
          isEn
            ? 'Please open your device Settings > Apps > Cattery Journal > Permissions > Microphone and allow access.'
            : 'กรุณาเปิด การตั้งค่าของเครื่อง > แอป > Cattery Journal > การอนุญาต > ไมโครโฟน แล้วเลือกอนุญาตค่ะ'
        );
      }
    } finally {
      setOpeningSettings(false);
    }
  };

  const startWebSpeechRecognition = (langCode: string, hasConcurrentAudioRecorder: boolean) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      if (!hasConcurrentAudioRecorder) {
        isStartingRef.current = false;
        setIsRequestingPermission(false);
        setErrorMsg(
          isEn
            ? 'This browser does not support direct voice recognition. You can use your keyboard mic or type below.'
            : 'เบราว์เซอร์นี้ไม่รองรับการแปลงเสียงเป็นข้อความโดยตรง สามารถแตะปุ่มไมค์บนแป้นพิมพ์มือถือหรือพิมพ์ด้านล่างแทนได้เลยค่ะ'
        );
      }
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore stale session stop error
        }
        recognitionRef.current = null;
      }

      const rec = new Ctor();
      rec.lang = langCode;
      rec.continuous = true;
      rec.interimResults = true;

      rec.onstart = () => {
        isStartingRef.current = false;
        setIsRequestingPermission(false);
        setPermissionDeniedKind(null);
        setIsListening(true);
      };

      rec.onresult = (event) => {
        // Rebuild full session transcript from index 0 with deduplication so Android Chrome
        // cumulative isFinal emissions never duplicate the same sentence twice.
        const normKey = (s: string) => s.replace(/\s+/g, '').toLowerCase();
        const finalSegments: string[] = [];
        let interimChunk = '';

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = (result?.[0]?.transcript || '').trim();
          if (!text) continue;
          if (result?.isFinal) {
            const curNorm = normKey(text);
            if (finalSegments.length > 0) {
              const prevNorm = normKey(finalSegments[finalSegments.length - 1]);
              if (curNorm === prevNorm || prevNorm.endsWith(curNorm)) {
                continue;
              }
              if (curNorm.startsWith(prevNorm)) {
                finalSegments[finalSegments.length - 1] = text;
                continue;
              }
            }
            finalSegments.push(text);
          } else {
            interimChunk = interimChunk ? `${interimChunk} ${text}` : text;
          }
        }

        const sessionFinal = finalSegments.join(' ').trim();
        const sessionCombined = [sessionFinal, interimChunk].filter(Boolean).join(' ').trim();
        if (sessionCombined) {
          liveDraftRef.current = sessionCombined;
        }

        const basePrefix = sessionBaseTranscriptRef.current;
        const nextFull = [basePrefix, ...finalSegments].filter(Boolean).join(' ').trim();
        if (nextFull) {
          setTranscript(nextFull);
        }

        const normFull = normKey(nextFull);
        const normInterim = normKey(interimChunk);
        if (normInterim && (normFull.endsWith(normInterim) || normFull === normInterim)) {
          setInterimText('');
        } else {
          setInterimText(interimChunk);
        }
      };

      rec.onerror = (ev) => {
        const audioStillRecording = Boolean(mediaRecorderRef.current);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          if (!audioStillRecording) {
            isStartingRef.current = false;
            setIsRequestingPermission(false);
            setIsListening(false);
            setInterimText('');
            showPermissionDeniedFeedback(isNativeRuntime ? 'permanently_denied' : 'denied');
          }
          return;
        }
        // If MediaRecorder is capturing audio cleanly, ignore non-fatal Web Speech hiccups
        // so the user can keep speaking and Gemini will transcribe the recorded audio on stop.
        if (audioStillRecording) {
          return;
        }
        isStartingRef.current = false;
        setIsRequestingPermission(false);
        setIsListening(false);
        setInterimText('');
        if (ev.error === 'audio-capture') {
          setErrorMsg(
            isEn
              ? 'No microphone was detected on this device. Please type your note below.'
              : 'ไม่พบไมโครโฟนบนอุปกรณ์นี้ กรุณาพิมพ์ข้อความด้านล่างแทนได้เลยค่ะ'
          );
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          console.error('[VoiceNote] Web Speech recognition error', ev.error);
          const devCode = import.meta.env.DEV && ev.error ? ` (${ev.error})` : '';
          setErrorMsg(
            isEn
              ? `Could not capture voice right now${devCode}. Try again or type below.`
              : `ไม่สามารถรับเสียงได้ชั่วคราว${devCode} ลองกดใหม่อีกครั้งหรือพิมพ์ด้านล่างได้ค่ะ`
          );
        }
      };

      rec.onend = () => {
        if (recognitionRef.current === rec) {
          recognitionRef.current = null;
        }
        // Keep listening state active while MediaRecorder is still capturing audio
        if (mediaRecorderRef.current) {
          return;
        }
        isStartingRef.current = false;
        setIsRequestingPermission(false);
        setIsListening(false);
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      recognitionRef.current = null;
      if (!hasConcurrentAudioRecorder && !mediaRecorderRef.current) {
        isStartingRef.current = false;
        setIsRequestingPermission(false);
        setIsListening(false);
        setErrorMsg(
          isEn
            ? 'Could not start microphone. Please try again or type below.'
            : 'ไม่สามารถเริ่มไมโครโฟนได้ ลองอีกครั้งหรือพิมพ์ด้านล่างได้เลยค่ะ'
        );
      }
    }
  };

  const startListening = async () => {
    if (isStartingRef.current || isListening || isRequestingPermission || isTranscribing) return;

    const langCode = isEn ? 'en-US' : 'th-TH';
    isStartingRef.current = true;
    transcriptionRequestIdRef.current += 1;
    sessionBaseTranscriptRef.current = combinedText.trim();
    liveDraftRef.current = '';
    setIsRequestingPermission(true);
    setErrorMsg('');
    setPermissionDeniedKind(null);
    setTranscriptionBadge(null);

    try {
      // 1. NATIVE MOBILE (Android / iOS): Force @capacitor-community/speech-recognition ONLY
      //    (never lock Android mic hardware with MediaRecorder or swallow errors silently)
      if (isNativeRuntime) {
        const session = await startNativeSpeechRecognition(langCode, {
          onStart: () => {
            isStartingRef.current = false;
            setIsRequestingPermission(false);
            setPermissionDeniedKind(null);
            setIsListening(true);
            try {
              navigator.vibrate?.(35);
            } catch {
              // ignore vibration errors
            }
          },
          onPartialResult: (partial) => {
            const cleanPartial = partial.trim();
            if (cleanPartial) {
              liveDraftRef.current = cleanPartial;
            }
            setInterimText(partial);
          },
          onFinalResult: (finalText) => {
            const cleanFinal = finalText.trim();
            if (!cleanFinal) return;
            liveDraftRef.current = '';
            const prefix = sessionBaseTranscriptRef.current;
            const merged = [prefix, cleanFinal].filter(Boolean).join(' ').trim();
            commitTranscriptToMultiItemParser(merged);
          },
          onEnd: () => {
            nativeSessionRef.current = null;
            isStartingRef.current = false;
            setIsRequestingPermission(false);
            setIsListening(false);
            const pendingDraft = liveDraftRef.current.trim();
            if (pendingDraft) {
              liveDraftRef.current = '';
              const prefix = sessionBaseTranscriptRef.current;
              const merged = [prefix, pendingDraft].filter(Boolean).join(' ').trim();
              commitTranscriptToMultiItemParser(merged);
            } else {
              setInterimText('');
            }
          },
          onError: (code, detail) => {
            nativeSessionRef.current = null;
            isStartingRef.current = false;
            setIsRequestingPermission(false);
            setIsListening(false);
            setInterimText('');

            if (code === 'permanently_denied') {
              showPermissionDeniedFeedback('permanently_denied', detail);
              return;
            }
            if (code === 'permission_denied') {
              showPermissionDeniedFeedback('denied', detail);
              return;
            }
            if (code === 'unavailable') {
              console.error('[VoiceNote] Native speech unavailable', { code, detail });
              setNativeSpeechReady(false);
              const baseNotice = isEn
                ? GOOGLE_SPEECH_UNAVAILABLE_EN
                : GOOGLE_SPEECH_UNAVAILABLE_TH;
              const hasExtraDetail =
                import.meta.env.DEV &&
                Boolean(detail) &&
                detail !== GOOGLE_SPEECH_UNAVAILABLE_TH &&
                detail !== GOOGLE_SPEECH_UNAVAILABLE_EN;
              const fullError = hasExtraDetail ? `${baseNotice} (${detail})` : baseNotice;
              setErrorMsg(fullError);
              onErrorToast?.(baseNotice, hasExtraDetail ? detail : undefined);
              return;
            }

            console.error('[VoiceNote] Native speech error', { code, detail });
            const devError = import.meta.env.DEV && detail ? detail : '';
            const displayError = isEn
              ? devError
                ? `Speech recognition error: ${devError}`
                : 'Could not capture voice right now. Please try again or type below.'
              : devError
              ? `ไม่สามารถรับเสียงได้: ${devError}`
              : 'ไม่สามารถรับเสียงได้ชั่วคราว กรุณาลองใหม่อีกครั้งหรือพิมพ์ข้อความด้านล่างค่ะ';
            setErrorMsg(displayError);
            onErrorToast?.(
              isEn ? 'Voice recording failed' : 'บันทึกเสียงไม่สำเร็จ',
              displayError
            );
          },
        });

        if (session) {
          nativeSessionRef.current = session;
          setNativeSpeechReady(true);
        }
        return;
      }

      // 2. WEB BROWSER FLOW: Check secure context first
      if (!isSecureEnv) {
        isStartingRef.current = false;
        setIsRequestingPermission(false);
        const msg = isEn
          ? 'Microphone requires a secure connection. Please type your note or use your keyboard mic below.'
          : 'การใช้ไมโครโฟนจำเป็นต้องใช้งานผ่านการเชื่อมต่อที่ปลอดภัย กรุณาพิมพ์ข้อความหรือใช้ไมค์บนแป้นพิมพ์มือถือแทนนะคะ';
        setErrorMsg(msg);
        onErrorToast?.(
          isEn ? 'Secure Connection Required' : 'ต้องใช้งานผ่านการเชื่อมต่อที่ปลอดภัย',
          msg
        );
        return;
      }

      // 3. Web MediaRecorder audio capture for Gemini AI transcription
      let audioRecorderStarted = false;
      if (mediaRecorderSupported) {
        const recResult = await startAudioRecorder();
        if (recResult.session) {
          mediaRecorderRef.current = recResult.session;
          audioRecorderStarted = true;
          isStartingRef.current = false;
          setIsRequestingPermission(false);
          setPermissionDeniedKind(null);
          setIsListening(true);
          try {
            navigator.vibrate?.(40);
          } catch {
            // ignore vibration unsupported/blocked errors
          }
        } else if (
          recResult.errorKind === 'permission_denied' ||
          recResult.errorKind === 'permanently_denied'
        ) {
          isStartingRef.current = false;
          setIsRequestingPermission(false);
          showPermissionDeniedFeedback(
            recResult.errorKind === 'permanently_denied' ? 'permanently_denied' : 'denied'
          );
          return;
        } else if (recResult.errorKind === 'no_microphone') {
          isStartingRef.current = false;
          setIsRequestingPermission(false);
          const msg = isEn
            ? 'No microphone was detected on this device. Please type your note below.'
            : 'ไม่พบไมโครโฟนบนอุปกรณ์นี้ กรุณาพิมพ์ข้อความด้านล่างแทนได้เลยค่ะ';
          setErrorMsg(msg);
          onErrorToast?.(isEn ? 'No microphone found' : 'ไม่พบไมโครโฟน', msg);
          return;
        }
      }

      // 4. Web Speech API live draft (concurrent with MediaRecorder if available)
      if (webSpeechSupported) {
        if (!audioRecorderStarted) {
          const perm = await requestMicrophonePermission();
          if (perm.state === 'denied' || perm.state === 'permanently_denied') {
            isStartingRef.current = false;
            setIsRequestingPermission(false);
            showPermissionDeniedFeedback(perm.state);
            return;
          }
        }
        startWebSpeechRecognition(langCode, audioRecorderStarted);
        return;
      }

      // If neither MediaRecorder nor SpeechRecognition is available
      if (!audioRecorderStarted) {
        isStartingRef.current = false;
        setIsRequestingPermission(false);
        const msg = isEn
          ? 'This browser does not support direct voice recording. You can use your keyboard mic or type below.'
          : 'เบราว์เซอร์นี้ไม่รองรับการอัดเสียงโดยตรง สามารถแตะปุ่มไมค์บนแป้นพิมพ์มือถือหรือพิมพ์ด้านล่างแทนได้เลยค่ะ';
        setErrorMsg(msg);
        onErrorToast?.(isEn ? 'Voice not supported' : 'ไม่รองรับการอัดเสียง', msg);
      }
    } catch (err) {
      isStartingRef.current = false;
      setIsRequestingPermission(false);
      setIsListening(false);
      setInterimText('');
      const realErr = extractSpeechErrorMessage(err);
      console.error('[VoiceNote] startListening failed', { realErr, err });
      const displayErr = isEn
        ? import.meta.env.DEV && realErr
          ? `Voice recording error: ${realErr}`
          : 'Could not start voice recording right now. Please try again or type below.'
        : import.meta.env.DEV && realErr
        ? `เกิดข้อผิดพลาดในการบันทึกเสียง: ${realErr}`
        : 'ไม่สามารถเริ่มบันทึกเสียงได้ในขณะนี้ กรุณาลองใหม่อีกครั้งหรือพิมพ์ข้อความด้านล่างค่ะ';
      setErrorMsg(displayErr);
      onErrorToast?.(
        isEn ? 'Voice recording failed' : 'บันทึกเสียงไม่สำเร็จ',
        displayErr
      );
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingRef.current || isTranscribing) return;
    stopActiveEngines();
    const clean = combinedText.trim();
    if (!clean) return;
    isSavingRef.current = true;
    const todayKey = getLogicalTodayKey();

    if (voiceMode === 'auto') {
      const itemsToSave =
        autoParsedItems.length > 0
          ? autoParsedItems
          : parseSmartVoiceTranscript(clean, language);

      const entries: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>[] = [];
      const transactions: Omit<FinanceTransaction, 'id'>[] = [];
      const shoppingItems: VoiceShoppingDraft[] = [];
      const todoItems: VoiceTodoDraft[] = [];
      const summaryCategories: SmartVoiceCategory[] = [];

      itemsToSave.forEach((item) => {
        summaryCategories.push(item.category);

        if (item.category === 'income' && item.amount && item.amount > 0) {
          transactions.push({
            date: item.reminderDate || todayKey,
            type: 'income',
            amount: item.amount,
            category: 'รายรับ',
            note: item.content,
          });
          return;
        }

        if (item.category === 'shopping') {
          const sourceRaw = item.rawContent || item.content;
          const cleanName = cleanShoppingTitle(item.content || sourceRaw);
          if (cleanName) {
            shoppingItems.push({
              name: cleanName,
              estimatedPrice: item.amount && item.amount > 0 ? item.amount : undefined,
              category: item.shoppingCategory || inferShoppingCategory(sourceRaw),
              scope:
                shoppingScopeOverrides[item.id] ||
                item.shoppingScope ||
                detectShoppingScope(sourceRaw),
            });
          }
          return;
        }

        const schedule = getEffectiveScheduleForItem(item);
        const hasReminder = schedule.reminderEnabled;
        const isRepeating = hasReminder && schedule.recurrenceFreq !== 'none';
        const resolvedDate = schedule.reminderDate || item.reminderDate || todayKey;
        const resolvedTime = schedule.reminderTime || item.reminderTime || '08:00';

        // Direct To-Do List sync into state.todoList (for standard tasks; recurring tasks stay in BuJo recurrence engine)
        if (item.category === 'task' && !isRepeating) {
          const cleanTitle = cleanTodoTitle(item.content);
          const effectiveTags = getEffectiveTagsForItem(item).filter((t) => t !== 'บันทึกเสียง');
          todoItems.push({
            title: cleanTitle,
            dueDate: hasReminder || item.reminderDate ? resolvedDate : undefined,
            reminderTime: hasReminder ? resolvedTime : undefined,
            priority: inferTodoPriorityFromText(cleanTitle),
            tags: effectiveTags.length > 0 ? effectiveTags : undefined,
          });
          return;
        }

        const meta = mapSmartCategoryToBuJoMeta(item.category, item.content);
        const supportsExpenseTx = item.category === 'expense' || item.category === 'meal';
        const validAmount =
          supportsExpenseTx && item.amount && Number.isFinite(item.amount) && item.amount > 0
            ? item.amount
            : undefined;
        const resolvedExpenseCat = validAmount
          ? item.expenseCategory ||
            inferDefaultExpenseCategory({
              type: meta.type,
              folder: meta.folder,
              topic: meta.topic,
              content: item.content,
            })
          : undefined;

        const effectiveTags = getEffectiveTagsForItem(item);
        const tags = Array.from(
          new Set(effectiveTags.length > 0 ? effectiveTags : ['บันทึกเสียง'])
        );

        entries.push({
          date: resolvedDate,
          time: hasReminder ? resolvedTime : undefined,
          type: meta.type,
          content: item.content,
          topic: meta.topic,
          folder: meta.folder,
          tags,
          dimension: meta.dimension,
          expenseAmount: validAmount,
          expenseCategory: resolvedExpenseCat,
          reminderEnabled: hasReminder,
          reminderDate: hasReminder ? resolvedDate : undefined,
          reminderTime: hasReminder ? resolvedTime : undefined,
          remindBeforeMinutes: hasReminder ? schedule.remindBeforeMinutes : undefined,
          recurrenceFreq: isRepeating ? schedule.recurrenceFreq : undefined,
          recurrenceWeekdays:
            isRepeating && schedule.recurrenceFreq === 'weekly'
              ? schedule.recurrenceWeekdays.length > 0
                ? schedule.recurrenceWeekdays
                : [getWeekdayOfYmd(resolvedDate)]
              : undefined,
          recurrenceEndType: isRepeating ? schedule.recurrenceEndType : undefined,
          recurrenceCount:
            isRepeating && schedule.recurrenceEndType === 'count'
              ? Math.max(1, Math.min(365, Math.floor(schedule.recurrenceCount || 7)))
              : undefined,
          recurrenceUntil:
            isRepeating && schedule.recurrenceEndType === 'until'
              ? schedule.recurrenceUntil || addDaysYmd(resolvedDate, 7)
              : undefined,
        });
      });

      if (onSaveBatch) {
        onSaveBatch({
          entries,
          transactions,
          shoppingItems,
          todoItems,
          summaryCategories,
        });
      } else {
        entries.forEach((entry) => onSave(entry));
      }
    } else if (voiceMode === 'shopping') {
      const drafts: VoiceShoppingDraft[] =
        manualShoppingDrafts.length > 0
          ? manualShoppingDrafts
          : [
              {
                name: cleanShoppingTitle(clean),
                category: inferShoppingCategory(clean),
                scope: manualShoppingScope || detectShoppingScope(clean),
              },
            ];
      if (onSaveBatch) {
        onSaveBatch({
          entries: [],
          transactions: [],
          shoppingItems: drafts,
          todoItems: [],
          summaryCategories: drafts.map(() => 'shopping'),
        });
      }
    } else if (voiceMode === 'task') {
      const parsed = parseSmartVoiceTranscript(clean, language)[0];
      const cleanTitle = cleanTodoTitle(clean);
      const tags = effectiveManualTags.filter((t) => t !== 'บันทึกเสียง');
      const hasTime = Boolean(parsed?.reminderTime);
      const dueDate = parsed?.reminderDate || (hasTime ? todayKey : undefined);
      if (onSaveBatch) {
        onSaveBatch({
          entries: [],
          transactions: [],
          shoppingItems: [],
          todoItems: [
            {
              title: cleanTitle,
              dueDate,
              reminderTime: parsed?.reminderTime,
              priority: inferTodoPriorityFromText(cleanTitle),
              tags: tags.length > 0 ? tags : undefined,
            },
          ],
          summaryCategories: ['task'],
        });
      } else {
        onSave({
          date: dueDate || todayKey,
          type: 'task',
          content: cleanTitle,
          topic: 'งาน',
          folder: 'งาน',
          tags: tags.length > 0 ? tags : ['งาน'],
          dimension: inferDimensionFromFolder('งาน'),
        });
      }
    } else {
      const entryType: BuJoEntryType = voiceMode;
      const folder = entryType === 'idea' ? 'คลังไอเดีย' : 'หน้าหลัก';
      const topic =
        entryType === 'idea'
          ? 'ไอเดีย'
          : entryType === 'dream'
          ? 'ความฝัน'
          : 'บันทึกเสียง';
      const tags = Array.from(
        new Set(effectiveManualTags.length > 0 ? effectiveManualTags : ['บันทึกเสียง'])
      );
      onSave({
        date: todayKey,
        type: entryType,
        content: clean,
        topic,
        folder,
        tags,
        dimension: inferDimensionFromFolder(folder),
      });
    }

    setTranscript('');
    setInterimText('');
    setCategoryOverrides({});
    setAmountOverrides({});
    setShoppingScopeOverrides({});
    setManualShoppingScope(null);
    setRemovedIds([]);
    setTagOverrides({});
    setScheduleOverrides({});
    setEditingScheduleItemId(null);
    setAddingTagItemId(null);
    setNewTagDraft('');
    setManualTagOverrides(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-note-title"
      onClick={() => {
        stopActiveEngines();
        onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 max-h-[90dvh] overflow-y-auto overscroll-contain pb-safe"
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto -mt-0.5" />

        {/* Header */}
        <div
          data-no-elderly-wrap="true"
          className="flex flex-nowrap items-center justify-between gap-2"
        >
          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 id="voice-note-title" className="text-base font-semibold text-[#1A2620] dark:text-white leading-snug">
                {isEn ? 'Voice-to-Log' : 'บันทึกด้วยเสียง'}
              </h2>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                {voiceMode === 'auto'
                  ? isEn
                    ? 'Speak multiple topics — AI auto-sorts & sets reminders'
                    : 'พูดรวมหลายเรื่องได้เลย ระบบจะแยกหมวดและตั้งเตือนให้อัตโนมัติ'
                  : isEn
                  ? 'Speak naturally — converts to text instantly'
                  : 'พูดได้เลย ระบบจะแปลงเสียงเป็นข้อความลงสมุดบันทึกทันที'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-elderly-compact="true"
            onClick={() => {
              stopActiveEngines();
              onClose();
            }}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wrapping Type Tabs (Default: Auto AI) — wraps cleanly without clipping right edge in 22px Senior Mode */}
        <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
          {VOICE_MODES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setVoiceMode(opt.id)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border whitespace-nowrap flex items-center gap-1 transition-colors ${
                voiceMode === opt.id
                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs'
                  : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/50'
              }`}
            >
              <span aria-hidden="true">{opt.emoji}</span>
              <span>{isEn ? opt.labelEn : opt.labelTh}</span>
            </button>
          ))}
        </div>

        {/* Compact Warm Mic Trigger */}
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#101714] border border-black/8 dark:border-white/10 py-4 px-4 flex flex-col items-center justify-center gap-2.5 text-center">
          <div className="relative flex items-center justify-center">
            {isListening && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full bg-red-500/35 animate-ping"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-2 rounded-full bg-red-500/20 animate-pulse"
                />
              </>
            )}
            <button
              type="button"
              disabled={isRequestingPermission || isTranscribing}
              onClick={() => {
                if (isListening) {
                  void stopListening();
                } else {
                  void startListening();
                }
              }}
              className={`relative z-10 w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-lg active:scale-95 disabled:opacity-75 ${
                isListening
                  ? 'bg-red-500 hover:bg-red-600 text-white ring-4 ring-red-500/30 animate-pulse'
                  : isRequestingPermission
                  ? 'bg-amber-500 text-white ring-4 ring-amber-500/20'
                  : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white'
              }`}
              aria-label={
                isListening
                  ? isEn
                    ? 'Stop recording'
                    : 'หยุดอัดเสียง'
                  : isRequestingPermission
                  ? isEn
                    ? 'Preparing microphone'
                    : 'กำลังเตรียมไมค์'
                  : isEn
                  ? 'Start recording'
                  : 'เริ่มพูดบันทึกเสียง'
              }
            >
              {isRequestingPermission || isTranscribing ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : (
                <Mic className="w-7 h-7" />
              )}
            </button>
          </div>
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-[#1A2620] dark:text-white">
              {isRequestingPermission
                ? isEn
                  ? 'Preparing mic...'
                  : 'กำลังเตรียมไมค์...'
                : isTranscribing
                ? isEn
                  ? 'Refining Thai & numbers with Gemini AI...'
                  : 'กำลังถอดความเสียงและตัวเลขด้วย Gemini AI...'
                : isListening
                ? isEn
                  ? 'Listening... (Tap to stop)'
                  : 'กำลังฟังเสียง... (แตะเพื่อหยุด)'
                : speechSupported
                ? isEn
                  ? 'Tap mic to start speaking'
                  : 'แตะไมค์เพื่อเริ่มพูด'
                : isEn
                ? 'Use keyboard mic or type below'
                : 'พิมพ์หรือใช้ไมค์บนแป้นพิมพ์ด้านล่างได้เลย'}
            </div>
            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex items-center justify-center gap-1">
              <Sparkles className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span>
                {isRequestingPermission
                  ? isEn
                    ? 'Checking microphone & Google Speech service...'
                    : 'กำลังตรวจสอบสิทธิ์ไมโครโฟนและบริการแปลงเสียงพูด...'
                  : isListening
                  ? isNativeRuntime
                    ? isEn
                      ? 'Speak naturally — text appears below in real time'
                      : 'พูดได้เลย ข้อความจะขึ้นในช่องด้านล่างแบบเรียลไทม์'
                    : isEn
                    ? 'Tap the red button again when finished speaking'
                    : 'แตะปุ่มสีแดงอีกครั้งเมื่อพูดจบเพื่อถอดความด้วย Gemini AI'
                  : voiceMode === 'auto'
                  ? isEn
                    ? 'Try: "Buy fabric softener, submit report at 5pm, and drink 2 glasses of water"'
                    : 'ตัวอย่าง: "ซื้อน้ำยาปรับผ้านุ่ม ส่งรายงาน 5 โมงเย็น และดื่มน้ำ 2 แก้ว"'
                  : voiceMode === 'shopping'
                  ? isEn
                    ? 'Try: "Buy fabric softener" or "Out of milk for family"'
                    : 'ตัวอย่าง: "ซื้อน้ำยาปรับผ้านุ่ม" หรือ "ของหมด นมสดของบ้าน"'
                  : voiceMode === 'task'
                  ? isEn
                    ? 'Try: "Submit report at 5pm" or "Clear emails tomorrow"'
                    : 'ตัวอย่าง: "ส่งรายงาน 5 โมงเย็น" หรือ "เคลียร์อีเมลพรุ่งนี้"'
                  : isEn
                  ? isNativeRuntime
                    ? 'Language: English (US) · Google Speech'
                    : 'Language: English (US) + Gemini Audio'
                  : isNativeRuntime
                  ? 'ภาษาที่รับเสียง: ภาษาไทย (th-TH) · บริการเสียงพูดของ Google'
                  : 'ภาษาที่รับเสียง: ภาษาไทย (th-TH) + ถอดความด้วย Gemini AI'}
              </span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className={`rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed space-y-2.5 ${
              permissionDeniedKind
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
                : 'bg-rose-500/10 border-rose-500/35 text-rose-900 dark:text-rose-200'
            }`}
          >
            <p className="font-medium break-words">{errorMsg}</p>
            {permissionDeniedKind && (
              <div className="flex flex-wrap items-center gap-2">
                {isNativeRuntime && (
                  <button
                    type="button"
                    disabled={openingSettings}
                    onClick={() => void handleOpenAppSettings()}
                    className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-60"
                  >
                    <Settings className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Open App Settings' : 'เปิดหน้าตั้งค่าแอป'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void startListening()}
                  className="min-h-[36px] px-3 rounded-xl border border-amber-600/35 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-amber-900 dark:text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Mic className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isEn ? 'Try Again' : 'ลองขอสิทธิ์อีกครั้ง'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Editable Transcript Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#5E6B63] dark:text-[#98A69D]">
            <span>{isEn ? 'Transcript (editable)' : 'ข้อความที่ถอดเสียงได้ (แก้ไขเพิ่มได้)'}</span>
            {combinedText && !isTranscribing && (
              <button
                type="button"
                onClick={() => {
                  transcriptionRequestIdRef.current += 1;
                  liveDraftRef.current = '';
                  sessionBaseTranscriptRef.current = '';
                  setTranscript('');
                  setInterimText('');
                  setTranscriptionBadge(null);
                  setCategoryOverrides({});
                  setAmountOverrides({});
                  setShoppingScopeOverrides({});
                  setManualShoppingScope(null);
                  setRemovedIds([]);
                  setScheduleOverrides({});
                  setEditingScheduleItemId(null);
                  setTagOverrides({});
                }}
                className="inline-flex items-center gap-1 text-[11px] hover:text-rose-600"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isEn ? 'Clear' : 'ล้างข้อความ'}</span>
              </button>
            )}
          </div>

          {isTranscribing && (
            <div className="rounded-xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 px-3 py-2 text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>
                {isEn
                  ? 'Refining audio with Gemini AI for accurate numbers & wording...'
                  : 'กำลังใช้ Gemini AI ถอดความเสียงภาษาไทยและตัวเลขให้แม่นยำขึ้น...'}
              </span>
            </div>
          )}

          {!isTranscribing && transcriptionBadge && (
            <div
              className={`rounded-xl px-3 py-1.5 text-[11px] flex items-center gap-1.5 ${
                transcriptionBadge.kind === 'gemini'
                  ? 'bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 text-[#2F6B4F] dark:text-[#7AC49D] font-medium'
                  : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D]'
              }`}
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{transcriptionBadge.text}</span>
            </div>
          )}

          <textarea
            rows={3}
            value={interimText ? `${transcript}${transcript ? ' ' : ''}${interimText}` : transcript}
            onChange={(e) => {
              transcriptionRequestIdRef.current += 1;
              setIsTranscribing(false);
              setInterimText('');
              setTranscript(e.target.value);
              setRemovedIds([]);
            }}
            placeholder={
              voiceMode === 'auto'
                ? isEn
                  ? 'Speak or type shopping items, to-do tasks, expenses, notes...'
                  : 'พูดหรือพิมพ์ช้อปปิ้งลิสต์ To-Do List รายจ่าย หรือบันทึก...'
                : voiceMode === 'shopping'
                ? isEn
                  ? 'e.g. Fabric softener, milk for family...'
                  : 'เช่น ซื้อน้ำยาปรับผ้านุ่ม, นมสดของบ้าน...'
                : voiceMode === 'task'
                ? isEn
                  ? 'e.g. Submit report at 5pm...'
                  : 'เช่น ส่งรายงาน 5 โมงเย็น, เคลียร์อีเมลพรุ่งนี้...'
                : isEn
                ? 'Your spoken words appear here...'
                : 'ข้อความที่พูดจะปรากฏตรงนี้...'
            }
            className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
          />
        </div>

        {/* Live AI Auto-Categorization Preview (when Auto AI tab is active & text exists) */}
        {voiceMode === 'auto' && autoParsedItems.length > 0 && (
          <div className="rounded-2xl bg-[#F4F9F6] dark:bg-[#121D18] border border-[#2F6B4F]/20 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isEn
                    ? `AI Auto-Split (${autoParsedItems.length} ${autoParsedItems.length === 1 ? 'item' : 'items'})`
                    : `แยกหมวดอัตโนมัติ (${autoParsedItems.length} รายการ)`}
                </span>
              </span>
              <DismissibleHint
                storageKey="cattery_hint_voice_category_tap"
                dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
                text={isEn ? 'Tap category to adjust' : 'แตะหมวดเพื่อปรับเปลี่ยน'}
              />
            </div>

            <div className="space-y-2.5">
              {autoParsedItems.map((item) => {
                const meta = SMART_VOICE_CATEGORY_META[item.category];
                const itemTags = getEffectiveTagsForItem(item);
                const isAddingTag = addingTagItemId === item.id;
                const schedule = getEffectiveScheduleForItem(item);
                const recBadge = schedule.reminderEnabled
                  ? formatRecurrenceBadge(schedule, language)
                  : null;
                const isEditingSchedule = editingScheduleItemId === item.id;
                const tomorrowKey = addDaysYmd(todayKey, 1);

                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3 text-xs space-y-2"
                  >
                    {/* Row 1: Full-width parsed text (+ compact remove button when multiple items) */}
                    <div
                      data-no-elderly-wrap="true"
                      className="flex flex-nowrap items-start justify-between gap-2"
                    >
                      <p className="flex-1 min-w-0 text-sm font-medium text-[#1A2620] dark:text-[#E8ECE9] break-words leading-relaxed">
                        {item.content}
                      </p>

                      {autoParsedItems.length > 1 && (
                        <button
                          type="button"
                          data-elderly-compact="true"
                          onClick={() => setRemovedIds((prev) => [...prev, item.id])}
                          aria-label={isEn ? 'Remove item' : 'ลบรายการนี้'}
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[#5E6B63] hover:text-rose-600 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Row 2: Quick 1-tap toggle (General Note <-> Expense) + Full Category Dropdown */}
                    <div className="w-full space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryOverrides((prev) => ({
                              ...prev,
                              [item.id]: 'note',
                            }))
                          }
                          aria-pressed={item.category === 'note'}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                            item.category === 'note'
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-2xs'
                              : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/45'
                          }`}
                        >
                          <span aria-hidden="true">📝</span>
                          <span>{isEn ? 'General Note' : 'บันทึกทั่วไป'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryOverrides((prev) => ({
                              ...prev,
                              [item.id]: 'expense',
                            }))
                          }
                          aria-pressed={item.category === 'expense'}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                            item.category === 'expense'
                              ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                              : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#C5D1CA] hover:border-rose-500/45'
                          }`}
                        >
                          <span aria-hidden="true">💸</span>
                          <span>{isEn ? 'Expense' : 'รายจ่าย'}</span>
                        </button>
                      </div>

                      <select
                        value={item.category}
                        onChange={(e) =>
                          setCategoryOverrides((prev) => ({
                            ...prev,
                            [item.id]: e.target.value as SmartVoiceCategory,
                          }))
                        }
                        aria-label={isEn ? 'Change item category' : 'เปลี่ยนหมวดรายการ'}
                        className={`w-full min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${meta.badgeClass}`}
                      >
                        {OVERRIDE_CATEGORIES.map((cat) => {
                          const cm = SMART_VOICE_CATEGORY_META[cat];
                          return (
                            <option key={cat} value={cat}>
                              {cm.emoji} {isEn ? cm.labelEn : cm.labelTh}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Row 3: Interactive Shopping Scope / Amount / Date / Time & Recurrence Badges */}
                    {item.category === 'shopping' ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(() => {
                          const effectiveScope: ShoppingScope =
                            shoppingScopeOverrides[item.id] ||
                            item.shoppingScope ||
                            detectShoppingScope(item.rawContent || item.content);
                          const shopCat: ShoppingCategory =
                            item.shoppingCategory ||
                            inferShoppingCategory(item.rawContent || item.content);
                          const catMeta = SHOPPING_CATEGORY_LABELS[shopCat];
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setShoppingScopeOverrides((prev) => ({
                                    ...prev,
                                    [item.id]: effectiveScope === 'family' ? 'personal' : 'family',
                                  }))
                                }
                                className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                                  effectiveScope === 'family'
                                    ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300'
                                    : 'bg-teal-500/10 border-teal-500/25 text-teal-800 dark:text-teal-300'
                                }`}
                              >
                                <span>
                                  {effectiveScope === 'family'
                                    ? isEn
                                      ? '🏠 Family Shared'
                                      : '🏠 ส่วนกลาง (บ้าน)'
                                    : isEn
                                    ? '👤 Personal'
                                    : '👤 ส่วนตัว'}
                                </span>
                              </button>
                              <span className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg bg-black/5 dark:bg-white/8 text-[#324039] dark:text-[#C5D1CA] text-xs font-medium">
                                <span>{catMeta.emoji}</span>
                                <span>{isEn ? catMeta.en : catMeta.th}</span>
                              </span>
                              {item.amount && item.amount > 0 && (
                                <span className="inline-flex items-center min-h-[30px] px-2.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num font-semibold text-xs">
                                  ~฿{item.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    ) : item.category !== 'income' ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(item.category === 'expense' || (item.category === 'meal' && item.amount)) && (
                          <>
                            <label className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 font-mono-num font-semibold text-xs">
                              <span>฿</span>
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="any"
                                value={item.amount ?? ''}
                                placeholder={isEn ? 'Amount' : 'ระบุบาท'}
                                aria-label={isEn ? 'Expense amount' : 'จำนวนเงินรายจ่าย'}
                                onChange={(e) => {
                                  const raw = e.target.value.trim();
                                  const num = raw === '' ? undefined : Number(raw);
                                  setAmountOverrides((prev) => ({
                                    ...prev,
                                    [item.id]:
                                      num !== undefined && Number.isFinite(num) && num > 0
                                        ? num
                                        : undefined,
                                  }));
                                }}
                                className="w-16 bg-transparent outline-none font-mono-num text-xs font-semibold text-rose-700 dark:text-rose-200 placeholder:text-rose-500/60"
                              />
                            </label>
                            {item.expenseCategory && (() => {
                              const expMeta = EXPENSE_CATEGORIES.find(
                                (c) => c.id === item.expenseCategory || c.labelTh === item.expenseCategory
                              );
                              return (
                                <span className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-black/5 dark:bg-white/8 text-[#324039] dark:text-[#C5D1CA] text-xs font-medium">
                                  <span aria-hidden="true">{expMeta?.emoji || '💳'}</span>
                                  <span>{getFinanceCategoryLabel(item.expenseCategory, language)}</span>
                                </span>
                              );
                            })()}
                          </>
                        )}

                        {schedule.reminderEnabled && schedule.reminderDate !== todayKey && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingScheduleItemId(isEditingSchedule ? null : item.id)
                            }
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-800 dark:text-sky-200 text-xs font-medium"
                          >
                            <span>
                              📅{' '}
                              {schedule.reminderDate === tomorrowKey
                                ? isEn
                                  ? 'Tomorrow'
                                  : 'พรุ่งนี้'
                                : schedule.reminderDate.split('-').reverse().join('/')}
                            </span>
                          </button>
                        )}

                        {schedule.reminderEnabled ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingScheduleItemId(isEditingSchedule ? null : item.id)
                              }
                              className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                                isEditingSchedule
                                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                  : 'bg-[#EAF5EE] dark:bg-[#173024] border-[#2F6B4F]/35 text-[#1F543A] dark:text-[#86D3A8]'
                              }`}
                            >
                              <span className="font-mono-num">
                                ⏰ {schedule.reminderTime}
                                {isEn ? '' : ' น.'}
                              </span>
                              {schedule.remindBeforeMinutes > 0 && (
                                <span className="opacity-85">
                                  ({formatRemindBeforeLabel(schedule.remindBeforeMinutes, language, true)})
                                </span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setEditingScheduleItemId(isEditingSchedule ? null : item.id)
                              }
                              className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                                recBadge
                                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-900 dark:text-amber-200'
                                  : 'bg-[#FAF8F4] dark:bg-white/5 border-dashed border-black/20 dark:border-white/20 text-[#5E6B63] dark:text-[#98A69D]'
                              }`}
                            >
                              <span>
                                {recBadge
                                  ? `🔁 ${recBadge}`
                                  : isEn
                                  ? '+ Repeat'
                                  : '+ ตั้งทำซ้ำ'}
                              </span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setScheduleOverrides((prev) => ({
                                ...prev,
                                [item.id]: {
                                  ...schedule,
                                  reminderEnabled: true,
                                },
                              }));
                              setEditingScheduleItemId(item.id);
                            }}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border border-dashed border-[#2F6B4F]/40 bg-[#FAF8F4] dark:bg-white/5 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium"
                          >
                            <span>{isEn ? '⏰ + Set reminder / repeat' : '⏰ + ตั้งเวลาเตือน / ทำซ้ำ'}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      item.amount && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center min-h-[30px] px-2.5 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-mono-num font-semibold text-xs">
                            +฿{item.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                          </span>
                        </div>
                      )
                    )}

                    {/* Inline Reminder & Recurrence Editor when user taps time/repeat chip */}
                    {isEditingSchedule && item.category !== 'income' && item.category !== 'shopping' && (
                      <div className="w-full space-y-2.5 pt-1">
                        <label className="block w-full space-y-1 text-xs">
                          <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium">
                            {isEn ? 'Start / Reminder Date' : 'วันที่เริ่มต้น / วันที่แจ้งเตือน'}
                          </span>
                          <input
                            type="date"
                            value={schedule.reminderDate}
                            onChange={(e) => {
                              if (!e.target.value) return;
                              setScheduleOverrides((prev) => ({
                                ...prev,
                                [item.id]: {
                                  ...schedule,
                                  reminderDate: e.target.value,
                                },
                              }));
                            }}
                            className="w-full min-h-[42px] rounded-xl border border-[#2F6B4F]/30 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
                          />
                        </label>

                        <ReminderRecurrencePanel
                          value={schedule}
                          baseDate={schedule.reminderDate}
                          language={language}
                          onChange={(next) => {
                            setScheduleOverrides((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...next,
                                reminderDate: schedule.reminderDate,
                              },
                            }));
                          }}
                        />

                        <button
                          type="button"
                          onClick={() => setEditingScheduleItemId(null)}
                          className="w-full min-h-[40px] rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] font-semibold text-xs border border-[#2F6B4F]/30"
                        >
                          {isEn ? 'Done editing schedule' : '✓ ตกลง (พับแผงตั้งเวลา)'}
                        </button>
                      </div>
                    )}

                    {/* Auto-Inferred Editable #Tags Row (hidden for income & shopping to prevent unrelated #สุขภาพ/#การเงิน tags) */}
                    {item.category !== 'income' && item.category !== 'shopping' && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-black/5 dark:border-white/8">
                        <Hash className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                        {itemTags.map((tg) => (
                          <span
                            key={tg}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/20 text-[10px] font-semibold"
                          >
                            <span>#{getTagLabel(tg, language)}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveItemTag(item, tg)}
                              aria-label={isEn ? `Remove tag ${tg}` : `ลบแท็ก ${tg}`}
                              className="hover:text-rose-600 transition-colors"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}

                        {isAddingTag ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="text"
                              value={newTagDraft}
                              onChange={(e) => setNewTagDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddItemTag(item);
                                } else if (e.key === 'Escape') {
                                  setAddingTagItemId(null);
                                  setNewTagDraft('');
                                }
                              }}
                              autoFocus
                              placeholder={isEn ? 'Tag...' : 'แท็ก...'}
                              className="w-24 h-6 px-2 rounded-lg border border-[#2F6B4F]/40 bg-[#FAF8F4] dark:bg-[#101714] text-[10px] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddItemTag(item)}
                              className="h-6 px-2 rounded-lg bg-[#2F6B4F] text-white text-[10px] font-semibold"
                            >
                              {isEn ? 'Add' : 'เพิ่ม'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setAddingTagItemId(item.id);
                              setNewTagDraft('');
                            }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg border border-dashed border-black/20 dark:border-white/20 text-[10px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F] hover:text-[#2F6B4F]"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            <span>{isEn ? 'Tag' : 'แท็ก'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {voiceMode === 'shopping' && manualShoppingDrafts.length > 0 && (
          <div className="rounded-2xl bg-teal-500/8 dark:bg-teal-500/10 border border-teal-500/25 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-teal-800 dark:text-teal-300">
              <span>
                🛒{' '}
                {isEn
                  ? `Shopping List (${manualShoppingDrafts.length} ${manualShoppingDrafts.length === 1 ? 'item' : 'items'})`
                  : `จะบันทึกลงช้อปปิ้งลิสต์ (${manualShoppingDrafts.length} รายการ)`}
              </span>
              <button
                type="button"
                onClick={() => {
                  const current = manualShoppingScope || detectShoppingScope(combinedText);
                  setManualShoppingScope(current === 'family' ? 'personal' : 'family');
                }}
                className="min-h-[28px] px-2.5 rounded-lg bg-white dark:bg-[#17211C] border border-teal-500/30 text-[11px] font-semibold text-teal-800 dark:text-teal-300"
              >
                {(manualShoppingScope || detectShoppingScope(combinedText)) === 'family'
                  ? isEn
                    ? '🏠 Family Shared'
                    : '🏠 ส่วนกลาง (บ้าน)'
                  : isEn
                  ? '👤 Personal'
                  : '👤 ส่วนตัว'}
              </button>
            </div>
            <div className="space-y-1.5">
              {manualShoppingDrafts.map((d, idx) => {
                const catMeta = SHOPPING_CATEGORY_LABELS[d.category];
                return (
                  <div
                    key={`${d.name}-${idx}`}
                    className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-[#1A2620] dark:text-[#E8ECE9] break-words">
                      {d.name}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                      {catMeta.emoji} {isEn ? catMeta.en : catMeta.th}
                      {d.estimatedPrice
                        ? ` · ~฿${d.estimatedPrice.toLocaleString(isEn ? 'en-US' : 'th-TH')}`
                        : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {voiceMode === 'task' && manualTaskPreview && (
          <div className="rounded-2xl bg-[#F4F9F6] dark:bg-[#121D18] border border-[#2F6B4F]/25 p-3 space-y-1.5">
            <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
              ✅ {isEn ? 'Will save directly to To-Do List' : 'จะบันทึกลง To-Do List โดยตรง'}
            </div>
            <div className="text-sm font-medium text-[#1A2620] dark:text-[#E8ECE9] break-words">
              {manualTaskPreview.title}
            </div>
            {(manualTaskPreview.dueDate || manualTaskPreview.reminderTime) && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {manualTaskPreview.dueDate && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-sky-500/10 text-sky-800 dark:text-sky-200 font-mono-num">
                    📅 {manualTaskPreview.dueDate}
                  </span>
                )}
                {manualTaskPreview.reminderTime && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num font-semibold">
                    ⏰ {manualTaskPreview.reminderTime}
                    {isEn ? '' : ' น.'}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {voiceMode !== 'auto' && voiceMode !== 'shopping' && combinedText.trim() && (
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-2.5 space-y-1.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
              <Hash className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <span>{isEn ? 'Auto-tags (editable)' : 'แท็กอัตโนมัติ (ปรับแก้ได้)'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {effectiveManualTags.map((tg) => (
                <span
                  key={tg}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/20 text-[11px] font-semibold"
                >
                  <span>#{getTagLabel(tg, language)}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setManualTagOverrides(effectiveManualTags.filter((t) => t !== tg))
                    }
                    aria-label={isEn ? `Remove tag ${tg}` : `ลบแท็ก ${tg}`}
                    className="hover:text-rose-600"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
              {addingTagItemId === '__manual__' ? (
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    value={newTagDraft}
                    onChange={(e) => setNewTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const clean = newTagDraft.trim().replace(/^#/, '');
                        if (clean && !effectiveManualTags.includes(clean)) {
                          setManualTagOverrides([...effectiveManualTags, clean]);
                        }
                        setNewTagDraft('');
                        setAddingTagItemId(null);
                      }
                    }}
                    autoFocus
                    placeholder={isEn ? 'New tag...' : 'แท็กใหม่...'}
                    className="w-24 h-6 px-2 rounded-lg border border-[#2F6B4F]/40 bg-white dark:bg-[#101714] text-[11px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newTagDraft.trim().replace(/^#/, '');
                      if (clean && !effectiveManualTags.includes(clean)) {
                        setManualTagOverrides([...effectiveManualTags, clean]);
                      }
                      setNewTagDraft('');
                      setAddingTagItemId(null);
                    }}
                    className="h-6 px-2 rounded-lg bg-[#2F6B4F] text-white text-[10px] font-semibold"
                  >
                    {isEn ? 'Add' : 'เพิ่ม'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAddingTagItemId('__manual__');
                    setNewTagDraft('');
                  }}
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg border border-dashed border-black/20 dark:border-white/20 text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:border-[#2F6B4F] hover:text-[#2F6B4F]"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isEn ? 'Add tag' : 'เพิ่มแท็ก'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={!combinedText.trim() || isTranscribing}
          className="w-full min-h-[44px] px-4 rounded-2xl bg-[#2F6B4F] text-white text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap hover:bg-[#25573F] active:scale-[0.99] disabled:opacity-45 transition-all"
        >
          {isTranscribing ? (
            <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
          ) : (
            <Check className="w-4 h-4 shrink-0" />
          )}
          <span>
            {isTranscribing
              ? isEn
                ? 'Transcribing audio...'
                : 'กำลังถอดความเสียง...'
              : voiceMode === 'shopping'
              ? isEn
                ? 'Add to Shopping List'
                : 'บันทึกลงช้อปปิ้งลิสต์'
              : voiceMode === 'task'
              ? isEn
                ? 'Add to To-Do List'
                : 'บันทึกลง To-Do List'
              : voiceMode === 'auto' && autoParsedItems.length > 1
              ? isEn
                ? `Save ${autoParsedItems.length} Items`
                : `บันทึกแยกหมวด (${autoParsedItems.length} รายการ)`
              : isEn
              ? 'Save to Journal'
              : 'บันทึกลงสมุดวันนี้'}
          </span>
        </button>
      </form>
    </div>
  );
};
