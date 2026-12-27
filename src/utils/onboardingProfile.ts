import type {
  AverageSleepBand,
  LifeDimension,
  MorningRhythm,
  OnboardingLifestyleProfile,
} from '../types/journal';

export type { AverageSleepBand, MorningRhythm, OnboardingLifestyleProfile };

export const ONBOARDING_LIFESTYLE_KEY = 'cattery_onboarding_lifestyle_v1';

const VALID_RHYTHMS = new Set<MorningRhythm>(['early_bird', 'gentle_coffee', 'relaxed']);
const VALID_SLEEP_BANDS = new Set<AverageSleepBand>(['under_6', '6_to_8', 'over_8']);
const VALID_DIMENSIONS = new Set<LifeDimension>([
  'work',
  'finance',
  'relationships',
  'physical',
  'mental',
  'growth',
]);

export function readOnboardingLifestyleProfile(): OnboardingLifestyleProfile | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(ONBOARDING_LIFESTYLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingLifestyleProfile>;
    if (!parsed || typeof parsed !== 'object') return null;

    const profile: OnboardingLifestyleProfile = {};
    if (parsed.morningRhythm && VALID_RHYTHMS.has(parsed.morningRhythm)) {
      profile.morningRhythm = parsed.morningRhythm;
    }
    if (parsed.sleepBand && VALID_SLEEP_BANDS.has(parsed.sleepBand)) {
      profile.sleepBand = parsed.sleepBand;
    }
    if (Array.isArray(parsed.focusDimensions)) {
      const cleaned = parsed.focusDimensions.filter((d): d is LifeDimension =>
        VALID_DIMENSIONS.has(d)
      );
      if (cleaned.length > 0) {
        profile.focusDimensions = cleaned.slice(0, 2);
      }
    }
    if (typeof parsed.updatedAt === 'string') {
      profile.updatedAt = parsed.updatedAt;
    }

    if (!profile.morningRhythm && !profile.sleepBand && !profile.focusDimensions?.length) {
      return null;
    }
    return profile;
  } catch {
    return null;
  }
}

export function saveOnboardingLifestyleProfile(
  profile: OnboardingLifestyleProfile
): OnboardingLifestyleProfile {
  const normalized: OnboardingLifestyleProfile = {
    ...(profile.morningRhythm && VALID_RHYTHMS.has(profile.morningRhythm)
      ? { morningRhythm: profile.morningRhythm }
      : {}),
    ...(profile.sleepBand && VALID_SLEEP_BANDS.has(profile.sleepBand)
      ? { sleepBand: profile.sleepBand }
      : {}),
    ...(Array.isArray(profile.focusDimensions) && profile.focusDimensions.length > 0
      ? {
          focusDimensions: profile.focusDimensions
            .filter((d): d is LifeDimension => VALID_DIMENSIONS.has(d))
            .slice(0, 2),
        }
      : {}),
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
