import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  Cloud,
  Copy,
  Footprints,
  Globe,
  HardDrive,
  Heart,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AppLanguage } from '../types/journal';

const DEVELOPER_EMAIL = 'saturday.sister19@gmail.com';
const LAST_UPDATED_TH = '10 ธันวาคม 2569';
const LAST_UPDATED_EN = 'December 10, 2026';

interface PrivacyPolicyPageProps {
  initialLanguage?: AppLanguage;
  onBack: () => void;
}

function detectInitialLanguage(fallback?: AppLanguage): AppLanguage {
  if (fallback === 'en' || fallback === 'th') return fallback;
  try {
    const raw = window.localStorage.getItem('bloomnote_journal_state_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { language?: unknown };
      if (parsed?.language === 'en') return 'en';
      if (parsed?.language === 'th') return 'th';
    }
  } catch {
    // ignore storage errors
  }
  return 'th';
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({
  initialLanguage,
  onBack,
}) => {
  const [lang, setLang] = useState<AppLanguage>(() => detectInitialLanguage(initialLanguage));
  const [copiedEmail, setCopiedEmail] = useState(false);
  const isEn = lang === 'en';

  useEffect(() => {
    if (initialLanguage === 'en' || initialLanguage === 'th') {
      setLang(initialLanguage);
    }
  }, [initialLanguage]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = isEn
      ? 'Privacy Policy — Cattery Journal'
      : 'นโยบายความเป็นส่วนตัว — Cattery Journal';
    return () => {
      document.title = prevTitle;
    };
  }, [isEn]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DEVELOPER_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      // Fallback copy via temporary input
      try {
        const input = document.createElement('input');
        input.value = DEVELOPER_EMAIL;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        setCopiedEmail(true);
        window.setTimeout(() => setCopiedEmail(false), 2200);
      } catch {
        // ignore clipboard failure
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] antialiased">
      {/* Sticky Minimal Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/92 dark:bg-[#101714]/92 backdrop-blur-md border-b border-black/8 dark:border-white/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] px-3 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-[#2F6B4F] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
            <span>{isEn ? 'Back to App' : 'ย้อนกลับ'}</span>
          </button>

          <div
            role="group"
            aria-label={isEn ? 'Switch language' : 'สลับภาษา'}
            className="inline-flex p-0.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12"
          >
            <button
              type="button"
              aria-pressed={!isEn}
              onClick={() => setLang('th')}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                !isEn
                  ? 'bg-[#2F6B4F] text-white shadow-xs'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
              }`}
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span>ไทย</span>
            </button>
            <button
              type="button"
              aria-pressed={isEn}
              onClick={() => setLang('en')}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                isEn
                  ? 'bg-[#2F6B4F] text-white shadow-xs'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
              }`}
            >
              <span>English</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-16 space-y-5">
        {/* Section 1: App Name, Title & Last Updated Date */}
        <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-[#2F6B4F]/18 dark:border-white/10 p-5 sm:p-7 shadow-2xs space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#2F6B4F]/12 dark:bg-[#2F6B4F]/25 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-semibold tracking-wide text-[#2F6B4F] dark:text-[#7AC49D]">
                Cattery Journal · Daily Trackers
              </div>
              <h1 className="text-xl sm:text-2xl font-bold leading-tight text-[#1A2620] dark:text-white">
                {isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว (Privacy Policy)'}
              </h1>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? `Last updated: ${LAST_UPDATED_EN}`
                  : `อัปเดตล่าสุด: ${LAST_UPDATED_TH}`}
              </p>
            </div>
          </div>

          <p className="text-sm text-[#324039] dark:text-[#C5D1CA] leading-relaxed">
            {isEn
              ? 'Cattery Journal is designed as a calm, private personal space for your daily notes, life goals, wellness habits, mood tracking, finances, and collections. We respect your privacy and keep your personal records under your control.'
              : 'Cattery Journal ถูกออกแบบให้เป็นพื้นที่ส่วนตัวที่อบอุ่นและปลอดภัยสำหรับบันทึกประจำวัน เป้าหมายชีวิต สุขภาพ อารมณ์ การเงิน และของสะสมของคุณ เราให้ความสำคัญกับความเป็นส่วนตัวสูงสุด และให้คุณเป็นผู้ควบคุมข้อมูลทั้งหมดด้วยตนเอง'}
          </p>

          {/* Privacy At-a-Glance Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3 flex items-center gap-2.5">
              <HardDrive className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span className="text-xs font-medium leading-snug">
                {isEn ? 'Stored locally on your device first' : 'เก็บข้อมูลในเครื่องของคุณเป็นหลัก'}
              </span>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3 flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span className="text-xs font-medium leading-snug">
                {isEn ? 'No ads, no selling personal data' : 'ไม่มีโฆษณา และไม่ขายข้อมูลส่วนตัว'}
              </span>
            </div>
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3 flex items-center gap-2.5">
              <Trash2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span className="text-xs font-medium leading-snug">
                {isEn ? 'Export or delete anytime in Settings' : 'ส่งออกหรือลบข้อมูลได้ทุกเมื่อ'}
              </span>
            </div>
          </div>
        </section>

        {/* Section 2: Data Storage & Optional Cloud Sync */}
        <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Cloud className="w-4.5 h-4.5" />
            </div>
            <h2 className="text-base sm:text-lg font-bold">
              {isEn
                ? '1. Data Storage & Cloud Backup'
                : '1. การจัดเก็บข้อมูล (Data Storage)'}
            </h2>
          </div>

          <div className="space-y-3 text-sm text-[#324039] dark:text-[#C5D1CA] leading-relaxed">
            <p>
              {isEn
                ? 'All personal content you create in Cattery Journal — including daily journal entries, 6-dimension life goals, mood check-ins, menstrual cycle logs, income & expense records, to-do lists, shopping lists, companion cats, and collection & review items — is stored primarily on your own device (Local Storage).'
                : 'ข้อมูลส่วนตัวทั้งหมดที่คุณบันทึกใน Cattery Journal ได้แก่ บันทึกประจำวัน เป้าหมายชีวิต 6 มิติ บันทึกอารมณ์ รอบเดือน รายรับ-รายจ่าย รายการสิ่งที่ต้องทำ น้องแมวคู่ใจ รวมถึงคลังคอลเลกชันและรีวิว จะถูกจัดเก็บไว้ในอุปกรณ์ของคุณ (Local Storage) เป็นหลัก'}
            </p>

            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4 space-y-2">
              <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                {isEn
                  ? 'Optional Google Sign-In (Firebase Authentication & Cloud Sync)'
                  : 'กรณีเลือกเข้าสู่ระบบด้วย Google (Firebase Authentication / Cloud Sync)'}
              </div>
              <p className="text-xs sm:text-sm text-[#44524A] dark:text-[#B9C5BE] leading-relaxed">
                {isEn
                  ? 'Signing in is completely optional. If you choose to sign in with your Google account to enable Cloud Sync, your journal data is encrypted in transit (HTTPS/TLS) and stored privately under your personal authenticated Firebase account solely for backup and syncing across your own devices. Your private records are protected by strict access rules so only your signed-in account can read or write them.'
                  : 'การเข้าสู่ระบบเป็นทางเลือกเพิ่มเติม หากคุณเลือกเชื่อมต่อบัญชี Google เพื่อใช้งาน Cloud Sync ข้อมูลของคุณจะถูกเข้ารหัสระหว่างการรับส่งข้อมูล และซิงก์ไปยังพื้นที่ส่วนตัวในบัญชี Firebase ของคุณโดยเฉพาะ เพื่อใช้สำหรับการสำรองข้อมูลและซิงก์ข้ามอุปกรณ์ของคุณเท่านั้น โดยมีกฎความปลอดภัยจำกัดสิทธิ์ให้เข้าถึงได้เฉพาะบัญชีเจ้าของข้อมูลเท่านั้น'}
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Health Connect Permissions */}
        <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Heart className="w-4.5 h-4.5" />
            </div>
            <h2 className="text-base sm:text-lg font-bold">
              {isEn
                ? '2. Health Connect Permissions'
                : '2. การเชื่อมต่อข้อมูลสุขภาพ (Health Connect Permissions)'}
            </h2>
          </div>

          <p className="text-sm text-[#324039] dark:text-[#C5D1CA] leading-relaxed">
            {isEn
              ? 'If you choose to connect Android Health Connect, Cattery Journal requests read-only access strictly to the following three health metrics to display your daily wellness summary and update your personal health goals inside the app:'
              : 'หากคุณเลือกเปิดใช้งานการเชื่อมต่อกับ Health Connect แอป Cattery Journal จะขอสิทธิ์อ่านข้อมูลสุขภาพ (Read-only) เฉพาะ 3 รายการต่อไปนี้ เพื่อนำมาแสดงสรุปผลสุขภาพประจำวันและอัปเดตความคืบหน้าเป้าหมายให้คุณดูภายในแอปเท่านั้น:'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-[#F4F8F5] dark:bg-[#132019] border border-[#2F6B4F]/18 p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-[#2F6B4F] dark:text-[#7AC49D] font-semibold text-xs sm:text-sm">
                <Footprints className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Steps' : 'ก้าวเดิน (Steps)'}</span>
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                {isEn
                  ? 'Daily step count to track movement goals.'
                  : 'จำนวนก้าวเดินรายวันสำหรับสรุปและติดตามเป้าหมายการเดิน'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F4F8F5] dark:bg-[#132019] border border-[#2F6B4F]/18 p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-[#2F6B4F] dark:text-[#7AC49D] font-semibold text-xs sm:text-sm">
                <Activity className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Exercise' : 'การออกกำลังกาย (Exercise)'}</span>
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                {isEn
                  ? 'Workout sessions and duration for daily activity summaries.'
                  : 'ระยะเวลาและรอบการออกกำลังกายสำหรับสรุปกิจกรรมประจำวัน'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F4F8F5] dark:bg-[#132019] border border-[#2F6B4F]/18 p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-[#2F6B4F] dark:text-[#7AC49D] font-semibold text-xs sm:text-sm">
                <Moon className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Sleep' : 'ระยะเวลาการนอนหลับ (Sleep)'}</span>
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                {isEn
                  ? 'Sleep duration to help reflect on rest and recovery.'
                  : 'ชั่วโมงการนอนหลับเพื่อช่วยติดตามการพักผ่อนในแต่ละวัน'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-4 text-xs sm:text-sm text-[#324039] dark:text-[#C5D1CA] leading-relaxed">
            <strong className="text-[#1A2620] dark:text-white">
              {isEn ? 'Strict Health Data Commitment: ' : 'คำมั่นสัญญาด้านข้อมูลสุขภาพ: '}
            </strong>
            {isEn
              ? 'Raw Health Connect data is used exclusively to display personal wellness insights inside Cattery Journal for you. We never share, transfer, disclose, or sell your Health Connect data to third parties, advertisers, or external analytics services. You may disconnect Health Connect or revoke permissions at any time in Settings or Android Health Connect settings.'
              : 'ข้อมูลสุขภาพที่อ่านจาก Health Connect จะถูกนำไปใช้แสดงผลสรุปสุขภาพให้คุณดูภายในแอป Cattery Journal เท่านั้น ไม่มีการส่งต่อ เปิดเผย หรือขายข้อมูลสุขภาพของคุณให้แก่บุคคลที่สาม โฆษณา หรือหน่วยงานภายนอกโดยเด็ดขาด และคุณสามารถปิดการเชื่อมต่อหรือถอนสิทธิ์ได้ทุกเมื่อผ่านหน้าตั้งค่าในแอปหรือในการตั้งค่า Health Connect ของเครื่อง'}
          </div>
        </section>

        {/* Section 4: User Rights & Data Deletion */}
        <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Trash2 className="w-4.5 h-4.5" />
            </div>
            <h2 className="text-base sm:text-lg font-bold">
              {isEn
                ? '3. Your Rights & Data Deletion'
                : '3. สิทธิ์ของเจ้าของข้อมูลและการลบข้อมูล (User Rights & Data Deletion)'}
            </h2>
          </div>

          <p className="text-sm text-[#324039] dark:text-[#C5D1CA] leading-relaxed">
            {isEn
              ? 'You remain the sole owner of your personal records. You can access, export, clear, or permanently delete your data at any time directly inside the Cattery Journal Settings menu:'
              : 'คุณเป็นเจ้าของข้อมูลทั้งหมดของคุณแต่เพียงผู้เดียว สามารถเข้าถึง ส่งออก ล้างข้อมูลในเครื่อง หรือลบบัญชีและข้อมูลบนคลาวด์ได้ทุกเมื่อด้วยตนเองผ่านเมนูตั้งค่าในแอป:'}
          </p>

          <div className="space-y-2.5">
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3.5 space-y-1">
              <div className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-white">
                {isEn
                  ? 'Clear All Local Data on Device'
                  : 'การล้างข้อมูลทั้งหมดในเครื่อง (Local Data)'}
              </div>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Go to Settings → Privacy & Data → "Reset All Data" to permanently wipe all journal entries, goals, mood/cycle logs, finances, collections, and local preferences from this device.'
                  : 'ไปที่ ตั้งค่า (Settings) → ความเป็นส่วนตัวและข้อมูล → กดปุ่ม "ล้างข้อมูลเริ่มต้นใหม่ทั้งหมด" เพื่อลบข้อมูลบันทึก เป้าหมาย อารมณ์ รอบเดือน การเงิน และคอลเลกชันออกจากเครื่องของคุณทันที'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-3.5 space-y-1">
              <div className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-white">
                {isEn
                  ? 'Disconnect or Delete Cloud-Synced Account Data'
                  : 'การยกเลิกการซิงก์หรือลบข้อมูลบน Cloud / บัญชีผู้ใช้'}
              </div>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Go to Settings → Cloud Sync & Account to sign out, stop syncing, or clear your cloud-backed journal snapshot. If you would also like full manual deletion of your Firebase authentication account and all associated cloud documents, simply email our developer address below and we will process your request promptly.'
                  : 'ไปที่ ตั้งค่า (Settings) → ซิงก์คลาวด์และบัญชี (Cloud Sync) เพื่อออกจากระบบ หยุดการซิงก์ หรือล้างข้อมูลที่ซิงก์ไว้บน Cloud ได้ทุกเมื่อ นอกจากนี้คุณยังสามารถส่งอีเมลแจ้งขอลบบัญชีและข้อมูลทั้งหมดบนคลาวด์อย่างถาวรได้ที่ช่องทางติดต่อผู้พัฒนาด้านล่าง'}
              </p>
            </div>
          </div>
        </section>

        {/* Section 5: Developer Contact Information */}
        <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-[#2F6B4F]/20 dark:border-white/10 p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Mail className="w-4.5 h-4.5" />
            </div>
            <h2 className="text-base sm:text-lg font-bold">
              {isEn ? '4. Contact Information' : '4. ช่องทางติดต่อผู้พัฒนา (Contact Information)'}
            </h2>
          </div>

          <p className="text-sm text-[#324039] dark:text-[#C5D1CA] leading-relaxed">
            {isEn
              ? 'If you have any questions about this Privacy Policy, Health Connect data handling, or would like to request data/account deletion, please contact the developer directly:'
              : 'หากคุณมีคำถามเกี่ยวกับนโยบายความเป็นส่วนตัว การใช้งานสิทธิ์ Health Connect หรือต้องการติดต่อขอลบข้อมูล/บัญชีผู้ใช้ สามารถติดต่อผู้พัฒนาได้โดยตรงผ่านอีเมลด้านล่าง:'}
          </p>

          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Developer Email (Cattery Journal)' : 'อีเมลติดต่อผู้พัฒนา (Cattery Journal)'}
              </div>
              <a
                href={`mailto:${DEVELOPER_EMAIL}?subject=${encodeURIComponent(
                  'Cattery Journal — Privacy Policy Inquiry'
                )}`}
                className="text-sm sm:text-base font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline break-all"
              >
                {DEVELOPER_EMAIL}
              </a>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="min-h-[38px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] hover:border-[#2F6B4F] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                      {isEn ? 'Copied' : 'คัดลอกแล้ว'}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#5E6B63] dark:text-[#98A69D]" />
                    <span>{isEn ? 'Copy' : 'คัดลอกอีเมล'}</span>
                  </>
                )}
              </button>
              <a
                href={`mailto:${DEVELOPER_EMAIL}?subject=${encodeURIComponent(
                  'Cattery Journal — Privacy Policy Inquiry'
                )}`}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Send Email' : 'ส่งอีเมล'}</span>
              </a>
            </div>
          </div>
        </section>

        {/* Bottom Back CTA */}
        <div className="pt-2 flex flex-col items-center gap-3 text-center">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isEn ? 'Return to Cattery Journal' : 'กลับเข้าสู่แอป Cattery Journal'}</span>
          </button>
          <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
            Cattery Journal · {isEn ? 'Created by Saturday Sister' : 'จัดทำโดย Saturday Sister'}
          </p>
        </div>
      </main>
    </div>
  );
};
