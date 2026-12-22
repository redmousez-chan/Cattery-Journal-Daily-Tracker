import type { AppLanguage } from '../types/journal';

export async function compressImageFile(
  file: File,
  maxDim = 960,
  quality = 0.72,
  language: AppLanguage = 'th'
): Promise<string> {
  const isEn = language === 'en';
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
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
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
  maxDim = 960,
  quality = 0.72,
  language: AppLanguage = 'th'
): Promise<string[]> {
  const arr = Array.from(files).slice(0, maxCount);
  const results: string[] = [];
  for (const file of arr) {
    if (!file.type.startsWith('image/')) continue;
    try {
      const compressed = await compressImageFile(file, maxDim, quality, language);
      results.push(compressed);
    } catch {
      // skip invalid file
    }
  }
  return results;
}
