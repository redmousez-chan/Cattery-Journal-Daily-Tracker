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

export async function checkPlatformBiometricAvailable(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials
  ) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerDeviceBiometric(displayName: string): Promise<string> {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    throw new Error('เบราว์เซอร์นี้ไม่รองรับการยืนยันตัวตนด้วยอุปกรณ์');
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
        'การเปิดใช้งานถูกยกเลิก หรือหน้าต่างพรีวิว (iframe) จำกัดสิทธิ์ยืนยันตัวตนของเครื่อง — แนะนำให้เปิดในเบราว์เซอร์หลักของมือถือหรือตั้งรหัสสำรองควบคู่กัน'
      );
    }
    if (err?.name === 'SecurityError') {
      throw new Error(
        'ไม่สามารถเรียกใช้ระบบยืนยันตัวตนของเครื่องในโหมดฝังหน้าต่างนี้ได้ กรุณาเปิดแอปในแท็บเบราว์เซอร์โดยตรง'
      );
    }
    throw new Error(err?.message || 'ไม่สามารถเชื่อมต่อระบบปลดล็อกของอุปกรณ์ได้');
  }
}

export async function verifyDeviceBiometric(credentialId: string): Promise<boolean> {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    throw new Error('อุปกรณ์นี้ไม่รองรับการปลดล็อกผ่านเบราว์เซอร์');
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
      throw new Error('การยืนยันตัวตนถูกยกเลิกหรือไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    }
    throw new Error(err?.message || 'ไม่สามารถปลดล็อกด้วยระบบของเครื่องได้');
  }
}
