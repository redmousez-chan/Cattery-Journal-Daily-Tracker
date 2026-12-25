import type { AppLanguage } from '../types/journal';

export const BUJO_IMAGE_MAX_WIDTH = 700;
export const BUJO_IMAGE_QUALITY = 0.65;

export async function compressImageFile(
  file: File,
  maxWidth = BUJO_IMAGE_MAX_WIDTH,
  quality = BUJO_IMAGE_QUALITY,
  language: AppLanguage = 'th'
): Promise<string> {
  const isEn = language === 'en';
  const maxHeight = Math.round(maxWidth * 1.5);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error(isEn ? 'Could not read image file' : 'ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () =>
        reject(
          new Error(isEn ? 'Unsupported image file format' : 'ไฟล์ไม่ใช่รูปภาพที่รองรับ')
        );
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
        width = Math.max(1, width);
        height = Math.max(1, height);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function compressImageFiles(
  files: FileList | File[],
  maxCount = 4,
  maxWidth = BUJO_IMAGE_MAX_WIDTH,
  quality = BUJO_IMAGE_QUALITY,
  language: AppLanguage = 'th'
): Promise<string[]> {
  const arr = Array.from(files).slice(0, maxCount);
  const results: string[] = [];
  for (const file of arr) {
    if (!file.type.startsWith('image/')) continue;
    try {
      const compressed = await compressImageFile(file, maxWidth, quality, language);
      results.push(compressed);
    } catch {
      // skip invalid file
    }
  }
  return results;
}
