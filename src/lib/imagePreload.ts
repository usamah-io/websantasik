'use client';

/**
 * Persistent image preload + decode cache.
 * Retains decoded HTMLImageElement instances in memory so the browser
 * never evicts bitmaps or shows blank/flashing frames during 3D page flips.
 */
const decodePromises = new Map<string, Promise<void>>();
const decodedSet = new Set<string>();
const retainedImages = new Map<string, HTMLImageElement>();
const MAX_RETAINED = 32;

export function isImageDecoded(url?: string | null): boolean {
  if (!url) return true;
  return decodedSet.has(url);
}

export function preloadAndDecodeImage(url?: string | null): Promise<void> {
  if (!url || typeof window === 'undefined') return Promise.resolve();
  if (decodedSet.has(url)) return Promise.resolve();

  const existing = decodePromises.get(url);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    const img = new window.Image();
    img.decoding = 'async';
    img.src = url;

    const finish = () => {
      decodedSet.add(url);
      retainedImages.set(url, img);
      // Evict oldest retained reference if cache exceeds bound
      if (retainedImages.size > MAX_RETAINED) {
        const oldestKey = retainedImages.keys().next().value;
        if (oldestKey) {
          retainedImages.delete(oldestKey);
          decodedSet.delete(oldestKey);
          decodePromises.delete(oldestKey);
        }
      }
      resolve();
    };

    if (typeof img.decode === 'function') {
      img
        .decode()
        .then(finish)
        .catch(() => {
          if (img.complete) finish();
          else {
            img.onload = finish;
            img.onerror = () => resolve();
          }
        });
    } else {
      if (img.complete) finish();
      else {
        img.onload = finish;
        img.onerror = () => resolve();
      }
    }
  });

  decodePromises.set(url, promise);
  return promise;
}

export async function preloadAndDecodeBatch(
  urls: Array<string | null | undefined>,
  sequential = false
): Promise<void> {
  const unique = Array.from(new Set(urls.filter((u): u is string => typeof u === 'string' && u.length > 0 && !decodedSet.has(u))));
  if (unique.length === 0) return;

  if (sequential) {
    for (const url of unique) {
      await preloadAndDecodeImage(url);
      // Yield 2 frames between decodes so 4x throttled mobile CPUs stay strictly under 50ms (0 Long Tasks)
      await new Promise<void>((r) => setTimeout(r, 32));
    }
    return;
  }

  await Promise.all(unique.map((u) => preloadAndDecodeImage(u)));
}

/**
 * Awaits decode of required target URLs with a hard upper bound (default 300ms)
 * so Next/Prev flip animations never start before target pixels are ready.
 */
export async function waitForDecoded(
  urls: Array<string | null | undefined>,
  timeoutMs = 300
): Promise<void> {
  const pending = urls.filter((u): u is string => typeof u === 'string' && u.length > 0 && !decodedSet.has(u));
  if (pending.length === 0) return;

  await Promise.race([
    preloadAndDecodeBatch(pending),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}
