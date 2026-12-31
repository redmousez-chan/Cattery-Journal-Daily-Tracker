import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Briefcase, Check, Crown, Gem, Heart, Leaf, Lock, PenLine, Sparkles, Wallet } from 'lucide-react';
import { PageTipBanner } from './PageTipBanner';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import { getCrystalForTarotCard } from '../data/tarotCrystalPairing';
import {
  getTarotBackSvg,
  getTarotCardSvg,
} from '../data/saturdaySisterArt';
import type { ProPaywallReason } from '../services/proEntitlement';
import type { AppLanguage, TarotDraw } from '../types/journal';

interface SaturdaySisterTarotProps {
  tarotDraw?: TarotDraw;
  dateKey: string;
  language?: AppLanguage;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onSaveTarotDraw: (draw: TarotDraw) => void;
  onAddTarotNote?: (noteContent: string, cardName: string) => void;
}

export const SaturdaySisterTarot: React.FC<SaturdaySisterTarotProps> = ({
  tarotDraw,
  dateKey,
  language = 'th',
  isPro = false,
  onRequestPro,
  onSaveTarotDraw,
  onAddTarotNote,
}) => {
  const lang: 'th' | 'en' = language;
  const [isPicking, setIsPicking] = useState<boolean>(() => !tarotDraw);
  const [flipped, setFlipped] = useState<boolean>(() => Boolean(tarotDraw));
  const [pickingCardIdx, setPickingCardIdx] = useState<number | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  const selectedCard = useMemo(() => {
    if (!tarotDraw) return null;
    return SATURDAY_SISTER_CARDS[tarotDraw.cardId] || SATURDAY_SISTER_CARDS[0];
  }, [tarotDraw]);

  const pairedCrystal = useMemo(
    () => (selectedCard ? getCrystalForTarotCard(selectedCard) : null),
    [selectedCard]
  );

  const prevDateKeyRef = useRef<string>(dateKey);

  useEffect(() => {
    const dateChanged = prevDateKeyRef.current !== dateKey;
    prevDateKeyRef.current = dateKey;
    if (dateChanged) {
      setIsPicking(!tarotDraw);
      setFlipped(Boolean(tarotDraw));
      setPickingCardIdx(null);
      setNoteOpen(false);
      setNoteText('');
      setNoteSaved(false);
      return;
    }
    if (!tarotDraw) {
      setIsPicking(true);
      setFlipped(false);
      setPickingCardIdx(null);
      return;
    }
    if (!isPicking) {
      const timer = setTimeout(() => setFlipped(true), 120);
      return () => clearTimeout(timer);
    }
  }, [dateKey, tarotDraw, isPicking]);

  const cardBackHtml = useMemo(() => getTarotBackSvg('ss-back'), []);
  const cardFaceHtml = useMemo(() => {
    if (!selectedCard) return '';
    return getTarotCardSvg(selectedCard.id, selectedCard.n, `ss-face-${selectedCard.id}`);
  }, [selectedCard]);

  const handlePickFromFan = (fanIndex?: number) => {
    if (pickingCardIdx !== null) return;
    if (!isPro && Boolean(tarotDraw)) {
      onRequestPro?.('tarot');
      return;
    }
    const visualIdx =
      typeof fanIndex === 'number'
        ? fanIndex
        : Math.floor(Math.random() * SATURDAY_SISTER_CARDS.length);
    setPickingCardIdx(visualIdx);

    // Cryptographically fair draw across all 78 cards + witty summary variant
    const rnd = new Uint32Array(2);
    crypto.getRandomValues(rnd);
    const cardId = rnd[0] % SATURDAY_SISTER_CARDS.length;
    const variant = rnd[1] % 4;

    setTimeout(() => {
      setFlipped(false);
      onSaveTarotDraw({
        cardId,
        variant,
        date: dateKey,
      });
      setIsPicking(false);
      setPickingCardIdx(null);
      setTimeout(() => setFlipped(true), 180);
    }, 380);
  };

  const handleDrawAgain = () => {
    if (!isPro && Boolean(tarotDraw)) {
      onRequestPro?.('tarot');
      return;
    }
    setFlipped(false);
    setIsPicking(true);
    setNoteOpen(false);
    setNoteSaved(false);
    setNoteText('');
  };

  const handleOpenTarotNote = () => {
    if (!selectedCard) return;
    const prefix = `${selectedCard.n}: `;
    setNoteText((prev) => (prev.trim() ? prev : prefix));
    setNoteSaved(false);
    setNoteOpen(true);
    window.setTimeout(() => {
      const el = noteInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 40);
  };

  const handleSaveTarotNote = () => {
    if (!selectedCard || !onAddTarotNote) return;
    const trimmed = noteText.trim();
    if (!trimmed) return;
    onAddTarotNote(trimmed, selectedCard.n);
    setNoteSaved(true);
    setNoteOpen(false);
    setNoteText('');
  };

  const quoteSet = useMemo(() => {
    if (!selectedCard || !tarotDraw) return ['', '', '', ''];
    const source = lang === 'en' ? selectedCard.vEn : selectedCard.v;
    if (!source || source.length === 0) return ['', '', '', ''];
    return source[tarotDraw.variant % source.length] || ['', '', '', ''];
  }, [selectedCard, tarotDraw, lang]);

  const cardDailyGuidance = useMemo(() => {
    if (!selectedCard) return '';
    return (lang === 'en' ? selectedCard.sEn : selectedCard.s).trim();
  }, [selectedCard, lang]);

  const activeDetails = useMemo(() => {
    if (!selectedCard) return null;
    return lang === 'en' ? selectedCard.dEn : selectedCard.d;
  }, [selectedCard, lang]);

  return (
    <div className="space-y-4">
      {/* Dismissible First-Time Sister Intro Card (persisted via seen_tip_tarot_daily & linked to Reset All Tips) */}
      <PageTipBanner tipId="tarot_daily" language={lang} />

      {/* 78-Card Fan Picker View */}
      {isPicking || !selectedCard ? (
        <div className="rounded-3xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-5 text-center space-y-4">
          <p className="text-sm text-[#1A2620] dark:text-[#EDF2EE] max-w-md mx-auto leading-relaxed">
            {lang === 'th'
              ? 'หลับตา สูดหายใจลึก ๆ แล้วแตะไพ่ 1 ใบ จากทั้งหมด 78 ใบ ที่ใจเรียกหา'
              : 'Close your eyes, take a deep breath, and tap 1 card out of 78 that calls to you'}
          </p>

          {/* 78-Card Interactive Scrollable Fan */}
          <div className="overflow-x-auto py-4 px-2">
            <div className="inline-flex items-end justify-center min-w-max px-4 h-[108px]">
              {SATURDAY_SISTER_CARDS.map((c, idx) => {
                const isSelected = pickingCardIdx === idx;
                const arcOffset = Math.sin((idx / 77) * Math.PI) * 14;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={lang === 'th' ? `เลือกไพ่ใบที่ ${idx + 1}` : `Pick card ${idx + 1}`}
                    onClick={() => handlePickFromFan(idx)}
                    style={{
                      transform: `translateY(${isSelected ? -18 : -arcOffset}px)`,
                    }}
                    className={`w-[42px] h-[68px] -ml-[27px] first:ml-0 rounded-lg border border-[#D8C287] bg-gradient-to-br from-[#2F6B4F] to-[#1A382B] shadow-sm transition-transform duration-200 hover:-translate-y-4 hover:z-20 focus:outline-none focus:ring-2 focus:ring-[#2F6B4F] relative shrink-0 ${
                      isSelected ? 'z-30 ring-2 ring-[#F2C138]' : ''
                    }`}
                  >
                    <span className="block w-full h-full rounded-[6px] border border-[#FAF6EC]/35 flex items-center justify-center text-[10px] text-[#F5D57A]/80">
                      ✦
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => handlePickFromFan()}
              disabled={pickingCardIdx !== null}
              className="min-h-[46px] px-6 rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {lang === 'th' ? 'ให้พี่สาวสุ่มให้ (78 ใบ)' : 'Let Saturday Sister pick'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* Revealed Card & Detailed Readings View */
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-4 sm:p-5 flex flex-col sm:flex-row items-center sm:items-start gap-5">
            {/* 3D Flip Tarot Card Visual */}
            <div className="w-[156px] sm:w-[172px] aspect-[300/480] shrink-0 tarot-flip-scene">
              <div className={`tarot-flip-inner ${flipped ? 'is-flipped' : ''}`}>
                <div
                  className="tarot-flip-face rounded-2xl overflow-hidden shadow-md"
                  dangerouslySetInnerHTML={{ __html: cardBackHtml }}
                />
                <div
                  className="tarot-flip-face tarot-flip-front rounded-2xl overflow-hidden shadow-md"
                  dangerouslySetInnerHTML={{ __html: cardFaceHtml }}
                />
              </div>
            </div>

            {/* Card Headline & General Reading */}
            <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
              <div>
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {lang === 'th' ? 'ไพ่ประจำวันนี้' : 'Card of the Day'}
                </div>
                <h3 className="text-2xl font-display font-semibold mt-0.5">
                  {selectedCard.n}
                </h3>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-2 text-left">
                <p className="text-sm leading-relaxed">
                  {lang === 'th' ? selectedCard.generalTh : selectedCard.generalEn}
                </p>
                {cardDailyGuidance && (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed pt-1.5 border-t border-black/6 dark:border-white/8">
                    <strong className="font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                      {lang === 'en' ? 'Daily guidance: ' : 'แนวทางวันนี้: '}
                    </strong>
                    {cardDailyGuidance}
                  </p>
                )}
              </div>


              <div
                className={`pt-1 w-full ${
                  onAddTarotNote ? 'grid grid-cols-2 gap-2' : 'flex justify-center sm:justify-start'
                }`}
              >
                {onAddTarotNote && (
                  <button
                    type="button"
                    onClick={handleOpenTarotNote}
                    className="min-h-[40px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#25573F] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span aria-hidden="true">📝</span>
                    <span>{lang === 'th' ? 'จดโน้ต' : 'Note'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDrawAgain}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    !isPro
                      ? 'border-[#D99B38]/45 bg-[#FFF9EC] dark:bg-[#2B2314] text-[#9A6012] dark:text-[#F0B45A] hover:bg-[#FCEFD2] dark:hover:bg-[#352B19]'
                      : 'border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  {!isPro ? (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <span aria-hidden="true">🔄</span>
                  )}
                  <span>
                    {!isPro
                      ? lang === 'th'
                        ? 'สุ่มใหม่ (Pro)'
                        : 'Redraw (Pro)'
                      : lang === 'th'
                      ? 'สุ่มใหม่'
                      : 'Redraw'}
                  </span>
                </button>
              </div>
              {!isPro && (
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {lang === 'th'
                    ? '🔒 ผู้ใช้ฟรีเปิดไพ่ได้วันละ 1 ใบ · อัปเกรด Cattery Pro เพื่อสุ่มเพิ่มได้ไม่จำกัด'
                    : '🔒 Free includes 1 draw/day · Upgrade to Cattery Pro for unlimited redraws'}
                </p>
              )}
            </div>
          </div>

          {/* Quick Tarot Note Composer (Pre-filled with drawn card name & auto-tagged) */}
          {onAddTarotNote && noteSaved && !noteOpen && (
            <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25 flex items-center justify-between gap-2 text-xs text-[#2F6B4F] dark:text-[#7AC49D]">
              <div className="flex items-center gap-1.5 font-medium">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'th'
                    ? `บันทึกโน้ตไพ่ "${selectedCard.n}" ลงสมุดบันทึกพร้อมแท็ก #ไพ่ทาโรต์ แล้ว`
                    : `Saved note for "${selectedCard.n}" with #Tarot tag`}
                </span>
              </div>
              <button
                type="button"
                onClick={handleOpenTarotNote}
                className="underline font-semibold shrink-0"
              >
                {lang === 'th' ? 'จดเพิ่ม' : 'Add more'}
              </button>
            </div>
          )}

          {onAddTarotNote && noteOpen && (
            <div className="p-4 rounded-2xl bg-white dark:bg-[#17211C] border border-[#7B4FA3]/30 dark:border-purple-400/25 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#5E3682] dark:text-[#DEC2FA] flex items-center gap-1.5">
                  <PenLine className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'th'
                      ? 'จดความรู้สึกหรือเรื่องที่ตรงกับไพ่ใบนี้'
                      : 'Jot down a reflection on this card'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setNoteOpen(false)}
                  className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] hover:underline"
                >
                  {lang === 'th' ? 'ปิด' : 'Cancel'}
                </button>
              </div>
              <textarea
                ref={noteInputRef}
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={
                  lang === 'th'
                    ? `${selectedCard.n}: พิมพ์สิ่งที่อยากจดต่อได้เลย...`
                    : `${selectedCard.n}: Type your reflection right after the card name...`
                }
                className="w-full rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] p-3 text-sm focus:outline-none focus:border-[#2F6B4F]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6A3E91] dark:text-[#CFA8F5]">
                  <span className="px-2 py-0.5 rounded-lg bg-[#F5EEFB] dark:bg-purple-900/30">
                    {lang === 'th' ? '#ไพ่ทาโรต์' : '#Tarot'}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-[#F5EEFB] dark:bg-purple-900/30">
                    #{selectedCard.n}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveTarotNote}
                  disabled={!noteText.trim()}
                  className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-45 text-white text-xs font-semibold transition-colors"
                >
                  {lang === 'th' ? 'บันทึกโน้ตลงสมุด' : 'Save Note'}
                </button>
              </div>
            </div>
          )}

          {/* 4 Detailed Domain Cards (Pro-only; Blurred Preview + Unlock CTA for Free users) */}
          {isPro ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Work */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C26D27]">
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>{lang === 'th' ? 'การงาน' : 'Work'}</span>
                </div>
                {quoteSet[0] && <div className="text-xs font-semibold">{quoteSet[0]}</div>}
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {activeDetails?.w}
                </p>
              </div>

              {/* Money */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7B4FA3] dark:text-purple-300">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>{lang === 'th' ? 'การเงิน' : 'Money'}</span>
                </div>
                {quoteSet[1] && <div className="text-xs font-semibold">{quoteSet[1]}</div>}
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {activeDetails?.m}
                </p>
              </div>

              {/* Love */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#C44D6D] dark:text-rose-300">
                  <Heart className="w-3.5 h-3.5" />
                  <span>{lang === 'th' ? 'ความรัก' : 'Love'}</span>
                </div>
                {quoteSet[2] && <div className="text-xs font-semibold">{quoteSet[2]}</div>}
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] space-y-1 leading-relaxed">
                  {activeDetails?.s && (
                    <p>
                      <strong className="text-[#1A2620] dark:text-white">
                        {lang === 'th' ? 'คนโสด:' : 'Singles:'}
                      </strong>{' '}
                      {activeDetails.s}
                    </p>
                  )}
                  {activeDetails?.c && (
                    <p>
                      <strong className="text-[#1A2620] dark:text-white">
                        {lang === 'th' ? 'คนมีคู่:' : 'Couples:'}
                      </strong>{' '}
                      {activeDetails.c}
                    </p>
                  )}
                  {!activeDetails?.s && !activeDetails?.c && activeDetails?.lv && (
                    <p>{activeDetails.lv}</p>
                  )}
                </div>
              </div>

              {/* Health */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                  <Leaf className="w-3.5 h-3.5" />
                  <span>{lang === 'th' ? 'สุขภาพ' : 'Health'}</span>
                </div>
                {quoteSet[3] && <div className="text-xs font-semibold">{quoteSet[3]}</div>}
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {activeDetails?.h}
                </p>
              </div>
            </div>
          ) : (
            <div className="relative rounded-2xl overflow-hidden border border-[#D99B38]/40 dark:border-[#F0B45A]/30 bg-white dark:bg-[#17211C] min-h-[188px]">
              {/* Blurred 4-Domain Visual Preview Layer (no Pro copy leaked in DOM) */}
              <div
                aria-hidden="true"
                className="absolute inset-0 grid grid-cols-2 gap-2.5 p-3.5 select-none pointer-events-none blur-[4.5px] opacity-50"
              >
                <div className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C26D27]">
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>{lang === 'th' ? 'การงาน' : 'Work'}</span>
                  </div>
                  <div className="h-2.5 w-5/6 rounded-full bg-black/15 dark:bg-white/15" />
                  <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10" />
                  <div className="h-2 w-4/5 rounded-full bg-black/10 dark:bg-white/10" />
                </div>
                <div className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7B4FA3] dark:text-purple-300">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>{lang === 'th' ? 'การเงิน' : 'Money'}</span>
                  </div>
                  <div className="h-2.5 w-4/5 rounded-full bg-black/15 dark:bg-white/15" />
                  <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10" />
                  <div className="h-2 w-3/4 rounded-full bg-black/10 dark:bg-white/10" />
                </div>
                <div className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C44D6D] dark:text-rose-300">
                    <Heart className="w-3.5 h-3.5" />
                    <span>{lang === 'th' ? 'ความรัก' : 'Love'}</span>
                  </div>
                  <div className="h-2.5 w-5/6 rounded-full bg-black/15 dark:bg-white/15" />
                  <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10" />
                  <div className="h-2 w-2/3 rounded-full bg-black/10 dark:bg-white/10" />
                </div>
                <div className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    <Leaf className="w-3.5 h-3.5" />
                    <span>{lang === 'th' ? 'สุขภาพ' : 'Health'}</span>
                  </div>
                  <div className="h-2.5 w-4/5 rounded-full bg-black/15 dark:bg-white/15" />
                  <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10" />
                  <div className="h-2 w-3/5 rounded-full bg-black/10 dark:bg-white/10" />
                </div>
              </div>

              {/* Lock Overlay & Pro Upgrade CTA */}
              <div className="relative z-10 min-h-[188px] flex flex-col items-center justify-center text-center px-4 py-5 bg-[#FAF8F4]/78 dark:bg-[#131B17]/82 backdrop-blur-[1.5px]">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF3D6] dark:bg-[#3A2D14] text-[#9A5E0F] dark:text-[#F2C078] border border-[#D99B38]/35 text-[11px] font-bold mb-2">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Cattery Pro</span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE] max-w-sm leading-snug">
                  {lang === 'th'
                    ? 'ปลดล็อกคำทำนายเจาะลึก 4 ด้าน (การงาน · การเงิน · ความรัก · สุขภาพ) ด้วย Cattery Pro'
                    : 'Unlock 4 Deep-Dive Readings (Work · Money · Love · Health) with Cattery Pro'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#5E6B63] dark:text-[#A3B2A9] mt-1.5 mb-3">
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="w-3 h-3 text-[#C26D27]" />
                    {lang === 'th' ? 'การงาน' : 'Work'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wallet className="w-3 h-3 text-[#7B4FA3] dark:text-purple-300" />
                    {lang === 'th' ? 'การเงิน' : 'Money'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-3 h-3 text-[#C44D6D] dark:text-rose-300" />
                    {lang === 'th' ? 'ความรัก' : 'Love'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Leaf className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    {lang === 'th' ? 'สุขภาพ' : 'Health'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRequestPro?.('tarot')}
                  className="min-h-[40px] px-5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] active:scale-[0.99] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5 shrink-0 text-[#F2C078]" />
                  <span>{lang === 'th' ? 'ปลดล็อก Pro' : 'Unlock Pro'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Healing Crystal Card (placed directly after Health reading) */}
          {pairedCrystal && (
            <div className="p-4 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 space-y-2 text-left">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl shrink-0 border border-black/10 dark:border-white/15 flex items-center justify-center"
                  style={{ backgroundColor: `${pairedCrystal.gemHex}24` }}
                >
                  <Gem className="w-4 h-4" style={{ color: pairedCrystal.gemHex }} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {lang === 'en' ? 'Healing Crystal for This Card' : 'หินเสริมพลังประจำไพ่ใบนี้'}
                  </div>
                  <div className="text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {lang === 'en'
                      ? pairedCrystal.nameEn
                      : `${pairedCrystal.nameTh} (${pairedCrystal.nameEn})`}
                  </div>
                </div>
              </div>
              <div className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                ✦ {lang === 'en' ? pairedCrystal.energyEn : pairedCrystal.energyTh}
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                <strong className="font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                  {lang === 'en' ? 'Sister’s tip: ' : 'พี่สาวแนะนำ: '}
                </strong>
                {lang === 'en' ? pairedCrystal.sisterTipEn : pairedCrystal.sisterTipTh}
              </p>
            </div>
          )}

          <p className="text-[11px] text-center text-[#5E6B63] dark:text-[#98A69D]">
            {lang === 'th'
              ? '✦ คำทำนายจาก Saturday Sister เพื่อเป็นกำลังใจและแนวทางในการวางแผนวันของคุณ ✦'
              : '✦ Saturday Sister Daily Tarot — inspiration for planning your day ✦'}
          </p>
        </div>
      )}
    </div>
  );
};
