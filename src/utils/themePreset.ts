export type AppThemePreset = 'classic' | 'pastel';

export const THEME_PRESET_STORAGE_KEY = 'cattery_theme_preset_v1';

export function readStoredThemePreset(): AppThemePreset {
  if (typeof window === 'undefined') return 'classic';
  try {
    const raw = window.localStorage.getItem(THEME_PRESET_STORAGE_KEY);
    return raw === 'pastel' ? 'pastel' : 'classic';
  } catch {
    return 'classic';
  }
}

export function saveStoredThemePreset(preset: AppThemePreset): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_PRESET_STORAGE_KEY, preset);
  } catch {
    // ignore storage quota errors
  }
}

export function applyThemePresetToDocument(preset: AppThemePreset): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = preset;
}
