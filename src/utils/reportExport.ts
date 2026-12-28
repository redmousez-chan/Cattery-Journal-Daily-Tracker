import type { AppState } from '../types/journal';
import {
  formatMoodDisplay,
  getFinanceCategoryLabel,
  getFolderLabel,
  getGoalProgressPercent,
} from '../data/dimensions';
import { formatSleepDuration, resolveSleepMinutes } from '../services/weatherAndHealth';

export interface ReportExportOptions {
  dateKey: string;
  isEn: boolean;
  hideFinancialAmounts: boolean;
}

export function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx < 0) {
        reject(new Error('Failed to encode file data to base64'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read file blob'));
    reader.readAsDataURL(blob);
  });
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amount: number, hideFinancialAmounts: boolean, isEn: boolean): string {
  if (hideFinancialAmounts) return '••••';
  const formatted = Number(amount || 0).toLocaleString(isEn ? 'en-US' : 'th-TH', {
    maximumFractionDigits: 2,
  });
  return isEn ? `฿${formatted}` : `${formatted} บาท`;
}

function computeReportSummary(state: AppState) {
  const moodSleepLogs = Object.values(state.dailyLogs)
    .map((log) => ({
      log,
      sleepMins: resolveSleepMinutes(log),
    }))
    .filter(({ log, sleepMins }) => Boolean(log.moodScore) || sleepMins !== null)
    .sort((a, b) => b.log.date.localeCompare(a.log.date));

  let totalIncome = 0;
  let totalExpense = 0;
  let totalSavings = 0;
  state.transactions.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') totalIncome += amt;
    else if (tx.type === 'expense') totalExpense += amt;
    else if (tx.type === 'saving') totalSavings += amt;
  });

  const sortedEntries = [...state.bujoEntries].sort((a, b) => b.date.localeCompare(a.date));
  const sortedTransactions = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));

  return {
    moodSleepLogs,
    totalIncome,
    totalExpense,
    totalSavings,
    sortedEntries,
    sortedTransactions,
  };
}

/**
 * Character- & word-aware line wrapper for Canvas so both Thai (unspaced)
 * and English text wrap cleanly inside A4 report margins.
 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  const cleaned = String(text ?? '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const tokens = para.split(/(\s+)/);
    let current = '';

    const pushLine = (line: string) => {
      lines.push(line.trimEnd());
    };

    for (const token of tokens) {
      if (!token) continue;
      const test = current + token;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
        continue;
      }

      if (current.trim()) {
        pushLine(current);
        current = '';
      }

      const trimmedToken = token.trimStart();
      if (!trimmedToken) continue;

      if (ctx.measureText(trimmedToken).width <= maxWidth) {
        current = trimmedToken;
      } else {
        // Thai or very long unbroken token: wrap by grapheme/character safely
        const chars = Array.from(trimmedToken);
        let chunk = '';
        for (const ch of chars) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) pushLine(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      }
    }

    if (current.trim()) {
      pushLine(current);
    }
  }

  if (maxLines && lines.length > maxLines) {
    const truncated = lines.slice(0, maxLines);
    const last = truncated[maxLines - 1] || '';
    truncated[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
    return truncated;
  }

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Generates a real, Thai-legible A4 multi-page PDF Blob using HTML5 Canvas
 * (rendered with loaded Sarabun font) + jsPDF. Works on Capacitor Android/iOS
 * as well as Desktop/Mobile web browsers without relying on window.print().
 */
export async function buildJournalPdfReportBlob(
  state: AppState,
  options: ReportExportOptions
): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Document environment is unavailable for PDF generation');
  }

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if fonts.ready rejects
    }
  }

  const { jsPDF } = await import('jspdf');

  const { dateKey, isEn, hideFinancialAmounts } = options;
  const {
    moodSleepLogs,
    totalIncome,
    totalExpense,
    totalSavings,
    sortedEntries,
    sortedTransactions,
  } = computeReportSummary(state);

  const PAGE_W = 1240; // ~150 DPI A4 portrait width
  const PAGE_H = 1754; // ~150 DPI A4 portrait height
  const PAD_X = 76;
  const CONTENT_W = PAGE_W - PAD_X * 2;
  const BOTTOM_LIMIT = PAGE_H - 96;
  const FONT_FAMILY = "'Sarabun', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

  const pages: HTMLCanvasElement[] = [];

  const createPage = (): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; y: number } => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context for PDF report');
    }

    // Warm journal paper background
    ctx.fillStyle = '#FAF8F4';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Subtle top accent bar
    ctx.fillStyle = '#2F6B4F';
    ctx.fillRect(0, 0, PAGE_W, 12);

    pages.push(canvas);
    return { canvas, ctx, y: 68 };
  };

  let page = createPage();

  const ensureSpace = (neededHeight: number) => {
    if (page.y + neededHeight > BOTTOM_LIMIT) {
      page = createPage();
    }
  };

  // --- Cover / Top Header Banner on Page 1 ---
  drawRoundedRect(page.ctx, PAD_X, page.y, CONTENT_W, 176, 26);
  page.ctx.fillStyle = '#2F6B4F';
  page.ctx.fill();

  page.ctx.fillStyle = '#FFFFFF';
  page.ctx.font = `700 40px ${FONT_FAMILY}`;
  page.ctx.fillText(
    isEn ? 'Cattery Journal — Personal Report' : 'Cattery Journal — รายงานสรุปข้อมูลส่วนตัว',
    PAD_X + 36,
    page.y + 64
  );

  page.ctx.fillStyle = 'rgba(255,255,255,0.88)';
  page.ctx.font = `400 22px ${FONT_FAMILY}`;
  page.ctx.fillText(
    isEn ? `Exported on ${dateKey}` : `วันที่ส่งออกรายงาน: ${dateKey}`,
    PAD_X + 36,
    page.y + 104
  );

  // Quick summary pill strip inside header
  const statsText = isEn
    ? `Goals: ${state.goals.length}   •   Cats: ${state.cats.length}   •   Notes: ${state.bujoEntries.length}   •   Mood/Sleep Logs: ${moodSleepLogs.length}`
    : `เป้าหมาย: ${state.goals.length}   •   น้องแมว: ${state.cats.length}   •   บันทึก/โน้ต: ${state.bujoEntries.length}   •   บันทึกอารมณ์/การนอน: ${moodSleepLogs.length}`;
  page.ctx.fillStyle = '#E6F4EC';
  page.ctx.font = `600 21px ${FONT_FAMILY}`;
  page.ctx.fillText(statsText, PAD_X + 36, page.y + 144);

  page.y += 212;

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(88);
    page.ctx.fillStyle = '#2F6B4F';
    drawRoundedRect(page.ctx, PAD_X, page.y + 4, 8, 30, 4);
    page.ctx.fill();

    page.ctx.fillStyle = '#1A2620';
    page.ctx.font = `700 28px ${FONT_FAMILY}`;
    page.ctx.fillText(title, PAD_X + 22, page.y + 29);

    if (subtitle) {
      page.ctx.fillStyle = '#5E6B63';
      page.ctx.font = `400 19px ${FONT_FAMILY}`;
      page.ctx.fillText(subtitle, PAD_X + 22, page.y + 58);
      page.y += 74;
    } else {
      page.y += 50;
    }
  };

  const drawEmptyNote = (text: string) => {
    ensureSpace(56);
    drawRoundedRect(page.ctx, PAD_X, page.y, CONTENT_W, 48, 14);
    page.ctx.fillStyle = '#FFFFFF';
    page.ctx.fill();
    page.ctx.strokeStyle = 'rgba(26,38,32,0.08)';
    page.ctx.lineWidth = 1.5;
    page.ctx.stroke();

    page.ctx.fillStyle = '#5E6B63';
    page.ctx.font = `400 20px ${FONT_FAMILY}`;
    page.ctx.fillText(text, PAD_X + 20, page.y + 31);
    page.y += 66;
  };

  // --- SECTION 1: GOALS ---
  drawSectionHeading(
    isEn ? `1. Goals (${state.goals.length})` : `1. เป้าหมายของคุณ (${state.goals.length} รายการ)`
  );
  if (state.goals.length === 0) {
    drawEmptyNote(isEn ? 'No goals recorded yet.' : 'ยังไม่มีรายการเป้าหมาย');
  } else {
    for (const g of state.goals) {
      const pct = Math.max(0, Math.min(100, getGoalProgressPercent(g)));
      page.ctx.font = `600 22px ${FONT_FAMILY}`;
      const titleLines = wrapCanvasText(page.ctx, g.title || '-', CONTENT_W - 220, 2);
      const cardH = 68 + titleLines.length * 30;
      ensureSpace(cardH + 14);

      drawRoundedRect(page.ctx, PAD_X, page.y, CONTENT_W, cardH, 16);
      page.ctx.fillStyle = '#FFFFFF';
      page.ctx.fill();
      page.ctx.strokeStyle = 'rgba(26,38,32,0.08)';
      page.ctx.lineWidth = 1.5;
      page.ctx.stroke();

      // Title
      page.ctx.fillStyle = '#1A2620';
      page.ctx.font = `600 22px ${FONT_FAMILY}`;
      titleLines.forEach((line, idx) => {
        page.ctx.fillText(line, PAD_X + 22, page.y + 34 + idx * 30);
      });

      // Right-aligned % badge
      const pctLabel = `${pct}%`;
      page.ctx.fillStyle = '#2F6B4F';
      page.ctx.font = `700 24px ${FONT_FAMILY}`;
      const pctW = page.ctx.measureText(pctLabel).width;
      page.ctx.fillText(pctLabel, PAD_X + CONTENT_W - 22 - pctW, page.y + 36);

      // Meta line
      const metaY = page.y + 34 + titleLines.length * 30 + 2;
      page.ctx.fillStyle = '#5E6B63';
      page.ctx.font = `400 18px ${FONT_FAMILY}`;
      const meta = `${g.dimension} · ${g.currentProgress}/${g.totalTarget} ${g.unit}${
        g.targetDate ? ` · ${isEn ? 'Target' : 'เป้าหมาย'}: ${g.targetDate}` : ''
      }`;
      const metaLines = wrapCanvasText(page.ctx, meta, CONTENT_W - 44, 1);
      if (metaLines[0]) {
        page.ctx.fillText(metaLines[0], PAD_X + 22, metaY);
      }

      // Progress bar
      const barY = cardH - 18 + page.y;
      drawRoundedRect(page.ctx, PAD_X + 22, barY, CONTENT_W - 44, 8, 4);
      page.ctx.fillStyle = '#E8EFEA';
      page.ctx.fill();
      if (pct > 0) {
        const fillW = Math.max(8, ((CONTENT_W - 44) * pct) / 100);
        drawRoundedRect(page.ctx, PAD_X + 22, barY, fillW, 8, 4);
        page.ctx.fillStyle = '#2F6B4F';
        page.ctx.fill();
      }

      page.y += cardH + 14;
    }
  }

  page.y += 14;

  // --- SECTION 2: COMPANION CATS ---
  drawSectionHeading(
    isEn ? `2. Companion Cats (${state.cats.length})` : `2. น้องแมวในบ้าน (${state.cats.length} ตัว)`
  );
  if (state.cats.length === 0) {
    drawEmptyNote(isEn ? 'No cats recorded yet.' : 'ยังไม่มีข้อมูลน้องแมว');
  } else {
    const colGap = 16;
    const colW = (CONTENT_W - colGap) / 2;
    for (let i = 0; i < state.cats.length; i += 2) {
      const rowCats = state.cats.slice(i, i + 2);
      const cardH = 82;
      ensureSpace(cardH + 12);

      rowCats.forEach((c, idx) => {
        const x = PAD_X + idx * (colW + colGap);
        drawRoundedRect(page.ctx, x, page.y, colW, cardH, 14);
        page.ctx.fillStyle = '#FFFFFF';
        page.ctx.fill();
        page.ctx.strokeStyle = 'rgba(26,38,32,0.08)';
        page.ctx.lineWidth = 1.5;
        page.ctx.stroke();

        page.ctx.fillStyle = '#1A2620';
        page.ctx.font = `600 21px ${FONT_FAMILY}`;
        const nameLine = wrapCanvasText(page.ctx, c.name || '-', colW - 36, 1)[0] || '-';
        page.ctx.fillText(nameLine, x + 18, page.y + 34);

        page.ctx.fillStyle = '#5E6B63';
        page.ctx.font = `400 18px ${FONT_FAMILY}`;
        const statusText = c.unlocked
          ? isEn
            ? 'Unlocked'
            : 'ปลดล็อกแล้ว'
          : isEn
          ? 'Mystery'
          : 'ยังไม่ปลดล็อก';
        const sub = `${c.coat || '-'} · ${statusText} · XP ${c.xp ?? 0}`;
        const subLine = wrapCanvasText(page.ctx, sub, colW - 36, 1)[0] || '';
        page.ctx.fillText(subLine, x + 18, page.y + 63);
      });

      page.y += cardH + 12;
    }
  }

  page.y += 14;

  // --- SECTION 3: FINANCIAL SUMMARY ---
  drawSectionHeading(
    isEn
      ? `3. Financial Summary (${state.transactions.length} records)`
      : `3. สรุปการเงิน (${state.transactions.length} รายการ)`,
    hideFinancialAmounts
      ? isEn
        ? 'Financial amounts are hidden according to your Privacy setting.'
        : 'ซ่อนตัวเลขทางการเงินตามการตั้งค่าความเป็นส่วนตัวของคุณ'
      : undefined
  );

  ensureSpace(100);
  const finCards = [
    {
      label: isEn ? 'Income' : 'รายรับรวม',
      value: formatMoney(totalIncome, hideFinancialAmounts, isEn),
      color: '#2F6B4F',
      bg: '#EEF7F2',
    },
    {
      label: isEn ? 'Expense' : 'รายจ่ายรวม',
      value: formatMoney(totalExpense, hideFinancialAmounts, isEn),
      color: '#B44B3A',
      bg: '#FDF1EE',
    },
    {
      label: isEn ? 'Savings' : 'เงินออมรวม',
      value: formatMoney(totalSavings, hideFinancialAmounts, isEn),
      color: '#9A6316',
      bg: '#FCF6E8',
    },
  ];
  const finGap = 16;
  const finW = (CONTENT_W - finGap * 2) / 3;
  finCards.forEach((fc, idx) => {
    const x = PAD_X + idx * (finW + finGap);
    drawRoundedRect(page.ctx, x, page.y, finW, 86, 16);
    page.ctx.fillStyle = fc.bg;
    page.ctx.fill();

    page.ctx.fillStyle = '#5E6B63';
    page.ctx.font = `600 18px ${FONT_FAMILY}`;
    page.ctx.fillText(fc.label, x + 20, page.y + 32);

    page.ctx.fillStyle = fc.color;
    page.ctx.font = `700 24px ${FONT_FAMILY}`;
    const valLine = wrapCanvasText(page.ctx, fc.value, finW - 40, 1)[0] || fc.value;
    page.ctx.fillText(valLine, x + 20, page.y + 66);
  });
  page.y += 104;

  const recentTx = sortedTransactions.slice(0, 15);
  for (const tx of recentTx) {
    ensureSpace(48);
    drawRoundedRect(page.ctx, PAD_X, page.y, CONTENT_W, 42, 10);
    page.ctx.fillStyle = '#FFFFFF';
    page.ctx.fill();
    page.ctx.strokeStyle = 'rgba(26,38,32,0.06)';
    page.ctx.lineWidth = 1;
    page.ctx.stroke();

    const catLabel = getFinanceCategoryLabel(tx.category, state.language);
    const leftText = `${tx.date} · [${tx.type}] ${catLabel}${tx.note ? ` — ${tx.note}` : ''}`;
    const amtText = formatMoney(tx.amount, hideFinancialAmounts, isEn);

    page.ctx.font = `600 18px ${FONT_FAMILY}`;
    const amtW = page.ctx.measureText(amtText).width;

    page.ctx.fillStyle = '#1A2620';
    page.ctx.font = `400 18px ${FONT_FAMILY}`;
    const leftLine = wrapCanvasText(page.ctx, leftText, CONTENT_W - amtW - 56, 1)[0] || '';
    page.ctx.fillText(leftLine, PAD_X + 16, page.y + 27);

    page.ctx.fillStyle =
      tx.type === 'expense' ? '#B44B3A' : tx.type === 'saving' ? '#9A6316' : '#2F6B4F';
    page.ctx.font = `600 18px ${FONT_FAMILY}`;
    page.ctx.fillText(amtText, PAD_X + CONTENT_W - 16 - amtW, page.y + 27);

    page.y += 48;
  }
  if (sortedTransactions.length > recentTx.length) {
    ensureSpace(34);
    page.ctx.fillStyle = '#5E6B63';
    page.ctx.font = `400 17px ${FONT_FAMILY}`;
    page.ctx.fillText(
      isEn
        ? `… and ${sortedTransactions.length - recentTx.length} more finance records (see CSV/JSON export for full list).`
        : `… และอีก ${sortedTransactions.length - recentTx.length} รายการ (ดูครบทุกรายการได้จากไฟล์ CSV หรือ JSON)`,
      PAD_X + 8,
      page.y + 20
    );
    page.y += 34;
  }

  page.y += 14;

  // --- SECTION 4: MOOD & SLEEP ---
  drawSectionHeading(
    isEn
      ? `4. Recent Mood & Sleep (${moodSleepLogs.length} days)`
      : `4. บันทึกอารมณ์และการนอน (${moodSleepLogs.length} วัน)`
  );
  if (moodSleepLogs.length === 0) {
    drawEmptyNote(isEn ? 'No mood or sleep records yet.' : 'ยังไม่มีบันทึกอารมณ์หรือการนอน');
  } else {
    const recentMood = moodSleepLogs.slice(0, 14);
    for (const { log, sleepMins } of recentMood) {
      const tags = (log.moodTags || []).join(', ');
      const sleepText =
        sleepMins !== null ? formatSleepDuration(sleepMins, isEn) : '-';
      const moodText = log.moodScore
        ? formatMoodDisplay(log.moodScore, isEn ? 'en' : 'th')
        : '-';
      const headerLine = `${log.date} · ${isEn ? 'Mood' : 'อารมณ์'} ${moodText} · ${
        isEn ? 'Sleep' : 'นอน'
      } ${sleepText}${tags ? ` · ${tags}` : ''}`;
      const noteText = (log.moodReason || log.bedtimeStory || '').trim();

      page.ctx.font = `400 18px ${FONT_FAMILY}`;
      const noteLines = noteText ? wrapCanvasText(page.ctx, noteText, CONTENT_W - 36, 2) : [];
      const cardH = 44 + (noteLines.length > 0 ? noteLines.length * 25 + 8 : 0);
      ensureSpace(cardH + 10);

      drawRoundedRect(page.ctx, PAD_X, page.y, CONTENT_W, cardH, 12);
      page.ctx.fillStyle = '#FFFFFF';
      page.ctx.fill();
      page.ctx.strokeStyle = 'rgba(26,38,32,0.07)';
      page.ctx.lineWidth = 1;
      page.ctx.stroke();

      page.ctx.fillStyle = '#1A2620';
      page.ctx.font = `600 19px ${FONT_FAMILY}`;
      const hLine = wrapCanvasText(page.ctx, headerLine, CONTENT_W - 36, 1)[0] || headerLine;
      page.ctx.fillText(hLine, PAD_X + 18, page.y + 28);

      if (noteLines.length > 0) {
        page.ctx.fillStyle = '#5E6B63';
        page.ctx.font = `400 18px ${FONT_FAMILY}`;
        noteLines.forEach((nl, idx) => {
          page.ctx.fillText(nl, PAD_X + 18, page.y + 56 + idx * 25);
        });
      }

      page.y += cardH + 10;
    }
  }

  page.y += 14;

  // --- SECTION 5: NOTES & BULLET JOURNAL ---
  drawSectionHeading(
    isEn
      ? `5. Notes & Bullet Journal (${sortedEntries.length} items)`
      : `5. สมุดบันทึกและโน้ต (${sortedEntries.length} รายการ)`
  );
  if (sortedEntries.length === 0) {
    drawEmptyNote(isEn ? 'No journal notes yet.' : 'ยังไม่มีสมุดบันทึกหรือโน้ต');
  } else {
    const recentNotes = sortedEntries.slice(0, 40);
    for (const e of recentNotes) {
      const folderLabel = getFolderLabel(e.folder || 'หน้าหลัก', state.language);
      const statusMark = e.status === 'done' ? '✓' : '•';
      const head = `${statusMark} ${e.date} · [${folderLabel}] ${e.topic || ''}`.trim();

      page.ctx.font = `400 18px ${FONT_FAMILY}`;
      const bodyLines = wrapCanvasText(page.ctx, e.content || '', CONTENT_W - 36, 3);
      const cardH = 44 + (bodyLines.length > 0 ? bodyLines.length * 25 + 8 : 0);
      ensureSpace(cardH + 10);

      drawRoundedRect(page.ctx, PAD_X, page.y, CONTENT_W, cardH, 12);
      page.ctx.fillStyle = '#FFFFFF';
      page.ctx.fill();
      page.ctx.strokeStyle = 'rgba(26,38,32,0.07)';
      page.ctx.lineWidth = 1;
      page.ctx.stroke();

      page.ctx.fillStyle = e.status === 'done' ? '#2F6B4F' : '#1A2620';
      page.ctx.font = `600 19px ${FONT_FAMILY}`;
      const headLine = wrapCanvasText(page.ctx, head, CONTENT_W - 36, 1)[0] || head;
      page.ctx.fillText(headLine, PAD_X + 18, page.y + 28);

      if (bodyLines.length > 0) {
        page.ctx.fillStyle = '#404D45';
        page.ctx.font = `400 18px ${FONT_FAMILY}`;
        bodyLines.forEach((bl, idx) => {
          page.ctx.fillText(bl, PAD_X + 18, page.y + 56 + idx * 25);
        });
      }

      page.y += cardH + 10;
    }

    if (sortedEntries.length > recentNotes.length) {
      ensureSpace(34);
      page.ctx.fillStyle = '#5E6B63';
      page.ctx.font = `400 17px ${FONT_FAMILY}`;
      page.ctx.fillText(
        isEn
          ? `… and ${sortedEntries.length - recentNotes.length} more notes (export Markdown or CSV for full archive).`
          : `… และอีก ${sortedEntries.length - recentNotes.length} รายการ (ส่งออกไฟล์ Markdown หรือ CSV เพื่อดูโน้ตทั้งหมด)`,
        PAD_X + 8,
        page.y + 20
      );
      page.y += 34;
    }
  }

  // --- Stamp Page Footers & Pack into jsPDF ---
  const totalPages = pages.length;
  const doc = new jsPDF({
    orientation: 'p',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  for (let i = 0; i < totalPages; i++) {
    const canvas = pages[i];
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = 'rgba(26,38,32,0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD_X, PAGE_H - 64);
      ctx.lineTo(PAGE_W - PAD_X, PAGE_H - 64);
      ctx.stroke();

      ctx.fillStyle = '#5E6B63';
      ctx.font = `400 17px ${FONT_FAMILY}`;
      ctx.fillText(`Cattery Journal · ${dateKey}`, PAD_X, PAGE_H - 34);

      const pageLabel = isEn
        ? `Page ${i + 1} / ${totalPages}`
        : `หน้า ${i + 1} / ${totalPages}`;
      const lw = ctx.measureText(pageLabel).width;
      ctx.fillText(pageLabel, PAGE_W - PAD_X - lw, PAGE_H - 34);
    }

    if (i > 0) {
      doc.addPage('a4', 'p');
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');

    // Release canvas memory immediately
    canvas.width = 0;
    canvas.height = 0;
  }

  return doc.output('blob');
}

/**
 * Generates a clean, self-contained printable HTML report as a fallback
 * if Canvas/jsPDF fails in an unusually restricted environment.
 */
export function buildPrintableHtmlReport(
  state: AppState,
  options: ReportExportOptions
): string {
  const { dateKey, isEn, hideFinancialAmounts } = options;
  const {
    moodSleepLogs,
    totalIncome,
    totalExpense,
    totalSavings,
    sortedEntries,
    sortedTransactions,
  } = computeReportSummary(state);

  const goalsHtml =
    state.goals.length === 0
      ? `<p class="muted">${escapeHtml(isEn ? 'No goals recorded yet.' : 'ยังไม่มีรายการเป้าหมาย')}</p>`
      : state.goals
          .map((g) => {
            const pct = Math.max(0, Math.min(100, getGoalProgressPercent(g)));
            return `<div class="card">
              <div class="row"><strong>${escapeHtml(g.title)}</strong><span class="accent">${pct}%</span></div>
              <div class="muted">${escapeHtml(g.dimension)} · ${escapeHtml(g.currentProgress)}/${escapeHtml(g.totalTarget)} ${escapeHtml(g.unit)}${g.targetDate ? ` · ${escapeHtml(g.targetDate)}` : ''}</div>
            </div>`;
          })
          .join('');

  const catsHtml =
    state.cats.length === 0
      ? `<p class="muted">${escapeHtml(isEn ? 'No cats recorded yet.' : 'ยังไม่มีข้อมูลน้องแมว')}</p>`
      : `<div class="grid">${state.cats
          .map(
            (c) => `<div class="card">
              <strong>${escapeHtml(c.name)}</strong>
              <div class="muted">${escapeHtml(c.coat)} · ${escapeHtml(c.unlocked ? (isEn ? 'Unlocked' : 'ปลดล็อกแล้ว') : isEn ? 'Mystery' : 'ยังไม่ปลดล็อก')} · XP ${escapeHtml(c.xp ?? 0)}</div>
            </div>`
          )
          .join('')}</div>`;

  const moodHtml =
    moodSleepLogs.length === 0
      ? `<p class="muted">${escapeHtml(isEn ? 'No mood or sleep records yet.' : 'ยังไม่มีบันทึกอารมณ์หรือการนอน')}</p>`
      : moodSleepLogs
          .slice(0, 30)
          .map(({ log, sleepMins }) => {
            const sleepText = sleepMins !== null ? formatSleepDuration(sleepMins, isEn) : '-';
            const moodText = log.moodScore
              ? formatMoodDisplay(log.moodScore, isEn ? 'en' : 'th')
              : '-';
            const note = log.moodReason || log.bedtimeStory || '';
            return `<div class="card">
              <div><strong>${escapeHtml(log.date)}</strong> · ${escapeHtml(isEn ? 'Mood' : 'อารมณ์')} ${escapeHtml(moodText)} · ${escapeHtml(isEn ? 'Sleep' : 'นอน')} ${escapeHtml(sleepText)}</div>
              ${log.moodTags?.length ? `<div class="muted">${escapeHtml(log.moodTags.join(', '))}</div>` : ''}
              ${note ? `<div>${escapeHtml(note)}</div>` : ''}
            </div>`;
          })
          .join('');

  const notesHtml =
    sortedEntries.length === 0
      ? `<p class="muted">${escapeHtml(isEn ? 'No journal notes yet.' : 'ยังไม่มีสมุดบันทึกหรือโน้ต')}</p>`
      : sortedEntries
          .map((e) => {
            const folderLabel = getFolderLabel(e.folder || 'หน้าหลัก', state.language);
            return `<div class="card">
              <div><strong>${e.status === 'done' ? '✓' : '•'} ${escapeHtml(e.date)}</strong> · [${escapeHtml(folderLabel)}] ${escapeHtml(e.topic)}</div>
              <div>${escapeHtml(e.content)}</div>
            </div>`;
          })
          .join('');

  const txHtml = sortedTransactions
    .slice(0, 40)
    .map(
      (tx) => `<div class="row line">
        <span>${escapeHtml(tx.date)} · [${escapeHtml(tx.type)}] ${escapeHtml(getFinanceCategoryLabel(tx.category, state.language))}${tx.note ? ` — ${escapeHtml(tx.note)}` : ''}</span>
        <strong>${escapeHtml(formatMoney(tx.amount, hideFinancialAmounts, isEn))}</strong>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'th'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(isEn ? `Cattery Journal Report (${dateKey})` : `รายงาน Cattery Journal (${dateKey})`)}</title>
  <style>
    body { font-family: 'Sarabun', -apple-system, BlinkMacSystemFont, sans-serif; background: #FAF8F4; color: #1A2620; margin: 0; padding: 24px; line-height: 1.6; }
    .wrap { max-width: 820px; margin: 0 auto; }
    .banner { background: #2F6B4F; color: #fff; border-radius: 18px; padding: 20px 24px; margin-bottom: 24px; }
    .banner h1 { margin: 0 0 6px; font-size: 24px; }
    .toolbar { margin-bottom: 16px; display: flex; gap: 10px; }
    .btn { background: #2F6B4F; color: #fff; border: 0; border-radius: 10px; padding: 10px 16px; font-size: 14px; cursor: pointer; }
    h2 { font-size: 18px; border-left: 4px solid #2F6B4F; padding-left: 10px; margin: 24px 0 12px; }
    .card { background: #fff; border: 1px solid rgba(26,38,32,0.1); border-radius: 12px; padding: 12px 14px; margin-bottom: 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
    .row { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
    .line { padding: 6px 0; border-bottom: 1px solid rgba(26,38,32,0.08); font-size: 14px; }
    .muted { color: #5E6B63; font-size: 13px; }
    .accent { color: #2F6B4F; font-weight: 700; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .card { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="toolbar">
      <button class="btn" onclick="window.print()">${escapeHtml(isEn ? 'Print / Save as PDF' : 'พิมพ์ / บันทึกเป็น PDF')}</button>
    </div>
    <div class="banner">
      <h1>${escapeHtml(isEn ? 'Cattery Journal — Personal Report' : 'Cattery Journal — รายงานสรุปข้อมูลส่วนตัว')}</h1>
      <div>${escapeHtml(isEn ? `Exported on ${dateKey}` : `วันที่ส่งออกรายงาน: ${dateKey}`)}</div>
    </div>
    <h2>${escapeHtml(isEn ? `1. Goals (${state.goals.length})` : `1. เป้าหมาย (${state.goals.length})`)}</h2>
    ${goalsHtml}
    <h2>${escapeHtml(isEn ? `2. Companion Cats (${state.cats.length})` : `2. น้องแมวในบ้าน (${state.cats.length})`)}</h2>
    ${catsHtml}
    <h2>${escapeHtml(isEn ? '3. Financial Summary' : '3. สรุปการเงิน')}</h2>
    <div class="grid">
      <div class="card"><div class="muted">${escapeHtml(isEn ? 'Income' : 'รายรับรวม')}</div><strong class="accent">${escapeHtml(formatMoney(totalIncome, hideFinancialAmounts, isEn))}</strong></div>
      <div class="card"><div class="muted">${escapeHtml(isEn ? 'Expense' : 'รายจ่ายรวม')}</div><strong>${escapeHtml(formatMoney(totalExpense, hideFinancialAmounts, isEn))}</strong></div>
      <div class="card"><div class="muted">${escapeHtml(isEn ? 'Savings' : 'เงินออมรวม')}</div><strong>${escapeHtml(formatMoney(totalSavings, hideFinancialAmounts, isEn))}</strong></div>
    </div>
    ${txHtml ? `<div class="card" style="margin-top:10px">${txHtml}</div>` : ''}
    <h2>${escapeHtml(isEn ? `4. Mood & Sleep (${moodSleepLogs.length})` : `4. อารมณ์และการนอน (${moodSleepLogs.length})`)}</h2>
    ${moodHtml}
    <h2>${escapeHtml(isEn ? `5. Notes & Bullet Journal (${sortedEntries.length})` : `5. สมุดบันทึกและโน้ต (${sortedEntries.length})`)}</h2>
    ${notesHtml}
  </div>
</body>
</html>`;
}
