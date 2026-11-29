import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const ALBUMS_TS_PATH = path.join(ROOT_DIR, 'src', 'data', 'albums.ts');
const GENERATED_DIR = path.join(ROOT_DIR, 'src', 'data', 'generated');

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.heic', '.heif']);
const LOGO_EXTENSIONS = new Set(['.png', '.webp', '.jpg', '.jpeg', '.svg', '.avif']);
const IGNORED_NAME_PATTERNS = [/^screenshot/i, /^screen\s*shot/i, /^\./];
const CONCURRENCY = 6;

/**
 * Extracts the ALBUM_CONFIGS array literal from src/data/albums.ts without external TS parsers.
 */
function loadAlbumConfigs() {
  const source = fs.readFileSync(ALBUMS_TS_PATH, 'utf8');
  const match = source.match(/export\s+const\s+ALBUM_CONFIGS(?:\s*:\s*AlbumConfig\[\])?\s*=\s*(\[[\s\S]*?\]);/);
  if (!match || !match[1]) {
    throw new Error('Tidak dapat menemukan export const ALBUM_CONFIGS di src/data/albums.ts');
  }
  const evaluator = new Function(`"use strict"; return (${match[1]});`);
  const configs = evaluator();
  if (!Array.isArray(configs)) {
    throw new Error('ALBUM_CONFIGS harus berupa array.');
  }
  return configs;
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function normalizeFolderUrl(folder) {
  const clean = folder.replace(/\\/g, '/').replace(/\/+$/, '');
  return clean.startsWith('/') ? clean : `/${clean}`;
}

function isIgnoredNonAlbumFile(fileName) {
  return IGNORED_NAME_PATTERNS.some((rx) => rx.test(fileName));
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function runner() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runner());
  await Promise.all(workers);
  return results;
}

async function ensureOptimizedAssets(inputPath, thumbPath, mediumPath, blurPath) {
  const srcStat = fs.statSync(inputPath);
  const thumbExists = fs.existsSync(thumbPath) && fs.statSync(thumbPath).mtimeMs >= srcStat.mtimeMs;
  const mediumExists = fs.existsSync(mediumPath) && fs.statSync(mediumPath).mtimeMs >= srcStat.mtimeMs;
  const blurExists = fs.existsSync(blurPath) && fs.statSync(blurPath).mtimeMs >= srcStat.mtimeMs;

  let generated = false;

  try {
    if (!thumbExists || !mediumExists) {
      const inputBuf = fs.readFileSync(inputPath);

      if (!thumbExists) {
        await sharp(inputBuf)
          .rotate()
          .resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 78, effort: 4 })
          .toFile(thumbPath);
        generated = true;
      }

      if (!mediumExists) {
        await sharp(inputBuf)
          .rotate()
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 80, effort: 4 })
          .toFile(mediumPath);
        generated = true;
      }
    }

    // Generate tiny ~40px pre-softened WebP for ultra-lightweight Wallpaper theme (~400-700 bytes, zero CSS blur filter!)
    if (!blurExists) {
      const blurSource = fs.existsSync(thumbPath) ? thumbPath : mediumPath;
      await sharp(blurSource)
        .resize({ width: 40, height: 40, fit: 'inside', withoutEnlargement: true })
        .blur(1.2)
        .webp({ quality: 55, effort: 4 })
        .toFile(blurPath);
      generated = true;
    }

    // Read post-EXIF-rotation natural dimensions from original file (fallback to medium WebP)
    let origWidth = 0;
    let origHeight = 0;
    try {
      const origMeta = await sharp(inputPath).metadata();
      const isRotated = origMeta.orientation && origMeta.orientation >= 5 && origMeta.orientation <= 8;
      origWidth = (isRotated ? origMeta.height : origMeta.width) || 0;
      origHeight = (isRotated ? origMeta.width : origMeta.height) || 0;
    } catch {
      // Fallback to medium metadata below
    }

    const meta = await sharp(mediumPath).metadata();
    const width = meta.width || origWidth || 1200;
    const height = meta.height || origHeight || 1600;
    const orientation =
      origWidth > 0 && origHeight > 0
        ? origWidth > origHeight
          ? 'landscape'
          : 'portrait'
        : width > height
        ? 'landscape'
        : 'portrait';

    return {
      status: generated ? 'generated' : 'cached',
      width,
      height,
      orientation,
    };
  } catch (err) {
    if (!thumbExists && fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
    if (!mediumExists && fs.existsSync(mediumPath)) fs.unlinkSync(mediumPath);
    if (!blurExists && fs.existsSync(blurPath)) fs.unlinkSync(blurPath);
    return { status: 'skipped', reason: err?.message || String(err) };
  }
}

async function processAlbum(config) {
  const folderUrl = normalizeFolderUrl(config.folder);
  const absFolder = path.join(PUBLIC_DIR, folderUrl.replace(/^\//, ''));
  const thumbsDir = path.join(absFolder, 'thumbs');
  const mediumDir = path.join(absFolder, 'medium');
  const blurDir = path.join(absFolder, 'blur');

  if (!fs.existsSync(absFolder)) {
    console.warn(`[albums] Folder tidak ditemukan untuk "${config.slug}": ${absFolder}`);
    return {
      summary: {
        slug: config.slug,
        judul: config.judul,
        tanggal: config.tanggal,
        folder: folderUrl,
        logo: config.logo,
        photoCount: 0,
        coverPhotos: [],
      },
      photos: [],
    };
  }

  fs.mkdirSync(thumbsDir, { recursive: true });
  fs.mkdirSync(mediumDir, { recursive: true });
  fs.mkdirSync(blurDir, { recursive: true });

  const entries = fs.readdirSync(absFolder, { withFileTypes: true });
  const files = entries.filter((e) => e.isFile()).map((e) => e.name);

  // Detect logo file inside album folder (any image filename containing "logo")
  let detectedLogo = config.logo;
  if (!detectedLogo) {
    const logoCandidate = files
      .filter((name) => {
        if (isIgnoredNonAlbumFile(name)) return false;
        const ext = path.extname(name).toLowerCase();
        return LOGO_EXTENSIONS.has(ext) && /logo/i.test(path.parse(name).name);
      })
      .sort(naturalSort)[0];

    if (logoCandidate) {
      detectedLogo = `${folderUrl}/${logoCandidate}`;
    }
  }

  const includeRegex = config.includePattern ? new RegExp(config.includePattern, 'i') : null;

  // Filter album photos (ignore Screenshot*.png, ignore logo files, ignore non-images, ignore subfolders)
  const photoFiles = files
    .filter((name) => {
      if (isIgnoredNonAlbumFile(name)) return false;
      const ext = path.extname(name).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) return false;
      if (/logo/i.test(path.parse(name).name)) return false;
      if (includeRegex && !includeRegex.test(name)) return false;
      return true;
    })
    .sort(naturalSort);

  let generatedCount = 0;
  let cachedCount = 0;
  const skippedFiles = [];
  let validItems = [];

  if (photoFiles.length > 0) {
    const processed = await runWithConcurrency(photoFiles, CONCURRENCY, async (fileName) => {
      const baseName = path.parse(fileName).name;
      const inputPath = path.join(absFolder, fileName);
      const webpName = `${baseName}.webp`;
      const thumbPath = path.join(thumbsDir, webpName);
      const mediumPath = path.join(mediumDir, webpName);
      const blurPath = path.join(blurDir, webpName);

      const res = await ensureOptimizedAssets(inputPath, thumbPath, mediumPath, blurPath);
      if (res.status === 'skipped') {
        skippedFiles.push({ fileName, reason: res.reason });
        return null;
      }

      if (res.status === 'generated') generatedCount++;
      else cachedCount++;

      const thumbUrl = `${folderUrl}/thumbs/${webpName}`;
      const mediumUrl = `${folderUrl}/medium/${webpName}`;
      const blurUrl = `${folderUrl}/blur/${webpName}`;
      const srcUrl = path.extname(fileName).toLowerCase() === '.webp' ? `${folderUrl}/${fileName}` : mediumUrl;
      // Full-resolution static file in /public for /unduh downloads (original file in album folder)
      const downloadUrl = `${folderUrl}/${fileName}`;

      return {
        fileName,
        baseName,
        src: srcUrl,
        medium: mediumUrl,
        thumb: thumbUrl,
        blur: blurUrl,
        download: downloadUrl,
        width: res.width,
        height: res.height,
        orientation: res.orientation || (res.width > res.height ? 'landscape' : 'portrait'),
      };
    });

    validItems = processed.filter(Boolean);
  } else if (fs.existsSync(mediumDir)) {
    // Fallback for CI/Vercel builds where raw camera originals are gitignored and only medium/thumbs/blur exist
    const mediumFiles = fs
      .readdirSync(mediumDir, { withFileTypes: true })
      .filter((e) => e.isFile() && /\.webp$/i.test(e.name) && !isIgnoredNonAlbumFile(e.name))
      .map((e) => e.name)
      .filter((name) => !includeRegex || includeRegex.test(name))
      .sort(naturalSort);

    const processed = await runWithConcurrency(mediumFiles, CONCURRENCY, async (fileName) => {
      const baseName = path.parse(fileName).name;
      const mediumPath = path.join(mediumDir, fileName);
      const thumbPath = path.join(thumbsDir, fileName);
      const blurPath = path.join(blurDir, fileName);

      if (!fs.existsSync(blurPath)) {
        const blurSource = fs.existsSync(thumbPath) ? thumbPath : mediumPath;
        await sharp(blurSource)
          .resize({ width: 40, height: 40, fit: 'inside', withoutEnlargement: true })
          .blur(1.2)
          .webp({ quality: 55, effort: 4 })
          .toFile(blurPath);
        generatedCount++;
      } else {
        cachedCount++;
      }

      const meta = await sharp(mediumPath).metadata();
      const width = meta.width || 1200;
      const height = meta.height || 1600;
      const mediumUrl = `${folderUrl}/medium/${fileName}`;
      const thumbUrl = fs.existsSync(thumbPath) ? `${folderUrl}/thumbs/${fileName}` : mediumUrl;
      const blurUrl = `${folderUrl}/blur/${fileName}`;

      return {
        fileName,
        baseName,
        src: mediumUrl,
        medium: mediumUrl,
        thumb: thumbUrl,
        blur: blurUrl,
        download: mediumUrl,
        width,
        height,
        orientation: width > height ? 'landscape' : 'portrait',
      };
    });

    validItems = processed.filter(Boolean);
  }

  // Deduplicate by baseName
  const seenBase = new Set();
  const uniqueItems = [];
  for (const item of validItems) {
    const key = item.baseName.toLowerCase();
    if (seenBase.has(key)) continue;
    seenBase.add(key);
    uniqueItems.push(item);
  }

  const photos = uniqueItems.map((item, idx) => ({
    id: `${config.slug}-${idx + 1}`,
    fileName: item.fileName,
    title: `${config.judul} #${idx + 1}`,
    src: item.src,
    medium: item.medium,
    thumb: item.thumb,
    blur: item.blur,
    download: item.download,
    width: item.width,
    height: item.height,
    orientation: item.orientation,
    kegiatan: config.judul,
    tanggal: config.tanggal,
    caption: `Dokumentasi ${config.judul} — SAN Chapter Tasikmalaya.`,
  }));

  // Resolve coverPhotos (manual override or default first 3 thumbnails)
  let coverPhotos = [];
  let coverBlur = photos[0]?.blur;

  if (Array.isArray(config.coverPhotos) && config.coverPhotos.length > 0) {
    for (const ref of config.coverPhotos.slice(0, 3)) {
      if (ref.startsWith('/')) {
        coverPhotos.push(ref);
      } else {
        const refBase = path.parse(ref).name.toLowerCase();
        const found = photos.find(
          (p) => p.fileName.toLowerCase() === ref.toLowerCase() || path.parse(p.fileName).name.toLowerCase() === refBase
        );
        if (found) {
          if (coverPhotos.length === 0) coverBlur = found.blur;
          coverPhotos.push(found.thumb);
        }
      }
    }
  }
  if (coverPhotos.length < 3) {
    for (const p of photos) {
      if (coverPhotos.length >= 3) break;
      if (!coverPhotos.includes(p.thumb)) coverPhotos.push(p.thumb);
    }
  }

  const landscapeCount = photos.filter((p) => p.orientation === 'landscape').length;
  const portraitCount = photos.length - landscapeCount;

  console.log(
    `[albums] ${config.slug}: ${photos.length} foto (${landscapeCount} landscape, ${portraitCount} portrait | ${generatedCount} baru, ${cachedCount} cache${
      skippedFiles.length > 0 ? `, ${skippedFiles.length} dilewati` : ''
    })${detectedLogo ? ` | logo: ${detectedLogo}` : ''}`
  );
  if (skippedFiles.length > 0) {
    const heicCount = skippedFiles.filter((f) => /\.heic$/i.test(f.fileName)).length;
    if (heicCount > 0) {
      console.warn(
        `[albums] Catatan (${config.slug}): ${heicCount} file .HEIC dilewati karena decoder HEVC belum tersedia di host (file asli tetap aman tidak diubah).`
      );
    }
  }

  const summary = {
    slug: config.slug,
    judul: config.judul,
    tanggal: config.tanggal,
    folder: folderUrl,
    ...(detectedLogo ? { logo: detectedLogo } : {}),
    ...(coverBlur ? { coverBlur } : {}),
    ...(config.bookOrientationFilter ? { bookOrientationFilter: config.bookOrientationFilter } : {}),
    photoCount: photos.length,
    landscapeCount,
    portraitCount,
    coverPhotos,
  };

  return { summary, photos };
}

async function main() {
  const start = Date.now();
  fs.mkdirSync(GENERATED_DIR, { recursive: true });

  const configs = loadAlbumConfigs();
  const summaries = [];

  for (const config of configs) {
    const { summary, photos } = await processAlbum(config);
    summaries.push(summary);

    const albumManifestPath = path.join(GENERATED_DIR, `album-${config.slug}.json`);
    fs.writeFileSync(albumManifestPath, JSON.stringify({ ...summary, photos }, null, 2) + '\n', 'utf8');
  }

  const indexPath = path.join(GENERATED_DIR, 'albums-index.json');
  fs.writeFileSync(indexPath, JSON.stringify(summaries, null, 2) + '\n', 'utf8');

  console.log(`[albums] Manifest selesai dalam ${((Date.now() - start) / 1000).toFixed(2)}s (${summaries.length} album).`);
}

main().catch((err) => {
  console.error('[albums] Gagal menghasilkan manifest album:', err);
  process.exit(1);
});
