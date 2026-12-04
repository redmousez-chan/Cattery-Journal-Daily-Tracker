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

// === 2. ROOM & PARK BACKGROUNDS (.jpg) ===
export type SceneBackdropId = CatSanctuaryScene | 'park';

export const SCENE_BACKDROPS: Record<SceneBackdropId, string> = {
  room: `${GITHUB_ASSET_BASE_URL}/places/bg-livingroom.jpg`,
  garden: `${GITHUB_ASSET_BASE_URL}/places/bg-garden.jpg`,
  bedroom: `${GITHUB_ASSET_BASE_URL}/places/bg-bedroom.jpg`,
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
  bottomPx: number;
  heightPx: number;
  zIndex: number;
}

// Balanced floor-aligned placements (perimeter & floor-zoned so items look natural and never cover cats)
export const ROOM_ITEM_PLACEMENTS: Record<SceneBackdropId, Record<string, RoomItemPlacement>> = {
  room: {
    // Back floor perimeter — tall & medium furniture (cat_tree scaled down ~15%)
    bookshelf: { xPercent: 7, bottomPx: 46, heightPx: 122, zIndex: 2 },
    scratch_post: { xPercent: 15, bottomPx: 42, heightPx: 92, zIndex: 2 },
    teepee_tent: { xPercent: 24, bottomPx: 46, heightPx: 100, zIndex: 2 },
    small_shelf: { xPercent: 35, bottomPx: 48, heightPx: 88, zIndex: 2 },
    window_hammock: { xPercent: 48, bottomPx: 50, heightPx: 78, zIndex: 2 },
    garden_swing: { xPercent: 61, bottomPx: 48, heightPx: 112, zIndex: 2 },
    cat_castle: { xPercent: 75, bottomPx: 46, heightPx: 126, zIndex: 2 },
    cat_tree: { xPercent: 89, bottomPx: 44, heightPx: 120, zIndex: 2 },
    air_plant: { xPercent: 95, bottomPx: 42, heightPx: 80, zIndex: 2 },
    // Mid-floor side accents (open center walking lane for cats)
    soft_rug: { xPercent: 50, bottomPx: 12, heightPx: 72, zIndex: 1 },
    cardboard_fort: { xPercent: 10, bottomPx: 22, heightPx: 66, zIndex: 3 },
    catnip_pot: { xPercent: 26, bottomPx: 38, heightPx: 56, zIndex: 3 },
    plush_bed: { xPercent: 30, bottomPx: 24, heightPx: 62, zIndex: 3 },
    donut_bed: { xPercent: 71, bottomPx: 25, heightPx: 60, zIndex: 3 },
    cat_tunnel: { xPercent: 85, bottomPx: 18, heightPx: 66, zIndex: 3 },
    auto_feeder: { xPercent: 93, bottomPx: 26, heightPx: 68, zIndex: 3 },
    // Front border small toys & bowls (spaced wide apart along the bottom edge)
    toy_basket: { xPercent: 7, bottomPx: 8, heightPx: 50, zIndex: 4 },
    ball_track: { xPercent: 21, bottomPx: 6, heightPx: 48, zIndex: 4 },
    ceramic_bowl: { xPercent: 38, bottomPx: 6, heightPx: 46, zIndex: 4 },
    cardboard_scratcher: { xPercent: 62, bottomPx: 6, heightPx: 48, zIndex: 4 },
    water_fountain: { xPercent: 80, bottomPx: 6, heightPx: 50, zIndex: 4 },
    warm_lamp: { xPercent: 35, bottomPx: 48, heightPx: 88, zIndex: 2 },
    photo_frame: { xPercent: 7, bottomPx: 8, heightPx: 50, zIndex: 4 },
  },
  garden: {
    bookshelf: { xPercent: 6, bottomPx: 50, heightPx: 118, zIndex: 2 },
    garden_swing: { xPercent: 17, bottomPx: 52, heightPx: 116, zIndex: 2 },
    teepee_tent: { xPercent: 31, bottomPx: 48, heightPx: 102, zIndex: 2 },
    small_shelf: { xPercent: 43, bottomPx: 50, heightPx: 86, zIndex: 2 },
    window_hammock: { xPercent: 54, bottomPx: 52, heightPx: 80, zIndex: 2 },
    scratch_post: { xPercent: 64, bottomPx: 46, heightPx: 92, zIndex: 2 },
    cat_tree: { xPercent: 76, bottomPx: 50, heightPx: 118, zIndex: 2 },
    cat_castle: { xPercent: 89, bottomPx: 48, heightPx: 126, zIndex: 2 },
    air_plant: { xPercent: 95, bottomPx: 44, heightPx: 80, zIndex: 2 },
    soft_rug: { xPercent: 49, bottomPx: 14, heightPx: 72, zIndex: 1 },
    cardboard_fort: { xPercent: 10, bottomPx: 24, heightPx: 64, zIndex: 3 },
    plush_bed: { xPercent: 27, bottomPx: 26, heightPx: 62, zIndex: 3 },
    catnip_pot: { xPercent: 39, bottomPx: 38, heightPx: 58, zIndex: 3 },
    donut_bed: { xPercent: 70, bottomPx: 26, heightPx: 60, zIndex: 3 },
    cat_tunnel: { xPercent: 85, bottomPx: 18, heightPx: 66, zIndex: 3 },
    auto_feeder: { xPercent: 93, bottomPx: 26, heightPx: 68, zIndex: 3 },
    toy_basket: { xPercent: 7, bottomPx: 8, heightPx: 50, zIndex: 4 },
    ball_track: { xPercent: 21, bottomPx: 8, heightPx: 48, zIndex: 4 },
    ceramic_bowl: { xPercent: 39, bottomPx: 6, heightPx: 46, zIndex: 4 },
    water_fountain: { xPercent: 61, bottomPx: 8, heightPx: 50, zIndex: 4 },
    cardboard_scratcher: { xPercent: 79, bottomPx: 8, heightPx: 48, zIndex: 4 },
    warm_lamp: { xPercent: 43, bottomPx: 50, heightPx: 86, zIndex: 2 },
    photo_frame: { xPercent: 7, bottomPx: 8, heightPx: 50, zIndex: 4 },
  },
  bedroom: {
    bookshelf: { xPercent: 7, bottomPx: 46, heightPx: 120, zIndex: 2 },
    small_shelf: { xPercent: 19, bottomPx: 46, heightPx: 88, zIndex: 2 },
    window_hammock: { xPercent: 31, bottomPx: 48, heightPx: 78, zIndex: 2 },
    garden_swing: { xPercent: 44, bottomPx: 46, heightPx: 110, zIndex: 2 },
    teepee_tent: { xPercent: 58, bottomPx: 44, heightPx: 98, zIndex: 2 },
    cat_castle: { xPercent: 73, bottomPx: 46, heightPx: 124, zIndex: 2 },
    scratch_post: { xPercent: 82, bottomPx: 40, heightPx: 90, zIndex: 2 },
    cat_tree: { xPercent: 90, bottomPx: 44, heightPx: 118, zIndex: 2 },
    air_plant: { xPercent: 95, bottomPx: 42, heightPx: 78, zIndex: 2 },
    soft_rug: { xPercent: 49, bottomPx: 12, heightPx: 72, zIndex: 1 },
    cardboard_fort: { xPercent: 11, bottomPx: 22, heightPx: 64, zIndex: 3 },
    catnip_pot: { xPercent: 24, bottomPx: 36, heightPx: 54, zIndex: 3 },
    plush_bed: { xPercent: 33, bottomPx: 24, heightPx: 62, zIndex: 3 },
    donut_bed: { xPercent: 68, bottomPx: 24, heightPx: 60, zIndex: 3 },
    cat_tunnel: { xPercent: 84, bottomPx: 18, heightPx: 66, zIndex: 3 },
    auto_feeder: { xPercent: 92, bottomPx: 24, heightPx: 66, zIndex: 3 },
    toy_basket: { xPercent: 8, bottomPx: 8, heightPx: 50, zIndex: 4 },
    ball_track: { xPercent: 22, bottomPx: 6, heightPx: 48, zIndex: 4 },
    ceramic_bowl: { xPercent: 42, bottomPx: 6, heightPx: 46, zIndex: 4 },
    cardboard_scratcher: { xPercent: 60, bottomPx: 6, heightPx: 48, zIndex: 4 },
    water_fountain: { xPercent: 78, bottomPx: 6, heightPx: 50, zIndex: 4 },
    warm_lamp: { xPercent: 19, bottomPx: 46, heightPx: 88, zIndex: 2 },
    photo_frame: { xPercent: 8, bottomPx: 8, heightPx: 50, zIndex: 4 },
  },
  park: {
    bookshelf: { xPercent: 6, bottomPx: 48, heightPx: 116, zIndex: 2 },
    garden_swing: { xPercent: 17, bottomPx: 52, heightPx: 116, zIndex: 2 },
    teepee_tent: { xPercent: 31, bottomPx: 48, heightPx: 100, zIndex: 2 },
    small_shelf: { xPercent: 42, bottomPx: 48, heightPx: 86, zIndex: 2 },
    window_hammock: { xPercent: 53, bottomPx: 50, heightPx: 80, zIndex: 2 },
    scratch_post: { xPercent: 63, bottomPx: 44, heightPx: 92, zIndex: 2 },
    cat_tree: { xPercent: 76, bottomPx: 50, heightPx: 118, zIndex: 2 },
    cat_castle: { xPercent: 89, bottomPx: 48, heightPx: 126, zIndex: 2 },
    air_plant: { xPercent: 94, bottomPx: 44, heightPx: 78, zIndex: 2 },
    soft_rug: { xPercent: 49, bottomPx: 14, heightPx: 72, zIndex: 1 },
    cardboard_fort: { xPercent: 10, bottomPx: 24, heightPx: 64, zIndex: 3 },
    plush_bed: { xPercent: 26, bottomPx: 26, heightPx: 62, zIndex: 3 },
    catnip_pot: { xPercent: 38, bottomPx: 36, heightPx: 56, zIndex: 3 },
    donut_bed: { xPercent: 70, bottomPx: 25, heightPx: 60, zIndex: 3 },
    cat_tunnel: { xPercent: 85, bottomPx: 18, heightPx: 66, zIndex: 3 },
    auto_feeder: { xPercent: 92, bottomPx: 24, heightPx: 66, zIndex: 3 },
    toy_basket: { xPercent: 7, bottomPx: 8, heightPx: 50, zIndex: 4 },
    ball_track: { xPercent: 21, bottomPx: 8, heightPx: 48, zIndex: 4 },
    ceramic_bowl: { xPercent: 39, bottomPx: 6, heightPx: 46, zIndex: 4 },
    water_fountain: { xPercent: 61, bottomPx: 8, heightPx: 50, zIndex: 4 },
    cardboard_scratcher: { xPercent: 79, bottomPx: 8, heightPx: 48, zIndex: 4 },
    warm_lamp: { xPercent: 42, bottomPx: 48, heightPx: 86, zIndex: 2 },
    photo_frame: { xPercent: 7, bottomPx: 8, heightPx: 50, zIndex: 4 },
  },
};

// === 4. ALL 26 CAT BREEDS x 5 POSES (-idle, -happy, -sleep, -chubby, -slim) ===
export type CatSpritePose = 'idle' | 'happy' | 'sleep' | 'chubby' | 'slim';

interface CatSpriteSpec {
  folder: string;
  fileId: string;
}

export const CAT_COAT_SPRITE_MAP: Record<CatCoat, CatSpriteSpec> = {
  // 1. Finance (/finance-cats/)
  siamese: { folder: 'finance-cats', fileId: 'siamese' },
  ginger: { folder: 'finance-cats', fileId: 'ginger' },
  white_cream: { folder: 'finance-cats', fileId: 'khaomanee' },

  // 2. Relationships (/ralaitonships-cats/ — exact folder spelling in repo)
  calico: { folder: 'ralaitonships-cats', fileId: 'calico' },
  ragdoll: { folder: 'ralaitonships-cats', fileId: 'ragdoll' },
  birman: { folder: 'ralaitonships-cats', fileId: 'birman' },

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

// 7. Secret / Special Golden-Card Cats (/secret-cats/) — all 8 breeds mapped 1-to-1
export const SECRET_CAT_SPRITE_MAP: Record<SecretCatId, CatSpriteSpec> = {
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
  return `${GITHUB_ASSET_BASE_URL}/${spec.folder}/${spec.fileId}-${pose}.png`;
}
