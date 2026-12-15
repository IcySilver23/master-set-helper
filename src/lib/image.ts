/**
 * Read an image file and shrink it to a small JPEG data URL.
 * The result fits inside a Firestore document, so no file storage is needed.
 */
export async function shrinkImage(file: File, width: number, height: number, maxBytes: number): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Pick an image file (PNG, JPG or WebP).");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("That image could not be read. Try another file."));
      el.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("That image could not be read. Try another file.");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser cannot resize images.");
    // Cover the frame and crop the middle.
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    const sw = width / scale;
    const sh = height / scale;
    const sx = (img.naturalWidth - sw) / 2;
    const sy = (img.naturalHeight - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= maxBytes) return data;
    }
    throw new Error("That image is too large even after shrinking. Try a smaller file.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
