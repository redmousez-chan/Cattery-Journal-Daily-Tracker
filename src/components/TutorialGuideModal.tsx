import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Cat,
  Check,
  Coins,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types/journal';

interface TutorialGuideModalProps {
  open: boolean;
  language: AppLanguage;
  onComplete: () => void;
  onSkip: () => void;
}

interface TutorialStep {
  id: string;
  icon: React.ReactNode;
  accentBg: string;
  titleTh: string;
  titleEn: string;
  subtitleTh: string;
  subtitleEn: string;
  bulletsTh: string[];
  bulletsEn: string[];
}

const STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    icon: <Sparkles className="w-6 h-6 text-[#2F6B4F] dark:text-[#7AC49D]" />,
    accentBg: 'bg-[#2F6B4F]/12',
    titleTh: 'ยินดีต้อนรับสู่ Cattery Journal',
    titleEn: 'Welcome to Cattery Journal',
    subtitleTh:
      'สมุดบันทึกประจำวันที่มีพี่สาวใจดีและแก๊งน้องแมวคอยดูแลทุกมิติชีวิตของคุณแบบไม่กดดัน',
    subtitleEn:
      'Your cozy daily tracker with a gentle older-sister assistant and companion cats cheering you on.',
    bulletsTh: [
      'หน้าหลัก (Dashboard) ปรับมุมมองตาม วัน / สัปดาห์ / เดือน / ปี และกดค้าง 2 วินาทีที่การ์ดเพื่อลากสลับลำดับได้',
      'แตะที่การ์ด "ไพ่ประจำวัน" หรือ "ผู้ช่วยวันนี้" เพื่อเช็กคำแนะนำ เช้า–กลางวัน–ก่อนนอน ได้ทุกเวลา',
      'เปลี่ยนภาษา ไทย/English หรือธีมสีได้ทันทีในหน้าตั้งค่า (รวมถึงคำทำนายไพ่ทาโรต์)',
    ],
    bulletsEn: [
      'Switch Dashboard views by Day / Week / Month / Year, and press & hold any card for 2s to drag & reorder.',
      'Tap Daily Tarot or the Caring Assistant anytime for morning, afternoon, and bedtime check-ins.',
      'Switch between English & Thai or customize accent themes anytime in Settings (Tarot auto-translates too!).',
    ],
  },
  {
    id: 'goals',
    icon: <Target className="w-6 h-6 text-[#C26D27]" />,
    accentBg: 'bg-[#C26D27]/12',
    titleTh: 'ตั้งเป้าเล็กๆ เริ่มง่าย + กรอกตัวเลขได้ทันที',
    titleEn: 'Gentle Goals & Direct Daily Trackers',
    subtitleTh:
      'เริ่มจากนิสัยเล็กๆ แค่ 2–5 นาที แล้วค่อยๆ ขยับเมื่อพร้อม พิมพ์ตัวเลขที่ทำได้จริงลงช่องได้เลย',
    subtitleEn:
      'Start tiny with 2–5 minute habits and scale gently at your pace. Just type your exact number directly.',
    bulletsTh: [
      'มีตัวอย่างเป้าหมายและ Action Plan ให้เลือกครบทั้ง 6 มิติชีวิต',
      'วันไหนเหนื่อยหรือยุ่ง สามารถกดปรับเป็น "Mini-Habit" หรือพักก่อนได้โดยไม่รู้สึกผิด',
      'ทุกครั้งที่บันทึกยอด ระบบจะอัปเดต % ความคืบหน้าและให้รางวัลอาหารเฉพาะแมวของเป้านั้นทันที',
    ],
    bulletsEn: [
      'Pick from ready-made goal templates & action plans across all 6 life dimensions.',
      'Feeling low energy? Switch to a tiny Mini-Habit or adjust your target up/down anytime.',
      'Every logged number updates your progress bar right away and earns food for that goal’s companion cat.',
    ],
  },
  {
    id: 'journal',
    icon: <BookOpen className="w-6 h-6 text-[#35699E]" />,
    accentBg: 'bg-[#35699E]/12',
    titleTh: 'สมุดบันทึก Smart Journal & รายการซื้อของ',
    titleEn: 'Smart Journal, Mood Calendar & Shopping List',
    subtitleTh:
      'จดบันทึกประจำวัน แนบรูปภาพ ตั้งแจ้งเตือน จัดโฟลเดอร์ และมีรายการซื้อของในที่เดียว',
    subtitleEn:
      'Organize daily notes into clean folders, track emoji moods & activities, and manage your shopping list.',
    bulletsTh: [
      'บันทึกอารมณ์พร้อมอีโมจิกรอบสีและกิจกรรมประจำวัน (เพิ่มกิจกรรมเองได้) พร้อมดูภาพรวมในปฏิทินรายเดือน',
      'เลือกหมวดหมู่/โฟลเดอร์เพียงช่องเดียวเพื่อจัดระเบียบโน้ตแบบคลีนๆ ไม่ซ้ำซ้อน',
      'มีแท็บ "รายการซื้อของ" ใน Smart Journal ให้จดของที่ต้องซื้อและติ๊กเมื่อซื้อครบแล้ว',
    ],
    bulletsEn: [
      'Log moods with color-framed emojis and custom daily activities, visualized in your monthly mood calendar.',
      'Clean single-folder categorization keeps your notes neat without duplicate dropdowns.',
      'Use the built-in Shopping List tab inside Smart Journal to track groceries, home & cat supplies.',
    ],
  },
  {
    id: 'cats',
    icon: <Cat className="w-6 h-6 text-[#B5721A] dark:text-[#F0B45A]" />,
    accentBg: 'bg-[#D99B38]/15',
    titleTh: 'บ้านแมว & เหรียญ Milestone แต่งห้อง',
    titleEn: 'Cat Sanctuary & Milestone Room Shop',
    subtitleTh:
      'สะสมความสำเร็จเพื่อปลดล็อคเหรียญ Milestone แล้วนำไปซื้อของเล่นและเฟอร์นิเจอร์ตกแต่งห้องนั่งเล่นให้น้องแมว!',
    subtitleEn:
      'Unlock Milestone badges to earn coins, then decorate your cozy cat living room with toys & furniture!',
    bulletsTh: [
      'เริ่มบันทึกเป้าหมายใหม่ครั้งแรกเพื่อปลดล็อคน้องแมวปริศนาตัวใหม่เข้าห้องนั่งเล่น',
      'ซื้อของเล่นในร้านบ้านแมวแล้วระบบจะพาไปชมห้องนั่งเล่นพร้อมเอฟเฟกต์ปิ๊งๆ ที่ของชิ้นใหม่ทันที',
      'ดูคู่มือนี้ซ้ำเมื่อไหร่ก็ได้จากหน้า "ตั้งค่า" หรือปุ่มคู่มือด้านบน',
    ],
    bulletsEn: [
      'Log progress on a new goal to reveal and unlock its mystery companion cat.',
      'Buy a toy in the Cat Shop to jump right to the living room and see it sparkle into place.',
      'You can reopen this quick guide anytime from Settings or the guide icon in the header.',
    ],
  },
];

export const TutorialGuideModal: React.FC<TutorialGuideModalProps> = ({
  open,
  language,
  onComplete,
  onSkip,
}) => {
  const [stepIdx, setStepIdx] = useState(0);

  if (!open) return null;

  const isEn = language === 'en';
  const step = STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Getting Started Guide' : 'คู่มือเริ่มต้นใช้งาน'}
    >
      <div className="w-full max-w-lg bg-[#FDFBF7] dark:bg-[#17211C] border border-black/10 dark:border-white/12 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Top bar with Step counter + Prominent Skip button */}
        <div className="px-5 pt-4 pb-3 border-b border-black/6 dark:border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
            <Coins className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
            <span>
              {isEn
                ? `Quick Guide · Step ${stepIdx + 1} of ${STEPS.length}`
                : `คู่มือเริ่มต้น · ขั้นที่ ${stepIdx + 1} จาก ${STEPS.length}`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10"
            >
              {isEn ? 'Skip' : 'ข้าม'}
            </button>
            <button
              type="button"
              onClick={onSkip}
              aria-label={isEn ? 'Close guide' : 'ปิดคู่มือ'}
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl ${step.accentBg} flex items-center justify-center shrink-0`}
            >
              {step.icon}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-semibold leading-snug">
                {isEn ? step.titleEn : step.titleTh}
              </h2>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-relaxed">
                {isEn ? step.subtitleEn : step.subtitleTh}
              </p>
            </div>
          </div>

          <ul className="space-y-2.5 pt-1">
            {(isEn ? step.bulletsEn : step.bulletsTh).map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-2xl bg-white dark:bg-white/[0.04] border border-black/6 dark:border-white/8 text-xs sm:text-sm leading-relaxed"
              >
                <span className="w-5 h-5 rounded-full bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center text-[11px] font-semibold shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          {/* Step Dots */}
          <div className="flex items-center justify-center gap-2 pt-2">
            {STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Step ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'w-7 bg-[#2F6B4F]'
                    : 'w-2 bg-black/15 dark:bg-white/20 hover:bg-black/30'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-black/6 dark:border-white/8 flex items-center justify-between gap-2 bg-white/60 dark:bg-black/15">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="min-h-[44px] px-4 rounded-2xl border border-black/10 dark:border-white/15 text-xs sm:text-sm font-medium flex items-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed hover:bg-black/5 dark:hover:bg-white/5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onComplete}
              className="min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium hover:bg-[#25573F] flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>{isEn ? 'Get Started' : 'เริ่มใช้งานเลย'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
              className="min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium hover:bg-[#25573F] flex items-center gap-1.5"
            >
              <span>{isEn ? 'Next' : 'ถัดไป'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
