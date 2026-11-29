import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const ROOT_DIR = process.cwd();
const CERT_DIR = path.join(ROOT_DIR, 'public', 'images', 'sertifikat');
const THUMBS_DIR = path.join(CERT_DIR, 'thumbs');
const FULL_DIR = path.join(CERT_DIR, 'full');
const BLUR_DIR = path.join(CERT_DIR, 'blur');
const GENERATED_DIR = path.join(ROOT_DIR, 'src', 'data', 'generated');
const META_OUT_PATH = path.join(GENERATED_DIR, 'certificates-meta.json');

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);

async function ensureCertAssets(fileName) {
  const baseName = path.parse(fileName).name;
  const inputPath = path.join(CERT_DIR, fileName);
  const webpName = `${baseName}.webp`;
  const thumbPath = path.join(THUMBS_DIR, webpName);
  const fullPath = path.join(FULL_DIR, webpName);
  const blurPath = path.join(BLUR_DIR, webpName);

  const srcStat = fs.statSync(inputPath);
  const thumbExists = fs.existsSync(thumbPath) && fs.statSync(thumbPath).mtimeMs >= srcStat.mtimeMs;
  const fullExists = fs.existsSync(fullPath) && fs.statSync(fullPath).mtimeMs >= srcStat.mtimeMs;
  const blurExists = fs.existsSync(blurPath) && fs.statSync(blurPath).mtimeMs >= srcStat.mtimeMs;

  let generated = false;

  if (!thumbExists || !fullExists) {
    const inputBuf = fs.readFileSync(inputPath);

    if (!thumbExists) {
      await sharp(inputBuf)
        .rotate()
        .resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78, effort: 4 })
        .toFile(thumbPath);
      generated = true;
    }

    if (!fullExists) {
      await sharp(inputBuf)
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toFile(fullPath);
      generated = true;
    }
  }

  if (!blurExists) {
    const blurSource = fs.existsSync(thumbPath) ? thumbPath : fullPath;
    await sharp(blurSource)
      .resize({ width: 40, height: 40, fit: 'inside', withoutEnlargement: true })
      .blur(1.2)
      .webp({ quality: 55, effort: 4 })
      .toFile(blurPath);
    generated = true;
  }

  const origMeta = await sharp(inputPath).metadata();
  const fullMeta = await sharp(fullPath).metadata();
  const thumbMeta = await sharp(thumbPath).metadata();

  return {
    generated,
    meta: {
      width: fullMeta.width || 1600,
      height: fullMeta.height || 1131,
      thumbWidth: thumbMeta.width || 400,
      thumbHeight: thumbMeta.height || 283,
      origWidth: origMeta.width || 2000,
      origHeight: origMeta.height || 1414,
      origKB: Number((srcStat.size / 1024).toFixed(1)),
      fullKB: Number((fs.statSync(fullPath).size / 1024).toFixed(1)),
      thumbKB: Number((fs.statSync(thumbPath).size / 1024).toFixed(1)),
    },
  };
}

async function main() {
  const start = Date.now();
  fs.mkdirSync(GENERATED_DIR, { recursive: true });

  if (!fs.existsSync(CERT_DIR)) {
    fs.mkdirSync(CERT_DIR, { recursive: true });
    fs.writeFileSync(META_OUT_PATH, '{}\n', 'utf8');
    console.log('[sertifikat] Folder /public/images/sertifikat dibuat (0 file).');
    return;
  }

  fs.mkdirSync(THUMBS_DIR, { recursive: true });
  fs.mkdirSync(FULL_DIR, { recursive: true });
  fs.mkdirSync(BLUR_DIR, { recursive: true });

  const files = fs
    .readdirSync(CERT_DIR, { withFileTypes: true })
    .filter((e) => e.isFile() && IMAGE_EXTENSIONS.has(path.extname(e.name).toLowerCase()))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  const metaMap = {};
  let generatedCount = 0;
  let cachedCount = 0;

  for (const fileName of files) {
    const res = await ensureCertAssets(fileName);
    metaMap[fileName] = res.meta;
    if (res.generated) generatedCount++;
    else cachedCount++;
  }

  fs.writeFileSync(META_OUT_PATH, JSON.stringify(metaMap, null, 2) + '\n', 'utf8');
  console.log(
    `[sertifikat] ${files.length} sertifikat diproses (${generatedCount} baru, ${cachedCount} cache) dalam ${(
      (Date.now() - start) /
      1000
    ).toFixed(2)}s.`
  );
}

main().catch((err) => {
  console.error('[sertifikat] Gagal memproses aset sertifikat:', err);
  process.exit(1);
});
