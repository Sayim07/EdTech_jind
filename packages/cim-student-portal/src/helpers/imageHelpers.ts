/** Resize/compress an image File to a data URL suitable for Firestore (< ~700KB). */
export async function fileToCompressedDataUrl(
  file: File,
  maxDimension = 512,
  quality = 0.72,
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Could not process image');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  // Rough byte size of base64 payload
  const bytes = Math.ceil((dataUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);
  if (bytes > 700_000) {
    return fileToCompressedDataUrl(file, Math.floor(maxDimension * 0.75), quality * 0.85);
  }
  return dataUrl;
}
