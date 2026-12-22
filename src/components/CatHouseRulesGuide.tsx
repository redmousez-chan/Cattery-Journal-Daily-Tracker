import React from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { AppLanguage } from '../types/journal';

interface CatHouseRulesPanelProps {
  language?: AppLanguage;
  onClose?: () => void;
}

export const CatHouseRulesPanel: React.FC<CatHouseRulesPanelProps> = ({
  language = 'th',
  onClose,
}) => {
  const isEn = language === 'en';
  const rules = isEn
    ? [
        { num: '1', emoji: '🐟', text: 'Complete goals, jot notes, or check in mood = Earn Cat Food' },
        { num: '2', emoji: '💛', text: 'Feed Cat Food to your cats = Boost fullness & happiness' },
        { num: '3', emoji: '✨', text: 'Happy cats = Unlock cozy decor & new companion cats' },
      ]
    : [
        { num: '1', emoji: '🐟', text: 'ทำเป้าหมาย / จดบันทึก / เช็กอิน = ได้รับปลา' },
        { num: '2', emoji: '💛', text: 'ป้อนปลาให้น้องแมว = เพิ่มความอิ่มและความสุข' },
        { num: '3', emoji: '✨', text: 'น้องแมวอารมณ์ดี = ปลดล็อกของตกแต่งและน้องแมวตัวใหม่' },
      ];

  return (
    <div
      role="region"
      aria-label={isEn ? 'Cat House & Cat Food Guide' : 'กติกาบ้านแมวและรางวัลปลา'}
      className="rounded-2xl bg-[#EEF7F1] dark:bg-[#13221A] border border-[#2F6B4F]/22 dark:border-[#7AC49D]/25 px-3.5 py-3 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#23593E] dark:text-[#86CEA6]">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{isEn ? 'How Cat Food & Care Work' : 'กติกาบ้านแมว & รางวัลปลา'}</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close guide' : 'ปิดคำแนะนำ'}
            className="w-6 h-6 rounded-lg text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <ol className="space-y-1.5">
        {rules.map((r) => (
          <li
            key={r.num}
            className="flex items-start gap-2 text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-snug"
          >
            <span className="w-4 h-4 rounded-full bg-[#2F6B4F]/15 text-[#23593E] dark:text-[#86CEA6] text-[10px] font-bold font-mono-num flex items-center justify-center shrink-0 mt-0.5">
              {r.num}
            </span>
            <span className="flex-1 min-w-0 break-words">
              {r.text} <span aria-hidden="true">{r.emoji}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
