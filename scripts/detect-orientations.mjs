import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const GENERATED_DIR = path.join(ROOT_DIR, 'src', 'data', 'generated');

/**
 * Reads natural post-EXIF dimensions from the original file (or falls back to medium/src WebP).
 */
async function readImageOrientation(photo) {
  const candidates = [photo.download, photo.medium, photo.src].filter(Boolean);

  for (const urlPath of candidates) {
    const absPath = path.join(PUBLIC_DIR, urlPath.replace(/^\//, ''));
    if (!fs.existsSync(absPath)) continue;

    try {
      const meta = await sharp(absPath).metadata();
      if (!meta.width || !meta.height) continue;

      const isRotated = meta.orientation && meta.orientation >= 5 && meta.orientation <= 8;
      const naturalWidth = isRotated ? meta.height : meta.width;
      const naturalHeight = isRotated ? meta.width : meta.height;

      return {
        orientation: naturalWidth > naturalHeight ? 'landscape' : 'portrait',
        naturalWidth,
        naturalHeight,
      };
    } catch {
      // Try next candidate
    }
  }

  const fallbackW = photo.width || 1200;
  const fallbackH = photo.height || 1600;
  return {
    orientation: fallbackW > fallbackH ? 'landscape' : 'portrait',
    naturalWidth: fallbackW,
    naturalHeight: fallbackH,
  };
}

async function main() {
  const indexPath = path.join(GENERATED_DIR, 'albums-index.json');
  if (!fs.existsSync(indexPath)) {
    throw new Error('albums-index.json belum ditemukan. Jalankan `npm run generate:albums` terlebih dahulu.');
  }

  const indexData = JSON.parse(fs.readFileSync(indexPath, 'utf8'));

  for (const summary of indexData) {
    const albumPath = path.join(GENERATED_DIR, `album-${summary.slug}.json`);
    if (!fs.existsSync(albumPath)) continue;

    const albumData = JSON.parse(fs.readFileSync(albumPath, 'utf8'));
    let landscapeCount = 0;
    let portraitCount = 0;

    for (const photo of albumData.photos || []) {
      const { orientation } = await readImageOrientation(photo);
      photo.orientation = orientation;
      if (orientation === 'landscape') landscapeCount++;
      else portraitCount++;
    }

    albumData.landscapeCount = landscapeCount;
    albumData.portraitCount = portraitCount;
    summary.landscapeCount = landscapeCount;
    summary.portraitCount = portraitCount;

    fs.writeFileSync(albumPath, JSON.stringify(albumData, null, 2) + '\n', 'utf8');
    console.log(
      `[orientations] ${summary.slug}: ${albumData.photos.length} foto (${landscapeCount} landscape, ${portraitCount} portrait)`
    );
  }

  fs.writeFileSync(indexPath, JSON.stringify(indexData, null, 2) + '\n', 'utf8');
  console.log('[orientations] Sinkronisasi orientasi foto selesai.');
}

main().catch((err) => {
  console.error('[orientations] Gagal menyinkronkan orientasi:', err);
  process.exit(1);
});
