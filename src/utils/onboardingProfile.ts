import type {
  AverageSleepBand,
  LifeDimension,
  MorningRhythm,
  OnboardingBedtimeSlot,
  OnboardingGender,
  OnboardingHealthTrackingMode,
  OnboardingLifestyleProfile,
  OnboardingStartPace,
  OnboardingSupportArea,
} from '../types/journal';

export type {
  AverageSleepBand,
  MorningRhythm,
  OnboardingBedtimeSlot,
  OnboardingGender,
  OnboardingHealthTrackingMode,
  OnboardingLifestyleProfile,
  OnboardingStartPace,
  OnboardingSupportArea,
};

export const ONBOARDING_LIFESTYLE_KEY = 'cattery_onboarding_lifestyle_v1';

const VALID_SUPPORT_AREAS = new Set<OnboardingSupportArea>([
  'rest_heart',
  'sleep_health',
  'light_work_money',
  'journal_reflect',
]);
const VALID_START_PACES = new Set<OnboardingStartPace>(['gentle', 'steady']);
const VALID_RHYTHMS = new Set<MorningRhythm>(['early_bird', 'gentle_coffee', 'relaxed']);
const VALID_SLEEP_BANDS = new Set<AverageSleepBand>(['under_6', '6_to_8', 'over_8']);
const VALID_GENDERS = new Set<OnboardingGender>(['female', 'male', 'unspecified']);
const VALID_BEDTIMES = new Set<OnboardingBedtimeSlot>([
  'before_midnight',
  'late_00_02',
  'late_02_04',
  'flexible',
]);
const VALID_HEALTH_MODES = new Set<OnboardingHealthTrackingMode>(['none', 'manual', 'wearable']);
const VALID_DIMENSIONS = new Set<LifeDimension>([
  'work',
  'finance',
  'relationships',
  'physical',
  'mental',
  'growth',
]);

const SUPPORT_AREA_DIMENSION_PRIORITY: Record<OnboardingSupportArea, LifeDimension[]> = {
  rest_heart: ['mental', 'relationships', 'physical'],
  sleep_health: ['physical', 'mental', 'growth'],
  light_work_money: ['finance', 'work', 'growth'],
  journal_reflect: ['growth', 'mental', 'relationships'],
};

const ALL_DIMENSIONS_ORDER: LifeDimension[] = [
  'mental',
  'physical',
  'finance',
  'work',
  'growth',
  'relationships',
];

/**
 * Computes ordered life dimensions recommended from Step 1's support-area answers.
 * Always returns all 6 unique dimensions, with the best matches first.
 */
export function getRecommendedDimensionsForSupportAreas(
  areas?: OnboardingSupportArea[]
): LifeDimension[] {
  if (!Array.isArray(areas) || areas.length === 0) {
    return [...ALL_DIMENSIONS_ORDER];
  }
  const prioritized: LifeDimension[] = [];
  const pushUnique = (dim: LifeDimension) => {
    if (!prioritized.includes(dim)) {
      prioritized.push(dim);
    }
  };

  // First pass: primary dimension of each chosen support area
  areas.forEach((area) => {
    const mapped = SUPPORT_AREA_DIMENSION_PRIORITY[area];
    if (mapped?.[0]) pushUnique(mapped[0]);
  });
  // Second pass: secondary dimensions of each chosen support area
  areas.forEach((area) => {
    const mapped = SUPPORT_AREA_DIMENSION_PRIORITY[area] || [];
    mapped.slice(1).forEach(pushUnique);
  });
  // Fill remaining dimensions in canonical order
  ALL_DIMENSIONS_ORDER.forEach(pushUnique);

  return prioritized;
}

export function normalizeOnboardingLifestyleProfile(
  profile?: Partial<OnboardingLifestyleProfile> | null
): OnboardingLifestyleProfile | null {
  if (!profile || typeof profile !== 'object') return null;

  const normalized: OnboardingLifestyleProfile = {};

  if (Array.isArray(profile.supportAreas)) {
    const cleanedAreas = Array.from(
      new Set(
        profile.supportAreas.filter((a): a is OnboardingSupportArea =>
          VALID_SUPPORT_AREAS.has(a)
        )
      )
    ).slice(0, 2);
    if (cleanedAreas.length > 0) {
      normalized.supportAreas = cleanedAreas;
    }
  }

  if (profile.startPace && VALID_START_PACES.has(profile.startPace)) {
    normalized.startPace = profile.startPace;
  }

  if (profile.morningRhythm && VALID_RHYTHMS.has(profile.morningRhythm)) {
    normalized.morningRhythm = profile.morningRhythm;
  }

  if (profile.sleepBand && VALID_SLEEP_BANDS.has(profile.sleepBand)) {
    normalized.sleepBand = profile.sleepBand;
  }

  if (Array.isArray(profile.focusDimensions)) {
    const cleanedDims = Array.from(
      new Set(
        profile.focusDimensions.filter((d): d is LifeDimension => VALID_DIMENSIONS.has(d))
      )
    ).slice(0, 2);
    if (cleanedDims.length > 0) {
      normalized.focusDimensions = cleanedDims;
    }
  }

  if (profile.gender && VALID_GENDERS.has(profile.gender)) {
    normalized.gender = profile.gender;
  }

  if (profile.bedtimeSlot && VALID_BEDTIMES.has(profile.bedtimeSlot)) {
    normalized.bedtimeSlot = profile.bedtimeSlot;
  }

  if (profile.healthTrackingMode && VALID_HEALTH_MODES.has(profile.healthTrackingMode)) {
    normalized.healthTrackingMode = profile.healthTrackingMode;
  }

  if (typeof profile.updatedAt === 'string') {
    normalized.updatedAt = profile.updatedAt;
  }

  if (
    !normalized.supportAreas?.length &&
    !normalized.startPace &&
    !normalized.morningRhythm &&
    !normalized.sleepBand &&
    !normalized.focusDimensions?.length &&
    !normalized.gender &&
    !normalized.bedtimeSlot &&
    !normalized.healthTrackingMode
  ) {
    return null;
  }

  return normalized;
}

export function readOnboardingLifestyleProfile(): OnboardingLifestyleProfile | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(ONBOARDING_LIFESTYLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingLifestyleProfile>;
    return normalizeOnboardingLifestyleProfile(parsed);
  } catch {
    return null;
  }
}

export function saveOnboardingLifestyleProfile(
  profile: OnboardingLifestyleProfile
): OnboardingLifestyleProfile {
  const cleaned = normalizeOnboardingLifestyleProfile(profile) || {};
  const normalized: OnboardingLifestyleProfile = {
    ...cleaned,
    updatedAt: new Date().toISOString(),
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ONBOARDING_LIFESTYLE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // ignore storage errors
  }

  return normalized;
}

export function clearOnboardingLifestyleProfile(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(ONBOARDING_LIFESTYLE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}
