/** Centre-crop to a square and resize for the avatars bucket (JPG/PNG/WebP ≤ 2 MB). */
export async function squareAvatarFile(file: File, size = 256): Promise<File> {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Use a JPG, PNG or WebP image");
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("Keep the photo under 2 MB");
  }

  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't process that image");
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't encode the image"))), "image/webp", 0.9);
  });

  return new File([blob], "avatar.webp", { type: "image/webp" });
}
