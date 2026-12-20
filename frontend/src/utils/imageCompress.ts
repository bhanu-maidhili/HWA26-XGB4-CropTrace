const MAX_DIMENSION_PX = 1280;

function estimateBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.ceil(base64Len * 0.75);
}

/**
 * Compresses an HTMLCanvasElement to JPEG under maxKB (default 280 KB).
 */
export function compressCanvasToMaxKB(sourceCanvas: HTMLCanvasElement, maxKB = 280): string {
  const maxBytes = maxKB * 1024;
  let width = sourceCanvas.width;
  let height = sourceCanvas.height;

  if (width > MAX_DIMENSION_PX) {
    height = Math.round(height * (MAX_DIMENSION_PX / width));
    width = MAX_DIMENSION_PX;
  }

  let canvas = sourceCanvas;
  if (width !== sourceCanvas.width || height !== sourceCanvas.height) {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(sourceCanvas, 0, 0, width, height);
  }

  const qualities = [0.85, 0.72, 0.58, 0.45, 0.32];
  for (const q of qualities) {
    const dataUrl = canvas.toDataURL('image/jpeg', q);
    if (estimateBytes(dataUrl) <= maxBytes) return dataUrl;
  }

  // Fallback downscale if image is extremely dense
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = Math.max(320, Math.round(canvas.width * 0.65));
  smallCanvas.height = Math.max(240, Math.round(canvas.height * 0.65));
  const ctx = smallCanvas.getContext('2d');
  ctx?.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
  return smallCanvas.toDataURL('image/jpeg', 0.45);
}

/**
 * Resizes and compresses a user-uploaded or camera-captured image File to JPEG under maxKB.
 */
export function compressImageToMaxKB(file: File, maxKB = 280): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > MAX_DIMENSION_PX) {
          height = Math.round(height * (MAX_DIMENSION_PX / width));
          width = MAX_DIMENSION_PX;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(compressCanvasToMaxKB(canvas, maxKB));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Failed to read image file.'));
      };
      reader.onerror = () => reject(new Error('Failed to load image file.'));
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

/**
 * Ensures any image source (data URL or relative/remote URL) is resized and encoded as a base64 data URL.
 */
export async function imageSourceToDataUrl(source: string, maxKB = 280): Promise<string> {
  if (source.startsWith('data:')) return source;
  const res = await fetch(source);
  if (!res.ok) throw new Error('Unable to load leaf image for analysis.');
  const blob = await res.blob();
  const file = new File([blob], 'leaf.jpg', { type: blob.type || 'image/jpeg' });
  return compressImageToMaxKB(file, maxKB);
}
