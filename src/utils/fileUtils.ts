export const ALLOWED_UPLOAD_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
];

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
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(blob);
  });
}

function compressImageViaCanvas(file: File): Promise<{ blob: Blob; mime: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const targetMime = file.type === 'image/png' ? 'image/jpeg' : file.type;
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Image compression failed.'));
            return;
          }
          resolve({ blob, mime: targetMime });
        },
        targetMime,
        0.78
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid image file.'));
    };

    img.src = objectUrl;
  });
}

export async function prepareAttachmentUpload(file: File): Promise<PreparedAttachment> {
  if (!ALLOWED_UPLOAD_TYPES.includes(file.type)) {
    throw new Error('Unsupported file type. Allowed: JPEG, PNG, WebP, PDF, or TXT.');
  }

  let finalBlob: Blob = file;
  let finalMime = file.type;
  let compressed = false;

  if (file.type.startsWith('image/')) {
    try {
      const result = await compressImageViaCanvas(file);
      if (result.blob.size < file.size) {
        finalBlob = result.blob;
        finalMime = result.mime;
        compressed = true;
      }
    } catch {
      // Fallback to original file if canvas compression is skipped
    }
  }

  if (finalBlob.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds the 2 MB limit even after compression.');
  }

  const dataBase64 = await readAsDataUrl(finalBlob);
  return {
    name: file.name,
    size: finalBlob.size,
    type: finalMime,
    dataBase64,
    compressed,
  };
}
