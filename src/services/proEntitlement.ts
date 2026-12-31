import { Capacitor } from '@capacitor/core';
import { sha256HexSync } from './privacyCrypto';

export type ProPaywallReason =
  | 'goals'
  | 'rooms'
  | 'cats'
  | 'insights'
  | 'export'
  | 'tarot'
  | 'diary'
  | 'collections'
  | 'focus'
  | 'themes'
  | 'family'
  | 'achievements'
  | 'shop'
  | 'sync'
  | 'general';

export const FREE_MAX_GOALS = 5;
export const FREE_MAX_STARTER_CATS = 5;
export const FREE_MAX_COLLECTIONS = 2;
export const FREE_MAX_COLLECTION_ITEMS = 15;
export const FAMILY_MAX_GOALS = 5;
export const MAX_FAMILY_GOALS = FAMILY_MAX_GOALS;

/**
 * Counts total personal goals against the Free 5-goal quota, including BOTH active
 * goals AND completed / Hall of Fame goals so finishing a goal never bypasses the Free cap.
 */
export function countPersonalGoalsForQuota(
  goals: ReadonlyArray<{ id: string }>,
  cats?: ReadonlyArray<{ isSecret?: boolean; inHallOfFame?: boolean; goalId?: string }>
): number {
  const goalIds = new Set(goals.map((g) => g.id));
  let total = goals.length;
  if (cats) {
    for (const c of cats) {
      if (!c.isSecret && c.inHallOfFame && (!c.goalId || !goalIds.has(c.goalId))) {
        total += 1;
      }
    }
  }
  return total;
}

export const PRO_PRODUCT_ID = 'cattery_pro_lifetime';
export const PRO_PRICE_THB = '฿690';
export const PRO_REGULAR_PRICE_THB = '฿890';
export const PRO_PRICE_USD = '$19.99';
export const PRO_REGULAR_PRICE_USD = '$24.99';

const DEV_SECRET_CODE_HASHES = [
  'a5dbf3f7baed1dccc8573275714780a48bd6c61133d29eda386d8544fb1cc225',
];

const PRO_ENTITLEMENT_KEY = 'cattery_pro_entitlement_v1';
const PRO_RECEIPT_KEY = 'cattery_pro_receipt_v1';
const DEV_MODE_KEY = 'cattery_dev_mode_unlocked_v1';
const DEV_PRO_ACCESS_KEY = 'cattery_dev_pro_access_v1';

export interface ProPurchaseReceipt {
  productId: string;
  purchasedAt: string;
  platform: 'android' | 'ios' | 'web';
}

/**
 * Reads the hidden Developer Pro Access switch state.
 * Defaults to `false` (Free mode) unless Developer Mode is unlocked and explicitly toggled ON.
 */
export function readDevProAccessOverride(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (!readDevModeStored()) return false;
    return window.localStorage.getItem(DEV_PRO_ACCESS_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDevProAccessOverride(enabled: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(DEV_PRO_ACCESS_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

/**
 * Defaults to Free (`false`) for all new users.
 * While Demo Mode is active, reflects the selected Demo Profile (`free_7d` -> false, `pro_14d` / `full_30d` -> true)
 * without altering the user's real purchase receipt or Developer Pro switch.
 * Otherwise returns `true` only when a verified purchase receipt exists or hidden Developer Pro Access is explicitly enabled.
 */
export function readIsProStored(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.localStorage.getItem('cattery_demo_mode_active_v1') === 'true') {
      const demoProfile = window.localStorage.getItem('cattery_demo_profile_v1');
      if (demoProfile === 'free_7d') return false;
      if (demoProfile === 'pro_14d' || demoProfile === 'full_30d') return true;
    }
    if (readDevProAccessOverride()) return true;
    const storedFlag = window.localStorage.getItem(PRO_ENTITLEMENT_KEY) === '1';
    return storedFlag && Boolean(readProReceipt());
  } catch {
    return false;
  }
}

function writeIsProStored(isPro: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(PRO_ENTITLEMENT_KEY, isPro ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function readProReceipt(): ProPurchaseReceipt | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(PRO_RECEIPT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProPurchaseReceipt>;
    if (parsed && typeof parsed.productId === 'string' && typeof parsed.purchasedAt === 'string') {
      return {
        productId: parsed.productId,
        purchasedAt: parsed.purchasedAt,
        platform:
          parsed.platform === 'android' || parsed.platform === 'ios' ? parsed.platform : 'web',
      };
    }
  } catch {
    // ignore
  }
  return null;
}

function saveProReceipt(receipt: ProPurchaseReceipt): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(PRO_RECEIPT_KEY, JSON.stringify(receipt));
  } catch {
    // ignore
  }
}

function getCurrentPlatform(): 'android' | 'ios' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
  } catch {
    // ignore
  }
  return 'web';
}

interface PlayBillingProductDetails {
  formattedPrice?: string;
  price?: string;
  currencyCode?: string;
  title?: string;
}

interface PlayBillingBridge {
  purchaseLifetimePro?: (productId: string) => Promise<{ purchased?: boolean }>;
  restorePurchases?: () => Promise<{ hasPro?: boolean }>;
  getProductDetails?: (productId: string) => Promise<PlayBillingProductDetails | null>;
  queryProductDetails?: (productId: string) => Promise<PlayBillingProductDetails | null>;
}

export interface ProProductPriceInfo {
  formattedPrice: string;
  currencyCode?: string;
  fromStore: boolean;
}

function getPlayBillingBridge(): PlayBillingBridge | null {
  try {
    const w = window as unknown as { CatteryPlayBilling?: PlayBillingBridge };
    return w.CatteryPlayBilling || null;
  } catch {
    return null;
  }
}

/**
 * Fetches live localized product price from Google Play Billing when the native bridge is available.
 * Returns null on Web or when Play Billing is not yet connected so UI can show fallback launch pricing.
 */
export async function fetchProProductPrice(): Promise<ProProductPriceInfo | null> {
  const bridge = getPlayBillingBridge();
  const fetcher = bridge?.getProductDetails || bridge?.queryProductDetails;
  if (!fetcher) return null;
  try {
    const details = await fetcher(PRO_PRODUCT_ID);
    const livePrice = (details?.formattedPrice || details?.price || '').trim();
    if (!livePrice) return null;
    return {
      formattedPrice: livePrice,
      currencyCode: details?.currencyCode,
      fromStore: true,
    };
  } catch {
    return null;
  }
}

export interface ProPurchaseResult {
  success: boolean;
  alreadyOwned?: boolean;
  receipt?: ProPurchaseReceipt;
  messageTh?: string;
  messageEn?: string;
}

export async function purchaseCatteryPro(): Promise<ProPurchaseResult> {
  if (readIsProStored()) {
    const existing = readProReceipt();
    return {
      success: true,
      alreadyOwned: true,
      receipt: existing || undefined,
      messageTh: 'คุณเป็นสมาชิก Cattery Pro อยู่แล้วค่ะ',
      messageEn: 'You already own Cattery Pro.',
    };
  }

  const bridge = getPlayBillingBridge();
  if (bridge?.purchaseLifetimePro) {
    try {
      const res = await bridge.purchaseLifetimePro(PRO_PRODUCT_ID);
      if (res?.purchased === true) {
        const platform = getCurrentPlatform();
        const receipt: ProPurchaseReceipt = {
          productId: PRO_PRODUCT_ID,
          purchasedAt: new Date().toISOString(),
          platform: platform === 'ios' ? 'ios' : 'android',
        };
        saveProReceipt(receipt);
        writeIsProStored(true);
        return {
          success: true,
          receipt,
          messageTh: 'ปลดล็อก Cattery Pro ถาวรเรียบร้อยแล้วค่ะ',
          messageEn: 'Cattery Pro lifetime unlock is now active.',
        };
      }
      return {
        success: false,
        messageTh: 'การชำระเงินถูกยกเลิกหรือไม่สำเร็จ กรุณาลองใหม่อีกครั้งค่ะ',
        messageEn: 'Purchase was cancelled or could not be completed. Please try again.',
      };
    } catch {
      return {
        success: false,
        messageTh: 'ไม่สามารถเชื่อมต่อระบบชำระเงิน Google Play ได้ในขณะนี้ กรุณาลองใหม่อีกครั้งค่ะ',
        messageEn: 'Could not connect to Google Play Billing right now. Please try again.',
      };
    }
  }

  return {
    success: false,
    messageTh: 'ระบบชำระเงินกำลังจะเปิดให้บริการเร็วๆ นี้ค่ะ ขอบคุณที่สนใจสนับสนุน Cattery Pro นะคะ',
    messageEn: 'The payment system is coming soon. Thank you for your interest in Cattery Pro!',
  };
}

export async function restoreCatteryProPurchase(): Promise<{
  restored: boolean;
  messageTh: string;
  messageEn: string;
}> {
  const bridge = getPlayBillingBridge();
  if (bridge?.restorePurchases) {
    try {
      const res = await bridge.restorePurchases();
      if (res?.hasPro === true) {
        const platform = getCurrentPlatform();
        const existing = readProReceipt();
        const receipt: ProPurchaseReceipt =
          existing && (existing.platform === 'android' || existing.platform === 'ios')
            ? existing
            : {
                productId: PRO_PRODUCT_ID,
                purchasedAt: new Date().toISOString(),
                platform: platform === 'ios' ? 'ios' : 'android',
              };
        saveProReceipt(receipt);
        writeIsProStored(true);
        return {
          restored: true,
          messageTh: 'กู้คืนสิทธิ์ Cattery Pro ถาวรสำเร็จแล้วค่ะ',
          messageEn: 'Cattery Pro lifetime unlock has been restored.',
        };
      }
      return {
        restored: false,
        messageTh: 'ยังไม่พบประวัติการซื้อ Cattery Pro ในบัญชี Google Play นี้ค่ะ',
        messageEn: 'No previous Cattery Pro purchase was found on this Google Play account.',
      };
    } catch {
      return {
        restored: false,
        messageTh: 'ไม่สามารถเชื่อมต่อ Google Play เพื่อตรวจสอบประวัติการซื้อได้ กรุณาลองใหม่อีกครั้งค่ะ',
        messageEn: 'Could not reach Google Play to verify purchases. Please try again.',
      };
    }
  }

  return {
    restored: false,
    messageTh: 'ระบบชำระเงินและการกู้คืนสิทธิ์กำลังจะเปิดให้บริการเร็วๆ นี้ค่ะ',
    messageEn: 'Payment and purchase restoration will be available soon.',
  };
}

/**
 * Reconciles Pro entitlement with native Google Play Billing when available,
 * falling back cleanly to the stored entitlement (default: false / Free).
 */
export async function reconcileProEntitlementWithNativeBilling(): Promise<boolean> {
  const bridge = getPlayBillingBridge();
  if (bridge?.restorePurchases) {
    try {
      const res = await bridge.restorePurchases();
      if (res?.hasPro === true) {
        const platform = getCurrentPlatform();
        const existing = readProReceipt();
        if (!existing) {
          saveProReceipt({
            productId: PRO_PRODUCT_ID,
            purchasedAt: new Date().toISOString(),
            platform: platform === 'ios' ? 'ios' : 'android',
          });
        }
        writeIsProStored(true);
        return true;
      }
    } catch {
      // ignore transient billing lookup errors
    }
  }
  return readIsProStored();
}

export function readDevModeStored(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(DEV_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDevModeStored(enabled: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(DEV_MODE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function verifyDevSecretCode(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return false;
  const digest = sha256HexSync(`cattery-dev-v1:${normalized}`);
  return DEV_SECRET_CODE_HASHES.includes(digest);
}

export function countUnlockedStarterCats(
  cats: Array<{ unlocked?: boolean; isSecret?: boolean }>
): number {
  return cats.filter((c) => Boolean(c.unlocked) && !c.isSecret).length;
}

export function canUnlockMoreStarterCats(
  cats: Array<{ unlocked?: boolean; isSecret?: boolean }>,
  isPro?: boolean
): boolean {
  const effectivePro = typeof isPro === 'boolean' ? isPro : readIsProStored();
  if (effectivePro) return true;
  return countUnlockedStarterCats(cats) < FREE_MAX_STARTER_CATS;
}
