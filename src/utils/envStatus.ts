import type { AppLanguage } from '../types/journal';

export interface EnvFeatureStatus {
  hasGeminiApiKey: boolean;
  geminiUnavailableMessage: string;
}

/**
 * Safely inspect optional client-side environment variables on Vercel / Vite
 * without ever throwing or blocking offline/local usage when keys are absent.
 */
export function getClientGeminiApiKey(): string | null {
  try {
    const raw =
      (import.meta as unknown as { env?: Record<string, string | undefined> })?.env
        ?.VITE_GEMINI_API_KEY || '';
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'MY_GEMINI_API_KEY') return null;
    return trimmed;
  } catch {
    return null;
  }
}

export function getEnvFeatureStatus(language: AppLanguage = 'th'): EnvFeatureStatus {
  const hasGeminiApiKey = Boolean(getClientGeminiApiKey());
  const isEn = language === 'en';
  return {
    hasGeminiApiKey,
    geminiUnavailableMessage: isEn
      ? 'AI enhancement key (VITE_GEMINI_API_KEY) is not configured on this deployment. Core offline journaling, smart parser, goals, and cat room continue to work normally.'
      : 'ยังไม่ได้ตั้งค่าคีย์เสริม AI (VITE_GEMINI_API_KEY) บนระบบโฮสต์ แต่ฟีเจอร์หลักทั้งหมด สมุดบันทึก ระบบแยกหมวดคำพูดอัตโนมัติ เป้าหมาย และบ้านแมวยังใช้งานได้เต็มรูปแบบค่ะ',
  };
}
