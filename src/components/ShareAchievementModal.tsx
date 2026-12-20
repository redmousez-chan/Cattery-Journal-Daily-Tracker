import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Share2, Sparkles, X } from 'lucide-react';
import {
  ACCENT_THEMES,
  CAT_COATS,
  DIMENSION_MAP,
  getCanonicalCatDimension,
  getCatStageInfo,
} from '../data/dimensions';
import type { AccentTheme, AppLanguage, CompanionCat, Goal } from '../types/journal';
import { getLogicalTodayDate, getLogicalTodayKey } from '../utils/logicalDate';
import { CatSvg } from './CatSvg';

export interface SharePayload {
  mode: 'goal' | 'cat';
  goal?: Goal;
  cat: CompanionCat;
}

interface ShareAchievementModalProps {
  payload: SharePayload | null;
  language: AppLanguage;
  accentTheme: AccentTheme;
  onClose: () => void;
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

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
) {
  const chars = Array.from(text);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < chars.length; i++) {
    const testLine = line + chars[i];
    if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.slice(0, -1)}…`, x, currentY);
        return;
      }
      ctx.fillText(line, x, currentY);
      line = chars[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, x, currentY);
}

export const ShareAchievementModal: React.FC<ShareAchievementModalProps> = ({
  payload,
  language,
  accentTheme,
  onClose,
}) => {
  const svgContainerRef = useRef<HTMLDivElement | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const accentMeta = useMemo(
    () => ACCENT_THEMES.find((t) => t.id === accentTheme) || ACCENT_THEMES[0],
    [accentTheme]
  );

  if (!payload) return null;

  const { mode, goal, cat } = payload;
  const dim = DIMENSION_MAP[getCanonicalCatDimension(cat)];
  const coatMeta = CAT_COATS[cat.coat];
  const stageInfo = getCatStageInfo(cat.xp);

  const progressPct = goal
    ? Math.min(100, Math.round((goal.currentProgress / Math.max(1, goal.totalTarget)) * 100))
    : 100;

  const isEn = language === 'en';
  const dimLabel = isEn ? dim.labelEn : dim.labelTh;
  const coatLabel = isEn ? coatMeta.nameEn : coatMeta.nameTh;
  const stageLabel = isEn ? stageInfo.labelEn : stageInfo.labelTh;
  const numLocale = isEn ? 'en-US' : 'th-TH';

  const shareText =
    mode === 'goal' && goal
      ? isEn
        ? `Milestone unlocked on Cattery Journal - Daily Trackers! "${goal.title}" (${progressPct}% · ${goal.currentProgress.toLocaleString('en-US')} / ${goal.totalTarget.toLocaleString('en-US')} ${goal.unit}) with companion ${cat.name} (${stageLabel})`
        : `บันทึกความสำเร็จใน Cattery Journal - Daily Trackers! เป้าหมาย "${goal.title}" ทำได้แล้ว ${progressPct}% (${goal.currentProgress.toLocaleString('th-TH')}/${goal.totalTarget.toLocaleString('th-TH')} ${goal.unit}) พร้อมน้องแมวคู่ใจ "${cat.name}"`
      : isEn
      ? `Meet ${cat.name} (${coatMeta.breedEn} · ${stageLabel}) unlocked from my ${dimLabel} goal on Cattery Journal!`
      : `อวดน้องแมวคู่ใจ "${cat.name}" (${coatMeta.nameTh} · ${stageInfo.labelTh}) รางวัลจากเป้าหมายด้าน${dim.labelTh}ใน Cattery Journal!`;

  const renderPngBlob = async (): Promise<Blob | null> => {
    const imgEl = svgContainerRef.current?.querySelector('img');
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!imgEl && !svgEl) return null;

    let svgUrl: string | null = null;
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = reject;
        if (imgEl && imgEl.src) {
          el.src = imgEl.src;
        } else if (svgEl) {
          const clonedSvg = svgEl.cloneNode(true) as SVGSVGElement;
          clonedSvg.setAttribute('width', '340');
          clonedSvg.setAttribute('height', '340');
          const svgXml = new XMLSerializer().serializeToString(clonedSvg);
          const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
          svgUrl = URL.createObjectURL(svgBlob);
          el.src = svgUrl;
        }
      });

      const width = 900;
      const height = 1080;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Background canvas
      ctx.fillStyle = '#FAF8F4';
      ctx.fillRect(0, 0, width, height);

      // Subtle bujo dot pattern
      ctx.fillStyle = 'rgba(26, 38, 32, 0.08)';
      for (let gx = 36; gx < width; gx += 32) {
        for (let gy = 36; gy < height; gy += 32) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Outer white card frame
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(26, 38, 32, 0.1)';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 52, 52, width - 104, height - 104, 42);
      ctx.fill();
      ctx.stroke();

      // Top accent header bar
      ctx.fillStyle = accentMeta.hex;
      drawRoundedRect(ctx, 88, 92, width - 176, 84, 24);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 28px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        mode === 'goal'
          ? language === 'en'
            ? 'Goal Achievement · Cattery Journal'
            : 'บันทึกความสำเร็จ · Cattery Journal'
          : language === 'en'
          ? 'Reward Companion Cat · Cattery Journal'
          : 'น้องแมวรางวัลแห่งความสำเร็จ · Cattery Journal',
        120,
        144
      );

      // Cat stage mat card
      ctx.fillStyle = '#FAF6EC';
      ctx.strokeStyle = 'rgba(26, 38, 32, 0.08)';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 120, 214, width - 240, 390, 34);
      ctx.fill();
      ctx.stroke();

      // Draw Cat SVG centered
      ctx.drawImage(img, width / 2 - 170, 238, 340, 340);

      // Primary title
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1A2620';
      ctx.font = '700 38px "IBM Plex Sans Thai", sans-serif';
      if (mode === 'goal' && goal) {
        wrapCanvasText(ctx, goal.title, width / 2, 668, width - 200, 48, 2);
      } else {
        ctx.fillText(cat.name, width / 2, 668);
      }

      // Subtitle / Dimension + Cat Info
      ctx.fillStyle = dim.accentHex;
      ctx.font = '600 24px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        `${dimLabel} · ${coatLabel} · ${stageLabel}`,
        width / 2,
        762
      );

      // Progress bar or Cat Stats
      if (mode === 'goal' && goal) {
        ctx.fillStyle = 'rgba(26, 38, 32, 0.08)';
        drawRoundedRect(ctx, 140, 810, width - 280, 26, 13);
        ctx.fill();

        const fillW = Math.max(26, ((width - 280) * progressPct) / 100);
        ctx.fillStyle = accentMeta.hex;
        drawRoundedRect(ctx, 140, 810, fillW, 26, 13);
        ctx.fill();

        ctx.fillStyle = '#1A2620';
        ctx.font = '600 28px "JetBrains Mono", "IBM Plex Sans Thai", monospace';
        ctx.fillText(
          `${goal.currentProgress.toLocaleString(numLocale)} / ${goal.totalTarget.toLocaleString(numLocale)} ${goal.unit} (${progressPct}%)`,
          width / 2,
          882
        );
      } else {
        ctx.fillStyle = '#5E6B63';
        ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          isEn
            ? `Bond ${cat.xp} · Fullness ${cat.fullness}% · Happiness ${cat.happiness}%`
            : `แต้มความผูกพัน ${cat.xp} · ความอิ่ม ${cat.fullness}% · ความสุข ${cat.happiness}%`,
          width / 2,
          828
        );
        ctx.fillStyle = '#1A2620';
        ctx.font = '500 22px "IBM Plex Sans Thai", sans-serif';
        wrapCanvasText(ctx, cat.goalTitle, width / 2, 878, width - 220, 32, 2);
      }

      // Footer
      ctx.fillStyle = '#5E6B63';
      ctx.font = '400 20px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        `Cattery Journal - Daily Trackers · ${getLogicalTodayDate().toLocaleDateString(numLocale)}`,
        width / 2,
        984
      );

      return await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), 'image/png')
      );
    } finally {
      if (svgUrl) URL.revokeObjectURL(svgUrl);
    }
  };

  const handleDownloadPng = async () => {
    setBusy(true);
    try {
      const blob = await renderPngBlob();
      if (!blob) {
        setStatusMsg(isEn ? 'Unable to generate image in this browser.' : 'ไม่สามารถสร้างภาพได้ในเบราว์เซอร์นี้');
        return;
      }
      const dateKey = getLogicalTodayKey();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        mode === 'goal'
          ? `cattery-journal-goal-${dateKey}.png`
          : `cattery-journal-cat-${cat.coat}-${dateKey}.png`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(
        isEn ? 'Saved achievement PNG image!' : 'บันทึกรูปภาพความสำเร็จเรียบร้อยแล้ว'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleNativeShare = async () => {
    setBusy(true);
    try {
      const blob = await renderPngBlob();
      if (navigator.share) {
        if (blob) {
          const file = new File([blob], 'cattery-journal-achievement.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Cattery Journal - Daily Trackers',
              text: shareText,
              files: [file],
            });
            setStatusMsg(isEn ? 'Shared image successfully!' : 'แชร์ภาพสำเร็จแล้ว');
            return;
          }
        }
        await navigator.share({
          title: 'Cattery Journal - Daily Trackers',
          text: shareText,
        });
        setStatusMsg(isEn ? 'Shared message successfully!' : 'แชร์ข้อความสำเร็จแล้ว');
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      setStatusMsg(
        language === 'en'
          ? 'Copied text! Use Download PNG to save image.'
          : 'คัดลอกข้อความแล้ว (กด "บันทึกรูปภาพ" เพื่อโหลดการ์ด PNG)'
      );
    } catch {
      // User cancelled share dialog
    } finally {
      setBusy(false);
    }
  };

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Share achievement and cat card' : 'แชร์ความสำเร็จและภาพแมว'}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        <div className="px-5 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
            <h2 className="text-base font-semibold">
              {mode === 'goal'
                ? isEn
                  ? 'Share Goal Milestone'
                  : 'แชร์ความสำเร็จของเป้าหมาย'
                : isEn
                ? 'Share Reward Cat'
                : 'แชร์ภาพน้องแมวรางวัล'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close share modal' : 'ปิดหน้าต่างแชร์'}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Live Visual Share Card Preview */}
          <div className="rounded-3xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-5 text-center space-y-3">
            <div className="text-xs font-semibold tracking-wide text-[#2F6B4F] dark:text-[#7AC49D]">
              {mode === 'goal'
                ? progressPct >= 100
                  ? isEn
                    ? '🎉 Goal Completed!'
                    : '🎉 บรรลุเป้าหมายแล้ว!'
                  : isEn
                  ? `Goal Progress · ${progressPct}%`
                  : `ความก้าวหน้าเป้าหมาย · ${progressPct}%`
                : isEn
                ? `🐾 Companion Cat · ${dimLabel}`
                : `🐾 น้องแมวคู่ใจประจำมิติ${dim.labelTh}`}
            </div>

            <div
              ref={svgContainerRef}
              className="mx-auto w-fit rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#17211C] border border-black/8 dark:border-white/10 px-6 py-4 overflow-hidden"
            >
              <CatSvg
                coat={cat.coat}
                stage={stageInfo.stage}
                progressPercent={!cat.isSecret ? progressPct : undefined}
                animState="happy"
                fullness={cat.fullness}
                variantSeed={cat.id}
                secretId={cat.secretId}
                size={146}
              />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-semibold leading-snug">
                {mode === 'goal' && goal ? goal.title : cat.name}
              </h3>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {dimLabel} · {coatLabel} ({stageLabel})
              </p>
            </div>

            {mode === 'goal' && goal ? (
              <div className="space-y-1.5 pt-1">
                <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2F6B4F]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="text-xs font-mono-num font-semibold">
                  {goal.currentProgress.toLocaleString(numLocale)} /{' '}
                  {goal.totalTarget.toLocaleString(numLocale)} {goal.unit} ({progressPct}%)
                </div>
              </div>
            ) : (
              <div className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? `${cat.xp} Bond · Fullness ${cat.fullness}% · Happiness ${cat.happiness}%`
                  : `${cat.xp} แต้มความผูกพัน · อิ่ม ${cat.fullness}% · ความสุข ${cat.happiness}%`}
              </div>
            )}
          </div>

          {statusMsg && (
            <div className="p-3 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium text-center">
              {statusMsg}
            </div>
          )}

          {/* Share / Export Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleDownloadPng}
              className="min-h-[46px] px-4 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{language === 'en' ? 'Download PNG' : 'ดาวน์โหลดรูป PNG'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleNativeShare}
              className="min-h-[46px] px-4 rounded-2xl border border-black/12 dark:border-white/15 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>{language === 'en' ? 'Share Now' : 'แชร์ไปยังแอปอื่น'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyText}
            className="w-full min-h-[42px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 shrink-0 text-[#2F6B4F]" /> : <Copy className="w-4 h-4 shrink-0" />}
            <span>
              {copied
                ? language === 'en'
                  ? 'Copied!'
                  : 'คัดลอกข้อความแล้ว'
                : language === 'en'
                ? 'Copy Summary Text'
                : 'คัดลอกข้อความสรุป'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
