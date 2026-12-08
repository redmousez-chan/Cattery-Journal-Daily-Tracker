import { Capacitor } from '@capacitor/core';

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

export const DEV_SECRET_CODES = ['LIQUID888'];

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
    return window.localStorage.getItem(PRO_ENTITLEMENT_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeIsProStored(isPro: boolean): void {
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

export async function purchaseCatteryPro(): Promise<{
  success: boolean;
  alreadyOwned?: boolean;
  receipt?: ProPurchaseReceipt;
}> {
  if (readIsProStored()) {
    const existing = readProReceipt();
    return { success: true, alreadyOwned: true, receipt: existing || undefined };
  }

  const bridge = getPlayBillingBridge();
  if (bridge?.purchaseLifetimePro) {
    try {
      const res = await bridge.purchaseLifetimePro(PRO_PRODUCT_ID);
      if (!res?.purchased) {
        return { success: false };
      }
    } catch {
      return { success: false };
    }
  }

  const receipt: ProPurchaseReceipt = {
    productId: PRO_PRODUCT_ID,
    purchasedAt: new Date().toISOString(),
    platform: getCurrentPlatform(),
  };
  saveProReceipt(receipt);
  writeIsProStored(true);
  return { success: true, receipt };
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
      if (res?.hasPro) {
        const receipt: ProPurchaseReceipt = readProReceipt() || {
          productId: PRO_PRODUCT_ID,
          purchasedAt: new Date().toISOString(),
          platform: getCurrentPlatform(),
        };
        saveProReceipt(receipt);
        writeIsProStored(true);
        return {
          restored: true,
          messageTh: 'กู้คืนสิทธิ์ Cattery Pro ถาวรสำเร็จแล้วค่ะ',
          messageEn: 'Cattery Pro lifetime unlock has been restored.',
        };
      }
    } catch {
      // fall through to local receipt check
    }
  }

  const receipt = readProReceipt();
  if (receipt || readIsProStored()) {
    writeIsProStored(true);
    return {
      restored: true,
      messageTh: 'พบประวัติการซื้อ Cattery Pro และกู้คืนสิทธิ์เรียบร้อยแล้วค่ะ',
      messageEn: 'Found your Cattery Pro purchase and restored full access.',
    };
  }

  return {
    restored: false,
    messageTh: 'ยังไม่พบประวัติการซื้อ Cattery Pro ในบัญชีหรืออุปกรณ์นี้ค่ะ',
    messageEn: 'No previous Cattery Pro purchase was found on this account or device.',
  };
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
  return DEV_SECRET_CODES.includes(normalized);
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
