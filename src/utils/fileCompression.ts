const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
]);

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export interface PreparedAttachment {
  name: string;
  size: number;
  type: string;
  dataBase64: string;
  compressed: boolean;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(blob);
  });
}

function compressImage(file: File): Promise<{ blob: Blob; type: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas compression unavailable.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Image compression failed.'));
            return;
          }
          resolve({ blob, type: outputType });
        },
        outputType,
        0.74
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Invalid image file.'));
    };
    img.src = url;
  });
}

export async function prepareAttachmentUpload(file: File): Promise<PreparedAttachment> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Allowed file types: JPG, PNG, WEBP, PDF, or TXT.');
  }

  let targetBlob: Blob = file;
  let targetType = file.type;
  let compressed = false;

  if (file.type.startsWith('image/')) {
    const res = await compressImage(file);
    if (res.blob.size < file.size) {
      targetBlob = res.blob;
      targetType = res.type;
      compressed = true;
    }
  }

  if (targetBlob.size > MAX_UPLOAD_BYTES) {
    throw new Error('Attachment exceeds the 2 MB limit even after compression.');
  }

  const dataUrl = await readAsDataUrl(targetBlob);
  const commaIdx = dataUrl.indexOf(',');
  const dataBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  return {
    name: file.name,
    size: targetBlob.size,
    type: targetType,
    dataBase64,
    compressed,
  };
}
