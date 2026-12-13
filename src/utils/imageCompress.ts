import { api } from '../api/client';

export interface CompressOptions {
  maxDimension?: number;
  thresholdBytes?: number;
  quality?: number;
}

/**
 * Downscales large JPEG/WEBP images client-side before upload while leaving
 * small files or PNG transparency untouched.
 */
export async function compressImageFile(file: File, opts: CompressOptions = {}): Promise<File> {
  const { maxDimension = 1800, thresholdBytes = 1_500_000, quality = 0.85 } = opts;
  const mime = file.type.toLowerCase();
  if (file.size <= thresholdBytes || (mime !== 'image/jpeg' && mime !== 'image/jpg' && mime !== 'image/webp')) {
    return file;
  }

  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outType = mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outType, quality));
    if (!blob || blob.size >= file.size) return file;

    return new File([blob], file.name, { type: outType, lastModified: Date.now() });
  } catch {
    return file;
  }
}

/**
 * Resizes large portrait images and uploads them as multipart field 'avatar'.
 */
export async function uploadEntityAvatar(endpoint: string, file: File): Promise<{ avatar_filename?: string }> {
  const processed = await compressImageFile(file, {
    maxDimension: 720,
    thresholdBytes: 250_000,
    quality: 0.86,
  });
  const form = new FormData();
  form.append('avatar', processed);
  return api.post<{ avatar_filename?: string }>(endpoint, form);
}
