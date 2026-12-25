// Generates the installable-app icons in /public/icons from the Hoops clapperboard mark.
// Run: node scripts/generate-pwa-icons.mjs
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const BG = "#7B8AF4"; // --primary (periwinkle)
const out = path.resolve(import.meta.dirname, "../public/icons");

const clapper = `
  <path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/>
  <path d="m6.2 5.3 3.1 3.9"/>
  <path d="m12.4 3.4 3.1 4"/>
  <path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>`;

/** `scale` = fraction of the canvas the glyph occupies; `radius` rounds the tile (0 = full-bleed for maskable). */
function svg(size, scale, radius) {
  const glyph = size * scale;
  const offset = (size - glyph) / 2;
  return Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${radius}" fill="${BG}"/>
  <g transform="translate(${offset} ${offset}) scale(${glyph / 24})" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${clapper}</g>
</svg>`);
}

await mkdir(out, { recursive: true });
const targets = [
  ["icon-192.png", 192, 0.56, 192 * 0.22],
  ["icon-512.png", 512, 0.56, 512 * 0.22],
  ["icon-maskable-512.png", 512, 0.46, 0], // glyph inside the 80% safe zone, full-bleed background
  ["apple-touch-icon.png", 180, 0.56, 0], // iOS rounds corners itself
];
for (const [file, size, scale, radius] of targets) {
  await sharp(svg(size, scale, radius)).png().toFile(path.join(out, file));
  console.log("wrote", file);
}
