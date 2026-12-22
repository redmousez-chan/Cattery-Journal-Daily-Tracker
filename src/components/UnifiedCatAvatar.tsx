import React from 'react';
import type {
  AppLanguage,
  CompanionCat,
  FamilyCatCareState,
  FamilySharedGoal,
  Goal,
} from '../types/journal';
import {
  resolveCatDisplayProfile,
  resolveFamilyGoalCatDisplayProfile,
  type CatDisplayProfile,
} from '../utils/catDisplay';
import { CatSvg, type CatAnimState } from './CatSvg';

export interface UnifiedCatAvatarProps {
  /** Pre-resolved display profile (preferred when metadata like breed/level is also rendered). */
  profile?: CatDisplayProfile;
  /** Or pass a CompanionCat directly and the wrapper resolves the canonical profile. */
  cat?: CompanionCat | null;
  fallbackGoal?: Goal | null;
  goals?: Goal[];
  allCats?: CompanionCat[];
  isThinCare?: boolean;
  isRunaway?: boolean;
  /** Or pass a FamilySharedGoal directly. */
  familyGoal?: FamilySharedGoal | null;
  familyCare?: FamilyCatCareState;
  /** Visual options forwarded cleanly to CatSvg. */
  animState?: CatAnimState;
  size?: number;
  fillHeight?: boolean;
  language?: AppLanguage;
  className?: string;
  /** Reserve top breathing room so the 100% completion crown (-top-2) and ears are never clipped. */
  reserveCrownSpace?: boolean;
}

/**
 * Shared Cat Avatar Wrapper around CatSvg that enforces the exact same
 * secretId, bodyScore, progressPercent, fullness, chubby/thin, and non-clipping
 * aspect-square layout as CatSanctuaryView across every screen in the app.
 */
export const UnifiedCatAvatar: React.FC<UnifiedCatAvatarProps> = ({
  profile: externalProfile,
  cat,
  fallbackGoal,
  goals,
  allCats,
  isThinCare,
  isRunaway,
  familyGoal,
  familyCare,
  animState,
  size = 96,
  fillHeight = false,
  language = 'th',
  className = '',
  reserveCrownSpace = true,
}) => {
  const isEn = language === 'en';

  const profile: CatDisplayProfile =
    externalProfile ||
    (familyGoal
      ? resolveFamilyGoalCatDisplayProfile({
          goal: familyGoal,
          care: familyCare,
          isEn,
        })
      : resolveCatDisplayProfile({
          cat,
          fallbackGoal,
          goals,
          allCats,
          isEn,
          isThinCare,
          isRunaway,
        }));

  const resolvedAnimState: CatAnimState =
    animState ?? (profile.thin && !profile.locked ? 'hungry' : 'idle');

  const hasCrown =
    !profile.locked &&
    !profile.isSecret &&
    typeof profile.progressPercent === 'number' &&
    profile.progressPercent >= 100;

  // Give crown breathing room at the top while keeping the cat anchored to the bottom.
  const crownTopInset = reserveCrownSpace && hasCrown ? (size >= 64 ? 8 : 6) : 0;
  const crownPaddingClass =
    reserveCrownSpace && hasCrown
      ? fillHeight || size >= 64
        ? 'pt-2'
        : 'pt-1.5'
      : '';
  const innerSize = fillHeight ? size : Math.max(24, size - crownTopInset);

  return (
    <div
      style={fillHeight ? undefined : { width: size, height: size }}
      className={`relative inline-flex items-end justify-center shrink-0 aspect-square overflow-visible ${
        fillHeight ? 'w-full h-full' : ''
      } ${crownPaddingClass} ${className}`}
    >
      <CatSvg
        coat={profile.coat}
        secretId={profile.secretId}
        stage={profile.stage}
        progressPercent={
          profile.locked || profile.isSecret ? undefined : profile.progressPercent
        }
        bodyScore={profile.bodyScore}
        chubby={profile.chubby}
        thin={profile.thin}
        plumpness={profile.plumpness}
        fullness={profile.fullness}
        locked={profile.locked}
        variantSeed={profile.variantSeed}
        animState={resolvedAnimState}
        size={innerSize}
        fillHeight={fillHeight}
      />
    </div>
  );
};
