import { cropRect, type PhotoEdit } from './composeTools';

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
// 1440px at quality 0.8 stays crisp on phones while cutting roughly
// a third of the bytes versus the old 1600px/0.82 settings.
const MAX_EDGE = 1440;
const JPEG_QUALITY = 0.8;

export function targetPhotoSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Resize/compress a picked image to JPEG (long edge <= 1440px, quality
 * 0.8) via canvas. Re-encoding through canvas drops all EXIF metadata,
 * including GPS location, so uploaded photos carry no location data.
 * EXIF orientation is applied to the pixels before re-encoding.
 */
export async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('photo-not-image');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('photo-too-large');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    bitmap = await createImageBitmap(file);
  }
  try {
    const { width, height } = targetPhotoSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('photo-process-failed');
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
    if (!blob) throw new Error('photo-process-failed');
    return blob;
  } finally {
    bitmap.close();
  }
}

/**
 * Apply a basic edit (quarter-turn rotation + center crop ratio) to
 * an already-compressed photo blob, re-encoding to JPEG. Runs at
 * publish time so the preview edit stays reversible until posting;
 * re-encoding also keeps EXIF (including location) stripped.
 */
export async function applyPhotoEdit(blob: Blob, edit: PhotoEdit): Promise<Blob> {
  if (edit.rotation === 0 && edit.crop === 'original') return blob;
  const bitmap = await createImageBitmap(blob);
  try {
    const rect = cropRect(bitmap.width, bitmap.height, edit.crop);
    const turned = edit.rotation % 2 === 1;
    const canvas = document.createElement('canvas');
    canvas.width = turned ? rect.height : rect.width;
    canvas.height = turned ? rect.width : rect.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('photo-process-failed');
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((edit.rotation * Math.PI) / 2);
    context.drawImage(
      bitmap, rect.x, rect.y, rect.width, rect.height,
      -rect.width / 2, -rect.height / 2, rect.width, rect.height,
    );
    const edited = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
    if (!edited) throw new Error('photo-process-failed');
    return edited;
  } finally {
    bitmap.close();
  }
}
