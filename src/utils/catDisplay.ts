import {
  CAT_CHUBBY_BODY_THRESHOLD,
  CAT_SLIM_BODY_THRESHOLD,
  DEFAULT_CAT_BODY_SCORE,
  SECRET_CAT_MAP,
  getBondingInfo,
  getCatAgeStageFromProgress,
  getCatBodyConditionLabel,
  getCatBodyScore,
  getCatCoatMeta,
  getCatPlumpness,
  getCatStageInfo,
  getEffectiveCatGoalProgressPercent,
  getSecretCatGrowthProgressPercent,
  type CatAgeStageInfo,
  type CatBodyCondition,
} from '../data/dimensions';
import { computeCoopGoalCatStats } from '../services/familySyncService';
import type {
  CatCoat,
  CatStage,
  CompanionCat,
  FamilyCatCareState,
  FamilySharedGoal,
  Goal,
  SecretCatId,
} from '../types/journal';

export interface CatDisplayProfile {
  id: string;
  name: string;
  coat: CatCoat;
  secretId?: SecretCatId;
  isSecret: boolean;
  locked: boolean;
  /** Full breed name (Secret cat breed first, fallback to CAT_COATS breed). */
  breedLabel: string;
  /** Short display name of coat/breed (Secret cat breed first, fallback to CAT_COATS name). */
  coatShortLabel: string;
  /** Optional special badge text for secret cats (e.g. "✨ พิเศษ"). */
  specialBadgeLabel?: string;
  stage: CatStage;
  stageLabel: string;
  level: number;
  /** Standardized level label across all screens: "Lv.X". */
  levelLabel: string;
  bondXp: number;
  bondingInfo?: ReturnType<typeof getBondingInfo>;
  bodyScore: number;
  bodyCondition: CatBodyCondition;
  bodyConditionLabel: string;
  chubby: boolean;
  thin: boolean;
  fullness: number;
  happiness: number;
  /** Canonical overall health score: Math.round((fullness + happiness) / 2). */
  healthPct: number;
  plumpness: number;
  /**
   * Canonical growth progress (0–100) controlling cat growth scale (0.70x / 0.85x / 1.00x + 👑).
   * - `undefined` only for locked cats.
   * - Computed via `getEffectiveCatGoalProgressPercent(cat, goals, allCats)` for both regular & secret cats.
   */
  progressPercent?: number;
  ageStage: CatAgeStageInfo;
  variantSeed: string;
}

export interface ResolveCatDisplayOptions {
  cat?: CompanionCat | null;
  fallbackGoal?: Goal | null;
  goals?: Goal[];
  allCats?: CompanionCat[];
  isEn?: boolean;
  isThinCare?: boolean;
  isRunaway?: boolean;
}

/**
 * Single Source of Truth matching CatSanctuaryView (บ้านแมว) for resolving
 * sprite identity, breed name, level, body condition, and age growth scale.
 */
export function resolveCatDisplayProfile(
  options: ResolveCatDisplayOptions
): CatDisplayProfile {
  const {
    cat,
    fallbackGoal,
    goals,
    allCats,
    isEn = false,
    isThinCare = false,
    isRunaway = false,
  } = options;

  const coatMeta = getCatCoatMeta(cat?.coat || fallbackGoal?.catCoat);
  const rawSecretId = cat?.secretId;
  const secretMeta = rawSecretId ? SECRET_CAT_MAP[rawSecretId] : undefined;
  const isSecret = Boolean(cat?.isSecret || secretMeta);
  const secretId: SecretCatId | undefined = secretMeta ? secretMeta.id : rawSecretId;

  const locked = cat
    ? !cat.unlocked
    : (fallbackGoal?.currentProgress ?? 0) <= 0;

  const breedLabel = secretMeta
    ? isEn
      ? secretMeta.breedEn
      : secretMeta.breedTh
    : isEn
    ? coatMeta.breedEn
    : coatMeta.breedTh;

  const coatShortLabel = secretMeta
    ? isEn
      ? secretMeta.breedEn
      : secretMeta.breedTh
    : isEn
    ? coatMeta.nameEn
    : coatMeta.nameTh;

  const specialBadgeLabel = isSecret
    ? isEn
      ? '✨ Special'
      : '✨ พิเศษ'
    : undefined;

  const safeXp = Number.isFinite(Number(cat?.xp)) ? Math.max(0, Number(cat?.xp)) : 0;
  const safeBondXp = Number.isFinite(Number(cat?.bondingXp)) ? Math.max(0, Number(cat?.bondingXp)) : 0;
  const stageInfo = getCatStageInfo(isSecret ? safeBondXp : safeXp);
  const bondingInfo = isSecret ? getBondingInfo(safeBondXp) : undefined;

  const stage: CatStage = locked ? 1 : stageInfo.stage;
  const level = isSecret
    ? bondingInfo?.level ?? Math.max(1, cat?.bondingLevel ?? 1)
    : stage;
  const levelLabel = `Lv.${level}`;
  const stageLabel = isSecret
    ? levelLabel
    : isEn
    ? stageInfo.labelEn
    : stageInfo.labelTh;
  const bondXp = isSecret ? safeBondXp : safeXp;

  // Secret cats stay balanced (bodyScore = 50, healthy & cheerful) matching CatSanctuaryView.
  // Regular & runaway cats always use their real fullness and happiness values (matching the Cat Modal).
  const rawFullness = Number.isFinite(Number(cat?.fullness)) ? Number(cat?.fullness) : 70;
  const rawHappiness = Number.isFinite(Number(cat?.happiness)) ? Number(cat?.happiness) : 70;
  const fullness = isSecret
    ? 100
    : Math.min(100, Math.max(0, Math.round(rawFullness)));
  const happiness = isSecret
    ? Math.max(100, Math.min(100, Math.max(0, Math.round(rawHappiness))))
    : Math.min(100, Math.max(0, Math.round(rawHappiness)));

  const bodyScore =
    isSecret || !cat ? DEFAULT_CAT_BODY_SCORE : getCatBodyScore(cat);

  const chubby =
    !isSecret &&
    !locked &&
    !isRunaway &&
    bodyScore > CAT_CHUBBY_BODY_THRESHOLD;

  const thin =
    !isSecret &&
    !locked &&
    !isRunaway &&
    (Boolean(isThinCare) || bodyScore < CAT_SLIM_BODY_THRESHOLD);

  const bodyCondition: CatBodyCondition =
    isSecret || locked
      ? 'healthy'
      : thin
      ? 'slim'
      : chubby
      ? 'chubby'
      : 'healthy';

  const bodyConditionLabel = getCatBodyConditionLabel(bodyCondition, isEn);

  const plumpness =
    isSecret || locked || isRunaway || !cat
      ? 0
      : getCatPlumpness(cat, thin);

  // Compute growth progress uniformly via getEffectiveCatGoalProgressPercent for all unlocked cats.
  let progressPercent: number | undefined;
  if (locked) {
    progressPercent = undefined;
  } else if (cat) {
    const effectiveGoals =
      goals && goals.length > 0
        ? goals
        : fallbackGoal
        ? [fallbackGoal]
        : [];
    progressPercent = getEffectiveCatGoalProgressPercent(cat, effectiveGoals, allCats);
  } else {
    progressPercent = 0;
  }

  const ageStage = getCatAgeStageFromProgress(progressPercent ?? 0);

  const name = locked
    ? isEn
      ? 'Mystery Cat'
      : 'น้องแมวปริศนา'
    : cat?.name?.trim() ||
      (secretMeta
        ? isEn
          ? secretMeta.nameEn
          : secretMeta.nameTh
        : isEn
        ? coatMeta.defaultNameEn
        : coatMeta.defaultNameTh);

  return {
    id: cat?.id || fallbackGoal?.id || coatMeta.id,
    name,
    coat: coatMeta.id,
    secretId,
    isSecret,
    locked,
    breedLabel,
    coatShortLabel,
    specialBadgeLabel,
    stage,
    stageLabel,
    level,
    levelLabel,
    bondXp,
    bondingInfo,
    bodyScore,
    bodyCondition,
    bodyConditionLabel,
    chubby,
    thin,
    fullness,
    happiness,
    healthPct: Math.round((fullness + happiness) / 2),
    plumpness,
    progressPercent,
    ageStage,
    variantSeed: cat?.id || fallbackGoal?.id || coatMeta.id,
  };
}

export interface ResolveFamilyGoalCatDisplayOptions {
  goal: FamilySharedGoal;
  care?: FamilyCatCareState;
  isEn?: boolean;
}

/**
 * Single Source of Truth for Family Co-op Goal Cats across Dashboard, Goals,
 * Family Space, and Sanctuary Park.
 */
export function resolveFamilyGoalCatDisplayProfile(
  options: ResolveFamilyGoalCatDisplayOptions
): CatDisplayProfile {
  const { goal, care, isEn = false } = options;
  const coatMeta = getCatCoatMeta(goal.catCoat);
  const stats = computeCoopGoalCatStats(goal, care);
  const locked = (Number(goal.currentTotal) || 0) <= 0;

  const chubby = !locked && stats.bodyScore > CAT_CHUBBY_BODY_THRESHOLD;
  const thin = !locked && (stats.isHungry || stats.bodyScore < CAT_SLIM_BODY_THRESHOLD);
  const bodyCondition: CatBodyCondition = locked
    ? 'healthy'
    : thin
    ? 'slim'
    : chubby
    ? 'chubby'
    : 'healthy';
  const bodyConditionLabel = getCatBodyConditionLabel(bodyCondition, isEn);
  const progressPercent = locked ? undefined : stats.growthProgress;
  const ageStage = getCatAgeStageFromProgress(progressPercent ?? 0);

  const name = locked
    ? isEn
      ? 'Mystery Family Cat'
      : 'น้องแมวปริศนา'
    : goal.catName?.trim() ||
      (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh);

  return {
    id: `family-${goal.id}`,
    name,
    coat: coatMeta.id,
    secretId: undefined,
    isSecret: false,
    locked,
    breedLabel: isEn ? coatMeta.breedEn : coatMeta.breedTh,
    coatShortLabel: isEn ? coatMeta.nameEn : coatMeta.nameTh,
    stage: locked ? 1 : stats.stage,
    stageLabel: `Lv.${stats.level}`,
    level: stats.level,
    levelLabel: `Lv.${stats.level}`,
    bondXp: stats.totalXp,
    bodyScore: stats.bodyScore,
    bodyCondition,
    bodyConditionLabel,
    chubby,
    thin,
    fullness: stats.fullness,
    happiness: stats.happiness,
    healthPct: Math.round((stats.fullness + stats.happiness) / 2),
    plumpness: thin ? -0.5 : chubby ? 0.9 : 0.2,
    progressPercent,
    ageStage,
    variantSeed: goal.id,
  };
}

export function resolveSecretCatDisplayProfile(options: {
  secretId: SecretCatId;
  isEn?: boolean;
  locked?: boolean;
  bondingXp?: number;
  name?: string;
}): CatDisplayProfile {
  const { secretId, isEn = false, locked = false, bondingXp = 0, name } = options;
  const meta = SECRET_CAT_MAP[secretId];
  const coatMeta = getCatCoatMeta(meta?.baseCoat);
  const safeBondingXp = Math.max(0, Number(bondingXp) || 0);
  const bondingInfo = getBondingInfo(safeBondingXp);
  const secretStageInfo = getCatStageInfo(safeBondingXp);
  const progressPercent = locked ? undefined : getSecretCatGrowthProgressPercent(safeBondingXp);
  const ageStage = getCatAgeStageFromProgress(progressPercent ?? 0);

  return {
    id: secretId,
    name:
      name?.trim() ||
      (meta ? (isEn ? meta.nameEn : meta.nameTh) : isEn ? 'Special Cat' : 'แมวพิเศษ'),
    coat: coatMeta.id,
    secretId,
    isSecret: true,
    locked,
    breedLabel: meta
      ? isEn
        ? meta.breedEn
        : meta.breedTh
      : isEn
      ? coatMeta.breedEn
      : coatMeta.breedTh,
    coatShortLabel: meta
      ? isEn
        ? meta.breedEn
        : meta.breedTh
      : isEn
      ? coatMeta.nameEn
      : coatMeta.nameTh,
    specialBadgeLabel: isEn ? '✨ Special' : '✨ พิเศษ',
    stage: locked ? 1 : secretStageInfo.stage,
    stageLabel: `Lv.${bondingInfo.level}`,
    level: bondingInfo.level,
    levelLabel: `Lv.${bondingInfo.level}`,
    bondXp: safeBondingXp,
    bondingInfo,
    bodyScore: DEFAULT_CAT_BODY_SCORE,
    bodyCondition: 'healthy',
    bodyConditionLabel: getCatBodyConditionLabel('healthy', isEn),
    chubby: false,
    thin: false,
    fullness: 100,
    happiness: 100,
    healthPct: 100,
    plumpness: 0,
    progressPercent,
    ageStage,
    variantSeed: secretId,
  };
}
