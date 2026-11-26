import type { GalleryPhoto } from '@/components/landing/HeroSlideshow';

export interface BookSpread {
  spreadIndex: number;
  kind: 'landscape' | 'portrait-pair' | 'portrait-single';
  /** Index of the first photo in items[] belonging to this spread */
  firstPhotoIndex: number;
  /** Index of the last photo in items[] belonging to this spread */
  lastPhotoIndex: number;
  /** Set when kind === 'landscape' (single photo spanning both halves seamlessly) */
  landscapePhoto?: GalleryPhoto;
  /** Set when kind === 'portrait-pair' (left page photo). Undefined on portrait-single (calm blank left page). */
  leftPhoto?: GalleryPhoto;
  /** Set when kind === 'portrait-pair' or 'portrait-single' (right page photo). */
  rightPhoto?: GalleryPhoto;
  /** Native spread width/height aspect ratio (landscape = exact photo ratio, portrait spread = 1.5) */
  aspectRatio: number;
  /** Representative photo for wallpaper backdrop and stack preview */
  primaryPhoto: GalleryPhoto;
}

export function isLandscapePhoto(photo?: GalleryPhoto): boolean {
  if (!photo) return false;
  if (photo.width && photo.height) {
    return photo.width > photo.height;
  }
  return photo.orientation === 'landscape';
}

export function getPhotoAspectRatio(photo?: GalleryPhoto): number {
  if (!photo || !photo.width || !photo.height) return 0.75;
  return photo.width / photo.height;
}

/**
 * Builds deterministic desktop/tablet 2-page spreads from ordered photos:
 * - Landscape photo => 1 standalone spread spanning left + right halves seamlessly in original aspect ratio
 * - Consecutive portrait photos => paired 2 per spread (left & right)
 * - Unpaired portrait photo (next is landscape or end of album) => right page only, calm blank left page
 */
export function buildBookSpreads(items: GalleryPhoto[]): BookSpread[] {
  const spreads: BookSpread[] = [];
  let i = 0;

  while (i < items.length) {
    const current = items[i];
    if (isLandscapePhoto(current)) {
      const ratio = getPhotoAspectRatio(current);
      spreads.push({
        spreadIndex: spreads.length,
        kind: 'landscape',
        firstPhotoIndex: i,
        lastPhotoIndex: i,
        landscapePhoto: current,
        aspectRatio: Math.max(1.1, Math.min(2.3, ratio)),
        primaryPhoto: current,
      });
      i += 1;
    } else {
      const next = items[i + 1];
      if (next && !isLandscapePhoto(next)) {
        spreads.push({
          spreadIndex: spreads.length,
          kind: 'portrait-pair',
          firstPhotoIndex: i,
          lastPhotoIndex: i + 1,
          leftPhoto: current,
          rightPhoto: next,
          aspectRatio: 1.5,
          primaryPhoto: current,
        });
        i += 2;
      } else {
        spreads.push({
          spreadIndex: spreads.length,
          kind: 'portrait-single',
          firstPhotoIndex: i,
          lastPhotoIndex: i,
          leftPhoto: undefined,
          rightPhoto: current,
          aspectRatio: 1.5,
          primaryPhoto: current,
        });
        i += 1;
      }
    }
  }

  return spreads;
}

export function findSpreadIndexForPhoto(spreads: BookSpread[], photoIndex: number): number {
  if (spreads.length === 0) return 0;
  for (let s = 0; s < spreads.length; s++) {
    if (photoIndex >= spreads[s].firstPhotoIndex && photoIndex <= spreads[s].lastPhotoIndex) {
      return s;
    }
  }
  return Math.max(0, spreads.length - 1);
}

export function getSpreadPhotos(spread?: BookSpread): GalleryPhoto[] {
  if (!spread) return [];
  if (spread.kind === 'landscape' && spread.landscapePhoto) {
    return [spread.landscapePhoto];
  }
  const out: GalleryPhoto[] = [];
  if (spread.leftPhoto) out.push(spread.leftPhoto);
  if (spread.rightPhoto) out.push(spread.rightPhoto);
  return out;
}
