import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CAT_BEDROOM_UNLOCK_THRESHOLD,
  CAT_GARDEN_UNLOCK_THRESHOLD,
  CAT_ROOM_SHOP_ITEMS,
  CAT_STUDY_UNLOCK_THRESHOLD,
} from '../data/dimensions';
import { getItemDedicatedScene } from '../data/githubAssets';
import type { CatSanctuaryScene } from '../types/journal';

export const SHOP_SEEN_AFFORDABLE_COUNT_KEY = 'cattery_shop_seen_affordable_count_v1';
const SHOP_DOT_SYNC_EVENT = 'cattery:shop-dot-updated';

function isDedicatedSceneUnlockedForCount(
  scene: CatSanctuaryScene,
  unlockedCatCount: number
): boolean {
  if (scene === 'bedroom') return unlockedCatCount >= CAT_BEDROOM_UNLOCK_THRESHOLD;
  if (scene === 'garden') return unlockedCatCount >= CAT_GARDEN_UNLOCK_THRESHOLD;
  if (scene === 'study') return unlockedCatCount >= CAT_STUDY_UNLOCK_THRESHOLD;
  return true;
}

export function countAffordableUnownedShopItems(params: {
  ownedRoomItems: string[];
  availableCoins: number;
  unlockedCatCount: number;
}): number {
  const { ownedRoomItems, availableCoins, unlockedCatCount } = params;
  if (availableCoins <= 0) return 0;
  const ownedSet = new Set(ownedRoomItems);
  let count = 0;
  for (const item of CAT_ROOM_SHOP_ITEMS) {
    if (
      !ownedSet.has(item.id) &&
      availableCoins >= item.priceCoins &&
      isDedicatedSceneUnlockedForCount(getItemDedicatedScene(item.id), unlockedCatCount)
    ) {
      count += 1;
    }
  }
  return count;
}

export function readShopSeenAffordableCount(): number {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return 0;
    const raw = window.sessionStorage.getItem(SHOP_SEEN_AFFORDABLE_COUNT_KEY);
    if (raw === null) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function writeShopSeenAffordableCount(count: number): void {
  const safeCount = Math.max(0, Math.floor(count));
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(SHOP_SEEN_AFFORDABLE_COUNT_KEY, String(safeCount));
      window.dispatchEvent(new CustomEvent(SHOP_DOT_SYNC_EVENT, { detail: safeCount }));
    }
  } catch {
    // ignore storage errors
  }
}

export function useShopAffordableBadge(params: {
  isPro: boolean;
  ownedRoomItems: string[];
  availableCoins: number;
  unlockedCatCount: number;
}): {
  affordableCount: number;
  showShopBadge: boolean;
  markShopSeen: () => void;
} {
  const { isPro, ownedRoomItems, availableCoins, unlockedCatCount } = params;

  const affordableCount = useMemo(
    () =>
      countAffordableUnownedShopItems({
        ownedRoomItems,
        availableCoins,
        unlockedCatCount,
      }),
    [ownedRoomItems, availableCoins, unlockedCatCount]
  );

  const [seenAffordableCount, setSeenAffordableCount] = useState<number>(() =>
    readShopSeenAffordableCount()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === 'number' && Number.isFinite(detail)) {
        setSeenAffordableCount(Math.max(0, Math.floor(detail)));
      } else {
        setSeenAffordableCount(readShopSeenAffordableCount());
      }
    };
    window.addEventListener(SHOP_DOT_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(SHOP_DOT_SYNC_EVENT, handleSync);
  }, []);

  // If affordable count drops (e.g. after purchasing decor), lower the seen baseline
  // so earning coins for a new item later brings the orange badge dot back cleanly.
  useEffect(() => {
    if (affordableCount < seenAffordableCount) {
      setSeenAffordableCount(affordableCount);
      writeShopSeenAffordableCount(affordableCount);
    }
  }, [affordableCount, seenAffordableCount]);

  const markShopSeen = useCallback(() => {
    setSeenAffordableCount(affordableCount);
    writeShopSeenAffordableCount(affordableCount);
  }, [affordableCount]);

  const showShopBadge = isPro && affordableCount > 0 && affordableCount > seenAffordableCount;

  return {
    affordableCount,
    showShopBadge,
    markShopSeen,
  };
}
