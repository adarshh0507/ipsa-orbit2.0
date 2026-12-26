import { IPSI_LIMITS } from './types';

// Shrinks a picked photo in the browser before it is sent: phone photos are often several MB.
// The result is always a JPEG data URL. Redrawing it also drops the photo's location and camera data.

const MAX_SIDE = 1600;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

export async function prepareImage(file: File, maxSide = MAX_SIDE, maxChars: number = IPSI_LIMITS.maxImageChars): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  if (file.size > MAX_FILE_BYTES) throw new Error('That photo is too big. Please choose one under 20 MB.');

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new Error('That photo could not be opened. Try a JPG or PNG, or take a screenshot of it.');
    });

    let side = maxSide;
    for (let attempt = 0; attempt < 4; attempt++, side = Math.round(side * 0.75)) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      // Transparent screenshots would otherwise turn black.
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const out = canvas.toDataURL('image/jpeg', 0.85);
      if (out.length <= maxChars) return out;
    }
    throw new Error('That photo is too big to send. Try cropping it to just the question.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
