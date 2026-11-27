import React, { useEffect, useState } from 'react';
import { Check, Moon, Plus, Trash2, X } from 'lucide-react';
import {
  ACTIVITY_CATEGORY_LIST,
  ACTIVITY_CATEGORY_META,
  ACTIVITY_EMOJI_CHOICES,
  MOOD_META,
  SUB_EMOTION_GROUPS,
  formatSubEmotionLabel,
  getAllActivityItems,
  getThaiFullDate,
} from '../data/dimensions';
import { SubEmotionPicker } from './SubEmotionPicker';
import { getLogicalTodayDate } from '../utils/logicalDate';
import type {
  ActivityCategory,
  AppLanguage,
  CustomActivityItem,
  DailyTrackerLog,
} from '../types/journal';

interface MoodCheckinModalProps {
  isOpen: boolean;
  language?: AppLanguage;
  todayLog: DailyTrackerLog;
  customActivities?: CustomActivityItem[];
  onAddCustomActivity?: (item: Omit<CustomActivityItem, 'id'>) => CustomActivityItem | null;
  onDeleteCustomActivity?: (activityId: string) => void;
  onUpdateDailyLog: (patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onActionToast?: (title: string, detail?: string) => void;
  onClose: () => void;
}

export const MoodCheckinModal: React.FC<MoodCheckinModalProps> = ({
  isOpen,
  language = 'th',
  todayLog,
  customActivities = [],
  onAddCustomActivity,
  onDeleteCustomActivity,
  onUpdateDailyLog,
  onActionToast,
  onClose,
}) => {
  const isEn = language === 'en';
  const [selectedMood, setSelectedMood] = useState<1 | 2 | 3 | 4 | 5 | undefined>(
    todayLog.moodScore
  );
  const [selectedSubEmotions, setSelectedSubEmotions] = useState<string[]>(
    todayLog.subEmotions || []
  );
  const [showSubPicker, setShowSubPicker] = useState(false);
  const [selectedActivities, setSelectedActivities] = useState<string[]>(
    todayLog.activities || []
  );
  const [reason, setReason] = useState(todayLog.moodReason || '');
  const [sleepHours, setSleepHours] = useState(String(todayLog.sleepHours ?? 7.2));

  // Inline custom activity creator state
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [newActLabel, setNewActLabel] = useState('');
  const [newActEmoji, setNewActEmoji] = useState('✨');
  const [newActCategory, setNewActCategory] = useState<ActivityCategory>('routine');

  useEffect(() => {
    if (!isOpen) return;
    setSelectedMood(todayLog.moodScore);
    setSelectedSubEmotions(todayLog.subEmotions || []);
    setShowSubPicker(false);
    setSelectedActivities(todayLog.activities || []);
    setReason(todayLog.moodReason || '');
    setSleepHours(String(todayLog.sleepHours ?? 7.2));
    setShowAddActivity(false);
  }, [isOpen, todayLog]);

  if (!isOpen) return null;

  const allActivities = getAllActivityItems(customActivities);
  const customIdSet = new Set(customActivities.map((c) => c.id));

  const toggleActivity = (id: string) => {
    setSelectedActivities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateCustomActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomActivity || !newActLabel.trim()) return;
    const created = onAddCustomActivity({
      emoji: newActEmoji,
      labelTh: newActLabel.trim(),
      category: newActCategory,
    });
    if (created) {
      setSelectedActivities((prev) => [...prev, created.id]);
      onActionToast?.(
        isEn ? `Added activity "${newActLabel.trim()}"` : `เพิ่มกิจกรรม "${newActLabel.trim()}" แล้ว`
      );
      setNewActLabel('');
      setShowAddActivity(false);
    }
  };

  const handleSave = () => {
    const hrs = Number(sleepHours);
    onUpdateDailyLog({
      moodScore: selectedMood,
      subEmotions: selectedSubEmotions,
      activities: selectedActivities,
      moodReason: reason.trim(),
      sleepHours: !Number.isNaN(hrs) && hrs > 0 ? hrs : todayLog.sleepHours,
      sleepQuality:
        !Number.isNaN(hrs) && hrs > 0
          ? hrs >= 7.5
            ? 'ดีมาก'
            : hrs >= 6.5
            ? 'ดี'
            : 'พักผ่อนน้อย'
          : todayLog.sleepQuality,
    });
    const moodText = selectedMood
      ? `${MOOD_META[selectedMood].emoji} ${
          isEn ? MOOD_META[selectedMood].shortEn : MOOD_META[selectedMood].shortTh
        }`
      : '';
    onActionToast?.(
      isEn ? 'Mood & activities saved' : 'บันทึกอารมณ์และกิจกรรมวันนี้แล้ว',
      isEn
        ? `${moodText ? `${moodText} · ` : ''}${selectedActivities.length} activities updated in overview`
        : `${moodText ? `${moodText} · ` : ''}${selectedActivities.length} กิจกรรม อัปเดตในหน้าภาพรวมแล้ว`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mood-checkin-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h2 id="mood-checkin-title" className="text-base font-semibold truncate">
              {isEn ? "Log Today's Mood & Activities" : 'บันทึกอารมณ์ & กิจกรรมวันนี้'}
            </h2>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
              {getThaiFullDate(getLogicalTodayDate(), language)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close mood check-in' : 'ปิดหน้าต่างบันทึกอารมณ์'}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Daylio-style Emoji Mood Picker with Chart-Matched Colored Frame */}
          <div className="space-y-2.5">
            <label className="block text-sm font-medium">
              {isEn
                ? 'How are you feeling today? Pick your mood color'
                : 'วันนี้เป็นยังไงบ้าง ลองเลือกสีอารมณ์ดูนะ'}
            </label>
            <div className="grid grid-cols-5 gap-2">
              {([5, 4, 3, 2, 1] as const).map((score) => {
                const meta = MOOD_META[score];
                const active = selectedMood === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => {
                      const validIds = new Set(
                        SUB_EMOTION_GROUPS[score].options.map((o) => o.id)
                      );
                      setSelectedSubEmotions((prev) => prev.filter((id) => validIds.has(id)));
                      setSelectedMood(score);
                      setShowSubPicker(true);
                    }}
                    className={`min-h-[74px] rounded-2xl border p-2 flex flex-col items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'bg-[#FAF8F4] dark:bg-white/10 scale-[1.03]'
                        : 'border-black/10 dark:border-white/10 hover:border-black/25'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: meta.colorHex,
                            boxShadow: `0 0 0 2px ${meta.colorHex}33`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="w-10 h-10 rounded-full flex items-center justify-center text-xl border-2"
                      style={{
                        borderColor: meta.colorHex,
                        backgroundColor: `${meta.colorHex}24`,
                      }}
                      aria-hidden="true"
                    >
                      {meta.emoji}
                    </span>
                    <span className="text-[11px] font-medium leading-tight truncate max-w-full">
                      {isEn ? meta.shortEn : meta.shortTh}
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedMood && showSubPicker && (
              <SubEmotionPicker
                moodScore={selectedMood}
                selected={selectedSubEmotions}
                language={language}
                compact
                onChange={setSelectedSubEmotions}
                onSkip={() => setShowSubPicker(false)}
                onDone={() => setShowSubPicker(false)}
              />
            )}
            {selectedMood && !showSubPicker && (
              <div className="flex items-center justify-between gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-xs border-2 shrink-0"
                    style={{
                      borderColor: MOOD_META[selectedMood].colorHex,
                      backgroundColor: `${MOOD_META[selectedMood].colorHex}22`,
                    }}
                  >
                    {MOOD_META[selectedMood].emoji}
                  </span>
                  <span className="truncate">
                    {isEn ? MOOD_META[selectedMood].shortEn : MOOD_META[selectedMood].shortTh}
                    {selectedSubEmotions.length > 0 &&
                      ` • ${selectedSubEmotions
                        .map((id) => formatSubEmotionLabel(id, language))
                        .join(', ')}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSubPicker(true)}
                  className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] hover:underline shrink-0"
                >
                  {selectedSubEmotions.length > 0
                    ? isEn
                      ? 'Edit'
                      : 'แก้ไข'
                    : isEn
                    ? '+ Detail'
                    : '+ ระบุย่อย'}
                </button>
              </div>
            )}
          </div>

          {/* Topic-Colored Daily Activities Grid + Custom Activity Creator */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-medium">
                {isEn
                  ? `What did you do today? (${selectedActivities.length})`
                  : `วันนี้ทำกิจกรรมอะไรบ้าง? (${selectedActivities.length})`}
              </label>
              {onAddCustomActivity && (
                <button
                  type="button"
                  onClick={() => setShowAddActivity((v) => !v)}
                  className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {showAddActivity
                      ? isEn
                        ? 'Hide form'
                        : 'ซ่อนฟอร์ม'
                      : isEn
                      ? 'Add custom'
                      : 'เพิ่มกิจกรรมเอง'}
                  </span>
                </button>
              )}
            </div>

            {showAddActivity && onAddCustomActivity && (
              <form
                onSubmit={handleCreateCustomActivity}
                className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 p-3.5 space-y-3"
              >
                <div className="text-xs font-semibold">
                  {isEn ? 'Create Custom Activity' : 'สร้างกิจกรรมประจำวันใหม่'}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-xl border-2 shrink-0"
                    style={{
                      borderColor: ACTIVITY_CATEGORY_META[newActCategory].colorHex,
                      backgroundColor: `${ACTIVITY_CATEGORY_META[newActCategory].colorHex}20`,
                    }}
                  >
                    {newActEmoji}
                  </span>
                  <input
                    type="text"
                    value={newActLabel}
                    onChange={(e) => setNewActLabel(e.target.value)}
                    placeholder={
                      isEn
                        ? 'e.g., Drink 8 glasses, Water plants, Yoga'
                        : 'เช่น ดื่มน้ำ 8 แก้ว, รดน้ำต้นไม้, ฝึกโยคะ'
                    }
                    maxLength={24}
                    className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-sm"
                  />
                </div>

                {/* Emoji Picker Grid */}
                <div className="space-y-1">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Pick a cute emoji' : 'เลือกอีโมจิน่ารักๆ'}
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {ACTIVITY_EMOJI_CHOICES.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setNewActEmoji(em)}
                        className={`h-8 rounded-lg flex items-center justify-center text-base transition-colors ${
                          newActEmoji === em
                            ? 'bg-[#2F6B4F] ring-1 ring-[#2F6B4F]'
                            : 'bg-white dark:bg-[#17211C] hover:bg-black/5 dark:hover:bg-white/10'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Topic / Color Category Selector */}
                <div className="space-y-1">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Pick a color topic' : 'เลือกหมวดสีตามหัวข้อที่เกี่ยวข้อง'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ACTIVITY_CATEGORY_LIST.map((cat) => {
                      const active = newActCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setNewActCategory(cat.id)}
                          className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium border flex items-center gap-1.5 transition-colors"
                          style={{
                            borderColor: active ? cat.colorHex : `${cat.colorHex}55`,
                            backgroundColor: active ? cat.colorHex : `${cat.colorHex}14`,
                            color: active ? '#FFFFFF' : cat.colorHex,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: active ? '#FFFFFF' : cat.colorHex }}
                          />
                          <span>{isEn ? cat.labelEn : cat.labelTh}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddActivity(false)}
                    className="min-h-[34px] px-3 rounded-xl text-xs text-[#5E6B63]"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    disabled={!newActLabel.trim()}
                    className="min-h-[34px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-45"
                  >
                    {isEn ? 'Add Activity' : 'เพิ่มกิจกรรม'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {allActivities.map((act) => {
                const active = selectedActivities.includes(act.id);
                const catMeta = ACTIVITY_CATEGORY_META[act.category] || ACTIVITY_CATEGORY_META.routine;
                const isCustom = customIdSet.has(act.id);
                const actLabel = isEn ? act.labelEn || act.labelTh : act.labelTh;
                return (
                  <div key={act.id} className="relative group">
                    <button
                      type="button"
                      onClick={() => toggleActivity(act.id)}
                      className="w-full min-h-[58px] rounded-2xl border px-2 py-2 flex flex-col items-center justify-center gap-1 transition-all"
                      style={{
                        borderColor: active ? catMeta.colorHex : `${catMeta.colorHex}45`,
                        backgroundColor: active ? `${catMeta.colorHex}22` : `${catMeta.colorHex}0C`,
                        boxShadow: active ? `0 0 0 1.5px ${catMeta.colorHex}66` : undefined,
                      }}
                    >
                      <span className="text-lg leading-none" aria-hidden="true">
                        {act.emoji}
                      </span>
                      <span
                        className="text-[11px] font-medium leading-tight truncate max-w-full"
                        style={{ color: active ? catMeta.colorHex : undefined }}
                      >
                        {actLabel}
                      </span>
                      <span
                        className="w-3 h-0.5 rounded-full"
                        style={{ backgroundColor: catMeta.colorHex }}
                        aria-hidden="true"
                      />
                    </button>
                    {isCustom && onDeleteCustomActivity && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedActivities((prev) => prev.filter((x) => x !== act.id));
                          onDeleteCustomActivity(act.id);
                        }}
                        aria-label={isEn ? `Delete ${actLabel}` : `ลบกิจกรรม ${actLabel}`}
                        className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-[#17211C] border border-black/15 dark:border-white/20 flex items-center justify-center text-rose-500 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sleep & Short Note */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 flex items-center gap-1 text-[#5E6B63] dark:text-[#98A69D]">
                <Moon className="w-3.5 h-3.5" />
                <span>{isEn ? 'Sleep Hours' : 'ชั่วโมงนอน'}</span>
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="24"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1 text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Short note about today' : 'บันทึกสั้นๆ เกี่ยวกับความรู้สึกวันนี้'}
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., Took a nice walk and had iced coffee...'
                    : 'เช่น วันนี้ได้เดินเล่นและจิบกาแฟสบายใจมาก...'
                }
                className="w-full min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full min-h-[46px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>{isEn ? 'Save Mood & Activities' : 'บันทึกอารมณ์และกิจกรรมวันนี้'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
