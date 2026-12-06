const MAX_SIDE = 2000;
const MAX_RAW_BYTES = 6 * 1024 * 1024; // the server takes about 6.5 MB

export interface PreparedImage {
  mimeType: string;
  imageBase64: string;
  previewUrl: string;
}

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^;]+;base64,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** Phone photos are huge. Shrink to a readable size so the upload is quick on a poor connection. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    if (!blob) throw new Error("no blob");
    return { mimeType: "image/jpeg", imageBase64: await toBase64(blob), previewUrl: URL.createObjectURL(blob) };
  } catch {
    // This browser could not decode it. Send the original if the server will take it.
    const okType = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(file.type);
    if (!okType || file.size > MAX_RAW_BYTES) throw new Error("This photo could not be prepared. Try taking it again, or choose a JPEG.");
    return { mimeType: file.type, imageBase64: await toBase64(file), previewUrl: URL.createObjectURL(file) };
  }
}
