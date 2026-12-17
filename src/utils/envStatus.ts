import type { AppLanguage } from '../types/journal';

export interface EnvFeatureStatus {
  hasGeminiApiKey: boolean;
  geminiUnavailableMessage: string;
}

/**
 * Gemini API keys are strictly server-side (`process.env.GEMINI_API_KEY` via `/api/gemini/transcribe`)
 * and are intentionally NEVER exposed via `VITE_*` client bundles.
 */
export function getClientGeminiApiKey(): string | null {
  return null;
}

export function getEnvFeatureStatus(language: AppLanguage = 'th'): EnvFeatureStatus {
  const isEn = language === 'en';
  return {
    hasGeminiApiKey: false,
    geminiUnavailableMessage: isEn
      ? 'Voice AI runs through the server-side proxy (/api/gemini/transcribe). Core offline journaling, smart parser, goals, and cat room continue to work normally.'
      : 'ระบบเสียง AI ทำงานผ่านเซิร์ฟเวอร์กลาง (/api/gemini/transcribe) อย่างปลอดภัย ฟีเจอร์หลักทั้งหมด สมุดบันทึก เป้าหมาย และบ้านแมวยังใช้งานได้เต็มรูปแบบค่ะ',
  };
}
