import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Edit3,
  Fish,
  Heart,
  Share2,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import {
  CAT_COATS,
  CAT_ROOM_SHOP_ITEMS,
  DIMENSIONS,
  DIMENSION_MAP,
  formatLocalDateKey,
  getCatStageInfo,
  isCatChubby,
} from '../data/dimensions';
import { getT } from '../data/i18n';
import { FOOD_PORTIONS, type FeedPortionType } from '../hooks/useJournalStore';
import type { AppLanguage, CompanionCat, Goal, LifeDimension } from '../types/journal';
import { CatLivingRoom } from './CatLivingRoom';
import { CatSvg, type CatAnimState } from './CatSvg';

interface CatSanctuaryViewProps {
  cats: CompanionCat[];
  goals: Goal[];
  foodUnits: number;
  points: number;
  availableMilestoneCoins?: number;
  ownedRoomItems?: string[];
  placedRoomItems?: string[];
  language?: AppLanguage;
  onFeedCat: (catId: string, portion: FeedPortionType) => void;
  onPetCat: (catId: string) => void;
  onRenameCat: (catId: string, name: string) => void;
  onChallengeGoalUpgrade: (goalId: string) => void;
  onDismissChubbyChallenge: (catId: string) => void;
  onBuyRoomItem?: (itemId: string) => boolean;
  onTogglePlaceRoomItem?: (itemId: string) => void;
  onEditGoal: (goal: Goal) => void;
  onNavigateGoals: () => void;
  onOpenOnboarding: (dimension?: LifeDimension) => void;
  onShareCat?: (cat: CompanionCat) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

export const CatSanctuaryView: React.FC<CatSanctuaryViewProps> = ({
  cats,
  goals,
  foodUnits,
  points,
  availableMilestoneCoins = 0,
  ownedRoomItems = [],
  placedRoomItems = [],
  language = 'th',
  onFeedCat,
  onPetCat,
  onRenameCat,
  onChallengeGoalUpgrade,
  onDismissChubbyChallenge,
  onBuyRoomItem,
  onTogglePlaceRoomItem,
  onEditGoal,
  onNavigateGoals,
  onOpenOnboarding,
  onShareCat,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const t = getT(language);
  const livingRoomRef = useRef<HTMLDivElement | null>(null);
  const sparkleTimerRef = useRef<number | null>(null);

  const [shopFeedback, setShopFeedback] = useState<string>('');
  const [sparkleItemId, setSparkleItemId] = useState<string | null>(null);
  const [selectedCatId, setSelectedCatId] = useState<string>(() => cats[0]?.id || '');
  const [animAction, setAnimAction] = useState<CatAnimState>('idle');
  const [pettedRoomCatId, setPettedRoomCatId] = useState<string | null>(null);
  const [reactionText, setReactionText] = useState<string>('');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  const todayKey = formatLocalDateKey();

  const triggerRoomSparkle = (itemId: string) => {
    setSparkleItemId(null);
    window.setTimeout(() => {
      setSparkleItemId(itemId);
      livingRoomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    if (sparkleTimerRef.current) {
      window.clearTimeout(sparkleTimerRef.current);
    }
    sparkleTimerRef.current = window.setTimeout(() => {
      setSparkleItemId(null);
    }, 3400);
  };

  const activeCat = useMemo(
    () => cats.find((c) => c.id === selectedCatId) || cats[0],
    [cats, selectedCatId]
  );

  const activeGoal = useMemo(
    () => (activeCat ? goals.find((g) => g.id === activeCat.goalId) : undefined),
    [activeCat, goals]
  );

  const chubbyCatsNeedingPrompt = useMemo(
    () => cats.filter((c) => isCatChubby(c) && c.challengeDismissedAt !== todayKey),
    [cats, todayKey]
  );

  const activeCatChubby = activeCat ? isCatChubby(activeCat) : false;
  const activeCatFood = activeCat?.foodUnits ?? 0;

  const stageInfo = activeCat ? getCatStageInfo(activeCat.xp) : null;
  const effectiveAnim: CatAnimState =
    animAction !== 'idle'
      ? animAction
      : activeCat && activeCat.fullness < 35
      ? 'hungry'
      : 'idle';

  const triggerReaction = (state: CatAnimState, msg: string) => {
    setAnimAction(state);
    setReactionText(msg);
    setTimeout(() => {
      setAnimAction('idle');
      setReactionText('');
    }, 2200);
  };

  const handleFeed = (portion: FeedPortionType) => {
    if (!activeCat) return;
    const item = FOOD_PORTIONS[portion];
    if (activeCatFood < item.cost) {
      setReactionText(
        isEn
          ? `Not enough food for ${activeCat.name} yet — log progress on "${activeGoal?.title || activeCat.goalTitle}" to earn more!`
          : `อาหารเฉพาะของ ${activeCat.name} ยังไม่พอ — ลองไปทำเป้าหมาย "${activeGoal?.title || activeCat.goalTitle}" เพิ่มนะ!`
      );
      setTimeout(() => setReactionText(''), 2800);
      return;
    }
    const willOverfeed = activeCat.fullness >= 85;
    onFeedCat(activeCat.id, portion);
    const msg = willOverfeed
      ? isEn
        ? `Yum! ${activeCat.name} is getting extra chubby! (+${item.xpGain} XP)`
        : `งั่มๆ ${activeCat.name} อิ่มมากจนเริ่มตุ้ยนุ้ยแล้ว! (+${item.xpGain} XP)`
      : isEn
      ? `Yummy! ${activeCat.name} gained +${item.xpGain} XP & +${item.fullnessGain}% fullness`
      : `งั่มๆ อร่อยจัง! ${activeCat.name} ได้ +${item.xpGain} XP และอิ่มขึ้น +${item.fullnessGain}%`;
    triggerReaction('eating', msg);
    onActionToast?.(
      isEn ? `Fed ${activeCat.name}` : `ให้อาหาร ${activeCat.name} แล้ว`,
      `+${item.xpGain} XP · ${isEn ? 'Fullness' : 'อิ่ม'} +${item.fullnessGain}%`
    );
  };

  const handlePet = () => {
    if (!activeCat) return;
    onPetCat(activeCat.id);
    triggerReaction(
      'happy',
      isEn
        ? `Purr~ ${activeCat.name} loves the pets! (+8 Happiness)`
        : `เมี้ยว~ ${activeCat.name} อารมณ์ดีมาก (+8 ความสุข)`
    );
  };

  const handleLivingRoomSelect = (catId: string) => {
    setSelectedCatId(catId);
    setEditingName(false);
    const target = cats.find((c) => c.id === catId);
    if (target?.unlocked) {
      onPetCat(catId);
      setPettedRoomCatId(catId);
      setTimeout(() => setPettedRoomCatId(null), 1600);
    }
  };

  const handleStartRename = () => {
    if (!activeCat) return;
    setDraftName(activeCat.name);
    setEditingName(true);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCat) return;
    if (draftName.trim()) {
      onRenameCat(activeCat.id, draftName.trim());
      onActionToast?.(
        isEn ? 'Cat name updated' : 'เปลี่ยนชื่อน้องแมวเรียบร้อยแล้ว',
        draftName.trim()
      );
    }
    setEditingName(false);
  };

  return (
    <div className="space-y-6">
      {/* Header + Per-Cat Isolated Food Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{isEn ? 'My Cat Sanctuary' : 'บ้านแมวของฉัน'}</h1>
          <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
            {isEn
              ? 'Each goal earns food exclusively for its companion cat — decorate their room with Milestone coins.'
              : 'แต้มอาหารจากแต่ละเป้าหมายจะเก็บแยกเฉพาะตัวแมวของเป้าหมายนั้น (ไม่ให้อาหารข้ามตัว)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div className="px-3.5 py-2.5 rounded-2xl bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/35 flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A]" />
            <div>
              <div className="text-[11px] text-[#8F5B14] dark:text-[#DFB36D]">
                {isEn ? 'Milestone Coins' : 'เหรียญ Milestone'}
              </div>
              <div className="text-sm font-mono-num font-semibold text-[#7A4A0B] dark:text-[#F6C87A]">
                {availableMilestoneCoins.toLocaleString(locale)} {isEn ? 'coins' : 'เหรียญ'}
              </div>
            </div>
          </div>
          <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center gap-2">
            <Fish className="w-4 h-4 text-[#C26D27]" />
            <div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {activeCat
                  ? isEn
                    ? `${activeCat.unlocked ? activeCat.name : 'This cat'}'s Food`
                    : `อาหารของ ${activeCat.unlocked ? activeCat.name : 'ตัวนี้'}`
                  : isEn
                  ? 'Total Cat Food'
                  : 'อาหารแมวรวม'}
              </div>
              <div className="text-sm font-mono-num font-semibold">
                {(activeCat ? activeCatFood : foodUnits).toLocaleString(locale)}{' '}
                {isEn ? 'units' : 'หน่วย'}
              </div>
            </div>
          </div>
          <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10">
            <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'Points' : 'แต้มสะสม'}
            </div>
            <div className="text-sm font-mono-num font-semibold">
              {points.toLocaleString(locale)} {isEn ? 'pts' : 'แต้ม'}
            </div>
          </div>
        </div>
      </div>

      {/* Assistant Challenge Prompt if any cat became chubby/overfed */}
      {chubbyCatsNeedingPrompt.length > 0 && (
        <section
          aria-label={isEn ? 'Goal Upgrade Suggestion' : 'คำแนะนำจากผู้ช่วยเรื่องเป้าหมาย'}
          className="rounded-3xl bg-[#FFF6E9] dark:bg-[#262015] border border-[#D9822B]/35 p-4 sm:p-5 space-y-3"
        >
          {chubbyCatsNeedingPrompt.map((chubbyCat) => {
            const linkedGoal = goals.find((g) => g.id === chubbyCat.goalId);
            return (
              <div
                key={chubbyCat.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[#D9822B]/15 text-[#C26D27] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#C26D27]">
                      {isEn
                        ? 'Your cat is getting pleasantly chubby!'
                        : 'ผู้ช่วยสังเกตว่าน้องเริ่มอ้วนตุ้ยนุ้ยแล้ว!'}
                    </div>
                    <p className="text-sm font-medium mt-0.5 leading-snug">
                      {isEn ? (
                        <>
                          {chubbyCat.name} earned so many rewards from{' '}
                          <strong>&ldquo;{linkedGoal?.title || chubbyCat.goalTitle}&rdquo;</strong>.
                          Ready to gently level up this goal?
                        </>
                      ) : (
                        <>
                          {chubbyCat.name} ได้รับรางวัลจากเป้าหมาย{' '}
                          <strong>&ldquo;{linkedGoal?.title || chubbyCat.goalTitle}&rdquo;</strong>{' '}
                          เยอะจนอ้วนกลมเลย อยากลองปรับเป้าหมายให้ท้าทายขึ้นไหม?
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {linkedGoal && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onChallengeGoalUpgrade(linkedGoal.id);
                          onActionToast?.(
                            isEn ? 'Goal target leveled up +25%' : 'ปรับเป้าหมายท้าทายขึ้น +25% แล้ว',
                            linkedGoal.title
                          );
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F] whitespace-nowrap"
                      >
                        {isEn ? 'Level Up +25%' : 'เพิ่มความท้าทาย +25%'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditGoal(linkedGoal)}
                        className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs font-medium whitespace-nowrap"
                      >
                        {isEn ? 'Edit Target' : 'ปรับเป้าหมายเอง'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onDismissChubbyChallenge(chubbyCat.id)}
                    className="min-h-[38px] px-2.5 rounded-xl text-xs text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    {isEn ? 'Later' : 'ไว้ทีหลัง'}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Illustrated Cozy Living Room with ALL Cats & Placed Toys/Furniture */}
      <div ref={livingRoomRef} data-tour="cat-living-room" className="scroll-mt-20">
        <CatLivingRoom
          cats={cats}
          goals={goals}
          selectedCatId={activeCat?.id || ''}
          onSelectCat={handleLivingRoomSelect}
          onPetCat={onPetCat}
          onFeedCat={onFeedCat}
          onNavigateGoals={onNavigateGoals}
          pettedCatId={pettedRoomCatId}
          placedItems={placedRoomItems}
          sparkleItemId={sparkleItemId}
          language={language}
        />
      </div>

      {/* Cat Switcher Row */}
      {cats.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
          {cats.map((cat) => {
            const active = activeCat?.id === cat.id;
            const coatMeta = CAT_COATS[cat.coat];
            const catStage = getCatStageInfo(cat.xp);
            const chubby = isCatChubby(cat);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCatId(cat.id);
                  setEditingName(false);
                }}
                className={`min-h-[58px] pl-2.5 pr-4 py-1.5 rounded-2xl border flex items-center gap-2.5 shrink-0 transition-colors ${
                  active
                    ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                    : 'bg-white dark:bg-[#17211C] border-black/8 dark:border-white/10 hover:border-black/20'
                }`}
              >
                <CatSvg
                  coat={cat.coat}
                  stage={catStage.stage}
                  chubby={chubby}
                  locked={!cat.unlocked}
                  size={42}
                />
                <div className="text-left">
                  <div className="text-xs font-semibold leading-tight flex items-center gap-1.5">
                    <span>
                      {cat.unlocked
                        ? cat.name
                        : isEn
                        ? 'Mystery Cat'
                        : 'น้องแมวปริศนา'}
                    </span>
                    {chubby && (
                      <span className="text-[10px] font-medium text-[#EC9D72]">
                        · {isEn ? 'Chubby' : 'อ้วนตุ้ย'}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] font-mono-num ${
                      active ? 'text-white/85' : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {cat.unlocked
                      ? `${isEn ? coatMeta.nameEn : coatMeta.nameTh} · ${isEn ? 'Food' : 'อาหาร'} ${(cat.foodUnits ?? 0).toLocaleString(locale)}`
                      : isEn
                      ? 'Locked'
                      : 'ยังไม่ปลดล็อค'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Tamagotchi Stage Card */}
      {activeCat && stageInfo ? (
        !activeCat.unlocked ? (
          <section className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-stretch">
            <div className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 flex flex-col justify-between overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? `${DIMENSION_MAP[activeCat.dimension].labelEn} · Mystery Breed`
                      : `${DIMENSION_MAP[activeCat.dimension].labelTh} · สายพันธุ์ปริศนา`}
                  </div>
                  <h2 className="text-xl font-semibold mt-0.5">
                    {isEn ? 'Mystery Cat (Locked)' : 'น้องแมวปริศนา (รอปลดล็อค)'}
                  </h2>
                </div>
                <span className="text-xs font-medium text-[#C26D27]">
                  {isEn ? 'Not started yet' : 'ยังไม่เริ่มเป้าหมาย'}
                </span>
              </div>

              <div className="my-5 rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-dashed border-black/15 dark:border-white/15 min-h-[240px] flex flex-col items-center justify-center p-6 text-center gap-3 overflow-hidden">
                <CatSvg coat={activeCat.coat} stage={1} locked size={156} />
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] max-w-sm leading-relaxed">
                  {isEn
                    ? 'Log your first progress on this goal to reveal this mystery cat and invite them into your sanctuary!'
                    : 'ยังไม่มีใครรู้ว่าน้องแมวตัวนี้หน้าตาและสีขนเป็นแบบไหน ลองไปเริ่มต้นทำเป้าหมายให้เกิดความคืบหน้าครั้งแรกเพื่อปลดล็อค!'}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 text-xs text-[#5E6B63] dark:text-[#98A69D] pt-1 border-t border-black/6 dark:border-white/8">
                <div className="truncate">
                  {isEn ? 'Linked Goal: ' : 'เป้าหมายคู่ใจ: '}
                  <strong className="text-[#1A2620] dark:text-white">
                    {activeGoal?.title || activeCat.goalTitle}
                  </strong>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <h3 className="text-base font-semibold">
                  {isEn ? 'How to Unlock This Cat' : 'วิธีปลดล็อคน้องแมวตัวใหม่'}
                </h3>
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {isEn ? (
                    <>
                      Your goal <strong>{activeGoal?.title || activeCat.goalTitle}</strong> is at 0%.
                      Log your very first entry to:
                    </>
                  ) : (
                    <>
                      เป้าหมาย <strong>{activeGoal?.title || activeCat.goalTitle}</strong> ยังไม่มีความคืบหน้า (0%) เมื่อคุณลงมือทำและบันทึกความคืบหน้าครั้งแรก:
                    </>
                  )}
                </p>
                <ul className="space-y-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  <li>
                    •{' '}
                    {isEn
                      ? 'Reveal your companion cat’s coat and breed'
                      : 'เผยโฉมหน้าและสายพันธุ์จริงของน้องแมวประจำเป้าหมาย'}
                  </li>
                  <li>
                    •{' '}
                    {isEn
                      ? 'Receive +30 goal-specific cat food & +35 bonus points'
                      : 'รับอาหารเฉพาะของตัวนี้ทันที +30 หน่วย และ +35 แต้ม'}
                  </li>
                  <li>
                    •{' '}
                    {isEn
                      ? 'Name, feed, pet, and watch them grow across 4 stages'
                      : 'สามารถตั้งชื่อ ให้อาหาร และลูบหัวเลี้ยงดูให้น้องเติบโตได้'}
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onNavigateGoals}
                className="w-full min-h-[46px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center justify-center gap-2"
              >
                <Target className="w-4 h-4" />
                <span>{isEn ? 'Log Progress to Unlock' : 'ไปบันทึกความคืบหน้าเพื่อปลดล็อค'}</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-stretch">
            {/* Interactive Animated Stage */}
            <div className="lg:col-span-3 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? `${DIMENSION_MAP[activeCat.dimension].labelEn} · ${CAT_COATS[activeCat.coat].breedEn}`
                      : `${DIMENSION_MAP[activeCat.dimension].labelTh} · ${CAT_COATS[activeCat.coat].breedTh}`}
                  </div>
                  {editingName ? (
                    <form onSubmit={handleSaveRename} className="flex items-center gap-2 mt-1">
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        maxLength={24}
                        autoFocus
                        className="h-9 px-3 rounded-xl border border-black/15 dark:border-white/20 bg-white dark:bg-[#101714] text-sm font-semibold"
                      />
                      <button
                        type="submit"
                        aria-label={isEn ? 'Save cat name' : 'บันทึกชื่อแมว'}
                        className="h-9 px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Save' : 'บันทึก'}</span>
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2 mt-0.5">
                      <h2 className="text-xl font-semibold">{activeCat.name}</h2>
                      {activeCatChubby && (
                        <span className="text-xs font-medium text-[#C26D27]">
                          · {isEn ? 'Chubby' : 'อ้วนตุ้ยนุ้ย'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleStartRename}
                        aria-label={isEn ? 'Rename cat' : 'เปลี่ยนชื่อแมว'}
                        className="p-1.5 rounded-lg text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {isEn ? stageInfo.labelEn : stageInfo.labelTh}
                  </div>
                  <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? `${activeCat.mealsEaten} meals eaten` : `${activeCat.mealsEaten} มื้อที่กินแล้ว`}
                  </div>
                </div>
              </div>

              {/* Cozy Cat Playroom Area */}
              <div className="my-5 rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-black/6 dark:border-white/8 min-h-[240px] flex flex-col items-center justify-center p-4 relative overflow-hidden">
                <div className="w-44 h-6 rounded-full bg-[#E8DEC8]/70 dark:bg-white/5 absolute bottom-5" />

                {reactionText && (
                  <div className="mb-2 px-3.5 py-1.5 rounded-2xl bg-white dark:bg-[#1D2822] border border-black/10 dark:border-white/15 text-xs font-medium shadow-sm text-center max-w-xs relative z-10">
                    {reactionText}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handlePet}
                  title={isEn ? 'Tap to pet your cat' : 'แตะเพื่อลูบหัวเล่นกับน้องแมว'}
                  className="cursor-pointer transition-transform active:scale-95 focus:outline-none relative z-10"
                >
                  <CatSvg
                    coat={activeCat.coat}
                    stage={stageInfo.stage}
                    animState={effectiveAnim}
                    chubby={activeCatChubby}
                    size={172}
                  />
                </button>

                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-1 relative z-10">
                  {isEn
                    ? 'Tap your cat anytime to give them gentle pets'
                    : 'แตะที่ตัวน้องแมวเพื่อลูบหัวเล่นด้วยได้ตลอดเวลา'}
                </p>
              </div>

              {/* Linked Goal Info + Share Cat Button */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5E6B63] dark:text-[#98A69D] pt-2 border-t border-black/6 dark:border-white/8">
                <div className="truncate flex-1 min-w-0">
                  {isEn ? 'Dedicated Goal: ' : 'เป้าหมายเฉพาะของตัวนี้: '}
                  <strong className="text-[#1A2620] dark:text-white">
                    {activeGoal?.title || activeCat.goalTitle}
                  </strong>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onShareCat && (
                    <button
                      type="button"
                      onClick={() => onShareCat(activeCat)}
                      aria-label={t.shareCatBtn}
                      title={t.shareCatBtn}
                      className="min-h-[38px] min-w-[38px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 flex items-center justify-center hover:border-[#2F6B4F]"
                    >
                      <Share2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onNavigateGoals}
                    className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Log Goal Progress →' : 'ไปเพิ่มความคืบหน้า →'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Panel: Tamagotchi Stats & Isolated Feeding Controls */}
            <div className="lg:col-span-2 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">
                    {isEn ? `${activeCat.name}'s Growth` : `สถานะการเติบโตของ ${activeCat.name}`}
                  </h3>
                  <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? `Stage ${stageInfo.stage}/4` : `ระยะ ${stageInfo.stage}/4`}
                  </span>
                </div>

                {/* Growth XP Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? `Growth (${stageInfo.labelEn})` : `พลังเติบโต (${stageInfo.labelTh})`}
                    </span>
                    <span className="font-mono-num font-semibold">
                      {stageInfo.nextXp
                        ? `${activeCat.xp} / ${stageInfo.nextXp} XP`
                        : isEn
                        ? `${activeCat.xp} XP (Max)`
                        : `${activeCat.xp} XP (โตเต็มวัยแล้ว)`}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2F6B4F] transition-all duration-300"
                      style={{
                        width: `${
                          stageInfo.nextXp
                            ? Math.min(
                                100,
                                Math.round(
                                  ((activeCat.xp - stageInfo.minXp) /
                                    Math.max(1, stageInfo.nextXp - stageInfo.minXp)) *
                                    100
                                )
                              )
                            : 100
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? stageInfo.descriptionEn : stageInfo.descriptionTh}
                  </p>
                </div>

                {/* Fullness Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Fullness' : 'ความอิ่มท้อง'}
                    </span>
                    <span className="font-mono-num font-semibold">
                      {activeCat.fullness}%{activeCatChubby ? (isEn ? ' (Chubby)' : ' (อ้วนตุ้ย)') : ''}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#D9822B] transition-all duration-300"
                      style={{ width: `${activeCat.fullness}%` }}
                    />
                  </div>
                  {activeCat.fullness >= 85 && (
                    <p className="text-[11px] text-[#C26D27]">
                      {activeCatChubby
                        ? isEn
                          ? 'Your cat is happily plump! Consider leveling up this goal for a fresh challenge.'
                          : 'น้องได้รับรางวัลเยอะจนอ้วนกลมแล้ว ลองขยับเป้าหมายให้ท้าทายขึ้นดูสิ!'
                        : isEn
                        ? 'Very full already — extra treats will make them adorably chubby!'
                        : 'อิ่มมากแล้ว — ถ้ายังให้อาหารเพิ่ม น้องจะเริ่มอ้วนตุ้ยนุ้ย!'}
                    </p>
                  )}
                </div>

                {/* Happiness Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Happiness & Health' : 'ความสุขและสุขภาพ'}
                    </span>
                    <span className="font-mono-num font-semibold">{activeCat.happiness}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C44D6D] transition-all duration-300"
                      style={{ width: `${activeCat.happiness}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Goal-Isolated Feeding & Care Buttons */}
              <div className="space-y-2.5 pt-2 border-t border-black/6 dark:border-white/8">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-[#2F6B4F]" />
                    <span>{isEn ? 'Feed (Goal-Specific Food)' : 'ให้อาหาร (เฉพาะจากเป้านี้)'}</span>
                  </span>
                  <span className="font-mono-num text-[#C26D27] font-semibold">
                    {isEn
                      ? `${activeCatFood.toLocaleString(locale)} units`
                      : `มี ${activeCatFood.toLocaleString(locale)} หน่วย`}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {(['snack', 'treat', 'meal', 'feast'] as FeedPortionType[]).map((key) => {
                    const portion = FOOD_PORTIONS[key];
                    const affordable = activeCatFood >= portion.cost;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!affordable}
                        onClick={() => handleFeed(key)}
                        className={`min-h-[46px] px-4 rounded-2xl border text-left flex items-center justify-between transition-colors ${
                          affordable
                            ? 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 hover:border-[#2F6B4F] hover:bg-[#2F6B4F]/8'
                            : 'opacity-45 border-black/8 dark:border-white/8 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-medium">
                            {isEn ? portion.labelEn : portion.labelTh}
                          </div>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                            {isEn
                              ? `Fullness +${portion.fullnessGain}% · +${portion.xpGain} XP`
                              : `อิ่ม +${portion.fullnessGain}% · โต +${portion.xpGain} XP`}
                          </div>
                        </div>
                        <span className="text-xs font-mono-num font-semibold text-[#C26D27] shrink-0">
                          -{portion.cost} {isEn ? 'u' : 'หน่วย'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handlePet}
                  className="w-full min-h-[44px] rounded-2xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F] transition-colors flex items-center justify-center gap-2"
                >
                  <Heart className="w-4 h-4" />
                  <span>
                    {isEn ? `Pet ${activeCat.name} (Free)` : `ลูบหัวเล่นกับ ${activeCat.name} (ฟรี)`}
                  </span>
                </button>
              </div>
            </div>
          </section>
        )
      ) : (
        <div className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#2F6B4F] mx-auto" />
          <h3 className="text-base font-semibold">
            {isEn ? 'No cats in your sanctuary yet' : 'ยังไม่มีน้องแมวในบ้าน'}
          </h3>
          <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'Create your first goal to adopt a companion kitten.'
              : 'ตั้งเป้าหมายแรกของคุณเพื่อรับลูกแมวประจำเป้าหมายมาดูแลได้เลย'}
          </p>
          <button
            type="button"
            onClick={() => onOpenOnboarding()}
            className="min-h-[44px] px-5 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium"
          >
            {isEn ? 'Set Goal & Adopt a Cat' : 'ตั้งเป้าหมายและรับน้องแมว'}
          </button>
        </div>
      )}

      {/* Milestone Coin Cat Room Shop & Decor */}
      <section
        aria-label={isEn ? 'Cat Room Toy & Decor Shop' : 'ร้านของเล่นและอุปกรณ์ตกแต่งห้องแมว'}
        className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A]" />
              <span>
                {isEn ? 'Cat Toy & Living Room Shop' : 'ร้านของเล่น & อุปกรณ์แต่งห้องแมว'}
              </span>
            </h2>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
              {isEn
                ? 'Spend Milestone coins on toys & cozy furniture. Purchased items appear immediately in the living room above!'
                : 'ใช้เหรียญที่ปลดล็อคจาก Milestones มาซื้อของแต่งห้องนั่งเล่นให้น้องแมวได้เลย ของที่ซื้อจะเด้งไปวางในห้องนั่งเล่นด้านบนพร้อมเอฟเฟกต์ปิ๊งๆ ทันที'}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-mono-num font-semibold text-[#9A6012] dark:text-[#F0B45A] bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/35 px-3 py-1.5 rounded-xl self-start sm:self-auto">
            <Coins className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? `Balance: ${availableMilestoneCoins.toLocaleString(locale)} coins`
                : `คงเหลือ ${availableMilestoneCoins.toLocaleString(locale)} เหรียญ`}
            </span>
          </div>
        </div>

        {shopFeedback && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-medium flex items-center justify-between gap-2">
            <span>{shopFeedback}</span>
            <button
              type="button"
              onClick={() =>
                livingRoomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }
              className="underline font-semibold shrink-0"
            >
              {isEn ? 'View Room ↑' : 'ดูในห้องแมว ↑'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CAT_ROOM_SHOP_ITEMS.map((item) => {
            const isOwned = ownedRoomItems.includes(item.id);
            const isPlaced = placedRoomItems.includes(item.id);
            const canAfford = availableMilestoneCoins >= item.priceCoins;
            const itemName = isEn ? item.nameEn : item.nameTh;
            const itemDesc = isEn ? item.descEn : item.descTh;

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  isOwned
                    ? 'bg-[#FAF8F4] dark:bg-white/[0.04] border-[#2F6B4F]/30'
                    : 'bg-transparent border-black/8 dark:border-white/10'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {item.emoji}
                    </span>
                    <span className="text-[11px] font-mono-num font-semibold text-[#9A6012] dark:text-[#F0B45A] inline-flex items-center gap-0.5">
                      <Coins className="w-3 h-3" />
                      <span>{item.priceCoins}</span>
                    </span>
                  </div>
                  <div className="text-sm font-semibold leading-snug">{itemName}</div>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                    {itemDesc}
                  </p>
                </div>

                {isOwned ? (
                  <button
                    type="button"
                    onClick={() => {
                      const willPlace = !isPlaced;
                      onTogglePlaceRoomItem?.(item.id);
                      if (willPlace) {
                        triggerRoomSparkle(item.id);
                        onActionToast?.(
                          isEn ? `Placed ${itemName} in room` : `วาง "${itemName}" ในห้องแมวแล้ว`,
                          isEn ? 'Check out the living room!' : 'ดูเอฟเฟกต์ปิ๊งๆ ในห้องนั่งเล่นได้เลย'
                        );
                      } else {
                        onActionToast?.(
                          isEn ? `Stored ${itemName}` : `เก็บ "${itemName}" เข้าคลังแล้ว`
                        );
                      }
                    }}
                    className={`w-full min-h-[38px] rounded-xl text-xs font-medium transition-colors ${
                      isPlaced
                        ? 'bg-[#2F6B4F] text-white hover:bg-[#25573F]'
                        : 'bg-[#FAF8F4] dark:bg-white/10 border border-black/10 dark:border-white/15 hover:border-[#2F6B4F]'
                    }`}
                  >
                    {isPlaced
                      ? isEn
                        ? 'Placed in Room (Tap to store)'
                        : 'วางอยู่ในห้องแล้ว (แตะเพื่อเก็บ)'
                      : isEn
                      ? 'Place in Living Room'
                      : 'วางในห้องนั่งเล่น'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford || !onBuyRoomItem}
                    onClick={() => {
                      if (!onBuyRoomItem) return;
                      const ok = onBuyRoomItem(item.id);
                      if (ok) {
                        const feedbackMsg = isEn
                          ? `Bought "${itemName}"! Placed in your cat living room.`
                          : `ซื้อ "${itemName}" เรียบร้อยแล้ว! วางในห้องนั่งเล่นให้น้องแมวแล้วนะ`;
                        setShopFeedback(feedbackMsg);
                        setTimeout(() => setShopFeedback(''), 4200);
                        triggerRoomSparkle(item.id);
                        onActionToast?.(
                          isEn ? `Purchased ${itemName}! ✨` : `ซื้อ "${itemName}" สำเร็จ! ✨`,
                          isEn ? 'Placed in the Cat Living Room' : 'เด้งไปวางในห้องแมวพร้อมประกายปิ๊งๆ แล้ว'
                        );
                      }
                    }}
                    className={`w-full min-h-[38px] rounded-xl text-xs font-medium transition-colors ${
                      canAfford
                        ? 'bg-[#B5721A] text-white hover:bg-[#965C12]'
                        : 'bg-black/5 dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    {canAfford
                      ? isEn
                        ? `Redeem (${item.priceCoins} coins)`
                        : `แลกซื้อ (${item.priceCoins} เหรียญ)`
                      : isEn
                      ? `Need ${item.priceCoins - availableMilestoneCoins} more coins`
                      : `ต้องการอีก ${item.priceCoins - availableMilestoneCoins} เหรียญ`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6 Dimensions Coat Collection Guide */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              {isEn ? 'Cat Breeds by Life Dimension' : 'สายพันธุ์แมวตามหัวข้อเป้าหมาย'}
            </h2>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Each life dimension has a unique cat coat. Rewards from a goal only feed that goal’s cat.'
                : 'แต่ละมิติชีวิตมีลายแมวเฉพาะตัว รางวัลของเป้าหมายไหนก็จะเป็นอาหารสำหรับแมวตัวนั้นเท่านั้น'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {DIMENSIONS.map((dim) => {
            const coatMeta = CAT_COATS[dim.defaultCatCoat];
            const owned = cats.filter((c) => c.dimension === dim.id);
            const unlockedOwned = owned.filter((c) => c.unlocked);
            const isDimUnlocked = unlockedOwned.length > 0;
            const highestStage = unlockedOwned.reduce(
              (max, c) => Math.max(max, getCatStageInfo(c.xp).stage),
              0
            );
            return (
              <div
                key={dim.id}
                className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 flex flex-col items-center text-center justify-between gap-2 overflow-hidden"
              >
                <div className="text-xs font-medium" style={{ color: dim.accentHex }}>
                  {isEn ? dim.labelEn : dim.labelTh}
                </div>
                <CatSvg
                  coat={dim.defaultCatCoat}
                  stage={(highestStage || 1) as 1 | 2 | 3 | 4}
                  locked={!isDimUnlocked}
                  size={74}
                />
                <div>
                  <div className="text-xs font-semibold">
                    {isDimUnlocked
                      ? isEn
                        ? coatMeta.nameEn
                        : coatMeta.nameTh
                      : isEn
                      ? 'Mystery Cat'
                      : 'น้องแมวปริศนา'}
                  </div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                    {isDimUnlocked
                      ? isEn
                        ? `${unlockedOwned.length} adopted`
                        : `เลี้ยงอยู่ ${unlockedOwned.length} ตัว`
                      : owned.length > 0
                      ? isEn
                        ? 'Log first progress'
                        : 'รอเริ่มเป้าครั้งแรก'
                      : isEn
                      ? 'Not unlocked yet'
                      : 'ยังไม่ได้ปลดล็อค'}
                  </div>
                </div>
                {isDimUnlocked ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCatId(unlockedOwned[0].id)}
                    className="w-full min-h-[34px] rounded-xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-medium flex items-center justify-center gap-1"
                  >
                    <Target className="w-3 h-3" />
                    <span>{isEn ? 'Care' : 'ดูแลน้อง'}</span>
                  </button>
                ) : owned.length > 0 ? (
                  <button
                    type="button"
                    onClick={onNavigateGoals}
                    className="w-full min-h-[34px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] font-medium"
                  >
                    {isEn ? 'Log to Unlock' : 'ทำเป้าเพื่อปลดล็อค'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenOnboarding(dim.id)}
                    className="w-full min-h-[34px] rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] font-medium"
                  >
                    {isEn ? '+ Add Goal' : '+ ตั้งเป้าเพิ่ม'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
