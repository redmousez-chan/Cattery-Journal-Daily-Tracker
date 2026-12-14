import type { CatCoat, CatSanctuaryScene, SecretCatId } from '../types/journal';

export const GITHUB_ASSET_BASE_URL =
  'https://raw.githubusercontent.com/redmousez-chan/Cattery-Journal-Daily-Tracker/main/public';

// === 1. SISTER CHARACTER POSES ===
export type SisterPose = 'idle' | 'comfort' | 'happy';

export const SISTER_IMAGES: Record<SisterPose, string> = {
  idle: `${GITHUB_ASSET_BASE_URL}/Sister/sister-idle.png`,
  comfort: `${GITHUB_ASSET_BASE_URL}/Sister/sister-comfort.png`,
  happy: `${GITHUB_ASSET_BASE_URL}/Sister/sister-happy.png`,
};

export function getSisterAvatarUrl(options?: {
  pose?: SisterPose;
  isRestDay?: boolean;
  moodScore?: number | null;
  isCelebrating?: boolean;
}): string {
  if (options?.pose) return SISTER_IMAGES[options.pose];
  if (options?.isRestDay) return SISTER_IMAGES.comfort;
  if (typeof options?.moodScore === 'number' && options.moodScore <= 2) {
    return SISTER_IMAGES.comfort;
  }
  if (options?.isCelebrating) return SISTER_IMAGES.happy;
  if (typeof options?.moodScore === 'number' && options.moodScore >= 4) {
    return SISTER_IMAGES.happy;
  }
  return SISTER_IMAGES.idle;
}

// === 2. ROOM & PARK BACKGROUNDS (.jpg, 16:9 widescreen) ===
export type SceneBackdropId = CatSanctuaryScene | 'park';

export const SCENE_BACKDROPS: Record<SceneBackdropId, string> = {
  room: `${GITHUB_ASSET_BASE_URL}/places/bg-livingroom.jpg`,
  bedroom: `${GITHUB_ASSET_BASE_URL}/places/bg-bedroom.jpg`,
  garden: `${GITHUB_ASSET_BASE_URL}/places/bg-garden.jpg`,
  study: `${GITHUB_ASSET_BASE_URL}/places/bg-studyroom.jpg`,
  park: `${GITHUB_ASSET_BASE_URL}/places/bg-park.jpg`,
};

// === 3. ROOM DECOR & TOYS (21 ITEMS, .png) ===
export const ROOM_ITEM_IMAGES: Record<string, string> = {
  soft_rug: `${GITHUB_ASSET_BASE_URL}/Item/item-pawrug.png`,
  plush_bed: `${GITHUB_ASSET_BASE_URL}/Item/item-cloudcushion.png`,
  donut_bed: `${GITHUB_ASSET_BASE_URL}/Item/item-donutbed.png`,
  ceramic_bowl: `${GITHUB_ASSET_BASE_URL}/Item/item-bowls.png`,
  cardboard_scratcher: `${GITHUB_ASSET_BASE_URL}/Item/item-cardboardscratcher.png`,
  air_plant: `${GITHUB_ASSET_BASE_URL}/Item/item-planter.png`,
  scratch_post: `${GITHUB_ASSET_BASE_URL}/Item/item-scratchingpost.png`,
  cat_tree: `${GITHUB_ASSET_BASE_URL}/Item/item-condo.png`,
  cat_castle: `${GITHUB_ASSET_BASE_URL}/Item/item-castle.png`,
  teepee_tent: `${GITHUB_ASSET_BASE_URL}/Item/item-tent.png`,
  window_hammock: `${GITHUB_ASSET_BASE_URL}/Item/item-hammock.png`,
  cat_tunnel: `${GITHUB_ASSET_BASE_URL}/Item/item-tunnel.png`,
  toy_basket: `${GITHUB_ASSET_BASE_URL}/Item/item-basket.png`,
  ball_track: `${GITHUB_ASSET_BASE_URL}/Item/item-3tierballtrack.png`,
  water_fountain: `${GITHUB_ASSET_BASE_URL}/Item/item-fountain.png`,
  auto_feeder: `${GITHUB_ASSET_BASE_URL}/Item/item-feeder.png`,
  catnip_pot: `${GITHUB_ASSET_BASE_URL}/Item/item-catnip.png`,
  small_shelf: `${GITHUB_ASSET_BASE_URL}/Item/item-shelf.png`,
  bookshelf: `${GITHUB_ASSET_BASE_URL}/Item/item-bigshelf.png`,
  cardboard_fort: `${GITHUB_ASSET_BASE_URL}/Item/item-box.png`,
  garden_swing: `${GITHUB_ASSET_BASE_URL}/Item/item-swing.png`,
  // Legacy ID fallbacks for returning users who owned older items
  warm_lamp: `${GITHUB_ASSET_BASE_URL}/Item/item-shelf.png`,
  photo_frame: `${GITHUB_ASSET_BASE_URL}/Item/item-basket.png`,
};

export function getRoomItemImageUrl(itemId: string): string {
  return ROOM_ITEM_IMAGES[itemId] || ROOM_ITEM_IMAGES.toy_basket;
}

export interface RoomItemPlacement {
  xPercent: number;
  bottomPercent: number;
  /** Responsive height as a % of the 16:9 scene container height */
  heightPercent: number;
  zIndex: number;
}

/**
 * Each of the 21 shop items belongs to exactly ONE dedicated private house scene
 * so items never overlap scene furniture or clutter multiple rooms.
 */
export const ITEM_DEDICATED_SCENE: Record<string, CatSanctuaryScene> = {
  // Scene 1: Living Room (6 items)
  ceramic_bowl: 'room',
  soft_rug: 'room',
  cardboard_scratcher: 'room',
  ball_track: 'room',
  cat_tree: 'room',
  water_fountain: 'room',
  // Scene 2: Bedroom (5 items)
  plush_bed: 'bedroom',
  donut_bed: 'bedroom',
  toy_basket: 'bedroom',
  cat_tunnel: 'bedroom',
  cardboard_fort: 'bedroom',
  // Scene 3: Private Garden (6 items)
  air_plant: 'garden',
  catnip_pot: 'garden',
  teepee_tent: 'garden',
  window_hammock: 'garden',
  garden_swing: 'garden',
  cat_castle: 'garden',
  // Scene 4: Study Room (4 items)
  scratch_post: 'study',
  small_shelf: 'study',
  auto_feeder: 'study',
  bookshelf: 'study',
  // Legacy IDs
  warm_lamp: 'study',
  photo_frame: 'bedroom',
};

export function getItemDedicatedScene(itemId: string): CatSanctuaryScene {
  return ITEM_DEDICATED_SCENE[itemId] || 'room';
}

/**
 * Unified Y-depth z-index calculator for both decor items and cats:
 * Lower bottomPercent (closer to front edge) => higher z-index.
 * Higher bottomPercent (further toward back wall) => lower z-index.
 * Flat floor rugs stay at z-index 1 so standing objects & cats rest naturally on top.
 */
export function getSceneDepthZIndex(
  bottomPercent: number,
  options?: { isCat?: boolean; isFlatFloor?: boolean }
): number {
  if (options?.isFlatFloor) return 1;
  const baseDepth = Math.max(2, Math.min(24, Math.round((16 - bottomPercent) * 2)));
  return options?.isCat ? baseDepth + 1 : baseDepth;
}

/**
 * Fixed, floor-aligned slots using % coordinates & % height relative to the 16:9 scene canvas:
 * - Large furniture (cat_tree, cat_castle, garden_swing, bookshelf): 45% - 48%
 * - Medium furniture (teepee_tent, scratch_post, small_shelf, window_hammock, auto_feeder): 26% - 35%
 * - Small decor & toys: 18% - 22%
 * - zIndex automatically reflects bottomPercent depth (back = lower z, front = higher z)
 */
export const ROOM_ITEM_PLACEMENTS: Record<SceneBackdropId, Record<string, RoomItemPlacement>> = {
  // Scene 1: Living Room (bg-livingroom.jpg — default unlocked)
  room: {
    ceramic_bowl: { xPercent: 10, bottomPercent: 5, heightPercent: 18, zIndex: getSceneDepthZIndex(5) },
    cardboard_scratcher: { xPercent: 25, bottomPercent: 10, heightPercent: 20, zIndex: getSceneDepthZIndex(10) },
    soft_rug: { xPercent: 44, bottomPercent: 4, heightPercent: 18, zIndex: getSceneDepthZIndex(4, { isFlatFloor: true }) },
    ball_track: { xPercent: 60, bottomPercent: 8, heightPercent: 22, zIndex: getSceneDepthZIndex(8) },
    water_fountain: { xPercent: 72, bottomPercent: 5, heightPercent: 20, zIndex: getSceneDepthZIndex(5) },
    cat_tree: { xPercent: 84, bottomPercent: 12, heightPercent: 48, zIndex: getSceneDepthZIndex(12) },
  },
  // Scene 2: Cozy Bedroom (bg-bedroom.jpg — unlocks at 6 cats)
  bedroom: {
    cardboard_fort: { xPercent: 22, bottomPercent: 4, heightPercent: 22, zIndex: getSceneDepthZIndex(4) },
    plush_bed: { xPercent: 38, bottomPercent: 6, heightPercent: 18, zIndex: getSceneDepthZIndex(6) },
    donut_bed: { xPercent: 55, bottomPercent: 5, heightPercent: 20, zIndex: getSceneDepthZIndex(5) },
    cat_tunnel: { xPercent: 68, bottomPercent: 11, heightPercent: 22, zIndex: getSceneDepthZIndex(11) },
    toy_basket: { xPercent: 82, bottomPercent: 6, heightPercent: 22, zIndex: getSceneDepthZIndex(6) },
    photo_frame: { xPercent: 82, bottomPercent: 6, heightPercent: 22, zIndex: getSceneDepthZIndex(6) },
  },
  // Scene 3: Private Garden (bg-garden.jpg — unlocks at 12 cats)
  garden: {
    air_plant: { xPercent: 8, bottomPercent: 6, heightPercent: 22, zIndex: getSceneDepthZIndex(6) },
    catnip_pot: { xPercent: 24, bottomPercent: 9, heightPercent: 20, zIndex: getSceneDepthZIndex(9) },
    teepee_tent: { xPercent: 43, bottomPercent: 12, heightPercent: 35, zIndex: getSceneDepthZIndex(12) },
    window_hammock: { xPercent: 62, bottomPercent: 8, heightPercent: 26, zIndex: getSceneDepthZIndex(8) },
    garden_swing: { xPercent: 78, bottomPercent: 12, heightPercent: 45, zIndex: getSceneDepthZIndex(12) },
    cat_castle: { xPercent: 90, bottomPercent: 10, heightPercent: 48, zIndex: getSceneDepthZIndex(10) },
  },
  // Scene 4: Study Room (bg-studyroom.jpg — unlocks at 18 cats)
  study: {
    scratch_post: { xPercent: 29, bottomPercent: 11, heightPercent: 32, zIndex: getSceneDepthZIndex(11) },
    small_shelf: { xPercent: 45, bottomPercent: 13, heightPercent: 30, zIndex: getSceneDepthZIndex(13) },
    auto_feeder: { xPercent: 63, bottomPercent: 10, heightPercent: 26, zIndex: getSceneDepthZIndex(10) },
    ceramic_bowl: { xPercent: 74, bottomPercent: 5, heightPercent: 18, zIndex: getSceneDepthZIndex(5) },
    bookshelf: { xPercent: 86, bottomPercent: 12, heightPercent: 48, zIndex: getSceneDepthZIndex(12) },
    warm_lamp: { xPercent: 45, bottomPercent: 13, heightPercent: 30, zIndex: getSceneDepthZIndex(13) },
  },
  // Shared Public Park (bg-park.jpg — allows placing any owned item with unified Y-depth sorting)
  park: {
    air_plant: { xPercent: 8, bottomPercent: 6, heightPercent: 22, zIndex: getSceneDepthZIndex(6) },
    scratch_post: { xPercent: 14, bottomPercent: 11, heightPercent: 32, zIndex: getSceneDepthZIndex(11) },
    catnip_pot: { xPercent: 20, bottomPercent: 9, heightPercent: 20, zIndex: getSceneDepthZIndex(9) },
    cardboard_fort: { xPercent: 24, bottomPercent: 4, heightPercent: 22, zIndex: getSceneDepthZIndex(4) },
    ceramic_bowl: { xPercent: 28, bottomPercent: 5, heightPercent: 18, zIndex: getSceneDepthZIndex(5) },
    small_shelf: { xPercent: 32, bottomPercent: 13, heightPercent: 30, zIndex: getSceneDepthZIndex(13) },
    cardboard_scratcher: { xPercent: 34, bottomPercent: 9, heightPercent: 20, zIndex: getSceneDepthZIndex(9) },
    plush_bed: { xPercent: 38, bottomPercent: 6, heightPercent: 18, zIndex: getSceneDepthZIndex(6) },
    teepee_tent: { xPercent: 43, bottomPercent: 12, heightPercent: 35, zIndex: getSceneDepthZIndex(12) },
    soft_rug: { xPercent: 48, bottomPercent: 4, heightPercent: 18, zIndex: getSceneDepthZIndex(4, { isFlatFloor: true }) },
    donut_bed: { xPercent: 55, bottomPercent: 5, heightPercent: 20, zIndex: getSceneDepthZIndex(5) },
    ball_track: { xPercent: 60, bottomPercent: 8, heightPercent: 22, zIndex: getSceneDepthZIndex(8) },
    window_hammock: { xPercent: 62, bottomPercent: 10, heightPercent: 26, zIndex: getSceneDepthZIndex(10) },
    auto_feeder: { xPercent: 66, bottomPercent: 11, heightPercent: 26, zIndex: getSceneDepthZIndex(11) },
    cat_tunnel: { xPercent: 68, bottomPercent: 12, heightPercent: 22, zIndex: getSceneDepthZIndex(12) },
    water_fountain: { xPercent: 72, bottomPercent: 5, heightPercent: 20, zIndex: getSceneDepthZIndex(5) },
    garden_swing: { xPercent: 78, bottomPercent: 12, heightPercent: 45, zIndex: getSceneDepthZIndex(12) },
    toy_basket: { xPercent: 82, bottomPercent: 6, heightPercent: 22, zIndex: getSceneDepthZIndex(6) },
    cat_tree: { xPercent: 85, bottomPercent: 12, heightPercent: 48, zIndex: getSceneDepthZIndex(12) },
    cat_castle: { xPercent: 90, bottomPercent: 10, heightPercent: 48, zIndex: getSceneDepthZIndex(10) },
    bookshelf: { xPercent: 93, bottomPercent: 12, heightPercent: 48, zIndex: getSceneDepthZIndex(12) },
    warm_lamp: { xPercent: 32, bottomPercent: 13, heightPercent: 30, zIndex: getSceneDepthZIndex(13) },
    photo_frame: { xPercent: 82, bottomPercent: 6, heightPercent: 22, zIndex: getSceneDepthZIndex(6) },
  },
};

// === 4. ALL 26 CAT BREEDS x 5 POSES (-idle, -happy, -sleep, -chubby, -slim) ===
export type CatSpritePose = 'idle' | 'happy' | 'sleep' | 'chubby' | 'slim';

interface CatSpriteSpec {
  folder: string;
  fileId: string;
  poseUrls?: Record<CatSpritePose, string>;
}

export const CAT_COAT_SPRITE_MAP: Record<CatCoat, CatSpriteSpec> = {
  // 1. Finance (/finance-cats/)
  siamese: { folder: 'finance-cats', fileId: 'siamese' },
  ginger: { folder: 'finance-cats', fileId: 'ginger' },
  white_cream: { folder: 'finance-cats', fileId: 'khaomanee' },

  // 2. Relationships (/relationships-cats/)
  calico: { folder: 'relationships-cats', fileId: 'calico' },
  ragdoll: { folder: 'relationships-cats', fileId: 'ragdoll' },
  birman: { folder: 'relationships-cats', fileId: 'birman' },

  // 3. Career / Work (/career-cats/)
  tuxedo: { folder: 'career-cats', fileId: 'tuxedo' },
  brown_tabby: { folder: 'career-cats', fileId: 'browntabby' },
  scottish_fold: { folder: 'career-cats', fileId: 'scottishfold' },

  // 4. Self-Growth (/growth-cats/)
  bombay: { folder: 'growth-cats', fileId: 'bombay' },
  russian_blue: { folder: 'growth-cats', fileId: 'russianblue' },
  bengal: { folder: 'growth-cats', fileId: 'bengal' },

  // 5. Physical Health (/physical-cats/)
  cow_cat: { folder: 'physical-cats', fileId: 'cow' },
  abyssinian: { folder: 'physical-cats', fileId: 'abyssinian' },
  turkish_angora: { folder: 'physical-cats', fileId: 'turkishangora' },

  // 6. Mental Wellness (/mental-cats/)
  grey_blue: { folder: 'mental-cats', fileId: 'britishshorthair' },
  havana_brown: { folder: 'mental-cats', fileId: 'havanabrown' },
  tortoiseshell: { folder: 'mental-cats', fileId: 'tortoiseshell' },
};

// 7. Secret / Special Golden-Card Cats (/secret-cats/) — all 9 breeds mapped 1-to-1
export const SECRET_CAT_SPRITE_MAP: Record<SecretCatId, CatSpriteSpec> = {
  secret_crystal: {
    folder: 'secret-cats',
    fileId: 'crystal',
    poseUrls: {
      idle: '/secret-cats/crystal-idle.png',
      happy: '/secret-cats/crystal-happy.png',
      sleep: '/secret-cats/crystal-sleep.png',
      chubby: '/secret-cats/crystal-chubby.png',
      slim: '/secret-cats/crystal-slim.png',
    },
  },
  secret_maneki: { folder: 'secret-cats', fileId: 'maneki' },
  secret_phoenix: { folder: 'secret-cats', fileId: 'mainecoon' },
  secret_active_buddy: { folder: 'secret-cats', fileId: 'munchkin' },
  secret_shadow: { folder: 'secret-cats', fileId: 'blackcat' },
  secret_cozy_homemaker: { folder: 'secret-cats', fileId: 'pastrycreamcat' },
  secret_harmony_twins: { folder: 'secret-cats', fileId: 'korat' },
  secret_mystic: { folder: 'secret-cats', fileId: 'sphynx' },
  secret_harmony: { folder: 'secret-cats', fileId: 'sakura' },
};

export function getCatSpriteUrl(options: {
  coat: CatCoat;
  secretId?: SecretCatId;
  pose?: CatSpritePose;
}): string {
  const pose: CatSpritePose = options.pose || 'idle';
  const spec =
    (options.secretId && SECRET_CAT_SPRITE_MAP[options.secretId]) ||
    CAT_COAT_SPRITE_MAP[options.coat] ||
    CAT_COAT_SPRITE_MAP.calico;
  if (spec.poseUrls) {
    return spec.poseUrls[pose] || spec.poseUrls.idle;
  }
  return `/${spec.folder}/${spec.fileId}-${pose}.png`;
}

export function getCatSpriteRemoteFallbackUrl(options: {
  coat: CatCoat;
  secretId?: SecretCatId;
  pose?: CatSpritePose;
}): string {
  const pose: CatSpritePose = options.pose || 'idle';
  const spec =
    (options.secretId && SECRET_CAT_SPRITE_MAP[options.secretId]) ||
    CAT_COAT_SPRITE_MAP[options.coat] ||
    CAT_COAT_SPRITE_MAP.calico;
  return `${GITHUB_ASSET_BASE_URL}/${spec.folder}/${spec.fileId}-${pose}.png`;
}

// === 5. IMAGE PRELOAD & BROWSER CACHE WARMING WITH PROGRESS ===
export interface AssetPreloadProgress {
  loaded: number;
  total: number;
  scenesLoaded: number;
  scenesTotal: number;
  done: boolean;
}

const preloadedImageCache: HTMLImageElement[] = [];
const preloadedUrlSet = new Set<string>();
const progressListeners = new Set<(p: AssetPreloadProgress) => void>();

let currentPreloadProgress: AssetPreloadProgress = {
  loaded: 0,
  total: 0,
  scenesLoaded: 0,
  scenesTotal: 0,
  done: false,
};

let corePreloadPromise: Promise<void> | null = null;

function notifyPreloadListeners() {
  const snapshot = { ...currentPreloadProgress };
  progressListeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

function loadTrackedImage(url: string, onSettled: () => void) {
  if (typeof window === 'undefined' || !url) {
    onSettled();
    return;
  }
  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.decoding = 'async';
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    onSettled();
  };
  img.onload = finish;
  img.onerror = finish;
  img.src = url;
  if (img.complete) {
    finish();
  }
  preloadedImageCache.push(img);
}

/**
 * Starts preloading all 5 scene backgrounds (bg-*.jpg), Sister poses, splash cat,
 * and all 21 item PNGs on app startup. Resolves as soon as all 5 scene backgrounds
 * (and core assets) are ready, or after a graceful fail-safe timeout on slow/offline links.
 */
export function preloadCatteryAssets(
  onProgress?: (progress: AssetPreloadProgress) => void
): Promise<void> {
  if (onProgress) {
    progressListeners.add(onProgress);
    onProgress({ ...currentPreloadProgress });
  }

  if (typeof window === 'undefined') {
    return Promise.resolve();
  }

  if (corePreloadPromise) {
    return corePreloadPromise;
  }

  const sceneUrls = Array.from(new Set(Object.values(SCENE_BACKDROPS)));
  const splashCatUrl = getCatSpriteUrl({ coat: 'ginger', pose: 'happy' });
  const priorityExtraUrls = Array.from(
    new Set([...Object.values(SISTER_IMAGES), splashCatUrl])
  ).filter((u) => !sceneUrls.includes(u));
  const deferredItemUrls = Array.from(new Set(Object.values(ROOM_ITEM_IMAGES))).filter(
    (u) => !sceneUrls.includes(u) && !priorityExtraUrls.includes(u)
  );

  const allUrls = [...sceneUrls, ...priorityExtraUrls, ...deferredItemUrls];
  currentPreloadProgress = {
    loaded: 0,
    total: allUrls.length,
    scenesLoaded: 0,
    scenesTotal: sceneUrls.length,
    done: false,
  };
  notifyPreloadListeners();

  corePreloadPromise = new Promise<void>((resolve) => {
    let resolved = false;
    let deferredStarted = false;

    const startDeferredItems = () => {
      if (deferredStarted) return;
      deferredStarted = true;
      const queue = [...deferredItemUrls];
      const concurrency = 4;
      const runNext = () => {
        const nextUrl = queue.shift();
        if (!nextUrl) return;
        if (preloadedUrlSet.has(nextUrl)) {
          currentPreloadProgress.loaded += 1;
          notifyPreloadListeners();
          runNext();
          return;
        }
        preloadedUrlSet.add(nextUrl);
        loadTrackedImage(nextUrl, () => {
          currentPreloadProgress.loaded += 1;
          notifyPreloadListeners();
          runNext();
        });
      };
      for (let i = 0; i < Math.min(concurrency, queue.length); i += 1) {
        runNext();
      }
    };

    const completeAll = () => {
      if (resolved) return;
      resolved = true;
      currentPreloadProgress = {
        ...currentPreloadProgress,
        scenesLoaded: sceneUrls.length,
        done: true,
      };
      notifyPreloadListeners();
      resolve();
      // Gently warm shop item images in small batches after initial load settles
      window.setTimeout(startDeferredItems, 1200);
    };

    // Fail-safe ceiling so slow, offline, or native WebView connections never block app entry
    const safetyTimer = window.setTimeout(completeAll, 2200);

    const checkReady = () => {
      if (
        currentPreloadProgress.scenesLoaded >= sceneUrls.length &&
        currentPreloadProgress.loaded >= sceneUrls.length + priorityExtraUrls.length
      ) {
        window.clearTimeout(safetyTimer);
        completeAll();
      }
    };

    sceneUrls.forEach((url) => {
      if (preloadedUrlSet.has(url)) {
        currentPreloadProgress.loaded += 1;
        currentPreloadProgress.scenesLoaded += 1;
        notifyPreloadListeners();
        checkReady();
        return;
      }
      preloadedUrlSet.add(url);
      loadTrackedImage(url, () => {
        currentPreloadProgress.loaded += 1;
        currentPreloadProgress.scenesLoaded += 1;
        notifyPreloadListeners();
        checkReady();
      });
    });

    priorityExtraUrls.forEach((url) => {
      if (preloadedUrlSet.has(url)) {
        currentPreloadProgress.loaded += 1;
        notifyPreloadListeners();
        checkReady();
        return;
      }
      preloadedUrlSet.add(url);
      loadTrackedImage(url, () => {
        currentPreloadProgress.loaded += 1;
        notifyPreloadListeners();
        checkReady();
      });
    });
  });

  return corePreloadPromise;
}

export function subscribeAssetPreloadProgress(
  listener: (progress: AssetPreloadProgress) => void
): () => void {
  progressListeners.add(listener);
  listener({ ...currentPreloadProgress });
  return () => {
    progressListeners.delete(listener);
  };
}
