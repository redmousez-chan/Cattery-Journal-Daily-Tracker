import type { SaturdaySisterCard } from './tarotDeckData';

export type HealingCrystalId =
  | 'citrine'
  | 'rose_quartz'
  | 'tigers_eye'
  | 'lepidolite'
  | 'green_aventurine'
  | 'amethyst'
  | 'carnelian'
  | 'moonstone'
  | 'rhodonite'
  | 'turquoise'
  | 'clear_quartz'
  | 'red_jasper'
  | 'lapis_lazuli'
  | 'rhodochrosite'
  | 'sunstone'
  | 'fluorite'
  | 'aquamarine'
  | 'black_obsidian'
  | 'smoky_quartz'
  | 'black_tourmaline'
  | 'celestite'
  | 'labradorite'
  | 'sodalite'
  | 'malachite'
  | 'pyrite'
  | 'hematite'
  | 'apatite'
  | 'garnet'
  | 'morganite'
  | 'moss_agate';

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
  citrine: {
    id: 'citrine',
    nameTh: 'ซิทริน',
    nameEn: 'Citrine',
    gemHex: '#D9A136',
    softBgLight: '#FDF8EC',
    energyTh: 'เติมพลังบวก ความสดใส และดึงดูดความสำเร็จ',
    energyEn: 'Refills positive energy, bright cheer, and attracts warm success',
    sisterTipTh: 'วันนี้เปิดรับรอยยิ้มและโอกาสใหม่ๆ ได้เลยนะคะ พลังดีๆ กำลังอยู่ข้างคุณค่ะ',
    sisterTipEn: 'Welcome smiles and fresh opportunities today—warm, positive energy is right on your side.',
  },
  rose_quartz: {
    id: 'rose_quartz',
    nameTh: 'โรสควอตซ์',
    nameEn: 'Rose Quartz',
    gemHex: '#E08DA8',
    softBgLight: '#FDF2F6',
    energyTh: 'พลังแห่งความรัก ความอ่อนโยน และการเยียวยาหัวใจ',
    energyEn: 'Energy of love, gentle tenderness, and quiet heart healing',
    sisterTipTh: 'อย่าลืมใจดีกับตัวเองเหมือนที่ใจดีกับคนอื่นนะคะ กอดตัวเองเบาๆ สักนิดก็พอค่ะ',
    sisterTipEn: 'Remember to be just as kind to yourself as you are to others—a gentle little hug for yourself is enough.',
  },
  tigers_eye: {
    id: 'tigers_eye',
    nameTh: 'ไทเกอร์อาย',
    nameEn: "Tiger's Eye",
    gemHex: '#B87D32',
    softBgLight: '#FAF4EA',
    energyTh: 'เสริมความมั่นคง สมาธิ และการตัดสินใจอย่างเฉียบคม',
    energyEn: 'Strengthens stability, steady focus, and sharp decision-making',
    sisterTipTh: 'ค่อยๆ จัดลำดับสิ่งที่อยู่ตรงหน้าทีละข้อนะคะ คุณทำได้อย่างมั่นคงแน่นอนค่ะ',
    sisterTipEn: 'Take your time sorting what is in front of you one step at a time—you will handle it steadily.',
  },
  lepidolite: {
    id: 'lepidolite',
    nameTh: 'เลพิโดไลต์',
    nameEn: 'Lepidolite',
    gemHex: '#A87CA8',
    softBgLight: '#F7F1F7',
    energyTh: 'คลายความกังวล ปลอบประโลมใจ และนำพาความสงบ',
    energyEn: 'Eases worry, comforts a tired heart, and invites gentle peace',
    sisterTipTh: 'ถ้าวันนี้เหนื่อยหรือใจหนักไปหน่อย พักหายใจช้าๆ ก่อนนะคะ เดี๋ยวทุกอย่างจะค่อยๆ เบาลงค่ะ',
    sisterTipEn: 'If today feels heavy or tiring, pause for a few slow breaths first—everything will gradually feel lighter.',
  },
  green_aventurine: {
    id: 'green_aventurine',
    nameTh: 'กรีนอะเวนจูรีน',
    nameEn: 'Green Aventurine',
    gemHex: '#4A9B72',
    softBgLight: '#EEF7F2',
    energyTh: 'เปิดรับโชคลาภ จังหวะดีๆ และการเติบโตที่ราบรื่น',
    energyEn: 'Opens the door to good fortune, lucky timing, and smooth growth',
    sisterTipTh: 'ลองเปิดใจรับโอกาสเล็กๆ รอบตัวดูนะคะ อาจมีเรื่องดีๆ ซ่อนอยู่ให้คุณยิ้มได้ค่ะ',
    sisterTipEn: 'Keep your heart open to little opportunities around you—something lovely may be waiting to make you smile.',
  },
  amethyst: {
    id: 'amethyst',
    nameTh: 'อเมทิสต์',
    nameEn: 'Amethyst',
    gemHex: '#8B6BB8',
    softBgLight: '#F5F0FA',
    energyTh: 'ชำระล้างความคิดฟุ้งซ่าน เติมความสงบและสมดุลให้จิตใจ',
    energyEn: 'Clears scattered thoughts and restores calm balance to your mind',
    sisterTipTh: 'วางเรื่องที่ยังแก้ไม่ได้ลงชั่วคราวนะคะ ให้ใจได้พักและเห็นภาพชัดเจนขึ้นค่ะ',
    sisterTipEn: 'Set down anything that cannot be solved right now so your heart can rest and see things more clearly.',
  },
  carnelian: {
    id: 'carnelian',
    nameTh: 'คาร์เนเลียน',
    nameEn: 'Carnelian',
    gemHex: '#D96B43',
    softBgLight: '#FDF2EE',
    energyTh: 'จุดไฟความกล้า แรงบันดาลใจ และพลังในการลงมือทำ',
    energyEn: 'Sparks courage, creative inspiration, and the energy to take action',
    sisterTipTh: 'แค่เริ่มต้นก้าวแรกเล็กๆ วันนี้ก็เก่งมากแล้วนะคะ เดินหน้าตามจังหวะของตัวเองได้เลยค่ะ',
    sisterTipEn: 'Simply taking one tiny first step today is already wonderful—move forward at your own pace.',
  },
  moonstone: {
    id: 'moonstone',
    nameTh: 'มูนสโตน',
    nameEn: 'Moonstone',
    gemHex: '#7CA5CF',
    softBgLight: '#EFF5FB',
    energyTh: 'เชื่อมสัญชาตญาณ เติมความหวัง และความสงบเย็นให้ใจ',
    energyEn: 'Connects with intuition, renews gentle hope, and brings cool calm',
    sisterTipTh: 'เชื่อเสียงเบาๆ ในใจตัวเองนะคะ วันนี้ไม่ต้องรีบหาคำตอบทุกอย่าง ให้เวลาพาความชัดเจนเข้ามาอย่างนุ่มนวลค่ะ',
    sisterTipEn: 'Trust the quiet voice inside your heart—you do not have to rush every answer today; let time gently bring clarity.',
  },
  rhodonite: {
    id: 'rhodonite',
    nameTh: 'โรโดไนต์',
    nameEn: 'Rhodonite',
    gemHex: '#C96C84',
    softBgLight: '#FBF1F3',
    energyTh: 'เยียวยาบาดแผลทางใจ เติมความเข้าใจและการให้อภัย',
    energyEn: 'Soothes emotional wounds and nurtures empathy and forgiveness',
    sisterTipTh: 'ค่อยๆ ปล่อยวางเรื่องที่ทำให้เจ็บปวดนะคะ วันนี้เปิดพื้นที่ให้ใจได้เบาสบายขึ้นค่ะ',
    sisterTipEn: 'Gently let go of what has been hurting you and make a little room for your heart to feel lighter today.',
  },
  turquoise: {
    id: 'turquoise',
    nameTh: 'เทอร์ควอยซ์',
    nameEn: 'Turquoise',
    gemHex: '#2FA8A8',
    softBgLight: '#ECF8F8',
    energyTh: 'คุ้มครองการเดินทาง เปิดมุมมองใหม่ และเสริมความกล้า',
    energyEn: 'Protects new journeys, opens fresh perspectives, and builds courage',
    sisterTipTh: 'ก้าวออกจากกรอบเดิมๆ อย่างสบายใจได้เลยนะคะ ทุกเส้นทางใหม่มีบทเรียนดีๆ รออยู่ค่ะ',
    sisterTipEn: 'Step softly outside your usual routine with peace of mind—every new path holds lovely lessons ahead.',
  },
  clear_quartz: {
    id: 'clear_quartz',
    nameTh: 'เคลียร์ควอตซ์',
    nameEn: 'Clear Quartz',
    gemHex: '#7E9AA8',
    softBgLight: '#F2F6F9',
    energyTh: 'ขยายความตั้งใจ เพิ่มความกระจ่างใส และจัดระเบียบพลังงาน',
    energyEn: 'Amplifies intention, brings crisp clarity, and organizes your energy',
    sisterTipTh: 'ตั้งเป้าหมายที่สำคัญที่สุดของวันนี้สักข้อนะคะ พลังใจที่ชัดเจนจะพาคุณไปได้ไกลค่ะ',
    sisterTipEn: 'Choose one priority that matters most today—a clear, focused heart will carry you far.',
  },
  red_jasper: {
    id: 'red_jasper',
    nameTh: 'เรดแจสเปอร์',
    nameEn: 'Red Jasper',
    gemHex: '#B84A39',
    softBgLight: '#FBF0EE',
    energyTh: 'เสริมความหนักแน่น พลังกายใจ และความมั่นคงในตัวเอง',
    energyEn: 'Grounds inner strength, steady stamina, and calm self-assurance',
    sisterTipTh: 'ยืนหยัดในสิ่งที่คุณเชื่อมั่นอย่างใจเย็นนะคะ คุณมีพลังมากกว่าที่คิดเสมอค่ะ',
    sisterTipEn: 'Stand calmly by what you believe in—you always hold more quiet strength than you realize.',
  },
  lapis_lazuli: {
    id: 'lapis_lazuli',
    nameTh: 'ลาพิส ลาซูลี',
    nameEn: 'Lapis Lazuli',
    gemHex: '#3A5BA0',
    softBgLight: '#EEF2FA',
    energyTh: 'เสริมสติปัญญา ความจริงใจ และการสื่อสารที่ชัดเจน',
    energyEn: 'Deepens wisdom, sincerity, and clear, honest communication',
    sisterTipTh: 'พูดความจริงในใจด้วยความนุ่มนวลนะคะ สติและความจริงใจจะช่วยคลี่คลายทุกเรื่องค่ะ',
    sisterTipEn: 'Speak the truth in your heart gently—mindfulness and sincerity will help untangle any situation.',
  },
  rhodochrosite: {
    id: 'rhodochrosite',
    nameTh: 'โรโดโครไซต์',
    nameEn: 'Rhodochrosite',
    gemHex: '#D96B88',
    softBgLight: '#FDF1F4',
    energyTh: 'เปิดรับความรักที่อบอุ่น จริงใจ และการเชื่อมโยงกับผู้อื่น',
    energyEn: 'Welcomes warm, sincere affection and heartfelt connection',
    sisterTipTh: 'วันนี้ลองส่งความรู้สึกดีๆ ให้คนที่คุณรักดูนะคะ รวมถึงแบ่งความรักให้ตัวเองด้วยค่ะ',
    sisterTipEn: 'Share a warm thought with someone you care about today—and save a generous share of love for yourself too.',
  },
  sunstone: {
    id: 'sunstone',
    nameTh: 'ซันสโตน',
    nameEn: 'Sunstone',
    gemHex: '#E28443',
    softBgLight: '#FDF4EC',
    energyTh: 'เติมความอบอุ่น ความมั่นใจ และพลังบวกเหมือนแสงแดดยามเช้า',
    energyEn: 'Brings warmth, confidence, and bright morning-sunshine optimism',
    sisterTipTh: 'ยิ้มให้กับความพยายามของตัวเองในวันนี้ด้วยนะคะ คุณเปล่งประกายได้ในแบบของตัวเองค่ะ',
    sisterTipEn: 'Smile at your own efforts today—you shine brightest in your own genuine way.',
  },
  fluorite: {
    id: 'fluorite',
    nameTh: 'ฟลูออไรต์',
    nameEn: 'Fluorite',
    gemHex: '#5E9E8B',
    softBgLight: '#EEF7F4',
    energyTh: 'ช่วยจัดระเบียบความคิด เพิ่มสมาธิ และความปลอดโปร่ง',
    energyEn: 'Organizes busy thoughts, sharpens focus, and clears mental fog',
    sisterTipTh: 'ถ้าข้อมูลในหัวเยอะเกินไป ลองจดออกมาเป็นข้อๆ ดูนะคะ จะช่วยให้ตัดสินใจง่ายขึ้นค่ะ',
    sisterTipEn: 'If your mind feels crowded, try jotting things down as a short list—it makes every decision much easier.',
  },
  aquamarine: {
    id: 'aquamarine',
    nameTh: 'อความารีน',
    nameEn: 'Aquamarine',
    gemHex: '#5EB3C7',
    softBgLight: '#EEF8FA',
    energyTh: 'พลังแห่งสายน้ำที่สงบเย็น ช่วยให้ปล่อยวางและพูดอย่างอ่อนโยน',
    energyEn: 'Cool, calming water energy that encourages release and gentle words',
    sisterTipTh: 'หายใจเข้าลึกๆ เหมือนนั่งฟังเสียงคลื่นนะคะ ให้ความใจเย็นเป็นเกราะป้องกันความเครียดวันนี้ค่ะ',
    sisterTipEn: 'Take a deep breath as if listening to gentle waves, and let calm patience shield you from stress today.',
  },
  black_obsidian: {
    id: 'black_obsidian',
    nameTh: 'แบล็กออบซิเดียน',
    nameEn: 'Black Obsidian',
    gemHex: '#4A4E59',
    softBgLight: '#F1F2F4',
    energyTh: 'สะท้อนความจริง ช่วยตัดสิ่งที่หมดเวลาแล้วเพื่อเริ่มต้นใหม่',
    energyEn: 'Reflects clear truth and gently releases what has run its course for a fresh start',
    sisterTipTh: 'การจบลงของบางอย่างคือพื้นที่ว่างให้สิ่งที่ดีกว่าเข้ามาค่ะ เข้มแข็งและอ่อนโยนกับตัวเองนะคะ',
    sisterTipEn: 'When one chapter closes, it opens space for something better—stay both steady and gentle with yourself.',
  },
  smoky_quartz: {
    id: 'smoky_quartz',
    nameTh: 'สโมกกี้ควอตซ์',
    nameEn: 'Smoky Quartz',
    gemHex: '#8B735B',
    softBgLight: '#F6F3EF',
    energyTh: 'ดูดซับพลังลบ คลายความกดดัน และช่วยให้ใจกลับมานิ่ง',
    energyEn: 'Absorbs heavy energy, releases pressure, and grounds a calm mind',
    sisterTipTh: 'วางภาระที่ไม่ใช่ของคุณลงบ้างนะคะ วันนี้ทำเท่าที่ไหวก็เพียงพอแล้วค่ะ',
    sisterTipEn: 'Set down the burdens that are not yours to carry—doing what you comfortably can today is more than enough.',
  },
  black_tourmaline: {
    id: 'black_tourmaline',
    nameTh: 'แบล็กทัวร์มาลีน',
    nameEn: 'Black Tourmaline',
    gemHex: '#3D434A',
    softBgLight: '#EFF1F3',
    energyTh: 'เป็นเกราะป้องกันพลังงานลบและช่วยรักษาความมั่นคงทางใจ',
    energyEn: 'Acts as a calm shield against negative energy and steadies your heart',
    sisterTipTh: 'รักษาขอบเขตพลังงานของตัวเองไว้ให้ดีนะคะ ไม่จำเป็นต้องแบกรับอารมณ์ของทุกคนไว้คนเดียวค่ะ',
    sisterTipEn: 'Protect your personal energy boundaries gently—you do not have to carry everyone else’s emotions alone.',
  },
  celestite: {
    id: 'celestite',
    nameTh: 'เซเลสไทต์',
    nameEn: 'Celestite',
    gemHex: '#7BAEE0',
    softBgLight: '#EFF6FC',
    energyTh: 'เติมความหวัง ความสงบสุข และแรงบันดาลใจอันอ่อนโยน',
    energyEn: 'Fills your day with soft hope, peaceful stillness, and gentle inspiration',
    sisterTipTh: 'พักสายตาและเงยหน้ามองท้องฟ้าบ้างนะคะ ทุกอย่างกำลังค่อยๆ คลี่คลายไปในทางที่ดีค่ะ',
    sisterTipEn: 'Rest your eyes and look up at the sky for a moment—everything is slowly unfolding in a kinder direction.',
  },
  labradorite: {
    id: 'labradorite',
    nameTh: 'ลาบราดอไรต์',
    nameEn: 'Labradorite',
    gemHex: '#4E7A8C',
    softBgLight: '#EEF4F7',
    energyTh: 'กระตุ้นจินตนาการ สัญชาตญาณ และปกป้องในช่วงเปลี่ยนแปลง',
    energyEn: 'Awakens imagination and intuition while protecting you through transition',
    sisterTipTh: 'แม้ตอนนี้จะยังมองไม่เห็นปลายทางชัดนัก แต่เชื่อในสัญชาตญาณของตัวเองได้เลยนะคะ',
    sisterTipEn: 'Even if the road ahead is not completely clear yet, you can warmly trust your intuition.',
  },
  sodalite: {
    id: 'sodalite',
    nameTh: 'โซดาไลต์',
    nameEn: 'Sodalite',
    gemHex: '#46669E',
    softBgLight: '#EFF3FA',
    energyTh: 'เสริมเหตุผล ความซื่อสัตย์ต่อตนเอง และความสงบในการสื่อสาร',
    energyEn: 'Supports clear reasoning, self-honesty, and calm communication',
    sisterTipTh: 'ฟังทั้งเสียงความคิดและเสียงหัวใจไปพร้อมกันนะคะ คำตอบที่ดีที่สุดอยู่ในตัวคุณแล้วค่ะ',
    sisterTipEn: 'Listen to both your thoughts and your heart together—the clearest answer is already within you.',
  },
  malachite: {
    id: 'malachite',
    nameTh: 'มาลาไคต์',
    nameEn: 'Malachite',
    gemHex: '#2D8A61',
    softBgLight: '#ECF7F2',
    energyTh: 'พลังแห่งการเปลี่ยนแปลงที่สมบูรณ์ และการเติบโตก้าวข้ามขีดจำกัด',
    energyEn: 'Energy of wholehearted transformation and growing beyond old limits',
    sisterTipTh: 'ภูมิใจกับการเติบโตที่ผ่านมาได้เลยนะคะ คุณพร้อมสำหรับบทใหม่ที่สดใสขึ้นแล้วค่ะ',
    sisterTipEn: 'Feel proud of how far you have grown—you are ready for a brighter new chapter ahead.',
  },
  pyrite: {
    id: 'pyrite',
    nameTh: 'ไพไรต์',
    nameEn: 'Pyrite',
    gemHex: '#C49A3A',
    softBgLight: '#FAF5E9',
    energyTh: 'ดึงดูดความมั่งคั่ง ความมั่นใจ และความสำเร็จจากความพยายาม',
    energyEn: 'Attracts abundance, grounded confidence, and well-earned success',
    sisterTipTh: 'ชื่นชมผลงานและความขยันของตัวเองในวันนี้ด้วยนะคะ คุณคู่ควรกับสิ่งดีๆ ค่ะ',
    sisterTipEn: 'Celebrate your hard work and dedication today—you truly deserve every good thing coming your way.',
  },
  hematite: {
    id: 'hematite',
    nameTh: 'ฮีมาไทต์',
    nameEn: 'Hematite',
    gemHex: '#6E737D',
    softBgLight: '#F2F3F5',
    energyTh: 'เสริมความหนักแน่น การตั้งหลัก และการปกป้องสมาธิ',
    energyEn: 'Anchors calm poise, steady grounding, and protected focus',
    sisterTipTh: 'ค่อยๆ ตั้งหลักให้มั่นคงก่อนตอบโต้สถานการณ์ตรงหน้านะคะ ความนิ่งคือพลังที่แข็งแกร่งที่สุดค่ะ',
    sisterTipEn: 'Take a calm moment to ground yourself before responding—quiet steadiness is your strongest superpower.',
  },
  apatite: {
    id: 'apatite',
    nameTh: 'อะพาไทต์',
    nameEn: 'Apatite',
    gemHex: '#3D95B8',
    softBgLight: '#EDF6FA',
    energyTh: 'กระตุ้นไอเดียสร้างสรรค์ ความคล่องตัว และแรงผลักดันในการสื่อสาร',
    energyEn: 'Sparks fresh ideas, agile momentum, and expressive communication',
    sisterTipTh: 'เมื่อมีไอเดียดีๆ แวบเข้ามา ลองรีบจดไว้เลยนะคะ อาจต่อยอดเป็นเรื่องพิเศษได้ค่ะ',
    sisterTipEn: 'Whenever a bright idea flickers in, jot it down right away—it could grow into something special.',
  },
  garnet: {
    id: 'garnet',
    nameTh: 'การ์เนต',
    nameEn: 'Garnet',
    gemHex: '#9E3A4B',
    softBgLight: '#F9EEF0',
    energyTh: 'เติมความอดทน พลังใจที่เข้มแข็ง และความมุ่งมั่นระยะยาว',
    energyEn: 'Restores resilient patience, inner fortitude, and lasting dedication',
    sisterTipTh: 'ถึงจะเหนื่อยบ้างแต่คุณมาไกลมากแล้วนะคะ พักเติมพลังสักนิดแล้วค่อยไปต่อค่ะ',
    sisterTipEn: 'Even if you feel tired, look how far you have already come—take a cozy breather, then keep going.',
  },
  morganite: {
    id: 'morganite',
    nameTh: 'มอร์แกไนต์',
    nameEn: 'Morganite',
    gemHex: '#E5A1A8',
    softBgLight: '#FDF4F5',
    energyTh: 'เติมความเบาสบาย มิตรภาพที่อบอุ่น และความรักที่ไร้เงื่อนไข',
    energyEn: 'Brings lighthearted ease, warm friendship, and unconditional affection',
    sisterTipTh: 'วันนี้เปิดใจแบ่งปันรอยยิ้มกับคนรอบข้างดูนะคะ พลังงานน่ารักๆ จะย้อนกลับมาหาคุณแน่นอนค่ะ',
    sisterTipEn: 'Share a warm smile with the people around you today—lovely energy will surely flow right back to you.',
  },
  moss_agate: {
    id: 'moss_agate',
    nameTh: 'มอสอาเกต',
    nameEn: 'Moss Agate',
    gemHex: '#568A65',
    softBgLight: '#EFF6F1',
    energyTh: 'พลังแห่งธรรมชาติ ช่วยให้เติบโตอย่างสมดุล มั่นคง และใจเย็น',
    energyEn: 'Gentle nature energy that nurtures balanced, steady, unhurried growth',
    sisterTipTh: 'ไม่ต้องรีบแข่งกับใครนะคะ เติบโตตามจังหวะที่พอดีกับตัวเองเหมือนต้นไม้ที่ค่อยๆ ผลิใบค่ะ',
    sisterTipEn: 'There is no need to race anyone—grow gently at your own rhythm, just like a tree unfurling new leaves.',
  },
};

// Explicit 78-card mapping by card ID (0..77) matching SATURDAY_SISTER_CARDS
const CARD_CRYSTAL_MAP: Record<number, HealingCrystalId> = {
  // Major Arcana (0..21)
  0: 'turquoise',         // The Fool
  1: 'clear_quartz',      // The Magician
  2: 'moonstone',         // The High Priestess
  3: 'rose_quartz',       // The Empress
  4: 'red_jasper',        // The Emperor
  5: 'lapis_lazuli',      // The Hierophant
  6: 'rhodochrosite',     // The Lovers
  7: 'carnelian',         // The Chariot
  8: 'sunstone',          // Strength
  9: 'fluorite',          // The Hermit
  10: 'green_aventurine', // Wheel of Fortune
  11: 'tigers_eye',       // Justice
  12: 'aquamarine',       // The Hanged Man
  13: 'black_obsidian',   // Death
  14: 'amethyst',         // Temperance
  15: 'smoky_quartz',     // The Devil
  16: 'black_tourmaline', // The Tower
  17: 'celestite',        // The Star
  18: 'labradorite',      // The Moon
  19: 'citrine',          // The Sun
  20: 'sodalite',         // Judgement
  21: 'malachite',        // The World

  // Cups (22..35) — Feelings, relationships, heart care
  22: 'rose_quartz',      // Ace of Cups
  23: 'rhodochrosite',    // Two of Cups
  24: 'morganite',        // Three of Cups
  25: 'amethyst',         // Four of Cups
  26: 'lepidolite',       // Five of Cups
  27: 'aquamarine',       // Six of Cups
  28: 'labradorite',      // Seven of Cups
  29: 'moonstone',        // Eight of Cups
  30: 'green_aventurine', // Nine of Cups
  31: 'rose_quartz',      // Ten of Cups
  32: 'aquamarine',       // Page of Cups
  33: 'morganite',        // Knight of Cups
  34: 'moonstone',        // Queen of Cups
  35: 'sodalite',         // King of Cups

  // Wands (36..49) — Inner spark, motivation, courage
  36: 'carnelian',        // Ace of Wands
  37: 'sunstone',         // Two of Wands
  38: 'citrine',          // Three of Wands
  39: 'rhodonite',        // Four of Wands
  40: 'red_jasper',       // Five of Wands
  41: 'pyrite',           // Six of Wands
  42: 'hematite',         // Seven of Wands
  43: 'apatite',          // Eight of Wands
  44: 'garnet',           // Nine of Wands
  45: 'smoky_quartz',     // Ten of Wands
  46: 'sunstone',         // Page of Wands
  47: 'carnelian',        // Knight of Wands
  48: 'citrine',          // Queen of Wands
  49: 'red_jasper',       // King of Wands

  // Swords (50..63) — Thoughts, stress, mental clarity
  50: 'clear_quartz',     // Ace of Swords
  51: 'fluorite',         // Two of Swords
  52: 'rhodonite',        // Three of Swords
  53: 'celestite',        // Four of Swords
  54: 'black_obsidian',   // Five of Swords
  55: 'turquoise',        // Six of Swords
  56: 'fluorite',         // Seven of Swords
  57: 'lepidolite',       // Eight of Swords
  58: 'amethyst',         // Nine of Swords
  59: 'black_tourmaline', // Ten of Swords
  60: 'apatite',          // Page of Swords
  61: 'sodalite',         // Knight of Swords
  62: 'lapis_lazuli',     // Queen of Swords
  63: 'lapis_lazuli',     // King of Swords

  // Pentacles (64..77) — Work, money, grounding, stability
  64: 'pyrite',           // Ace of Pentacles
  65: 'moss_agate',       // Two of Pentacles
  66: 'fluorite',         // Three of Pentacles
  67: 'hematite',         // Four of Pentacles
  68: 'smoky_quartz',     // Five of Pentacles
  69: 'rhodonite',        // Six of Pentacles
  70: 'moss_agate',       // Seven of Pentacles
  71: 'tigers_eye',       // Eight of Pentacles
  72: 'green_aventurine', // Nine of Pentacles
  73: 'malachite',        // Ten of Pentacles
  74: 'garnet',           // Page of Pentacles
  75: 'tigers_eye',       // Knight of Pentacles
  76: 'moss_agate',       // Queen of Pentacles
  77: 'pyrite',           // King of Pentacles
};

export function getCrystalForTarotCard(
  card: Pick<SaturdaySisterCard, 'id' | 'n'> | null | undefined
): TarotCrystalPairing {
  if (!card) return CRYSTAL_CATALOG.amethyst;
  const mappedId = CARD_CRYSTAL_MAP[card.id];
  if (mappedId) return CRYSTAL_CATALOG[mappedId];

  const lower = card.n.toLowerCase();
  if (lower.includes('sword')) return CRYSTAL_CATALOG.fluorite;
  if (lower.includes('cup')) return CRYSTAL_CATALOG.rose_quartz;
  if (lower.includes('wand')) return CRYSTAL_CATALOG.citrine;
  if (lower.includes('pentacle')) return CRYSTAL_CATALOG.moss_agate;
  return CRYSTAL_CATALOG.moonstone;
}
