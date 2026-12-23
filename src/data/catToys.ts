import type { CatCoat, CatToyType, CompanionCat, SecretCatId } from '../types/journal';

export const CAT_TOY_TYPES: readonly CatToyType[] = ['wand', 'laser', 'yarn', 'fish'] as const;

export interface CatToyMeta {
  type: CatToyType;
  emoji: string;
  nameTh: string;
  nameEn: string;
  buttonTh: string;
  buttonEn: string;
  buttonChubbyTh: string;
  buttonChubbyEn: string;
  hintTh: string;
  hintEn: string;
  thanksTh: string;
  thanksEn: string;
  thanksChubbyTh: string;
  thanksChubbyEn: string;
}

export const CAT_TOY_META: Record<CatToyType, CatToyMeta> = {
  wand: {
    type: 'wand',
    emoji: '🪶',
    nameTh: 'ไม้ตกแมวขนนก',
    nameEn: 'Feather Wand',
    buttonTh: 'เล่นไม้ตกแมว',
    buttonEn: 'Play Feather Wand',
    buttonChubbyTh: 'เล่นไม้ตกแมว (ลดหุ่น!)',
    buttonChubbyEn: 'Feather Wand (Slim!)',
    hintTh: 'ลากนิ้วแกว่งขนนกให้น้องกระโดดตะปบกลางอากาศ!',
    hintEn: 'Drag to dangle the feather wand so your cat jumps!',
    thanksTh: 'เย้~ กระโดดตะปบขนนกสนุกจัง! ขอบคุณที่เล่นด้วยนะ 🪶',
    thanksEn: 'Yay~ Leaping for the feather wand was so fun! 🪶',
    thanksChubbyTh: 'เย้~ กระโดดตะปบขนนกจนพุงยุบเลย! ขอบคุณนะ 🪶',
    thanksChubbyEn: 'Zoomies! Feather jumps burned off extra treats! 🪶',
  },
  laser: {
    type: 'laser',
    emoji: '🔴',
    nameTh: 'เลเซอร์สีแดง',
    nameEn: 'Red Laser',
    buttonTh: 'ไล่แสงเลเซอร์',
    buttonEn: 'Chase Red Laser',
    buttonChubbyTh: 'ไล่แสงเลเซอร์ (ลดหุ่น!)',
    buttonChubbyEn: 'Red Laser (Slim!)',
    hintTh: 'ลากนิ้วส่องจุดแสงสีแดงให้น้องวิ่งไล่ซ้าย–ขวา!',
    hintEn: 'Move the glowing red laser dot side to side!',
    thanksTh: 'ฟิ้ว~ วิ่งไล่แสงเลเซอร์มันส์มาก! ขอบคุณที่เล่นด้วยนะ 🔴',
    thanksEn: 'Zoom~ Chasing that red laser dot was thrilling! 🔴',
    thanksChubbyTh: 'ฟิ้ว~ วิ่งไล่เลเซอร์เต็มสปีด พุงยุบเลย! ขอบคุณนะ 🔴',
    thanksChubbyEn: 'Full-speed laser sprint! Feeling so fit now! 🔴',
  },
  yarn: {
    type: 'yarn',
    emoji: '🧶',
    nameTh: 'ลูกบอลไหมพรม',
    nameEn: 'Yarn Ball',
    buttonTh: 'กลิ้งไหมพรม',
    buttonEn: 'Roll Yarn Ball',
    buttonChubbyTh: 'กลิ้งไหมพรม (ลดหุ่น!)',
    buttonChubbyEn: 'Roll Yarn Ball (Slim!)',
    hintTh: 'ลากนิ้วกลิ้งลูกบอลไหมพรมตามพื้นให้น้องวิ่งตะครุบ!',
    hintEn: 'Roll the yarn ball across the floor for pounces!',
    thanksTh: 'เมี้ยว~ วิ่งตะครุบไหมพรมสนุกจัง! ขอบคุณนะ 🧶',
    thanksEn: 'Meow~ Pouncing on the rolling yarn ball was awesome! 🧶',
    thanksChubbyTh: 'เมี้ยว~ วิ่งตะครุบไหมพรมจนฟิตขึ้นเลย! ขอบคุณนะ 🧶',
    thanksChubbyEn: 'Rolled and pounced! Feeling fitter already! 🧶',
  },
  fish: {
    type: 'fish',
    emoji: '🐟',
    nameTh: 'ตุ๊กตาปลาทู',
    nameEn: 'Mackerel Plush',
    buttonTh: 'กอดปลาทู',
    buttonEn: 'Hug Mackerel Plush',
    buttonChubbyTh: 'กอดปลาทู (ลดหุ่น!)',
    buttonChubbyEn: 'Mackerel Plush (Slim!)',
    hintTh: 'ลากนิ้วขยับปลาทูดึ๋งๆ ให้น้องกระโดดงับและกอด!',
    hintEn: 'Wiggle the mackerel plush for bouncy bites & hugs!',
    thanksTh: 'งั่มๆ กอดปลาทูนุ่มฟูมีความสุขจัง! ขอบคุณนะ 🐟💛',
    thanksEn: 'Nom~ Bouncing & hugging the mackerel plush! 🐟💛',
    thanksChubbyTh: 'งั่มๆ กระโดดงับปลาทูสนุกมาก หุ่นดีขึ้นเลย! 🐟💛',
    thanksChubbyEn: 'Chomp & bounce! That plushie workout was the best! 🐟💛',
  },
};

const COAT_DEFAULT_TOY: Record<CatCoat, CatToyType> = {
  // Work
  tuxedo: 'fish',
  brown_tabby: 'wand',
  scottish_fold: 'yarn',
  // Finance
  siamese: 'laser',
  ginger: 'wand',
  white_cream: 'yarn',
  // Relationships
  calico: 'yarn',
  ragdoll: 'fish',
  birman: 'wand',
  // Self-Growth
  bombay: 'laser',
  russian_blue: 'laser',
  bengal: 'wand',
  // Physical Health
  cow_cat: 'fish',
  abyssinian: 'laser',
  turkish_angora: 'wand',
  // Mental Wellness
  grey_blue: 'yarn',
  havana_brown: 'fish',
  tortoiseshell: 'yarn',
};

const SECRET_DEFAULT_TOY: Record<SecretCatId, CatToyType> = {
  secret_crystal: 'laser',
  secret_harmony: 'yarn',
  secret_phoenix: 'wand',
  secret_mystic: 'laser',
  secret_maneki: 'fish',
  secret_shadow: 'laser',
  secret_harmony_twins: 'yarn',
  secret_cozy_homemaker: 'fish',
  secret_active_buddy: 'wand',
};

function isValidCatToyType(value: unknown): value is CatToyType {
  return value === 'wand' || value === 'laser' || value === 'yarn' || value === 'fish';
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Resolves a cat's personal favorite toy deterministically so every cat has a
 * consistent toyType ('wand' | 'laser' | 'yarn' | 'fish') across sessions.
 */
export function resolveCatToyType(
  cat?: Partial<Pick<CompanionCat, 'id' | 'coat' | 'secretId' | 'toyType' | 'dimension'>> | null
): CatToyType {
  if (!cat) return 'wand';
  if (isValidCatToyType(cat.toyType)) {
    return cat.toyType;
  }
  if (cat.secretId && SECRET_DEFAULT_TOY[cat.secretId]) {
    return SECRET_DEFAULT_TOY[cat.secretId]!;
  }
  if (cat.coat && COAT_DEFAULT_TOY[cat.coat]) {
    return COAT_DEFAULT_TOY[cat.coat]!;
  }
  const seed = `${cat.id || ''}:${cat.coat || ''}:${cat.dimension || ''}`;
  return CAT_TOY_TYPES[hashSeed(seed) % CAT_TOY_TYPES.length];
}
