/**
 * Converts Google Drive sharing URLs into direct embeddable image URLs using Google CDN,
 * and normalizes legacy local /images/*.jpg or *.png paths to optimized .webp assets.
 */
export function convertGoogleDriveUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';

  const trimmed = url.trim();
  if (!trimmed) return '';

  // Normalize local /images/*.jpg or .png to .webp
  if (trimmed.startsWith('/images/') && /\.(jpe?g|png)$/i.test(trimmed)) {
    return trimmed.replace(/\.(jpe?g|png)$/i, '.webp');
  }

  // Match /file/d/FILE_ID/
  const fileDMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileDMatch && fileDMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${fileDMatch[1]}`;
  }

  // Match ?id=FILE_ID or &id=FILE_ID on drive.google.com
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (trimmed.includes('drive.google.com') && idMatch && idMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${idMatch[1]}`;
  }

  return trimmed;
}

/**
 * Returns the ~400px thumbnail WebP path for local /images/ photos (used for side stacks & grid).
 */
export function getThumbnailUrl(url?: string | null): string {
  const normalized = convertGoogleDriveUrl(url);
  if (!normalized) return '/images/thumbs/foto1.webp';

  if (
    normalized.startsWith('/images/') &&
    !normalized.startsWith('/images/thumbs/') &&
    !normalized.startsWith('/images/medium/')
  ) {
    const fileName = normalized.replace('/images/', '');
    return `/images/thumbs/${fileName}`;
  }

  return normalized;
}

/**
 * Returns the ~800px medium WebP path for local /images/ photos (used for open book spread pages).
 */
export function getMediumUrl(url?: string | null): string {
  const normalized = convertGoogleDriveUrl(url);
  if (!normalized) return '/images/medium/foto1.webp';

  if (
    normalized.startsWith('/images/') &&
    !normalized.startsWith('/images/thumbs/') &&
    !normalized.startsWith('/images/medium/')
  ) {
    const fileName = normalized.replace('/images/', '');
    return `/images/medium/${fileName}`;
  }

  return normalized;
}
