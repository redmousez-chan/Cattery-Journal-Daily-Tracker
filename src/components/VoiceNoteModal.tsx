import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Hash, Loader2, Mic, Plus, RotateCcw, Settings, Sparkles, X } from 'lucide-react';
import {
  getTagLabel,
  inferAutoTags,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  SMART_VOICE_CATEGORY_META,
  mapSmartCategoryToBuJoMeta,
  parseSmartVoiceTranscript,
  type ParsedVoiceItem,
  type SmartVoiceCategory,
} from '../utils/smartVoiceParser';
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
  FinanceTransaction,
} from '../types/journal';

export interface VoiceBatchPayload {
  entries: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>[];
  transactions: Omit<FinanceTransaction, 'id'>[];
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

type VoiceMode = 'auto' | 'note' | 'task' | 'idea' | 'dream';

const VOICE_MODES: { id: VoiceMode; emoji: string; labelTh: string; labelEn: string }[] = [
  { id: 'auto', emoji: '✨', labelTh: 'อัตโนมัติ (AI)', labelEn: 'Auto (AI)' },
  { id: 'note', emoji: '📝', labelTh: 'โน้ต', labelEn: 'Note' },
  { id: 'task', emoji: '✅', labelTh: 'งาน', labelEn: 'Task' },
  { id: 'idea', emoji: '💡', labelTh: 'ไอเดีย', labelEn: 'Idea' },
  { id: 'dream', emoji: '🌙', labelTh: 'ความฝัน', labelEn: 'Dream' },
];

const OVERRIDE_CATEGORIES: SmartVoiceCategory[] = [
  'expense',
  'income',
  'task',
  'event',
  'meal',
  'note',
  'idea',
  'dream',
];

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
  const [nativePopupFallback, setNativePopupFallback] = useState(false);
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
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [tagOverrides, setTagOverrides] = useState<Record<string, string[]>>({});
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
    setNativePopupFallback(false);
    setInterimText('');
  }, [stopSpeechEnginesOnly]);

  useEffect(() => {
    if (isOpen) {
      isSavingRef.current = false;
      setVoiceMode('auto');
      setCategoryOverrides({});
      setRemovedIds([]);
      setTagOverrides({});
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
        return override ? { ...item, category: override } : item;
      });
  }, [voiceMode, combinedText, language, removedIds, categoryOverrides]);

  const computeAutoTagsForItem = (item: ParsedVoiceItem): string[] => {
    const meta = mapSmartCategoryToBuJoMeta(item.category);
    const validAmount = item.amount && item.amount > 0 ? item.amount : undefined;
    const inferred = inferAutoTags({
      type: meta.type,
      topic: meta.topic,
      folder: meta.folder,
      content: item.content,
      expenseAmount: validAmount,
    });
    const topicTags = inferred.filter((t) => t !== 'บันทึกเสียง');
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
    if (voiceMode === 'auto' || !combinedText.trim()) return [];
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

  if (!isOpen) return null;

  const stopListening = async () => {
    isStartingRef.current = false;
    setIsRequestingPermission(false);
    setIsListening(false);
    setNativePopupFallback(false);

    // Stop live speech recognition first and preserve whatever real-time draft was captured
    stopSpeechEnginesOnly();

    const basePrefix = sessionBaseTranscriptRef.current;
    const sessionDraft = liveDraftRef.current.trim();
    const preservedLiveText =
      sessionDraft
        ? [basePrefix, sessionDraft].filter(Boolean).join(' ').trim()
        : combinedText.trim();

    if (preservedLiveText) {
      setTranscript(preservedLiveText);
    }
    setInterimText('');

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

    // Show clear user-friendly Thai/English feedback for 401, 413, or any server error field
    if (result.fallbackReason === 'unauthorized' || result.statusCode === 401) {
      setErrorMsg(
        signedInUser
          ? isEn
            ? 'Could not verify authorization for Gemini AI (401). Please sign in again or check app settings.'
            : 'ไม่สามารถยืนยันสิทธิ์การใช้งาน Gemini AI ได้ (401) กรุณาเข้าสู่ระบบใหม่อีกครั้งหรือตรวจสอบการตั้งค่าแอปค่ะ'
          : isEn
          ? 'Authorization check failed for Gemini AI (401). Please check app secret configuration.'
          : 'ไม่สามารถยืนยันสิทธิ์การใช้งาน Gemini AI ได้ (401) กรุณาตรวจสอบการตั้งค่า App Secret ของแอปค่ะ'
      );
    } else if (result.fallbackReason === 'payload_too_large' || result.statusCode === 413) {
      setErrorMsg(
        isEn
          ? 'Audio clip exceeds the 1.5 MB limit (413). Please record a shorter clip and try again.'
          : 'ไฟล์เสียงมีขนาดเกิน 1.5 MB (413) กรุณาอัดเสียงเป็นช่วงสั้นลงแล้วลองใหม่อีกครั้งค่ะ'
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
    const fullMsg = detail ? `${baseMsg} (${detail})` : baseMsg;
    setErrorMsg(fullMsg);
    onErrorToast?.(
      isEn ? 'Microphone permission required' : 'ไม่สามารถเข้าถึงไมโครโฟนได้',
      detail || baseMsg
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
            ? 'Voice recognition is not supported in this WebView/browser. You can use your keyboard mic or type below.'
            : 'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการแปลงเสียงเป็นข้อความโดยตรง สามารถแตะปุ่มไมค์บนแป้นพิมพ์มือถือหรือพิมพ์ด้านล่างแทนได้เลยค่ะ'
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
          setErrorMsg(
            isEn
              ? `Could not capture voice (${ev.error}). Try again or type below.`
              : `ไม่สามารถรับเสียงได้ชั่วคราว (${ev.error}) ลองกดใหม่อีกครั้งหรือพิมพ์ด้านล่างได้ค่ะ`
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
    setNativePopupFallback(false);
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
          onFallbackToPopup: (reason, isFromError) => {
            setNativePopupFallback(true);
            setIsListening(true);
            if (isFromError && reason) {
              const notice = isEn
                ? `Background mode unavailable (${reason}) — switched to Google Voice popup automatically.`
                : `โหมดรับเสียงเบื้องหลังไม่พร้อมใช้งาน (${reason}) — สลับไปใช้หน้าต่างรับเสียงของ Google อัตโนมัติแล้วค่ะ`;
              setErrorMsg(notice);
              onErrorToast?.(
                isEn ? 'Switched to Google Voice popup' : 'สลับเป็นหน้าต่างรับเสียง Google อัตโนมัติ',
                reason
              );
            }
          },
          onFinalResult: (finalText) => {
            const cleanFinal = finalText.trim();
            if (!cleanFinal) return;
            liveDraftRef.current = cleanFinal;
            const prefix = sessionBaseTranscriptRef.current;
            const merged = [prefix, cleanFinal].filter(Boolean).join(' ').trim();
            setTranscript(merged);
            setInterimText('');
            setErrorMsg('');
            setRemovedIds([]);
            setTranscriptionBadge({
              kind: 'fallback',
              text: isEn
                ? 'Captured with Google Speech Recognition — tap below to edit before saving'
                : 'รับเสียงผ่านบริการแปลงเสียงพูดของ Google เรียบร้อย — แตะแก้ไขก่อนบันทึกได้ทันที',
            });
          },
          onEnd: () => {
            nativeSessionRef.current = null;
            isStartingRef.current = false;
            setIsRequestingPermission(false);
            setIsListening(false);
            setNativePopupFallback(false);
            setInterimText('');
          },
          onError: (code, detail) => {
            nativeSessionRef.current = null;
            isStartingRef.current = false;
            setIsRequestingPermission(false);
            setIsListening(false);
            setNativePopupFallback(false);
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
              setNativeSpeechReady(false);
              const baseNotice = isEn
                ? GOOGLE_SPEECH_UNAVAILABLE_EN
                : GOOGLE_SPEECH_UNAVAILABLE_TH;
              const hasExtraDetail =
                Boolean(detail) &&
                detail !== GOOGLE_SPEECH_UNAVAILABLE_TH &&
                detail !== GOOGLE_SPEECH_UNAVAILABLE_EN;
              const fullError = hasExtraDetail ? `${baseNotice} (${detail})` : baseNotice;
              setErrorMsg(fullError);
              onErrorToast?.(baseNotice, hasExtraDetail ? detail : undefined);
              return;
            }

            const realError = detail || (isEn ? 'Unknown error' : 'ไม่ทราบสาเหตุ');
            const displayError = isEn
              ? `Speech recognition error: ${realError}`
              : `ไม่สามารถรับเสียงได้: ${realError}`;
            setErrorMsg(displayError);
            onErrorToast?.(
              isEn ? 'Voice recording failed' : 'บันทึกเสียงไม่สำเร็จ',
              realError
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
          ? 'Microphone requires a secure HTTPS connection. Please type your note or use your keyboard mic below.'
          : 'การใช้ไมโครโฟนจำเป็นต้องเปิดผ่าน HTTPS กรุณาพิมพ์ข้อความหรือใช้ไมค์บนแป้นพิมพ์มือถือแทนนะคะ';
        setErrorMsg(msg);
        onErrorToast?.(isEn ? 'HTTPS Required' : 'ต้องใช้งานผ่าน HTTPS', msg);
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
          ? 'Voice recording is not supported in this browser/WebView. You can use your keyboard mic or type below.'
          : 'เบราว์เซอร์หรือ WebView นี้ไม่รองรับการอัดเสียงโดยตรง สามารถแตะปุ่มไมค์บนแป้นพิมพ์มือถือหรือพิมพ์ด้านล่างแทนได้เลยค่ะ';
        setErrorMsg(msg);
        onErrorToast?.(isEn ? 'Voice not supported' : 'ไม่รองรับการอัดเสียง', msg);
      }
    } catch (err) {
      isStartingRef.current = false;
      setIsRequestingPermission(false);
      setIsListening(false);
      setInterimText('');
      const realErr = extractSpeechErrorMessage(err);
      const displayErr = isEn
        ? `Voice recording error: ${realErr}`
        : `เกิดข้อผิดพลาดในการบันทึกเสียง: ${realErr}`;
      setErrorMsg(displayErr);
      onErrorToast?.(
        isEn ? 'Voice recording failed' : 'บันทึกเสียงไม่สำเร็จ',
        realErr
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

        const meta = mapSmartCategoryToBuJoMeta(item.category);
        const validAmount =
          item.amount && item.amount > 0 ? item.amount : undefined;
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
          date: item.reminderDate || todayKey,
          type: meta.type,
          content: item.content,
          topic: meta.topic,
          folder: meta.folder,
          tags,
          dimension: meta.dimension,
          expenseAmount: validAmount,
          expenseCategory: resolvedExpenseCat,
          reminderEnabled: Boolean(item.reminderTime || item.reminderDate),
          reminderDate: item.reminderDate || (item.reminderTime ? todayKey : undefined),
          reminderTime: item.reminderTime,
        });
      });

      if (onSaveBatch) {
        onSaveBatch({ entries, transactions, summaryCategories });
      } else {
        entries.forEach((entry) => onSave(entry));
      }
    } else {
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
    setRemovedIds([]);
    setTagOverrides({});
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
        className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5 max-h-[90vh] overflow-y-auto pb-safe"
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto -mt-0.5" />

        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 id="voice-note-title" className="text-base font-semibold text-[#1A2620] dark:text-white truncate">
                {isEn ? 'Voice-to-Log' : 'บันทึกด้วยเสียง'}
              </h2>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                {voiceMode === 'auto'
                  ? isEn
                    ? 'Speak multiple topics — AI auto-sorts into categories'
                    : 'พูดรวมหลายเรื่องได้เลย ระบบจะแยกหมวดให้อัตโนมัติ'
                  : isEn
                  ? 'Speak naturally — converts to text instantly'
                  : 'พูดได้เลย ระบบจะแปลงเสียงเป็นข้อความลงสมุดบันทึกทันที'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopActiveEngines();
              onClose();
            }}
            aria-label={isEn ? 'Close' : 'ปิดหน้าต่าง'}
            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Non-Truncated 1-Row Type Tabs (Default: Auto AI) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {VOICE_MODES.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setVoiceMode(opt.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors ${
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
                    ? nativePopupFallback
                      ? isEn
                        ? 'Switched to Google Voice popup — speak naturally and text will appear below'
                        : 'สลับเป็นหน้าต่างรับเสียงของ Google อัตโนมัติ — พูดได้เลย ข้อความจะเข้าช่องด้านล่างทันที'
                      : isEn
                      ? 'Speak naturally — text appears below in real time'
                      : 'พูดได้เลย ข้อความจะขึ้นในช่องด้านล่างแบบเรียลไทม์'
                    : isEn
                    ? 'Tap the red button again when finished speaking'
                    : 'แตะปุ่มสีแดงอีกครั้งเมื่อพูดจบเพื่อถอดความด้วย Gemini AI'
                  : voiceMode === 'auto'
                  ? isEn
                    ? 'Try: "Coffee 80 baht, drank 2 glasses of water, report at 5pm"'
                    : 'ตัวอย่าง: "ซื้อกาแฟ 80 บาท ดื่มน้ำ 2 แก้ว แล้วอย่าลืมส่งรายงาน 5 โมงเย็น"'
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
                  setRemovedIds([]);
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
                  ? 'Speak or type multiple things at once, e.g. "Bought cat litter 250 baht and need to call mom tomorrow"...'
                  : 'พูดหรือพิมพ์หลายเรื่องพร้อมกันได้เลย เช่น "ซื้อทรายแมว 250 บาท แล้วอย่าลืมโทรหาแม่พรุ่งนี้"...'
                : isEn
                ? 'Your spoken words will appear here...'
                : 'ข้อความที่คุณพูดจะปรากฏตรงนี้ สามารถพิมพ์แต่งเพิ่มได้ก่อนบันทึก...'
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
              <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Tap category to adjust' : 'แตะหมวดเพื่อปรับได้'}
              </span>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
              {autoParsedItems.map((item) => {
                const meta = SMART_VOICE_CATEGORY_META[item.category];
                const itemTags = getEffectiveTagsForItem(item);
                const isAddingTag = addingTagItemId === item.id;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 px-2.5 py-2 text-xs space-y-1.5"
                  >
                    <div className="flex items-start gap-2">
                      <select
                        value={item.category}
                        onChange={(e) =>
                          setCategoryOverrides((prev) => ({
                            ...prev,
                            [item.id]: e.target.value as SmartVoiceCategory,
                          }))
                        }
                        aria-label={isEn ? 'Change item category' : 'เปลี่ยนหมวดรายการ'}
                        className={`h-7 px-1.5 rounded-lg border text-[11px] font-medium shrink-0 cursor-pointer ${meta.badgeClass}`}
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

                      <div className="flex-1 min-w-0">
                        <p className="text-[#1A2620] dark:text-[#E8ECE9] break-words leading-snug">
                          {item.content}
                        </p>
                        {(item.amount || item.reminderTime || item.reminderDate) && (
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                            {item.amount && (
                              <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                                {item.category === 'income' ? '+' : ''}฿
                                {item.amount.toLocaleString(isEn ? 'en-US' : 'th-TH')}
                              </span>
                            )}
                            {item.reminderDate && (
                              <span>{isEn ? 'Tomorrow' : 'พรุ่งนี้'}</span>
                            )}
                            {item.reminderTime && (
                              <span className="font-mono-num">⏰ {item.reminderTime}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {autoParsedItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRemovedIds((prev) => [...prev, item.id])}
                          aria-label={isEn ? 'Remove item' : 'ลบรายการนี้'}
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-[#5E6B63] hover:text-rose-600 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {/* Auto-Inferred Editable #Tags Row */}
                    {item.category !== 'income' && (
                      <div className="flex flex-wrap items-center gap-1 pt-0.5 border-t border-black/5 dark:border-white/8">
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

        {voiceMode !== 'auto' && combinedText.trim() && (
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
          className="w-full min-h-[44px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#25573F] active:scale-[0.99] disabled:opacity-45 transition-all"
        >
          {isTranscribing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Check className="w-4 h-4" />
          )}
          <span>
            {isTranscribing
              ? isEn
                ? 'Refining transcript with Gemini AI...'
                : 'กำลังถอดความเสียงด้วย Gemini AI...'
              : voiceMode === 'auto' && autoParsedItems.length > 1
              ? isEn
                ? `Auto-Save ${autoParsedItems.length} Categorized Items`
                : `บันทึกแยกหมวดอัตโนมัติ (${autoParsedItems.length} รายการ)`
              : isEn
              ? 'Save to Today’s Journal'
              : 'บันทึกลงสมุดบันทึกวันนี้'}
          </span>
        </button>
      </form>
    </div>
  );
};
