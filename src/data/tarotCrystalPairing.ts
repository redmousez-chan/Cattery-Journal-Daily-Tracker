import type { SaturdaySisterCard } from './tarotDeckData';

export type HealingCrystalId =
  | 'amethyst'
  | 'lepidolite'
  | 'citrine'
  | 'carnelian'
  | 'rose_quartz'
  | 'rhodonite'
  | 'green_aventurine'
  | 'tigers_eye'
  | 'moonstone';

export interface TarotCrystalPairing {
  id: HealingCrystalId;
  nameTh: string;
  nameEn: string;
  gemHex: string;
  softBgLight: string;
  energyTh: string;
  energyEn: string;
  sisterTipTh: string;
  sisterTipEn: string;
}

const CRYSTAL_CATALOG: Record<HealingCrystalId, TarotCrystalPairing> = {
  amethyst: {
    id: 'amethyst',
    nameTh: 'อเมทิสต์',
    nameEn: 'Amethyst',
    gemHex: '#8B6BB8',
    softBgLight: '#F5F0FA',
    energyTh: 'คลายความคิดวนเวียนและพักใจให้สงบ',
    energyEn: 'Gently untangles overthinking and brings peaceful rest to your heart',
    sisterTipTh: 'วางเรื่องหนักไว้ก่อนสักครู่ หายใจเข้าลึกๆ แล้วค่อยคิดทีละเรื่องนะ พี่อยู่ข้างๆ เสมอ',
    sisterTipEn: 'Set the heavy worries down for a moment, take a slow deep breath, and gently sort through things one thought at a time—I am always right here beside you.',
  },
  lepidolite: {
    id: 'lepidolite',
    nameTh: 'เลพิโดไลต์',
    nameEn: 'Lepidolite',
    gemHex: '#A87CA8',
    softBgLight: '#F7F1F7',
    energyTh: 'ปลอบประโลมความเหนื่อยล้าและรับมือการเปลี่ยนแปลงอย่างอ่อนโยน',
    energyEn: 'Gently comforts deep fatigue and helps you move through change with tenderness',
    sisterTipTh: 'วันนี้ไม่ต้องฝืนเก่งทุกเรื่องก็ได้นะ อะไรที่หนักเกินไปค่อยๆ วางลงแล้วใจดีกับตัวเองให้มากขึ้น',
    sisterTipEn: 'You do not have to force yourself to handle everything perfectly today—slowly set down whatever feels too heavy and be extra kind to yourself.',
  },
  citrine: {
    id: 'citrine',
    nameTh: 'ซิทริน',
    nameEn: 'Citrine',
    gemHex: '#D9A136',
    softBgLight: '#FDF8EC',
    energyTh: 'เติมพลังใจ ความสดใส และความมั่นใจในการลงมือทำ',
    energyEn: 'Refills your inner spark, bright cheer, and warm confidence to take action',
    sisterTipTh: 'พลังบวกวันนี้กำลังเข้าข้างคุณนะ ลองเริ่มก้าวเล็กๆ ที่ตั้งใจไว้ได้เลย ผลลัพธ์จะค่อยๆ สดใสตามมา',
    sisterTipEn: 'Bright, positive energy is warmly on your side today—go ahead and take that small first step you have been meaning to try, and sunny results will gradually follow.',
  },
  carnelian: {
    id: 'carnelian',
    nameTh: 'คาร์เนเลียน',
    nameEn: 'Carnelian',
    gemHex: '#D96B43',
    softBgLight: '#FDF2EE',
    energyTh: 'เสริมความกล้าตัดสินใจและไฟในการลุยงาน',
    energyEn: 'Boosts brave decision-making and lights up a steady spark for tackling your work',
    sisterTipTh: 'เชื่อมั่นในจังหวะของตัวเองนะ เรื่องที่ยังลังเลอยู่ลองค่อยๆ ลงมือทีละขั้นแล้วจะคลี่คลายเอง',
    sisterTipEn: 'Trust your own natural rhythm today—for anything you are still hesitating over, try moving gently one small step at a time and things will naturally unfold.',
  },
  rose_quartz: {
    id: 'rose_quartz',
    nameTh: 'โรสควอตซ์',
    nameEn: 'Rose Quartz',
    gemHex: '#E08DA8',
    softBgLight: '#FDF2F6',
    energyTh: 'โอบกอดหัวใจ เติมความรักและความอ่อนโยนให้ตัวเอง',
    energyEn: 'Wraps your heart in warmth and fills you with self-love and tender gentleness',
    sisterTipTh: 'วันนี้ขอให้ใจดีกับตัวเองเหมือนที่ใจดีกับคนอื่นนะ เติมของอร่อยหรือพักเบาๆ ให้หัวใจได้ยิ้มบ้าง',
    sisterTipEn: 'Be just as kind to yourself today as you always are to everyone else—treat yourself to something delicious or a cozy little pause so your heart can smile too.',
  },
  rhodonite: {
    id: 'rhodonite',
    nameTh: 'โรโดไนต์',
    nameEn: 'Rhodonite',
    gemHex: '#C96C84',
    softBgLight: '#FBF1F3',
    energyTh: 'สมดุลอารมณ์ เยียวยาความอ่อนไหว และเข้าใจความรู้สึก',
    energyEn: 'Brings emotional balance, gently heals tenderness, and helps you truly understand your feelings',
    sisterTipTh: 'ถ้าวันนี้ใจอ่อนไหวง่ายหน่อยก็ไม่เป็นไรเลยนะ ลองรับฟังความรู้สึกตัวเองเงียบๆ โดยไม่ต้องรีบตัดสิน',
    sisterTipEn: 'If your heart feels a little extra sensitive today, that is completely okay—try listening quietly to your own feelings without rushing to judge or fix them.',
  },
  green_aventurine: {
    id: 'green_aventurine',
    nameTh: 'กรีนอะเวนจูรีน',
    nameEn: 'Green Aventurine',
    gemHex: '#4A9B72',
    softBgLight: '#EEF7F2',
    energyTh: 'เสริมความราบรื่นด้านการงาน การเงิน และโอกาสดีๆ',
    energyEn: 'Supports smooth flow in work, finances, and welcoming new opportunities',
    sisterTipTh: 'จังหวะเรื่องงานและการเงินกำลังค่อยๆ เติบโตนะ ค่อยๆ เก็บรายละเอียดอย่างใจเย็นแล้วผลดีจะตามมา',
    sisterTipEn: 'Your rhythm in work and finances is steadily growing—tend calmly to the little details at an unhurried pace, and wonderful results will naturally follow.',
  },
  tigers_eye: {
    id: 'tigers_eye',
    nameTh: 'ไทเกอร์อาย',
    nameEn: "Tiger's Eye",
    gemHex: '#B87D32',
    softBgLight: '#FAF4EA',
    energyTh: 'เพิ่มสมาธิ ความมั่นคง และการตัดสินใจเรื่องงาน-เงินอย่างรอบคอบ',
    energyEn: 'Strengthens focus, grounded stability, and thoughtful decision-making in work and money',
    sisterTipTh: 'โฟกัสทีละอย่างที่สำคัญที่สุดก่อนนะ ความนิ่งและความรอบคอบของคุณวันนี้จะช่วยให้ทุกอย่างผ่านฉลุย',
    sisterTipEn: 'Focus calmly on one most important priority at a time—your quiet steadiness and careful thoughtfulness today will carry everything through smoothly.',
  },
  moonstone: {
    id: 'moonstone',
    nameTh: 'มูนสโตน',
    nameEn: 'Moonstone',
    gemHex: '#7CA5CF',
    softBgLight: '#EFF5FB',
    energyTh: 'เชื่อมสัญชาตญาณ เติมความหวัง และความสงบเย็นให้ใจ',
    energyEn: 'Connects you to your intuition, restores gentle hope, and brings cool calm to your heart',
    sisterTipTh: 'เชื่อเสียงเบาๆ ในใจตัวเองนะ วันนี้ไม่ต้องรีบหาคำตอบทุกอย่าง ให้เวลาพาความชัดเจนเข้ามาอย่างนุ่มนวล',
    sisterTipEn: 'Trust the quiet little voice inside your heart today—you do not need to rush for every answer right now; let time gently bring clarity to you.',
  },
};

// Explicit 78-card mapping by card ID (0..77) matching SATURDAY_SISTER_CARDS
const CARD_CRYSTAL_MAP: Record<number, HealingCrystalId> = {
  // Major Arcana (0..21)
  0: 'citrine',          // The Fool
  1: 'citrine',          // The Magician
  2: 'moonstone',        // The High Priestess
  3: 'rose_quartz',      // The Empress
  4: 'tigers_eye',       // The Emperor
  5: 'tigers_eye',       // The Hierophant
  6: 'rose_quartz',      // The Lovers
  7: 'carnelian',        // The Chariot
  8: 'citrine',          // Strength
  9: 'amethyst',         // The Hermit
  10: 'green_aventurine',// Wheel of Fortune
  11: 'tigers_eye',      // Justice
  12: 'amethyst',        // The Hanged Man
  13: 'lepidolite',      // Death
  14: 'rhodonite',       // Temperance
  15: 'lepidolite',      // The Devil
  16: 'lepidolite',      // The Tower
  17: 'moonstone',       // The Star
  18: 'moonstone',       // The Moon
  19: 'citrine',         // The Sun
  20: 'rhodonite',       // Judgement
  21: 'citrine',         // The World

  // Cups (22..35) — Feelings, relationships, heart care
  22: 'rose_quartz',     // Ace of Cups
  23: 'rose_quartz',     // Two of Cups
  24: 'rose_quartz',     // Three of Cups
  25: 'rhodonite',       // Four of Cups
  26: 'lepidolite',      // Five of Cups
  27: 'rose_quartz',     // Six of Cups
  28: 'moonstone',       // Seven of Cups
  29: 'lepidolite',      // Eight of Cups
  30: 'rose_quartz',     // Nine of Cups
  31: 'rose_quartz',     // Ten of Cups
  32: 'rose_quartz',     // Page of Cups
  33: 'rhodonite',       // Knight of Cups
  34: 'rose_quartz',     // Queen of Cups
  35: 'rhodonite',       // King of Cups

  // Wands (36..49) — Inner spark, motivation, courage
  36: 'citrine',         // Ace of Wands
  37: 'carnelian',       // Two of Wands
  38: 'citrine',         // Three of Wands
  39: 'citrine',         // Four of Wands
  40: 'carnelian',       // Five of Wands
  41: 'citrine',         // Six of Wands
  42: 'carnelian',       // Seven of Wands
  43: 'citrine',         // Eight of Wands
  44: 'carnelian',       // Nine of Wands
  45: 'lepidolite',      // Ten of Wands (overloaded -> gentle release)
  46: 'citrine',         // Page of Wands
  47: 'carnelian',       // Knight of Wands
  48: 'citrine',         // Queen of Wands
  49: 'citrine',         // King of Wands

  // Swords (50..63) — Thoughts, stress, mental clarity
  50: 'amethyst',        // Ace of Swords
  51: 'amethyst',        // Two of Swords
  52: 'lepidolite',      // Three of Swords
  53: 'amethyst',        // Four of Swords
  54: 'lepidolite',      // Five of Swords
  55: 'moonstone',       // Six of Swords
  56: 'amethyst',        // Seven of Swords
  57: 'amethyst',        // Eight of Swords
  58: 'amethyst',        // Nine of Swords
  59: 'lepidolite',      // Ten of Swords
  60: 'moonstone',       // Page of Swords
  61: 'carnelian',       // Knight of Swords
  62: 'tigers_eye',      // Queen of Swords
  63: 'tigers_eye',      // King of Swords

  // Pentacles (64..77) — Work, money, grounding, stability
  64: 'green_aventurine',// Ace of Pentacles
  65: 'tigers_eye',      // Two of Pentacles
  66: 'green_aventurine',// Three of Pentacles
  67: 'tigers_eye',      // Four of Pentacles
  68: 'lepidolite',      // Five of Pentacles
  69: 'green_aventurine',// Six of Pentacles
  70: 'tigers_eye',      // Seven of Pentacles
  71: 'tigers_eye',      // Eight of Pentacles
  72: 'green_aventurine',// Nine of Pentacles
  73: 'green_aventurine',// Ten of Pentacles
  74: 'green_aventurine',// Page of Pentacles
  75: 'tigers_eye',      // Knight of Pentacles
  76: 'green_aventurine',// Queen of Pentacles
  77: 'green_aventurine',// King of Pentacles
};

export function getCrystalForTarotCard(
  card: Pick<SaturdaySisterCard, 'id' | 'n'> | null | undefined
): TarotCrystalPairing {
  if (!card) return CRYSTAL_CATALOG.amethyst;
  const mappedId = CARD_CRYSTAL_MAP[card.id];
  if (mappedId) return CRYSTAL_CATALOG[mappedId];

  const lower = card.n.toLowerCase();
  if (lower.includes('sword')) return CRYSTAL_CATALOG.amethyst;
  if (lower.includes('cup')) return CRYSTAL_CATALOG.rose_quartz;
  if (lower.includes('wand')) return CRYSTAL_CATALOG.citrine;
  if (lower.includes('pentacle')) return CRYSTAL_CATALOG.green_aventurine;
  return CRYSTAL_CATALOG.moonstone;
}
