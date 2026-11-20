function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Detects Android WebView / wrapper APK environments (e.g. freewebtoapk)
 * where WebAuthn platform authenticators (Fingerprint / Biometric) are blocked by Android OS.
 */
export function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /; wv\)/i.test(ua) || (/Android/i.test(ua) && /Version\/\d+\.\d+/i.test(ua) && !/Chrome\/.*Mobile Safari/i.test(ua));
}

export async function getBiometricEnvironmentStatus(): Promise<{
  supported: boolean;
  inWebView: boolean;
}> {
  const inWebView = isAndroidWebView();
  if (
    inWebView ||
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials
  ) {
    return { supported: false, inWebView };
  }
  try {
    const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return { supported: available, inWebView: false };
  } catch {
    return { supported: false, inWebView };
  }
}

export async function checkPlatformBiometricAvailable(): Promise<boolean> {
  const status = await getBiometricEnvironmentStatus();
  return status.supported;
}

export async function registerDeviceBiometric(displayName: string): Promise<string> {
  if (isAndroidWebView()) {
    throw new Error(
      'แอป APK แบบ WebView ไม่รองรับการเรียกเซ็นเซอร์ลายนิ้วมือผ่าน WebAuthn — กรุณาใช้รหัส PIN 4-6 หลักด้านล่าง (ใช้งานได้ 100% ใน APK) หรือติดตั้งผ่าน Chrome (PWA) เพื่อใช้สแกนลายนิ้วมือ'
    );
  }

  if (!window.PublicKeyCredential || !navigator.credentials) {
    throw new Error(
      'เบราว์เซอร์นี้ไม่รองรับการสแกนลายนิ้วมือ/ใบหน้า กรุณาตั้งรหัส PIN 4-6 หลักด้านล่างแทน'
    );
  }

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'Cattery Journal - Daily Trackers',
        },
        user: {
          id: userId,
          name: 'cattery-journal-owner',
          displayName: displayName || 'เจ้าของสมุดบันทึก Cattery Journal',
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

    if (!credential) {
      throw new Error('ไม่สามารถลงทะเบียนระบบล็อกของอุปกรณ์ได้');
    }

    return toBase64Url(credential.rawId);
  } catch (err: any) {
    if (err?.name === 'NotAllowedError') {
      throw new Error(
        'ไม่สามารถเรียกลายนิ้วมือได้ (ระบบ Android WebView หรือหน้าต่างพรีวิวไม่อนุญาต WebAuthn) — แนะนำให้ตั้งรหัส PIN ด้านล่าง หรือติดตั้งเป็น PWA ผ่าน Chrome ค่ะ'
      );
    }
    if (err?.name === 'SecurityError') {
      throw new Error(
        'ไม่สามารถเรียกใช้ระบบยืนยันตัวตนของเครื่องในโหมดนี้ได้ กรุณาใช้รหัส PIN ด้านล่าง หรือเปิดผ่านเบราว์เซอร์ Chrome โดยตรง'
      );
    }
    throw new Error(err?.message || 'ไม่สามารถเชื่อมต่อระบบปลดล็อกของอุปกรณ์ได้ กรุณาใช้รหัส PIN แทน');
  }
}

export async function verifyDeviceBiometric(credentialId: string): Promise<boolean> {
  if (isAndroidWebView() || !window.PublicKeyCredential || !navigator.credentials) {
    throw new Error('อุปกรณ์หรือแอป WebView นี้ไม่รองรับการสแกนลายนิ้วมือ กรุณาใช้รหัส PIN แทน');
  }

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const rawId = fromBase64Url(credentialId);

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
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
      throw new Error('การยืนยันตัวตนถูกยกเลิกหรือไม่สำเร็จ กรุณาลองใหม่หรือใช้รหัส PIN');
    }
    throw new Error(err?.message || 'ไม่สามารถปลดล็อกด้วยระบบของเครื่องได้');
  }
}
