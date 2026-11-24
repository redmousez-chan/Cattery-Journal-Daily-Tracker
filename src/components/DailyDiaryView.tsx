import React, { useEffect, useMemo, useState } from 'react';
import {
  BookHeart,
  Clock,
  CloudSun,
  Download,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Palette,
  Share2,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import {
  ACCENT_THEMES,
  MOOD_META,
  getAllActivityItems,
  getThaiFullDate,
} from '../data/dimensions';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import { fetchLiveWeather } from '../services/weatherAndHealth';
import type {
  AccentTheme,
  AppLanguage,
  BuJoEntry,
  CustomActivityItem,
  DailyTrackerLog,
  FinanceTransaction,
  Goal,
  WeatherSnapshot,
} from '../types/journal';

export type DiarySectionKey =
  | 'weather'
  | 'tarot'
  | 'mood'
  | 'notes'
  | 'photos'
  | 'finance'
  | 'goals';

type PhotoSize = 'sm' | 'md' | 'lg';
type DiarySortMode = 'time' | 'story';

type DiaryPaperThemeId =
  | 'cream_dots'
  | 'matcha_grid'
  | 'sakura_blush'
  | 'lavender_mist'
  | 'cozy_kraft';

interface DiaryPaperThemeDef {
  id: DiaryPaperThemeId;
  labelTh: string;
  labelEn: string;
  swatchHex: string;
  outerCanvasBg: string;
  sheetCanvasBg: string;
  borderHex: string;
  patternType: 'dots' | 'grid' | 'lines';
  patternRgba: string;
  washiHex: string;
  dashedFrame?: boolean;
  cardBgClass: string;
  cardBorderClass: string;
}

const DIARY_PAPER_THEMES: DiaryPaperThemeDef[] = [
  {
    id: 'cream_dots',
    labelTh: 'ครีมจุดนวล',
    labelEn: 'Warm Cream',
    swatchHex: '#FAF6EE',
    outerCanvasBg: '#FAF6EE',
    sheetCanvasBg: '#FFFFFF',
    borderHex: '#DFD4BE',
    patternType: 'dots',
    patternRgba: 'rgba(26, 38, 32, 0.08)',
    washiHex: '#2F6B4F',
    cardBgClass: 'bg-[#FFFDF8] dark:bg-[#151D19] bujo-dots',
    cardBorderClass: 'border-2 border-[#E5DCC8] dark:border-white/12',
  },
  {
    id: 'matcha_grid',
    labelTh: 'มัทฉะตาราง',
    labelEn: 'Matcha Grid',
    swatchHex: '#EDF5EF',
    outerCanvasBg: '#E9F2EC',
    sheetCanvasBg: '#FAFDFA',
    borderHex: '#A7CBB5',
    patternType: 'grid',
    patternRgba: 'rgba(47, 107, 79, 0.09)',
    washiHex: '#4E8C69',
    cardBgClass: 'bg-[#F4FAF6] dark:bg-[#131F19]',
    cardBorderClass: 'border-2 border-[#BBD7C6] dark:border-[#2F6B4F]/45',
  },
  {
    id: 'sakura_blush',
    labelTh: 'ซากุระขอบประ',
    labelEn: 'Sakura Frame',
    swatchHex: '#FDF1F5',
    outerCanvasBg: '#FCEEF3',
    sheetCanvasBg: '#FFFDFD',
    borderHex: '#E5AEC0',
    patternType: 'dots',
    patternRgba: 'rgba(196, 85, 122, 0.11)',
    washiHex: '#C4557A',
    dashedFrame: true,
    cardBgClass: 'bg-[#FFF7FA] dark:bg-[#1F171B] bujo-dots',
    cardBorderClass: 'border-2 border-dashed border-[#E6B2C4] dark:border-[#C4557A]/45',
  },
  {
    id: 'lavender_mist',
    labelTh: 'ลาเวนเดอร์',
    labelEn: 'Lavender Mist',
    swatchHex: '#F4F0FA',
    outerCanvasBg: '#F1ECF9',
    sheetCanvasBg: '#FDFCFF',
    borderHex: '#C8B9E6',
    patternType: 'lines',
    patternRgba: 'rgba(124, 91, 166, 0.10)',
    washiHex: '#7C5BA6',
    cardBgClass: 'bg-[#F9F6FE] dark:bg-[#1A1722]',
    cardBorderClass: 'border-2 border-[#D2C5EB] dark:border-[#7C5BA6]/45',
  },
  {
    id: 'cozy_kraft',
    labelTh: 'คราฟท์วินเทจ',
    labelEn: 'Vintage Kraft',
    swatchHex: '#F3E7D3',
    outerCanvasBg: '#EFE1CA',
    sheetCanvasBg: '#FDF9F0',
    borderHex: '#C9AE87',
    patternType: 'lines',
    patternRgba: 'rgba(143, 103, 52, 0.11)',
    washiHex: '#B6763C',
    dashedFrame: true,
    cardBgClass: 'bg-[#F9F1E4] dark:bg-[#1E1A15]',
    cardBorderClass: 'border-2 border-[#D5BC98] dark:border-[#B6763C]/45',
  },
];

const PAPER_THEME_STORAGE_KEY = 'cattery_diary_paper_theme_v1';
const SORT_MODE_STORAGE_KEY = 'cattery_diary_sort_mode_v1';

function getEntryTimeLabel(entry: BuJoEntry): string {
  if (entry.time && /^\d{1,2}:\d{2}/.test(entry.time.trim())) {
    return entry.time.trim().slice(0, 5);
  }
  if (entry.createdAt) {
    const dt = new Date(entry.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }
  }
  return '';
}

function getEntryChronoKey(entry: BuJoEntry): string {
  const timePart = getEntryTimeLabel(entry) || '99:99';
  return `${timePart}::${entry.createdAt || entry.id}`;
}

function getStoryGroupMeta(
  entry: BuJoEntry,
  isEn: boolean
): { key: string; emoji: string; label: string } {
  const rawTopic = (entry.topic || '').trim();
  const rawFolder = (entry.folder || '').trim();
  const tags = entry.tags || [];

  if (entry.type === 'dream' || rawTopic === 'ความฝัน' || tags.includes('ความฝัน')) {
    return { key: 'dream', emoji: '🌙', label: isEn ? 'Dreams' : 'ความฝัน' };
  }
  if (rawTopic === 'ไพ่ทาโรต์' || tags.includes('ไพ่ทาโรต์')) {
    return { key: 'tarot', emoji: '✨', label: isEn ? 'Tarot Reflections' : 'ไพ่ทาโรต์' };
  }
  if (entry.type === 'meal' || rawTopic === 'มื้ออาหาร') {
    return { key: 'meal', emoji: '🍲', label: isEn ? 'Meals & Food' : 'มื้ออาหาร' };
  }
  if (entry.type === 'idea' || rawTopic === 'ไอเดีย') {
    return { key: 'idea', emoji: '💡', label: isEn ? 'Ideas' : 'ไอเดีย' };
  }
  if (rawTopic === 'การเงิน' || rawFolder === 'การเงิน' || entry.dimension === 'finance') {
    return { key: 'finance', emoji: '💰', label: isEn ? 'Finance' : 'การเงิน' };
  }
  if (rawTopic === 'สุขภาพ' || rawFolder === 'สุขภาพ' || entry.dimension === 'physical') {
    return { key: 'health', emoji: '🌿', label: isEn ? 'Health & Wellness' : 'สุขภาพ' };
  }
  if (rawTopic === 'งาน' || rawFolder === 'งานและโปรเจกต์' || entry.dimension === 'work') {
    return { key: 'work', emoji: '💼', label: isEn ? 'Work & Projects' : 'งานและโปรเจกต์' };
  }
  if (rawTopic) {
    return { key: `topic:${rawTopic}`, emoji: '📌', label: rawTopic };
  }
  if (rawFolder && rawFolder !== 'หน้าหลัก') {
    return { key: `folder:${rawFolder}`, emoji: '📂', label: rawFolder };
  }
  return {
    key: 'general',
    emoji: '📝',
    label: isEn ? 'Daily Stories' : 'เรื่องราวทั่วไป',
  };
}

interface DailyDiaryViewProps {
  selectedDate: string;
  entries: BuJoEntry[];
  dayLog: DailyTrackerLog;
  transactions: FinanceTransaction[];
  goals: Goal[];
  customActivities: CustomActivityItem[];
  hideFinancialAmounts: boolean;
  language: AppLanguage;
  accentTheme: AccentTheme;
  onUpdateBuJoEntry: (
    id: string,
    patch: Partial<Pick<BuJoEntry, 'imageWidths'>>
  ) => void;
  onPreviewImage?: (src: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function splitWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const chars = Array.from(para.trim());
    let line = '';
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        if (lines.length >= maxLines) {
          lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, -1)}…`;
          return lines;
        }
        line = chars[i];
      } else {
        line = test;
      }
    }
    if (line) {
      lines.push(line);
      if (lines.length >= maxLines) return lines;
    }
  }
  return lines;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export const DailyDiaryView: React.FC<DailyDiaryViewProps> = ({
  selectedDate,
  entries,
  dayLog,
  transactions,
  goals,
  customActivities,
  hideFinancialAmounts,
  language,
  accentTheme,
  onUpdateBuJoEntry,
  onPreviewImage,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';
  const [showSectionPicker, setShowSectionPicker] = useState(false);
  const [showPaperPicker, setShowPaperPicker] = useState(false);
  const [paperThemeId, setPaperThemeId] = useState<DiaryPaperThemeId>(() => {
    try {
      const saved = window.localStorage.getItem(PAPER_THEME_STORAGE_KEY) as DiaryPaperThemeId | null;
      if (saved && DIARY_PAPER_THEMES.some((t) => t.id === saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'cream_dots';
  });
  const [sortMode, setSortMode] = useState<DiarySortMode>(() => {
    try {
      const saved = window.localStorage.getItem(SORT_MODE_STORAGE_KEY) as DiarySortMode | null;
      if (saved === 'time' || saved === 'story') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'time';
  });
  const [included, setIncluded] = useState<Record<DiarySectionKey, boolean>>({
    weather: true,
    tarot: true,
    mood: true,
    notes: true,
    photos: true,
    finance: true,
    goals: true,
  });
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [exportBusy, setExportBusy] = useState(false);

  const activePaperTheme = useMemo(
    () => DIARY_PAPER_THEMES.find((t) => t.id === paperThemeId) || DIARY_PAPER_THEMES[0],
    [paperThemeId]
  );

  const handleSelectPaperTheme = (id: DiaryPaperThemeId) => {
    setPaperThemeId(id);
    try {
      window.localStorage.setItem(PAPER_THEME_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectSortMode = (mode: DiarySortMode) => {
    setSortMode(mode);
    try {
      window.localStorage.setItem(SORT_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    let active = true;
    fetchLiveWeather()
      .then((snap) => {
        if (active) setWeather(snap);
      })
      .catch(() => {
        // Optional weather snapshot
      });
    return () => {
      active = false;
    };
  }, []);

  const accentMeta = useMemo(
    () => ACCENT_THEMES.find((a) => a.id === accentTheme) || ACCENT_THEMES[0],
    [accentTheme]
  );

  const selectedDateObj = useMemo(() => new Date(`${selectedDate}T00:00:00`), [selectedDate]);
  const fullDateLabel = useMemo(
    () => getThaiFullDate(selectedDateObj, language),
    [selectedDateObj, language]
  );

  const allActivities = useMemo(
    () => getAllActivityItems(customActivities),
    [customActivities]
  );

  const tarotCard = useMemo(() => {
    if (!dayLog.tarotDraw) return null;
    return SATURDAY_SISTER_CARDS[dayLog.tarotDraw.cardId] || null;
  }, [dayLog.tarotDraw]);

  const moodMeta = dayLog.moodScore ? MOOD_META[dayLog.moodScore] : null;
  const loggedActivities = useMemo(
    () =>
      (dayLog.activities || [])
        .map((id) => allActivities.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [dayLog.activities, allActivities]
  );

  const sortedEntriesByTime = useMemo(
    () =>
      [...entries].sort((a, b) =>
        getEntryChronoKey(a).localeCompare(getEntryChronoKey(b))
      ),
    [entries]
  );

  const groupedEntriesByStory = useMemo(() => {
    const map = new Map<
      string,
      { key: string; emoji: string; label: string; items: BuJoEntry[] }
    >();
    sortedEntriesByTime.forEach((entry) => {
      const meta = getStoryGroupMeta(entry, isEn);
      const existing = map.get(meta.key);
      if (existing) {
        existing.items.push(entry);
      } else {
        map.set(meta.key, { ...meta, items: [entry] });
      }
    });
    return Array.from(map.values());
  }, [sortedEntriesByTime, isEn]);

  const dayPhotos = useMemo(() => {
    const list: {
      entryId: string;
      imgIdx: number;
      src: string;
      caption: string;
      size: PhotoSize;
      existingWidths?: Record<number, PhotoSize>;
    }[] = [];
    sortedEntriesByTime.forEach((entry) => {
      (entry.images || []).forEach((src, imgIdx) => {
        list.push({
          entryId: entry.id,
          imgIdx,
          src,
          caption: entry.content,
          size: entry.imageWidths?.[imgIdx] || 'md',
          existingWidths: entry.imageWidths,
        });
      });
    });
    return list;
  }, [sortedEntriesByTime]);

  const dayFinance = useMemo(() => {
    let income = 0;
    let expense = 0;
    let saving = 0;
    transactions.forEach((tx) => {
      if (tx.date !== selectedDate) return;
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
      else if (tx.type === 'saving') saving += tx.amount;
    });
    return { income, expense, saving, hasAny: income > 0 || expense > 0 || saving > 0 };
  }, [transactions, selectedDate]);

  const dayGoalHighlights = useMemo(() => {
    return goals
      .map((g) => ({
        goal: g,
        logged: dayLog.goalProgress?.[g.id] || 0,
      }))
      .filter((item) => item.logged > 0);
  }, [goals, dayLog.goalProgress]);

  const handleResizePhoto = (
    entryId: string,
    imgIdx: number,
    nextSize: PhotoSize,
    existingWidths?: Record<number, PhotoSize>
  ) => {
    onUpdateBuJoEntry(entryId, {
      imageWidths: {
        ...(existingWidths || {}),
        [imgIdx]: nextSize,
      },
    });
  };

  const toggleSection = (key: DiarySectionKey) => {
    setIncluded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sectionToggleOptions: { key: DiarySectionKey; labelTh: string; labelEn: string }[] = [
    { key: 'weather', labelTh: 'สภาพอากาศ', labelEn: 'Weather' },
    { key: 'tarot', labelTh: 'ไพ่ประจำวัน', labelEn: 'Tarot' },
    { key: 'mood', labelTh: 'อารมณ์ & กิจกรรม', labelEn: 'Mood' },
    { key: 'notes', labelTh: 'บันทึก & งาน', labelEn: 'Notes' },
    { key: 'photos', labelTh: 'รูปภาพ', labelEn: 'Photos' },
    { key: 'finance', labelTh: 'สรุปการเงิน', labelEn: 'Finance' },
    { key: 'goals', labelTh: 'เป้าหมายวันนี้', labelEn: 'Goals' },
  ];

  // Render crisp high-resolution PNG diary page on HTML5 Canvas
  const renderDiaryPngBlob = async (): Promise<Blob | null> => {
    const width = 1080;
    const padX = 76;
    const innerW = width - padX * 2;

    // Preload attached images if photos section is enabled
    const loadedPhotos =
      included.photos && dayPhotos.length > 0
        ? await Promise.all(
            dayPhotos.map(async (p) => ({
              ...p,
              img: await loadImageElement(p.src),
            }))
          )
        : [];
    const validPhotos = loadedPhotos.filter((p) => p.img !== null);
    const photoLookup = new Map<string, { img: HTMLImageElement; size: PhotoSize }>();
    validPhotos.forEach((p) => {
      if (p.img) {
        photoLookup.set(`${p.entryId}::${p.imgIdx}`, { img: p.img, size: p.size });
      }
    });

    const computePhotoDrawRect = (
      img: HTMLImageElement | null,
      size: PhotoSize,
      containerW = innerW
    ): { drawW: number; drawH: number } => {
      const maxW =
        size === 'sm'
          ? Math.round(containerW * 0.46)
          : size === 'lg'
          ? containerW - 36
          : Math.round(containerW * 0.72);
      const maxH = size === 'sm' ? 360 : size === 'lg' ? 680 : 520;
      const natW = Math.max(1, img ? img.naturalWidth || img.width : 4);
      const natH = Math.max(1, img ? img.naturalHeight || img.height : 3);
      const scale = Math.min(maxW / natW, maxH / natH);
      return {
        drawW: Math.max(1, Math.round(natW * scale)),
        drawH: Math.max(1, Math.round(natH * scale)),
      };
    };

    const measureEntryBlockHeight = (mContext: CanvasRenderingContext2D, entry: BuJoEntry): number => {
      mContext.font = '400 23px "IBM Plex Sans Thai", sans-serif';
      const timeLabel = sortMode === 'time' ? getEntryTimeLabel(entry) : '';
      const textMaxW = innerW - (timeLabel ? 168 : 96);
      const lines = splitWrappedLines(mContext, entry.content, textMaxW, 4);
      let blockH = Math.max(48, lines.length * 32 + 22);
      if (included.photos && entry.images && entry.images.length > 0) {
        entry.images.forEach((_, imgIdx) => {
          const loaded = photoLookup.get(`${entry.id}::${imgIdx}`);
          if (loaded) {
            const { drawH } = computePhotoDrawRect(loaded.img, loaded.size, innerW - 44);
            blockH += drawH + 26;
          }
        });
      }
      return blockH;
    };

    // Measure required vertical height using a scratch context
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    if (!mCtx) return null;

    let calcY = 230; // Header + date stamp + washi tape
    if (included.weather && weather) calcY += 84;
    if (included.tarot && tarotCard) calcY += 130;
    if (included.mood && (moodMeta || dayLog.moodReason || loggedActivities.length > 0)) {
      calcY += 126;
      if (dayLog.moodReason) {
        mCtx.font = '400 24px "IBM Plex Sans Thai", sans-serif';
        const rLines = splitWrappedLines(mCtx, dayLog.moodReason, innerW - 72, 4);
        calcY += rLines.length * 34 + 16;
      }
      if (loggedActivities.length > 0) calcY += 42;
    }
    if (included.notes && sortedEntriesByTime.length > 0) {
      calcY += 64;
      if (sortMode === 'story') {
        groupedEntriesByStory.forEach((group) => {
          calcY += 44; // Chapter heading
          group.items.slice(0, 12).forEach((entry) => {
            calcY += measureEntryBlockHeight(mCtx, entry) + 12;
          });
          calcY += 10;
        });
      } else {
        sortedEntriesByTime.slice(0, 18).forEach((entry) => {
          calcY += measureEntryBlockHeight(mCtx, entry) + 12;
        });
      }
      calcY += 16;
    } else if (!included.notes && included.photos && validPhotos.length > 0) {
      calcY += 64;
      validPhotos.forEach((p) => {
        const { drawH } = computePhotoDrawRect(p.img, p.size);
        calcY += drawH + 46;
      });
    }
    if (included.finance && dayFinance.hasAny) calcY += 124;
    if (included.goals && dayGoalHighlights.length > 0) {
      calcY += 72 + dayGoalHighlights.slice(0, 5).length * 42;
    }
    calcY += 120; // Footer

    const totalHeight = Math.max(920, Math.min(5400, calcY));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = totalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Themed scrapbook paper background
    ctx.fillStyle = activePaperTheme.outerCanvasBg;
    ctx.fillRect(0, 0, width, totalHeight);

    // Subtle bullet-journal pattern (dots / grid / notebook lines)
    if (activePaperTheme.patternType === 'dots') {
      ctx.fillStyle = activePaperTheme.patternRgba;
      for (let gx = 36; gx < width; gx += 32) {
        for (let gy = 36; gy < totalHeight; gy += 32) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (activePaperTheme.patternType === 'grid') {
      ctx.strokeStyle = activePaperTheme.patternRgba;
      ctx.lineWidth = 1;
      for (let gx = 32; gx < width; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, totalHeight);
        ctx.stroke();
      }
      for (let gy = 32; gy < totalHeight; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = activePaperTheme.patternRgba;
      ctx.lineWidth = 1.25;
      for (let gy = 48; gy < totalHeight; gy += 38) {
        ctx.beginPath();
        ctx.moveTo(24, gy);
        ctx.lineTo(width - 24, gy);
        ctx.stroke();
      }
    }

    // Main paper sheet container
    ctx.save();
    ctx.fillStyle = activePaperTheme.sheetCanvasBg;
    ctx.strokeStyle = activePaperTheme.borderHex;
    ctx.lineWidth = activePaperTheme.dashedFrame ? 3 : 2.5;
    if (activePaperTheme.dashedFrame) {
      ctx.setLineDash([12, 8]);
    }
    drawRoundedRect(ctx, 42, 48, width - 84, totalHeight - 96, 38);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cute decorative pastel washi tape at top center
    ctx.save();
    ctx.translate(width / 2, 52);
    ctx.rotate(-0.025);
    ctx.fillStyle = `${activePaperTheme.washiHex}50`;
    drawRoundedRect(ctx, -110, -18, 220, 36, 8);
    ctx.fill();
    ctx.restore();

    // Diary Header
    let y = 118;
    ctx.fillStyle = accentMeta.hex;
    ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      isEn ? 'MY DAILY DIARY · CATTERY JOURNAL' : 'ไดอารี่ประจำวัน · CATTERY JOURNAL',
      padX,
      y
    );

    y += 44;
    ctx.fillStyle = '#1A2620';
    ctx.font = '700 34px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(fullDateLabel, padX, y);

    // Subtle divider line
    y += 26;
    ctx.strokeStyle = 'rgba(26, 38, 32, 0.09)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    y += 30;

    // 1. Weather strip
    if (included.weather && weather) {
      ctx.fillStyle = '#F3F8FD';
      drawRoundedRect(ctx, padX, y, innerW, 64, 20);
      ctx.fill();
      ctx.fillStyle = '#25537C';
      ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        `🌤️ ${weather.temperatureC}°C · ${weather.conditionTh} (${weather.locationLabel})`,
        padX + 24,
        y + 40
      );
      y += 84;
    }

    // 2. Tarot Card highlight
    if (included.tarot && tarotCard) {
      ctx.fillStyle = '#FBF6FE';
      ctx.strokeStyle = 'rgba(123, 79, 163, 0.25)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, padX, y, innerW, 110, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#6A3E91';
      ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        `✨ ${isEn ? "Today's Tarot:" : 'ไพ่ประจำวันนี้:'} ${tarotCard.n}`,
        padX + 24,
        y + 40
      );
      ctx.fillStyle = '#4B3A5E';
      ctx.font = '400 21px "IBM Plex Sans Thai", sans-serif';
      const tLines = splitWrappedLines(
        ctx,
        isEn ? tarotCard.generalEn : tarotCard.t,
        innerW - 48,
        2
      );
      tLines.forEach((ln, i) => ctx.fillText(ln, padX + 24, y + 72 + i * 28));
      y += 130;
    }

    // 3. Mood & Reflection card
    if (included.mood && (moodMeta || dayLog.moodReason || loggedActivities.length > 0)) {
      ctx.font = '400 24px "IBM Plex Sans Thai", sans-serif';
      const reasonLines = dayLog.moodReason
        ? splitWrappedLines(ctx, dayLog.moodReason, innerW - 56, 4)
        : [];
      const cardH =
        96 +
        (reasonLines.length > 0 ? reasonLines.length * 34 + 14 : 0) +
        (loggedActivities.length > 0 ? 40 : 0);

      ctx.fillStyle = '#FFF9F2';
      ctx.strokeStyle = 'rgba(194, 109, 39, 0.24)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, padX, y, innerW, cardH, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8C4E19';
      ctx.font = '600 24px "IBM Plex Sans Thai", sans-serif';
      const moodTitle = moodMeta
        ? `${moodMeta.emoji} ${isEn ? moodMeta.labelEn : moodMeta.labelTh}`
        : isEn
        ? '💭 Mood Reflection'
        : '💭 ความรู้สึกวันนี้';
      ctx.fillText(moodTitle, padX + 26, y + 44);

      let innerY = y + 78;
      if (reasonLines.length > 0) {
        ctx.fillStyle = '#2B3630';
        ctx.font = '400 23px "IBM Plex Sans Thai", sans-serif';
        reasonLines.forEach((ln) => {
          ctx.fillText(ln, padX + 26, innerY);
          innerY += 34;
        });
        innerY += 6;
      }

      if (loggedActivities.length > 0) {
        ctx.fillStyle = '#5E6B63';
        ctx.font = '500 20px "IBM Plex Sans Thai", sans-serif';
        const actText = loggedActivities
          .slice(0, 6)
          .map((a) => `${a.emoji} ${isEn ? a.labelEn || a.labelTh : a.labelTh}`)
          .join('   ');
        ctx.fillText(actText, padX + 26, innerY + 6);
      }
      y += cardH + 22;
    }

    // 4. Daily Notes & Tasks (Sorted by Time or Grouped by Story, with Inline Attached Photos!)
    const drawEntryCardOnCanvas = (entry: BuJoEntry) => {
      const icon =
        entry.status === 'done'
          ? '☑'
          : entry.type === 'meal'
          ? '🍲'
          : entry.type === 'dream'
          ? '🌙'
          : entry.type === 'idea'
          ? '💡'
          : entry.type === 'priority'
          ? '★'
          : '•';
      const timeLabel = sortMode === 'time' ? getEntryTimeLabel(entry) : '';
      const textStartX = timeLabel ? padX + 132 : padX + 58;
      const textMaxW = innerW - (timeLabel ? 168 : 96);

      ctx.font = '400 23px "IBM Plex Sans Thai", sans-serif';
      const lines = splitWrappedLines(ctx, entry.content, textMaxW, 4);
      const textBlockH = Math.max(48, lines.length * 32 + 22);

      // Compute inline photo heights for this entry
      const entryInlinePhotos: { img: HTMLImageElement; drawW: number; drawH: number }[] = [];
      let inlinePhotosTotalH = 0;
      if (included.photos && entry.images && entry.images.length > 0) {
        entry.images.forEach((_, imgIdx) => {
          const loaded = photoLookup.get(`${entry.id}::${imgIdx}`);
          if (loaded) {
            const rect = computePhotoDrawRect(loaded.img, loaded.size, innerW - 44);
            entryInlinePhotos.push({ img: loaded.img, ...rect });
            inlinePhotosTotalH += rect.drawH + 26;
          }
        });
      }

      const cardH = textBlockH + inlinePhotosTotalH;

      ctx.fillStyle = entry.type === 'dream' ? '#F8F4FD' : '#FAF8F4';
      ctx.strokeStyle =
        entry.type === 'dream' ? 'rgba(123, 79, 163, 0.2)' : 'rgba(26, 38, 32, 0.08)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, padX, y, innerW, cardH, 18);
      ctx.fill();
      ctx.stroke();

      if (timeLabel) {
        ctx.fillStyle = '#5E6B63';
        ctx.font = '600 18px "JetBrains Mono", "IBM Plex Sans Thai", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(timeLabel, padX + 18, y + 32);
      }

      ctx.fillStyle = entry.type === 'dream' ? '#6A3E91' : accentMeta.hex;
      ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(icon, timeLabel ? padX + 94 : padX + 20, y + 32);

      ctx.fillStyle = entry.status === 'done' ? '#6D7A72' : '#1A2620';
      ctx.font = '400 23px "IBM Plex Sans Thai", sans-serif';
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, textStartX, y + 32 + idx * 32);
      });

      // Draw each photo attached to this note directly inside/below its text
      let photoY = y + textBlockH + 6;
      for (const p of entryInlinePhotos) {
        const drawX = padX + Math.round((innerW - p.drawW) / 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = 'rgba(26, 38, 32, 0.1)';
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, drawX - 6, photoY - 6, p.drawW + 12, p.drawH + 12, 16);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        drawRoundedRect(ctx, drawX, photoY, p.drawW, p.drawH, 12);
        ctx.clip();
        ctx.drawImage(p.img, drawX, photoY, p.drawW, p.drawH);
        ctx.restore();

        photoY += p.drawH + 26;
      }

      y += cardH + 12;
    };

    if (included.notes && sortedEntriesByTime.length > 0) {
      ctx.fillStyle = '#1A2620';
      ctx.font = '700 24px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        sortMode === 'story'
          ? isEn
            ? '📖 Daily Stories (By Topic)'
            : '📖 เรื่องราววันนี้ (เรียงตามเรื่องราว)'
          : isEn
          ? '🕒 Daily Timeline'
          : '🕒 ไทม์ไลน์บันทึกวันนี้ (เรียงตามเวลา)',
        padX,
        y + 26
      );
      y += 48;

      if (sortMode === 'story') {
        groupedEntriesByStory.forEach((group) => {
          ctx.fillStyle = accentMeta.hex;
          ctx.font = '700 21px "IBM Plex Sans Thai", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`${group.emoji} ${group.label}`, padX + 4, y + 24);
          y += 38;
          group.items.slice(0, 12).forEach(drawEntryCardOnCanvas);
          y += 10;
        });
      } else {
        sortedEntriesByTime.slice(0, 18).forEach(drawEntryCardOnCanvas);
      }
      y += 12;
    } else if (!included.notes && included.photos && validPhotos.length > 0) {
      // Fallback standalone photo scrapbook when user toggles Notes OFF but keeps Photos ON
      ctx.fillStyle = '#1A2620';
      ctx.font = '700 24px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(isEn ? '📸 Photo Memories' : '📸 ภาพความทรงจำวันนี้', padX, y + 24);
      y += 46;

      for (const p of validPhotos) {
        if (!p.img) continue;
        const { drawW: targetW, drawH: targetH } = computePhotoDrawRect(p.img, p.size);
        const drawX = padX + Math.round((innerW - targetW) / 2);

        ctx.fillStyle = '#FAF8F4';
        ctx.strokeStyle = 'rgba(26, 38, 32, 0.12)';
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, drawX - 10, y - 10, targetW + 20, targetH + 20, 22);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        drawRoundedRect(ctx, drawX, y, targetW, targetH, 16);
        ctx.clip();
        ctx.drawImage(p.img, drawX, y, targetW, targetH);
        ctx.restore();

        y += targetH + 34;
      }
    }

    // 6. Finance Summary
    if (included.finance && dayFinance.hasAny) {
      ctx.fillStyle = '#F4FAF6';
      ctx.strokeStyle = 'rgba(47, 107, 79, 0.22)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, padX, y, innerW, 96, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#23563E';
      ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(isEn ? '💰 Finance Snapshot' : '💰 สรุปการเงินวันนี้', padX + 24, y + 36);

      const fmt = (n: number) => (hideFinancialAmounts ? '••••' : `฿${n.toLocaleString(numLocale)}`);
      ctx.fillStyle = '#1A2620';
      ctx.font = '500 22px "JetBrains Mono", "IBM Plex Sans Thai", monospace';
      ctx.fillText(
        isEn
          ? `Income +${fmt(dayFinance.income)}   ·   Expense -${fmt(dayFinance.expense)}   ·   Saved ${fmt(dayFinance.saving)}`
          : `รายรับ +${fmt(dayFinance.income)}   ·   รายจ่าย -${fmt(dayFinance.expense)}   ·   ออม ${fmt(dayFinance.saving)}`,
        padX + 24,
        y + 72
      );
      y += 116;
    }

    // 7. Goals Progress
    if (included.goals && dayGoalHighlights.length > 0) {
      const boxH = 54 + dayGoalHighlights.slice(0, 5).length * 38;
      ctx.fillStyle = '#FFFDF5';
      ctx.strokeStyle = 'rgba(209, 154, 21, 0.28)';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, padX, y, innerW, boxH, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8C5E0B';
      ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(isEn ? '🎯 Goals Progressed Today' : '🎯 ก้าวเล็กๆ ของเป้าหมายวันนี้', padX + 24, y + 36);

      ctx.fillStyle = '#2B3630';
      ctx.font = '400 21px "IBM Plex Sans Thai", sans-serif';
      dayGoalHighlights.slice(0, 5).forEach((item, idx) => {
        ctx.fillText(
          `• ${item.goal.title} (+${item.logged.toLocaleString(numLocale)} ${item.goal.unit})`,
          padX + 24,
          y + 74 + idx * 36
        );
      });
      y += boxH + 22;
    }

    // Footer signature
    ctx.fillStyle = '#6D7A72';
    ctx.font = '400 20px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `🐾 Cattery Journal - Daily Trackers · ${selectedDate}`,
      width / 2,
      totalHeight - 72
    );

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    );
  };

  const handleDownloadDiaryImage = async () => {
    setExportBusy(true);
    try {
      const blob = await renderDiaryPngBlob();
      if (!blob) {
        onActionToast?.(
          isEn ? 'Could not generate diary image' : 'ไม่สามารถสร้างภาพไดอารี่ได้ในขณะนี้'
        );
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cattery-diary-${selectedDate}.png`;
      a.click();
      URL.revokeObjectURL(url);
      onActionToast?.(
        isEn ? 'Diary image saved!' : 'บันทึกรูปภาพไดอารี่เรียบร้อยแล้ว!',
        `cattery-diary-${selectedDate}.png`
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handleShareDiaryImage = async () => {
    setExportBusy(true);
    try {
      const blob = await renderDiaryPngBlob();
      if (!blob) return;
      const file = new File([blob], `cattery-diary-${selectedDate}.png`, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: isEn ? `Daily Diary · ${selectedDate}` : `ไดอารี่ประจำวัน · ${selectedDate}`,
          text: isEn
            ? `My daily diary page from Cattery Journal (${selectedDate})`
            : `หน้าไดอารี่ประจำวันจาก Cattery Journal (${selectedDate})`,
          files: [file],
        });
        onActionToast?.(isEn ? 'Diary shared!' : 'แชร์ภาพไดอารี่เรียบร้อยแล้ว');
        return;
      }
      // Graceful fallback to PNG download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cattery-diary-${selectedDate}.png`;
      a.click();
      URL.revokeObjectURL(url);
      onActionToast?.(
        isEn ? 'Saved PNG (ready to share!)' : 'บันทึกเป็นไฟล์ PNG แล้ว (พร้อมส่งแชร์ต่อได้ทันที)',
        `cattery-diary-${selectedDate}.png`
      );
    } catch {
      // User cancelled share sheet
    } finally {
      setExportBusy(false);
    }
  };

  const fmtMoney = (n: number) =>
    hideFinancialAmounts ? '••••' : `฿${n.toLocaleString(numLocale)}`;

  return (
    <div className="space-y-4">
      {/* Top Action & Section Picker Toolbar */}
      <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <BookHeart className="w-4 h-4 text-[#C4557A] dark:text-[#F095B4]" />
          <span className="text-xs sm:text-sm font-semibold">
            {isEn ? 'Cute Daily Diary View' : 'มุมมองไดอารี่ประจำวัน'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowPaperPicker((v) => !v);
              setShowSectionPicker(false);
            }}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showPaperPicker
                ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                : 'border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{isEn ? 'Paper Theme' : 'เลือกธีมกระดาษ'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowSectionPicker((v) => !v);
              setShowPaperPicker(false);
            }}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              showSectionPicker
                ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                : 'border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isEn ? 'Sections' : 'เลือกข้อมูล'}</span>
          </button>

          <button
            type="button"
            disabled={exportBusy}
            onClick={handleDownloadDiaryImage}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isEn ? 'Save PNG' : 'บันทึกรูปภาพ'}</span>
          </button>

          <button
            type="button"
            disabled={exportBusy}
            onClick={handleShareDiaryImage}
            className="min-h-[38px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-semibold hover:border-[#2F6B4F] inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Share2 className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
            <span>{isEn ? 'Share' : 'แชร์ภาพ'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Paper Theme Picker */}
      {showPaperPicker && (
        <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'Choose paper color & border style (applies to exported PNG too):'
              : 'เลือกสีพื้นหลังกระดาษและสไตล์กรอบ (ใช้กับรูปภาพที่บันทึกและแชร์ด้วย):'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {DIARY_PAPER_THEMES.map((theme) => {
              const active = theme.id === paperThemeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelectPaperTheme(theme.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                    active
                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] ring-1 ring-[#2F6B4F]/30'
                      : 'border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/50'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md shrink-0 border ${
                      theme.dashedFrame ? 'border-dashed' : ''
                    }`}
                    style={{
                      backgroundColor: theme.swatchHex,
                      borderColor: theme.borderHex,
                    }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{isEn ? theme.labelEn : theme.labelTh}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Section Selector + Content Sort Mode */}
      {showSectionPicker && (
        <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 space-y-3">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Select which daily details to include in your diary & exported image:'
                : 'ติ๊กเลือกข้อมูลที่อยากให้แสดงในหน้าไดอารี่และตอนบันทึกรูปภาพ:'}
            </div>
            <div className="flex flex-wrap gap-2">
              {sectionToggleOptions.map((opt) => {
                const active = included[opt.key];
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleSection(opt.key)}
                    className={`min-h-[34px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#2F6B4F] bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                        : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D] opacity-65'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {isEn ? opt.labelEn : opt.labelTh}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sort Mode Selector: Chronological (By Time) vs Grouped by Story/Topic */}
          <div className="pt-2.5 border-t border-black/6 dark:border-white/8 space-y-1.5">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Content Layout & Sorting (applies to Diary & PNG export):'
                : 'รูปแบบการจัดเรียงเนื้อหาในไดอารี่ (มีผลทั้งหน้าไดอารี่และรูปที่บันทึก):'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectSortMode('time')}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  sortMode === 'time'
                    ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                    : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/50'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'By Time (Timeline)' : 'เรียงตามเวลา'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectSortMode('story')}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  sortMode === 'story'
                    ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                    : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/50'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'By Story / Topic' : 'เรียงตามเรื่องราว'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Illustrated Scrapbook Paper Canvas */}
      <article
        className={`relative mx-auto max-w-2xl rounded-[32px] shadow-sm p-5 sm:p-8 space-y-6 overflow-hidden transition-colors ${activePaperTheme.cardBgClass} ${activePaperTheme.cardBorderClass}`}
        style={
          activePaperTheme.patternType === 'grid'
            ? {
                backgroundImage:
                  'linear-gradient(to right, rgba(47,107,79,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(47,107,79,0.06) 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }
            : activePaperTheme.patternType === 'lines'
            ? {
                backgroundImage: `linear-gradient(to bottom, transparent 27px, ${activePaperTheme.patternRgba} 28px)`,
                backgroundSize: '100% 28px',
              }
            : undefined
        }
      >
        {/* Cute Decorative Washi Tape Strip */}
        <div
          className="mx-auto -mt-2 w-32 h-5 rounded-md opacity-55 -rotate-1"
          style={{ backgroundColor: activePaperTheme.washiHex }}
          aria-hidden="true"
        />

        {/* Stationery Date Header */}
        <header className="text-center space-y-1 pb-4 border-b border-dashed border-black/12 dark:border-white/12">
          <div
            className="text-[11px] font-semibold tracking-widest uppercase"
            style={{ color: accentMeta.hex }}
          >
            {isEn ? 'Daily Diary Page' : 'หน้าไดอารี่ประจำวัน'}
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold">{fullDateLabel}</h2>
        </header>

        {/* Weather & Tarot Highlights Row */}
        {((included.weather && weather) || (included.tarot && tarotCard)) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {included.weather && weather && (
              <div className="rounded-2xl bg-[#F3F8FD] dark:bg-[#16212C] border border-[#CBE0F5]/80 dark:border-sky-400/20 p-3.5 flex items-center gap-3">
                <CloudSun className="w-6 h-6 text-sky-600 dark:text-sky-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-sky-900 dark:text-sky-200 font-mono-num">
                    {weather.temperatureC}°C · {weather.conditionTh}
                  </div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                    {weather.locationLabel}
                  </div>
                </div>
              </div>
            )}

            {included.tarot && tarotCard && (
              <div className="rounded-2xl bg-[#FBF6FE] dark:bg-[#201829] border border-[#DEC9F2]/80 dark:border-purple-400/20 p-3.5 flex items-start gap-2.5">
                <Sparkles className="w-5 h-5 text-[#7B4FA3] dark:text-[#CFA8F5] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#5E3682] dark:text-[#DEC2FA]">
                    {tarotCard.n}
                  </div>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug line-clamp-2 mt-0.5">
                    {isEn ? tarotCard.generalEn : tarotCard.t}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mood & Reflection Card */}
        {included.mood && (moodMeta || dayLog.moodReason || loggedActivities.length > 0) && (
          <section className="rounded-2xl bg-[#FFF9F2] dark:bg-[#211B15] border border-[#EDD3B6]/80 dark:border-amber-500/25 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#8C4E19] dark:text-[#F0BF86]">
                <Smile className="w-4 h-4 shrink-0" />
                <span>
                  {moodMeta
                    ? `${moodMeta.emoji} ${isEn ? moodMeta.labelEn : moodMeta.labelTh}`
                    : isEn
                    ? 'Mood & Reflection'
                    : 'อารมณ์และความรู้สึก'}
                </span>
              </div>
            </div>

            {dayLog.moodReason && (
              <p className="text-sm leading-relaxed text-[#2C3731] dark:text-[#E2EAE5] whitespace-pre-wrap">
                “{dayLog.moodReason}”
              </p>
            )}

            {loggedActivities.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-[#5E6B63] dark:text-[#B4C2B9]">
                {loggedActivities.map((act) => (
                  <span key={act.id} className="inline-flex items-center gap-1">
                    <span>{act.emoji}</span>
                    <span>{isEn ? act.labelEn || act.labelTh : act.labelTh}</span>
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Daily Notes & Tasks Story (with Inline Attached Photos & Time/Story Layout) */}
        {included.notes && (() => {
          const renderDiaryEntryCard = (entry: BuJoEntry, showTimelineTime: boolean) => {
            const icon =
              entry.status === 'done'
                ? '☑'
                : entry.type === 'meal'
                ? '🍲'
                : entry.type === 'dream'
                ? '🌙'
                : entry.type === 'idea'
                ? '💡'
                : entry.type === 'priority'
                ? '★'
                : '•';
            const timeStr = getEntryTimeLabel(entry);
            const entryImages = included.photos ? entry.images || [] : [];

            return (
              <div
                key={entry.id}
                className={`rounded-2xl border px-3.5 py-3 space-y-2.5 ${
                  entry.type === 'dream'
                    ? 'bg-[#F8F4FD]/90 dark:bg-[#201829]/80 border-[#DEC9F2]/75 dark:border-purple-400/20'
                    : 'bg-white/88 dark:bg-white/[0.04] border-black/6 dark:border-white/8'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="text-sm shrink-0 mt-0.5 font-semibold"
                    style={{ color: entry.type === 'dream' ? '#7B4FA3' : accentMeta.hex }}
                  >
                    {icon}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {showTimelineTime && timeStr && (
                        <span className="text-[11px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[#5E6B63] dark:text-[#C5D1CA]">
                          {timeStr}
                        </span>
                      )}
                      {entry.type === 'dream' && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#7B4FA3]/12 text-[#6A3E91] dark:text-[#DEC2FA]">
                          #ความฝัน
                        </span>
                      )}
                      {showTimelineTime && entry.topic && entry.type !== 'dream' && (
                        <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                          · {entry.topic}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm leading-relaxed break-words whitespace-pre-wrap ${
                        entry.status === 'done'
                          ? 'line-through text-[#6D7A72] dark:text-[#8E9B93]'
                          : ''
                      }`}
                    >
                      {entry.content}
                    </p>
                  </div>
                </div>

                {/* Inline Attached Photos directly inside this note */}
                {entryImages.length > 0 && (
                  <div className="space-y-2.5 pt-1">
                    {entryImages.map((src, imgIdx) => {
                      const size: PhotoSize = entry.imageWidths?.[imgIdx] || 'md';
                      const widthClass =
                        size === 'sm'
                          ? 'w-1/2 sm:w-2/5 mx-auto'
                          : size === 'lg'
                          ? 'w-full'
                          : 'w-4/5 sm:w-3/4 mx-auto';
                      return (
                        <figure
                          key={`${entry.id}-img-${imgIdx}`}
                          className={`${widthClass} transition-all duration-200 rounded-2xl bg-[#FAF8F4] dark:bg-[#151E19] border border-black/8 dark:border-white/10 p-2 shadow-xs space-y-1.5`}
                        >
                          <div className="relative group overflow-hidden rounded-xl bg-white dark:bg-[#111915]">
                            <img
                              src={src}
                              alt={entry.content || 'Diary photo'}
                              onClick={() => onPreviewImage?.(src)}
                              className="w-auto max-w-full h-auto max-h-[420px] mx-auto object-contain rounded-xl cursor-pointer"
                            />
                            {onPreviewImage && (
                              <button
                                type="button"
                                onClick={() => onPreviewImage(src)}
                                aria-label={isEn ? 'View full image' : 'ดูภาพขนาดเต็ม'}
                                className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-85 hover:opacity-100"
                              >
                                <Maximize2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-end px-0.5">
                            <div className="inline-flex items-center gap-1 bg-white dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-lg p-0.5">
                              {(
                                [
                                  { id: 'sm' as PhotoSize, label: isEn ? 'S' : 'เล็ก' },
                                  { id: 'md' as PhotoSize, label: isEn ? 'M' : 'กลาง' },
                                  { id: 'lg' as PhotoSize, label: isEn ? 'L' : 'ใหญ่' },
                                ] as const
                              ).map((sz) => (
                                <button
                                  key={sz.id}
                                  type="button"
                                  onClick={() =>
                                    handleResizePhoto(entry.id, imgIdx, sz.id, entry.imageWidths)
                                  }
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                                    size === sz.id
                                      ? 'bg-[#2F6B4F] text-white'
                                      : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                                  }`}
                                >
                                  {sz.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </figure>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          };

          return (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6B63] dark:text-[#98A69D]">
                  {sortMode === 'story'
                    ? isEn
                      ? 'Journal Stories (By Topic)'
                      : 'เรื่องราวและบันทึกวันนี้ (เรียงตามเรื่องราว)'
                    : isEn
                    ? 'Journal Timeline (By Time)'
                    : 'เรื่องราวและบันทึกวันนี้ (เรียงตามเวลา)'}
                </h3>
                <div className="inline-flex items-center p-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/8 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => handleSelectSortMode('time')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                      sortMode === 'time'
                        ? 'bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D] shadow-xs'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>{isEn ? 'Time' : 'ตามเวลา'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSortMode('story')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                      sortMode === 'story'
                        ? 'bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D] shadow-xs'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <Layers className="w-3 h-3" />
                    <span>{isEn ? 'Story' : 'ตามเรื่องราว'}</span>
                  </button>
                </div>
              </div>

              {sortedEntriesByTime.length === 0 ? (
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] italic py-2">
                  {isEn
                    ? 'No journal entries written for this date yet.'
                    : 'ยังไม่มีข้อความบันทึกในวันนี้ สลับไปโหมดรายการเพื่อจดเพิ่มเติมได้นะ'}
                </p>
              ) : sortMode === 'story' ? (
                <div className="space-y-4">
                  {groupedEntriesByStory.map((group) => (
                    <div key={group.key} className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] px-1">
                        <span aria-hidden="true">{group.emoji}</span>
                        <span>{group.label}</span>
                        <span className="text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                          ({group.items.length})
                        </span>
                      </div>
                      <div className="space-y-2">
                        {group.items.map((entry) => renderDiaryEntryCard(entry, false))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="relative pl-4 border-l-2 border-dashed border-black/12 dark:border-white/15 space-y-2.5">
                  {sortedEntriesByTime.map((entry) => (
                    <div key={entry.id} className="relative">
                      <span
                        className="absolute -left-[22px] top-4 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#151D19]"
                        style={{ backgroundColor: accentMeta.hex }}
                        aria-hidden="true"
                      />
                      {renderDiaryEntryCard(entry, true)}
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })()}

        {/* Fallback Photo Album ONLY when user turns off Notes section while keeping Photos ON */}
        {!included.notes && included.photos && dayPhotos.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{isEn ? 'Photo Scrapbook (Resizable)' : 'อัลบั้มภาพวันนี้ (ปรับขนาดได้)'}</span>
              </h3>
            </div>

            <div className="space-y-4">
              {dayPhotos.map((photo) => {
                const widthClass =
                  photo.size === 'sm'
                    ? 'w-1/2 sm:w-2/5 mx-auto'
                    : photo.size === 'lg'
                    ? 'w-full'
                    : 'w-4/5 sm:w-3/4 mx-auto';

                return (
                  <figure
                    key={`${photo.entryId}-${photo.imgIdx}`}
                    className={`${widthClass} transition-all duration-200 rounded-2xl bg-white dark:bg-[#1B2520] border border-black/10 dark:border-white/12 p-2.5 shadow-sm space-y-2`}
                  >
                    <div className="relative group overflow-hidden rounded-xl bg-[#FAF8F4] dark:bg-[#111915]">
                      <img
                        src={photo.src}
                        alt={photo.caption || 'Diary photo'}
                        onClick={() => onPreviewImage?.(photo.src)}
                        className="w-auto max-w-full h-auto max-h-[420px] mx-auto object-contain rounded-xl cursor-pointer"
                      />
                      {onPreviewImage && (
                        <button
                          type="button"
                          onClick={() => onPreviewImage(photo.src)}
                          aria-label={isEn ? 'View full image' : 'ดูภาพขนาดเต็ม'}
                          className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-85 hover:opacity-100"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <figcaption className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate max-w-[65%]">
                        {photo.caption}
                      </figcaption>
                      <div className="inline-flex items-center gap-1 bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-lg p-0.5">
                        {(
                          [
                            { id: 'sm' as PhotoSize, label: isEn ? 'S' : 'เล็ก' },
                            { id: 'md' as PhotoSize, label: isEn ? 'M' : 'กลาง' },
                            { id: 'lg' as PhotoSize, label: isEn ? 'L' : 'ใหญ่' },
                          ] as const
                        ).map((sz) => (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() =>
                              handleResizePhoto(
                                photo.entryId,
                                photo.imgIdx,
                                sz.id,
                                photo.existingWidths
                              )
                            }
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                              photo.size === sz.id
                                ? 'bg-[#2F6B4F] text-white'
                                : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                            }`}
                          >
                            {sz.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </figure>
                );
              })}
            </div>
          </section>
        )}

        {/* Finance & Goals Summary Strip */}
        {((included.finance && dayFinance.hasAny) ||
          (included.goals && dayGoalHighlights.length > 0)) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-dashed border-black/10 dark:border-white/10">
            {included.finance && dayFinance.hasAny && (
              <div className="rounded-2xl bg-[#F4FAF6] dark:bg-[#13211B] border border-[#B9DEC9]/75 dark:border-[#2F6B4F]/35 p-3.5 space-y-1.5">
                <div className="text-xs font-semibold text-[#23563E] dark:text-[#7AC49D] flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Finance Snapshot' : 'สรุปการเงินวันนี้'}</span>
                </div>
                <div className="text-xs font-mono-num space-y-0.5">
                  {dayFinance.income > 0 && (
                    <div className="text-[#2F6B4F] dark:text-[#7AC49D]">
                      {isEn ? 'Income:' : 'รายรับ:'} +{fmtMoney(dayFinance.income)}
                    </div>
                  )}
                  {dayFinance.expense > 0 && (
                    <div className="text-[#8B3A71] dark:text-[#E7A3D3]">
                      {isEn ? 'Expense:' : 'รายจ่าย:'} -{fmtMoney(dayFinance.expense)}
                    </div>
                  )}
                  {dayFinance.saving > 0 && (
                    <div className="text-[#8C5E0B] dark:text-[#EDCA72]">
                      {isEn ? 'Saved:' : 'เงินออม:'} {fmtMoney(dayFinance.saving)}
                    </div>
                  )}
                </div>
              </div>
            )}

            {included.goals && dayGoalHighlights.length > 0 && (
              <div className="rounded-2xl bg-[#FFFDF5] dark:bg-[#221D12] border border-[#EAD89D]/75 dark:border-amber-500/25 p-3.5 space-y-1.5">
                <div className="text-xs font-semibold text-[#8C5E0B] dark:text-[#EDCA72] flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Goals Today' : 'เป้าหมายที่เดินหน้าวันนี้'}</span>
                </div>
                <ul className="space-y-0.5 text-xs">
                  {dayGoalHighlights.slice(0, 4).map(({ goal, logged }) => (
                    <li key={goal.id} className="truncate">
                      • {goal.title}{' '}
                      <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                        (+{logged.toLocaleString(numLocale)} {goal.unit})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <footer className="text-center text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-2">
          🐾 Cattery Journal - Daily Trackers
        </footer>
      </article>
    </div>
  );
};
