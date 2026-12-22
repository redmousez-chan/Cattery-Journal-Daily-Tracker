import { Capacitor } from '@capacitor/core';
import {
  BiometricAuth,
  BiometryErrorType,
} from '@aparajita/capacitor-biometric-auth';

export const NATIVE_BIOMETRIC_CREDENTIAL_ID = 'capacitor-native-biometric';

function isNativeCapacitorPlatform(): boolean {
  try {
    return Boolean(Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

function toBase64Url(buffer: ArrayBuffer): string {
  try {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

function fromBase64Url(base64url: string): Uint8Array {
  const safeInput = typeof base64url === 'string' ? base64url.trim() : '';
  if (!safeInput) return new Uint8Array(0);
  const base64 = safeInput.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Detects Android WebView / wrapper APK environments (non-Capacitor)
 * where WebAuthn platform authenticators (Fingerprint / Biometric) are blocked by Android OS.
 */
export function isAndroidWebView(): boolean {
  try {
    if (isNativeCapacitorPlatform()) return false;
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return (
      /; wv\)/i.test(ua) ||
      (/Android/i.test(ua) && /Version\/\d+\.\d+/i.test(ua) && !/Chrome\/.*Mobile Safari/i.test(ua))
    );
  } catch {
    return false;
  }
}

/**
 * Detects embedded In-App Browsers (LINE, Facebook, Instagram, Messenger, TikTok, WeChat, etc.)
 * where WebAuthn platform prompts frequently fail or loop indefinitely.
 */
export function isInAppBrowser(): boolean {
  try {
    if (isNativeCapacitorPlatform()) return false;
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /\b(Line|FBAN|FBAV|Instagram|Messenger|BytedanceWebview|Musical_ly|TikTok|MicroMessenger|KAKAOTALK)\b/i.test(
      ua
    );
  } catch {
    return false;
  }
}

/**
 * Detects installed Standalone PWA / Home Screen / TWA / Native Capacitor modes.
 */
export function isStandalonePwa(): boolean {
  try {
    if (isNativeCapacitorPlatform()) return true;
    if (typeof window === 'undefined') return false;
    const standaloneMedia =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches);
    const iosStandalone =
      typeof navigator !== 'undefined' &&
      Boolean((navigator as { standalone?: boolean }).standalone);
    const androidTwa =
      typeof document !== 'undefined' &&
      typeof document.referrer === 'string' &&
      document.referrer.startsWith('android-app://');
    return Boolean(standaloneMedia || iosStandalone || androidTwa);
  } catch {
    return false;
  }
}

export interface BiometricEnvironmentStatus {
  supported: boolean;
  inWebView: boolean;
  inAppBrowser: boolean;
  isStandalone: boolean;
  isNative?: boolean;
  reason?: string;
}

export async function getBiometricEnvironmentStatus(): Promise<BiometricEnvironmentStatus> {
  // Native Android / iOS (Capacitor): use @aparajita/capacitor-biometric-auth instead of WebAuthn
  if (isNativeCapacitorPlatform()) {
    try {
      const info = await BiometricAuth.checkBiometry();
      return {
        supported: Boolean(info?.isAvailable),
        inWebView: false,
        inAppBrowser: false,
        isStandalone: true,
        isNative: true,
        reason: info?.reason || '',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      return {
        supported: false,
        inWebView: false,
        inAppBrowser: false,
        isStandalone: true,
        isNative: true,
        reason: msg,
      };
    }
  }

  const inWebView = isAndroidWebView();
  const inAppBrowser = isInAppBrowser();
  const isStandalone = isStandalonePwa();

  try {
    if (inWebView || inAppBrowser || typeof window === 'undefined' || typeof navigator === 'undefined') {
      return { supported: false, inWebView, inAppBrowser, isStandalone, isNative: false };
    }
    const pkc = window.PublicKeyCredential;
    const creds = navigator.credentials;
    if (
      !pkc ||
      typeof pkc.isUserVerifyingPlatformAuthenticatorAvailable !== 'function' ||
      !creds ||
      typeof creds.create !== 'function' ||
      typeof creds.get !== 'function'
    ) {
      return { supported: false, inWebView, inAppBrowser, isStandalone, isNative: false };
    }
    const available = await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
    return {
      supported: Boolean(available),
      inWebView: false,
      inAppBrowser: false,
      isStandalone,
      isNative: false,
    };
  } catch {
    return { supported: false, inWebView, inAppBrowser, isStandalone, isNative: false };
  }
}

export async function checkPlatformBiometricAvailable(): Promise<boolean> {
  try {
    const status = await getBiometricEnvironmentStatus();
    return Boolean(status.supported);
  } catch {
    return false;
  }
}

function generateRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
      return bytes;
    }
  } catch {
    // fallback below
  }
  for (let i = 0; i < length; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function formatNativeBiometricError(err: unknown, fallback: string): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  if (
    code === BiometryErrorType.userCancel ||
    code === BiometryErrorType.systemCancel ||
    code === BiometryErrorType.appCancel
  ) {
    return 'ยกเลิกการยืนยันตัวตนด้วยลายนิ้วมือ / ใบหน้า — คุณยังสามารถใช้รหัส PIN 4 หลักได้ตามปกติ';
  }
  if (code === BiometryErrorType.biometryNotEnrolled) {
    return 'ยังไม่ได้ตั้งค่าลายนิ้วมือหรือใบหน้าไว้ในเครื่อง กรุณาเพิ่มในหน้าตั้งค่าระบบของ Android ก่อนค่ะ';
  }
  if (code === BiometryErrorType.biometryNotAvailable) {
    return 'อุปกรณ์นี้ไม่รองรับเซ็นเซอร์สแกนลายนิ้วมือ / ใบหน้า กรุณาใช้รหัส PIN 4 หลักแทนค่ะ';
  }
  if (code === BiometryErrorType.biometryLockout) {
    return 'สแกนไม่ผ่านหลายครั้ง ระบบล็อกชั่วคราว กรุณารอสักครู่หรือใช้รหัส PIN 4 หลักแทนค่ะ';
  }
  if (err instanceof Error && err.message.trim()) {
    console.error('[BiometricLock] Biometric error:', err);
    if (import.meta.env.DEV) {
      return err.message.trim();
    }
  }
  return fallback;
}

export async function registerDeviceBiometric(displayName: string): Promise<string> {
  // Native Android / iOS (Capacitor): verify hardware biometry via BiometricPrompt
  if (isNativeCapacitorPlatform()) {
    try {
      const info = await BiometricAuth.checkBiometry();
      if (!info?.isAvailable) {
        if (info?.code === BiometryErrorType.biometryNotEnrolled) {
          throw new Error(
            'ยังไม่ได้ลงทะเบียนลายนิ้วมือหรือใบหน้าไว้ในเครื่อง Android กรุณาตั้งค่าในเครื่องก่อนแล้วลองใหม่ค่ะ'
          );
        }
        throw new Error(
          'อุปกรณ์นี้ยังไม่รองรับหรือยังไม่เปิดใช้การสแกนลายนิ้วมือ / ใบหน้า กรุณาใช้รหัส PIN 4 หลักแทนค่ะ'
        );
      }

      await BiometricAuth.authenticate({
        reason: 'ยืนยันตัวตนเพื่อเข้าใช้งาน Cattery Journal',
        androidTitle: 'เปิดใช้งานสแกนลายนิ้วมือ / ใบหน้า',
        androidSubtitle: 'ยืนยันตัวตนเพื่อผูกกับสมุดบันทึก Cattery Journal',
        cancelTitle: 'ยกเลิก',
        allowDeviceCredential: true,
      });

      return NATIVE_BIOMETRIC_CREDENTIAL_ID;
    } catch (err: unknown) {
      throw new Error(
        formatNativeBiometricError(
          err,
          'ไม่สามารถเปิดใช้งานสแกนลายนิ้วมือ / ใบหน้าบนเครื่องนี้ได้ กรุณาใช้รหัส PIN 4 หลักแทนค่ะ'
        )
      );
    }
  }

  try {
    if (isAndroidWebView() || isInAppBrowser()) {
      throw new Error(
        'เบราว์เซอร์หรือโหมดแอปนี้ไม่รองรับการสแกนลายนิ้วมือ / ใบหน้า กรุณาใช้รหัส PIN 4 หลักแทน'
      );
    }

    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials ||
      typeof navigator.credentials.create !== 'function'
    ) {
      throw new Error(
        'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการสแกนลายนิ้วมือ / ใบหน้า กรุณาใช้รหัส PIN 4 หลักแทน'
      );
    }

    const challenge = generateRandomBytes(32);
    const userId = generateRandomBytes(16);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: challenge as unknown as BufferSource,
        rp: {
          name: 'Cattery Journal - Daily Trackers',
        },
        user: {
          id: userId as unknown as BufferSource,
          name: 'cattery-journal-owner',
          displayName: (displayName || '').trim() || 'เจ้าของสมุดบันทึก Cattery Journal',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      throw new Error('ไม่สามารถลงทะเบียนลายนิ้วมือ / ใบหน้าบนอุปกรณ์นี้ได้');
    }

    const encodedId = toBase64Url(credential.rawId);
    if (!encodedId) {
      throw new Error('ไม่สามารถบันทึกรหัสยืนยันตัวตนของอุปกรณ์นี้ได้');
    }
    return encodedId;
  } catch (err: any) {
    if (err?.name === 'NotAllowedError') {
      throw new Error(
        'ยกเลิกหรืออุปกรณ์ไม่อนุญาตการสแกนลายนิ้วมือ / ใบหน้า — คุณยังสามารถใช้รหัส PIN 4 หลักได้ตามปกติ'
      );
    }
    if (err?.name === 'SecurityError' || err?.name === 'NotSupportedError') {
      throw new Error(
        'เบราว์เซอร์นี้ไม่รองรับการสแกนลายนิ้วมือ / ใบหน้า กรุณาใช้รหัส PIN 4 หลักแทน'
      );
    }
    throw new Error(
      err?.message ||
        'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการสแกนลายนิ้วมือ / ใบหน้า กรุณาใช้รหัส PIN 4 หลักแทน'
    );
  }
}

export async function verifyDeviceBiometric(credentialId: string): Promise<boolean> {
  // Native Android / iOS (Capacitor): invoke native BiometricPrompt directly
  if (isNativeCapacitorPlatform()) {
    try {
      await BiometricAuth.authenticate({
        reason: 'ยืนยันตัวตนเพื่อเข้าใช้งาน Cattery Journal',
        androidTitle: 'ปลดล็อก Cattery Journal',
        androidSubtitle: 'สแกนลายนิ้วมือหรือใบหน้าเพื่อเข้าใช้งาน',
        cancelTitle: 'ใช้รหัส PIN แทน',
        allowDeviceCredential: true,
      });
      return true;
    } catch (err: unknown) {
      throw new Error(
        formatNativeBiometricError(
          err,
          'ไม่สามารถปลดล็อกด้วยลายนิ้วมือ / ใบหน้าได้ กรุณาใช้รหัส PIN 4 หลักแทน'
        )
      );
    }
  }

  try {
    if (
      isAndroidWebView() ||
      isInAppBrowser() ||
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials ||
      typeof navigator.credentials.get !== 'function'
    ) {
      throw new Error('อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการสแกนลายนิ้วมือ กรุณาใช้รหัส PIN 4 หลักแทน');
    }

    const challenge = generateRandomBytes(32);
    const rawId = fromBase64Url(credentialId);
    if (rawId.byteLength === 0) {
      throw new Error('ข้อมูลการสแกนนิ้วของเครื่องนี้ไม่สมบูรณ์ กรุณาใช้รหัส PIN 4 หลักแทน');
    }

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: challenge as unknown as BufferSource,
        allowCredentials: [
          {
            id: rawId as unknown as BufferSource,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch (err: any) {
    if (err?.name === 'NotAllowedError') {
      throw new Error('การยืนยันตัวตนถูกยกเลิกหรือไม่สำเร็จ กรุณาลองใหม่หรือใช้รหัส PIN 4 หลัก');
    }
    console.error('[BiometricLock] Verification failed:', err);
    throw new Error(
      import.meta.env.DEV && err?.message
        ? err.message
        : 'ไม่สามารถปลดล็อกด้วยลายนิ้วมือ / ใบหน้าได้ กรุณาใช้รหัส PIN 4 หลัก'
    );
  }
}
