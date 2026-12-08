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
  | 'achievements'
  | 'shop'
  | 'sync'
  | 'general';

export const FREE_MAX_GOALS = 5;
export const FREE_MAX_STARTER_CATS = 5;

export const PRO_PRODUCT_ID = 'cattery_pro_lifetime';
export const PRO_PRICE_THB = '฿149';
export const PRO_PRICE_USD = '$4.99';

const DEV_SECRET_CODE_HASHES = [
  'a5dbf3f7baed1dccc8573275714780a48bd6c61133d29eda386d8544fb1cc225',
];

const PRO_ENTITLEMENT_KEY = 'cattery_pro_entitlement_v1';
const PRO_RECEIPT_KEY = 'cattery_pro_receipt_v1';
const DEV_MODE_KEY = 'cattery_dev_mode_unlocked_v1';

export interface ProPurchaseReceipt {
  productId: string;
  purchasedAt: string;
  platform: 'android' | 'ios' | 'web';
}

export function readIsProStored(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.localStorage.getItem(PRO_ENTITLEMENT_KEY) !== '1') return false;
    const receipt = readProReceipt();
    return Boolean(
      receipt &&
        receipt.productId === PRO_PRODUCT_ID &&
        (receipt.platform === 'android' || receipt.platform === 'ios')
    );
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

interface PlayBillingBridge {
  purchaseLifetimePro?: (productId: string) => Promise<{ purchased?: boolean }>;
  restorePurchases?: () => Promise<{ hasPro?: boolean }>;
}

function getPlayBillingBridge(): PlayBillingBridge | null {
  try {
    const w = window as unknown as { CatteryPlayBilling?: PlayBillingBridge };
    return w.CatteryPlayBilling || null;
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
    messageTh:
      'กรุณาดำเนินการสั่งซื้อ Cattery Pro ผ่านแอป Cattery Journal บน Google Play Store เท่านั้นค่ะ',
    messageEn:
      'Please complete your Cattery Pro purchase through the Cattery Journal app on Google Play Store.',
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
    messageTh:
      'กรุณากู้คืนสิทธิ์ Cattery Pro ผ่านแอป Cattery Journal บน Google Play Store เท่านั้นค่ะ',
    messageEn:
      'Please restore your Cattery Pro purchase through the Cattery Journal app on Google Play Store.',
  };
}

/**
 * Silently reconciles local Pro entitlement with the native Play Billing bridge on app launch.
 * Prevents spoofed localStorage receipts on native devices and restores legitimate purchases automatically.
 */
export async function reconcileProEntitlementWithNativeBilling(): Promise<boolean> {
  const currentStored = readIsProStored();
  if (!Capacitor.isNativePlatform()) {
    return currentStored;
  }
  const bridge = getPlayBillingBridge();
  if (!bridge?.restorePurchases) {
    return currentStored;
  }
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
      return true;
    }
    if (res?.hasPro === false) {
      writeIsProStored(false);
      try {
        window.localStorage.removeItem(PRO_RECEIPT_KEY);
      } catch {
        // ignore storage errors
      }
      return false;
    }
  } catch {
    // Keep cached entitlement if offline or billing service temporarily unavailable
  }
  return currentStored;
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
