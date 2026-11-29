'use client';

import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import Image from 'next/image';
import {
  animate,
  useReducedMotion,
  type AnimationPlaybackControls,
} from 'framer-motion';
import { getMediumUrl, getThumbnailUrl } from '@/lib/imageUtils';
import {
  isImageDecoded,
  preloadAndDecodeImage,
  preloadAndDecodeBatch,
  waitForDecoded,
} from '@/lib/imagePreload';
import {
  buildBookSpreads,
  findSpreadIndexForPhoto,
  getPhotoAspectRatio,
  getSpreadPhotos,
  isLandscapePhoto,
  type BookSpread,
} from '@/lib/bookSpreads';
import type { GalleryPhoto } from './HeroSlideshow';

export interface FlipCommand {
  direction: 'next' | 'prev';
  seq: number;
}

interface BookGalleryStageProps {
  items: GalleryPhoto[];
  currentIndex: number;
  onIndexChange: (nextIndex: number) => void;
  flipCommand: FlipCommand | null;
}

interface ActiveFlip {
  sheetIdx: number;
  direction: 'next' | 'prev';
  fromDeg: number;
  toDeg: number;
  targetIndex: number;
}

const FLIP_EASE = [0.42, 0, 0.22, 1] as const;

const AMBIENT_GLOW_PALETTE = [
  'rgba(249, 115, 22, 0.14)',
  'rgba(56, 189, 248, 0.12)',
  'rgba(244, 114, 182, 0.11)',
  'rgba(52, 211, 153, 0.11)',
];

const MemoSheetImage = memo(function MemoSheetImage({
  src,
  alt,
  isFirst,
  width,
  height,
  spanHalf,
}: {
  src: string;
  alt: string;
  isFirst: boolean;
  width?: number;
  height?: number;
  /** When set, renders seamless 50% left or right half of a full-bleed landscape photo (200% width, zero seam/repeat) */
  spanHalf?: 'left' | 'right';
}) {
  if (!src) return null;

  if (spanHalf) {
    return (
      <img
        src={src}
        alt={alt}
        width={width || 1600}
        height={height || 1067}
        loading="eager"
        decoding="async"
        fetchPriority={isFirst ? 'high' : 'low'}
        data-sheet-img="true"
        data-landscape-half={spanHalf}
        className="absolute top-0 h-full object-cover object-center select-none"
        style={{
          width: '200%',
          maxWidth: 'none',
          left: spanHalf === 'left' ? '0%' : '-100%',
        }}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width || 1200}
      height={height || 1600}
      unoptimized
      preload={isFirst}
      fetchPriority={isFirst ? 'high' : 'low'}
      loading="eager"
      decoding="async"
      data-sheet-img="true"
      className="w-full h-full object-cover object-center"
    />
  );
});

const MemoStackThumb = memo(function MemoStackThumb({ src }: { src: string }) {
  if (!src) return null;
  return (
    <Image
      src={src}
      alt=""
      width={300}
      height={400}
      unoptimized
      loading="lazy"
      decoding="async"
      className="w-full h-full object-cover opacity-85"
    />
  );
});

/**
 * Renders either the left or right half-page of any spread:
 * - landscape: seamless 50% slice of the full landscape photo with gentler spine crease
 * - portrait-pair: paired portrait photo on left & right
 * - portrait-single: calm theme-matched blank page (no text) on left, single portrait on right
 */
const MemoSpreadHalf = memo(function MemoSpreadHalf({
  spread,
  side,
  isFirst,
  getOpenSrc,
}: {
  spread?: BookSpread;
  side: 'left' | 'right';
  isFirst: boolean;
  getOpenSrc: (photo?: GalleryPhoto) => string;
}) {
  const isLeft = side === 'left';

  if (!spread) {
    return (
      <div
        className="w-full h-full relative"
        style={{ backgroundColor: 'var(--blank-page-bg)' }}
      >
        <div
          className={`pointer-events-none absolute inset-y-0 ${
            isLeft ? 'right-0 w-10 bg-gradient-to-l' : 'left-0 w-10 bg-gradient-to-r'
          } from-black/35 via-black/10 to-transparent`}
        />
      </div>
    );
  }

  // LANDSCAPE SPREAD: 1 full photo seamlessly spanning left (0..50%) & right (50..100%)
  if (spread.kind === 'landscape' && spread.landscapePhoto) {
    return (
      <>
        <MemoSheetImage
          src={getOpenSrc(spread.landscapePhoto)}
          alt={spread.landscapePhoto.title}
          width={spread.landscapePhoto.width}
          height={spread.landscapePhoto.height}
          isFirst={isFirst}
          spanHalf={side}
        />
        {/* Gentle spine fold shadow so continuous landscape photo has natural journal depth without breaking image */}
        <div
          className={`pointer-events-none absolute inset-y-0 ${
            isLeft ? 'right-0 w-9 bg-gradient-to-l' : 'left-0 w-9 bg-gradient-to-r'
          } from-black/38 via-black/10 to-transparent`}
        />
        <div
          className={`pointer-events-none absolute inset-y-0 ${
            isLeft ? 'left-0 w-2 bg-gradient-to-r' : 'right-0 w-2 bg-gradient-to-l'
          } from-white/12 to-transparent`}
        />
      </>
    );
  }

  const photo = isLeft ? spread.leftPhoto : spread.rightPhoto;

  // CALM BLANK PAGE (unpaired portrait's left side — theme-matched, zero text)
  if (!photo) {
    return (
      <div
        className="w-full h-full relative"
        style={{ backgroundColor: 'var(--blank-page-bg)' }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 55%, rgba(0,0,0,0.06) 100%)',
          }}
        />
        <div
          className={`pointer-events-none absolute inset-y-0 ${
            isLeft ? 'right-0 w-11 bg-gradient-to-l' : 'left-0 w-11 bg-gradient-to-r'
          } from-black/35 via-black/10 to-transparent`}
        />
        <div
          className={`pointer-events-none absolute inset-y-0 ${
            isLeft ? 'left-0 w-2 bg-gradient-to-r' : 'right-0 w-2 bg-gradient-to-l'
          } from-white/10 to-transparent`}
        />
      </div>
    );
  }

  // STANDARD PORTRAIT PAGE
  return (
    <>
      <MemoSheetImage
        src={getOpenSrc(photo)}
        alt={photo.title}
        width={photo.width}
        height={photo.height}
        isFirst={isFirst}
      />
      <div
        className={`pointer-events-none absolute inset-y-0 ${
          isLeft ? 'right-0 w-12 bg-gradient-to-l' : 'left-0 w-12 bg-gradient-to-r'
        } from-black/58 via-black/18 to-transparent`}
      />
      <div
        className={`pointer-events-none absolute inset-y-0 ${
          isLeft ? 'left-0 w-2 bg-gradient-to-r' : 'right-0 w-2 bg-gradient-to-l'
        } from-white/14 to-transparent`}
      />
    </>
  );
});

export function BookGalleryStage({
  items,
  currentIndex,
  onIndexChange,
  flipCommand,
}: BookGalleryStageProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isDesktopSpread, setIsDesktopSpread] = useState(false);
  const [isCompactLandscape, setIsCompactLandscape] = useState(false);
  const [poolReady, setPoolReady] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const shadowFrontRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const shadowBackRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const activeFlipRef = useRef<ActiveFlip | null>(null);
  const flipProgressRef = useRef<number>(0);
  const activeAnimRef = useRef<AnimationPlaybackControls | null>(null);
  const lastCommandSeqRef = useRef<number>(0);
  const isPreparingFlipRef = useRef<boolean>(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    lockedAxis: 'none' | 'x' | 'y';
    direction: 'next' | 'prev' | null;
    tappedSide: 'left' | 'right';
    flip: ActiveFlip | null;
    decodeReady: boolean;
  } | null>(null);

  useEffect(() => {
    const mqSpread = window.matchMedia(
      '(min-width: 768px), (orientation: landscape) and (min-width: 560px)'
    );
    const mqCompactLandscape = window.matchMedia('(orientation: landscape) and (max-height: 500px)');
    const update = () => {
      setIsDesktopSpread(mqSpread.matches);
      setIsCompactLandscape(mqCompactLandscape.matches);
    };
    update();
    mqSpread.addEventListener('change', update);
    mqCompactLandscape.addEventListener('change', update);
    return () => {
      mqSpread.removeEventListener('change', update);
      mqCompactLandscape.removeEventListener('change', update);
    };
  }, []);

  const totalItems = items.length;
  const safeIndex = totalItems > 0 ? ((currentIndex % totalItems) + totalItems) % totalItems : 0;

  // Deterministic orientation-aware desktop spreads (landscape = 1 standalone spread, portraits paired 2 per spread)
  const spreads = useMemo(() => buildBookSpreads(items), [items]);
  const totalSpreads = Math.max(1, spreads.length);
  const currentSpread = useMemo(
    () => findSpreadIndexForPhoto(spreads, safeIndex),
    [spreads, safeIndex]
  );

  const getOpenSrc = useCallback(
    (photo?: GalleryPhoto) => (photo ? photo.mediumUrl || getMediumUrl(photo.imageUrl) : ''),
    []
  );
  const getThumbSrc = useCallback(
    (photo?: GalleryPhoto) => (photo ? photo.thumbUrl || getThumbnailUrl(photo.imageUrl) : ''),
    []
  );

  // ==================== 1. PRELOAD + DECODE (4 pages/spreads ahead & 2 behind) ====================
  useEffect(() => {
    if (totalItems === 0) return;

    const urlsToDecode: string[] = [];
    if (isDesktopSpread) {
      for (let delta = -2; delta <= 4; delta++) {
        const s = currentSpread + delta;
        if (s < 0 || s >= spreads.length) continue;
        for (const p of getSpreadPhotos(spreads[s])) {
          const u = getOpenSrc(p);
          if (u) urlsToDecode.push(u);
        }
      }
    } else {
      for (let delta = -2; delta <= 4; delta++) {
        const idx = safeIndex + delta;
        if (idx < 0 || idx >= totalItems) continue;
        const u = getOpenSrc(items[idx]);
        if (u) urlsToDecode.push(u);
      }
    }

    let cancelled = false;
    const scheduleIdle = (fn: () => void, delayMs: number) => {
      const id = setTimeout(() => {
        if (cancelled) return;
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (
            window as unknown as {
              requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
            }
          ).requestIdleCallback(
            () => {
              if (!cancelled) fn();
            },
            { timeout: 300 }
          );
        } else {
          fn();
        }
      }, delayMs);
      return () => clearTimeout(id);
    };

    if (!poolReady) {
      const firstUrl = getOpenSrc(items[0]);
      const secondUrl = items[1] ? getOpenSrc(items[1]) : null;
      let cancelDeferred: (() => void) | null = null;
      preloadAndDecodeImage(firstUrl).then(() => {
        if (cancelled) return;
        if (secondUrl) preloadAndDecodeImage(secondUrl);
        cancelDeferred = scheduleIdle(() => {
          setPoolReady(true);
          preloadAndDecodeBatch(urlsToDecode, true);
        }, 900);
      });
      return () => {
        cancelled = true;
        cancelDeferred?.();
      };
    }

    const cancelIdle = scheduleIdle(() => {
      preloadAndDecodeBatch(urlsToDecode, true);
    }, 80);

    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [items, spreads, totalItems, safeIndex, currentSpread, isDesktopSpread, poolReady, getOpenSrc]);

  const getRestingSheetStyle = useCallback(
    (sheetIdx: number) => {
      if (isDesktopSpread) {
        const isTurnedLeft = sheetIdx < currentSpread;
        const dist = isTurnedLeft ? currentSpread - 1 - sheetIdx : sheetIdx - currentSpread;
        const zIndex = 28 - dist * 2;
        const zPx = Math.max(0.5, 3 - dist * 0.5);
        return {
          zIndex,
          transform: isTurnedLeft
            ? `translateZ(${zPx}px) rotateY(-180deg)`
            : `translateZ(${zPx}px) rotateY(0deg)`,
          opacity: 1,
        };
      }

      const isTurnedLeft = sheetIdx < safeIndex;
      if (isTurnedLeft) {
        const dist = safeIndex - 1 - sheetIdx;
        return {
          zIndex: 12 - dist,
          transform: 'translateZ(0.5px) rotateY(-140deg)',
          opacity: 0,
        };
      }
      const dist = sheetIdx - safeIndex;
      const zPx = Math.max(0.5, 4 - dist * 0.6);
      return {
        zIndex: 30 - dist * 2,
        transform: `translateZ(${zPx}px) rotateY(0deg)`,
        opacity: 1,
      };
    },
    [isDesktopSpread, currentSpread, safeIndex]
  );

  // ==================== DIRECT GPU STYLE APPLIER (TRANSFORM & OPACITY ONLY) ====================
  const applyFlipVisual = useCallback(
    (flip: ActiveFlip, progress: number) => {
      const sheetEl = sheetRefs.current.get(flip.sheetIdx);
      if (!sheetEl) return;

      const angle = flip.fromDeg + (flip.toDeg - flip.fromDeg) * progress;
      sheetEl.style.zIndex = '50';
      sheetEl.style.willChange = isDesktopSpread ? 'transform' : 'transform, opacity';
      sheetEl.style.transform = `translateZ(6px) rotateY(${angle.toFixed(2)}deg)`;

      if (!isDesktopSpread) {
        const opacity =
          flip.direction === 'next'
            ? progress > 0.78
              ? Math.max(0, 1 - (progress - 0.78) / 0.22)
              : 1
            : progress < 0.22
            ? Math.min(1, progress / 0.22)
            : 1;
        sheetEl.style.opacity = opacity.toFixed(3);
      }

      const shadowOp = Math.sin(progress * Math.PI) * 0.44;
      const frontShadow = shadowFrontRefs.current.get(flip.sheetIdx);
      const backShadow = shadowBackRefs.current.get(flip.sheetIdx);
      if (frontShadow) frontShadow.style.opacity = shadowOp.toFixed(3);
      if (backShadow) backShadow.style.opacity = shadowOp.toFixed(3);
    },
    [isDesktopSpread]
  );

  const settleSheetElement = useCallback(
    (sheetIdx: number, restoreResting: boolean) => {
      const sheetEl = sheetRefs.current.get(sheetIdx);
      if (sheetEl) {
        sheetEl.style.willChange = '';
        if (restoreResting) {
          const rest = getRestingSheetStyle(sheetIdx);
          sheetEl.style.zIndex = String(rest.zIndex);
          sheetEl.style.transform = rest.transform;
          sheetEl.style.opacity = String(rest.opacity);
        }
      }
      const frontShadow = shadowFrontRefs.current.get(sheetIdx);
      const backShadow = shadowBackRefs.current.get(sheetIdx);
      if (frontShadow) frontShadow.style.opacity = '0';
      if (backShadow) backShadow.style.opacity = '0';
    },
    [getRestingSheetStyle]
  );

  // ==================== UNIFIED FLIP DESCRIPTOR (IDENTICAL FOR FORWARD & BACKWARD) ====================
  const buildFlipDescriptor = useCallback(
    (direction: 'next' | 'prev'): ActiveFlip | null => {
      if (totalItems <= 1) return null;

      if (isDesktopSpread) {
        if (totalSpreads <= 1) return null;
        if (direction === 'next') {
          if (currentSpread >= totalSpreads - 1) {
            return {
              sheetIdx: -1,
              direction: 'next',
              fromDeg: 0,
              toDeg: -180,
              targetIndex: spreads[0]?.firstPhotoIndex ?? 0,
            };
          }
          const nextSpread = spreads[currentSpread + 1];
          return {
            sheetIdx: currentSpread,
            direction: 'next',
            fromDeg: 0,
            toDeg: -180,
            targetIndex: nextSpread ? nextSpread.firstPhotoIndex : 0,
          };
        } else {
          if (currentSpread <= 0) {
            return {
              sheetIdx: -1,
              direction: 'prev',
              fromDeg: -180,
              toDeg: 0,
              targetIndex: spreads[totalSpreads - 1]?.firstPhotoIndex ?? 0,
            };
          }
          const prevSpread = spreads[currentSpread - 1];
          return {
            sheetIdx: currentSpread - 1,
            direction: 'prev',
            fromDeg: -180,
            toDeg: 0,
            targetIndex: prevSpread ? prevSpread.firstPhotoIndex : 0,
          };
        }
      }

      if (direction === 'next') {
        if (safeIndex >= totalItems - 1) {
          return { sheetIdx: -1, direction: 'next', fromDeg: 0, toDeg: -140, targetIndex: 0 };
        }
        return {
          sheetIdx: safeIndex,
          direction: 'next',
          fromDeg: 0,
          toDeg: -140,
          targetIndex: safeIndex + 1,
        };
      } else {
        if (safeIndex <= 0) {
          return {
            sheetIdx: -1,
            direction: 'prev',
            fromDeg: -140,
            toDeg: 0,
            targetIndex: totalItems - 1,
          };
        }
        return {
          sheetIdx: safeIndex - 1,
          direction: 'prev',
          fromDeg: -140,
          toDeg: 0,
          targetIndex: safeIndex - 1,
        };
      }
    },
    [isDesktopSpread, currentSpread, totalSpreads, spreads, safeIndex, totalItems]
  );

  const getTargetDecodeUrls = useCallback(
    (flip: ActiveFlip): string[] => {
      const urls: string[] = [];
      if (isDesktopSpread) {
        const targetSpreadIdx = findSpreadIndexForPhoto(spreads, flip.targetIndex);
        for (const p of getSpreadPhotos(spreads[targetSpreadIdx])) {
          const u = getOpenSrc(p);
          if (u) urls.push(u);
        }
        if (flip.sheetIdx >= 0) {
          for (const p of getSpreadPhotos(spreads[flip.sheetIdx])) {
            const u = getOpenSrc(p);
            if (u) urls.push(u);
          }
          for (const p of getSpreadPhotos(spreads[flip.sheetIdx + 1])) {
            const u = getOpenSrc(p);
            if (u) urls.push(u);
          }
        }
      } else {
        const targetPhoto = items[flip.targetIndex];
        const nextAfter = items[(flip.targetIndex + 1) % totalItems];
        if (targetPhoto) urls.push(getOpenSrc(targetPhoto));
        if (nextAfter) urls.push(getOpenSrc(nextAfter));
      }
      return Array.from(new Set(urls.filter(Boolean)));
    },
    [isDesktopSpread, spreads, items, totalItems, getOpenSrc]
  );

  // ==================== UNIFIED FLIP ENGINE ====================
  const animateFlip = useCallback(
    (flip: ActiveFlip, startProgress: number, complete: boolean, durationOverride?: number) => {
      activeAnimRef.current?.stop();

      if (shouldReduceMotion || flip.sheetIdx < 0 || !sheetRefs.current.has(flip.sheetIdx)) {
        activeFlipRef.current = null;
        flipProgressRef.current = 0;
        if (complete) {
          onIndexChange(flip.targetIndex);
        }
        return;
      }

      activeFlipRef.current = flip;
      flipProgressRef.current = startProgress;
      applyFlipVisual(flip, startProgress);

      const target = complete ? 1 : 0;
      const dist = Math.abs(target - startProgress);
      const duration = durationOverride ?? Math.max(0.24, dist * 0.68);

      const controls = animate(startProgress, target, {
        duration,
        ease: FLIP_EASE,
        onUpdate: (latest) => {
          flipProgressRef.current = latest;
          applyFlipVisual(flip, latest);
        },
        onComplete: () => {
          activeAnimRef.current = null;
          activeFlipRef.current = null;
          flipProgressRef.current = 0;
          settleSheetElement(flip.sheetIdx, !complete);
          if (complete) {
            onIndexChange(flip.targetIndex);
          }
        },
      });
      activeAnimRef.current = controls;
    },
    [shouldReduceMotion, applyFlipVisual, settleSheetElement, onIndexChange]
  );

  const requestFlip = useCallback(
    (direction: 'next' | 'prev') => {
      if (totalItems <= 1 || isPreparingFlipRef.current) return;

      if (activeAnimRef.current) {
        activeAnimRef.current.complete();
      }

      const flip = buildFlipDescriptor(direction);
      if (!flip) return;

      isPreparingFlipRef.current = true;
      setPoolReady(true);

      const targetUrls = getTargetDecodeUrls(flip);
      waitForDecoded(targetUrls, 300).then(() => {
        isPreparingFlipRef.current = false;
        animateFlip(flip, 0, true, 0.68);
      });
    },
    [totalItems, buildFlipDescriptor, getTargetDecodeUrls, animateFlip]
  );

  useEffect(() => {
    if (!flipCommand || flipCommand.seq === lastCommandSeqRef.current) return;
    lastCommandSeqRef.current = flipCommand.seq;
    requestFlip(flipCommand.direction);
  }, [flipCommand, requestFlip]);

  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
    };
  }, []);

  // ==================== INTERACTIVE DRAG & LEFT/RIGHT TAP NAVIGATION ====================
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || totalItems <= 1) return;
    if (activeAnimRef.current) {
      activeAnimRef.current.complete();
    }
    setPoolReady(true);

    const rect = stageRef.current?.getBoundingClientRect();
    const relRatio = rect && rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const splitPoint = isDesktopSpread ? 0.5 : 0.45;
    const tappedSide: 'left' | 'right' = relRatio < splitPoint ? 'left' : 'right';

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      lockedAxis: 'none',
      direction: null,
      tappedSide,
      flip: null,
      decodeReady: false,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.lockedAxis === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.lockedAxis = 'y';
        return;
      }
      drag.lockedAxis = 'x';
    }

    if (drag.lockedAxis !== 'x') return;

    const dir: 'next' | 'prev' = dx < 0 ? 'next' : 'prev';
    if (drag.direction !== dir || !drag.flip) {
      if (drag.flip && drag.flip.sheetIdx >= 0) {
        settleSheetElement(drag.flip.sheetIdx, true);
      }
      drag.direction = dir;
      const flip = buildFlipDescriptor(dir);
      drag.flip = flip;
      drag.decodeReady = false;

      if (flip && flip.sheetIdx >= 0 && !shouldReduceMotion) {
        const urls = getTargetDecodeUrls(flip);
        if (urls.every((u) => isImageDecoded(u))) {
          drag.decodeReady = true;
          activeFlipRef.current = flip;
        } else {
          waitForDecoded(urls, 300).then(() => {
            if (dragRef.current && dragRef.current.flip === flip) {
              dragRef.current.decodeReady = true;
              activeFlipRef.current = flip;
            }
          });
        }
      }
    }

    if (drag.flip && drag.flip.sheetIdx >= 0 && drag.decodeReady && !shouldReduceMotion) {
      const rectWidth = stageRef.current?.getBoundingClientRect().width || 320;
      const dragSpan = isDesktopSpread
        ? Math.max(220, rectWidth * 0.55)
        : Math.max(180, rectWidth * 0.85);
      const progress = Math.min(1, Math.max(0, Math.abs(dx) / dragSpan));
      flipProgressRef.current = progress;
      applyFlipVisual(drag.flip, progress);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}

    if (drag.lockedAxis === 'none') {
      requestFlip(drag.tappedSide === 'left' ? 'prev' : 'next');
      return;
    }

    if (drag.lockedAxis === 'x' && drag.flip) {
      const flip = drag.flip;
      const currentP = drag.decodeReady ? flipProgressRef.current : 0;
      const elapsed = Math.max(16, performance.now() - drag.startTime);
      const velocity = Math.abs(e.clientX - drag.startX) / elapsed;
      const shouldComplete =
        currentP >= 0.5 || (velocity > 0.35 && Math.abs(e.clientX - drag.startX) > 24);

      if (!drag.decodeReady && shouldComplete) {
        waitForDecoded(getTargetDecodeUrls(flip), 300).then(() => {
          animateFlip(flip, 0, true, 0.68);
        });
      } else {
        animateFlip(flip, currentP, shouldComplete);
      }
    }
  };

  const desktopSheetWindow = useMemo(() => {
    if (!isDesktopSpread) return [];
    const maxSheet = totalSpreads - 2;
    if (maxSheet < 0) return [];
    const start = Math.max(0, currentSpread - 2);
    const end = Math.min(maxSheet, currentSpread + 3);
    const arr: number[] = [];
    for (let k = start; k <= end; k++) arr.push(k);
    return arr;
  }, [isDesktopSpread, totalSpreads, currentSpread]);

  const mobileSheetWindow = useMemo(() => {
    if (isDesktopSpread || totalItems === 0) return [];
    if (!poolReady && safeIndex === 0) {
      return totalItems > 1 ? [0, 1] : [0];
    }
    const start = Math.max(0, safeIndex - 2);
    const end = Math.min(totalItems - 1, safeIndex + 3);
    const arr: number[] = [];
    for (let k = start; k <= end; k++) arr.push(k);
    return arr;
  }, [isDesktopSpread, totalItems, safeIndex, poolReady]);

  if (totalItems === 0) return null;

  const ambientTint = AMBIENT_GLOW_PALETTE[safeIndex % AMBIENT_GLOW_PALETTE.length];

  // ==================== DESKTOP / TABLET / LANDSCAPE PHONE 2-PAGE SPREAD ====================
  if (isDesktopSpread) {
    const activeSpread = spreads[currentSpread] || spreads[0];
    const spreadRatio = activeSpread?.aspectRatio || 1.5;
    const isLandscapeSpread = activeSpread?.kind === 'landscape';

    const maxStackEdges = isCompactLandscape ? 5 : 8;
    const stackStepPx = isCompactLandscape ? 8 : 13;
    const stackEdgeWidth = isCompactLandscape ? '28px' : '44px';

    const leftStackCount = Math.min(maxStackEdges, currentSpread);
    const leftStackSpreads = Array.from({ length: leftStackCount }, (_, idx) => {
      const step = idx + 1;
      const spreadIdx = currentSpread - step;
      const sp = spreads[spreadIdx];
      return { step, spreadIdx, sp };
    });

    const rightRemaining = Math.max(0, totalSpreads - 1 - currentSpread);
    const rightStackCount = Math.min(maxStackEdges, rightRemaining);
    const rightStackSpreads = Array.from({ length: rightStackCount }, (_, idx) => {
      const step = idx + 1;
      const spreadIdx = currentSpread + step;
      const sp = spreads[spreadIdx];
      return { step, spreadIdx, sp };
    });

    const maxH = isCompactLandscape ? '58dvh' : '62dvh';
    const maxW = isCompactLandscape ? '560px' : isLandscapeSpread ? '840px' : '760px';
    const sidePad = isCompactLandscape ? '110px' : '150px';

    return (
      <div
        className={`relative w-full max-w-6xl mx-auto flex items-center justify-center select-none ${
          isCompactLandscape ? 'py-1 px-12' : 'py-2 px-16 md:px-24'
        }`}
        style={{ perspective: '2200px' }}
      >
        {/* Subtle ambient tint behind the book */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 -inset-y-6 transition-opacity duration-500"
          style={{
            background: `radial-gradient(ellipse 60% 55% at 50% 48%, ${ambientTint} 0%, rgba(0,0,0,0) 72%)`,
          }}
        />

        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          data-spread-kind={activeSpread?.kind || 'portrait-pair'}
          className="relative touch-pan-y cursor-grab active:cursor-grabbing"
          style={{
            transformStyle: 'preserve-3d',
            aspectRatio: String(spreadRatio),
            width: `min(calc(100vw - ${sidePad}), calc(${maxH} * ${spreadRatio}), ${maxW})`,
            maxHeight: maxH,
          }}
          aria-label={`Spread buku ${currentSpread + 1} dari ${totalSpreads}. Ketuk sisi kiri untuk sebelumnya atau sisi kanan untuk berikutnya.`}
        >
          {/* Depth below book: theme-adapted soft blurred ellipse + faint reflection */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-x-[5%] rounded-full ${
              isCompactLandscape ? '-bottom-4 h-7' : '-bottom-7 h-12'
            }`}
            style={{
              background: 'var(--book-shadow)',
              filter: isCompactLandscape ? 'blur(10px)' : 'blur(14px)',
            }}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-1 top-[100.5%] rounded-b-[18px] ${
              isCompactLandscape ? 'h-6' : 'h-10'
            }`}
            style={{
              background: 'var(--book-reflect)',
              maskImage: 'linear-gradient(90deg, transparent 0%, black 10%, black 90%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 10%, black 90%, transparent 100%)',
            }}
          />

          {/* LEFT FANNED STACK */}
          {leftStackSpreads.map(({ step, spreadIdx, sp }) => {
            if (!sp) return null;
            const thumbPhoto = sp.leftPhoto || sp.primaryPhoto;
            return (
              <button
                key={`left-stack-${spreadIdx}`}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onIndexChange(sp.firstPhotoIndex);
                }}
                aria-label={`Buka halaman ${sp.firstPhotoIndex + 1}: ${thumbPhoto.title}`}
                style={{
                  right: `calc(100% + ${(step - 1) * stackStepPx}px)`,
                  width: stackEdgeWidth,
                  transformOrigin: 'right center',
                  transform: `translate3d(0px, 0px, ${-step * 12}px) rotateY(${66 + step * 1.1}deg)`,
                  zIndex: 12 - step,
                }}
                className="absolute top-[1.5%] bottom-[1.5%] rounded-l-[8px] overflow-hidden bg-slate-900 cursor-pointer shadow-[-4px_6px_14px_rgba(0,0,0,0.38)]"
              >
                <MemoStackThumb src={getThumbSrc(thumbPhoto)} />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/55 via-black/15 to-white/15 border-l border-white/25" />
              </button>
            );
          })}

          {/* RIGHT FANNED STACK */}
          {rightStackSpreads.map(({ step, spreadIdx, sp }) => {
            if (!sp) return null;
            const thumbPhoto = sp.rightPhoto || sp.primaryPhoto;
            return (
              <button
                key={`right-stack-${spreadIdx}`}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onIndexChange(sp.firstPhotoIndex);
                }}
                aria-label={`Buka halaman ${sp.firstPhotoIndex + 1}: ${thumbPhoto.title}`}
                style={{
                  left: `calc(100% + ${(step - 1) * stackStepPx}px)`,
                  width: stackEdgeWidth,
                  transformOrigin: 'left center',
                  transform: `translate3d(0px, 0px, ${-step * 12}px) rotateY(${-(66 + step * 1.1)}deg)`,
                  zIndex: 12 - step,
                }}
                className="absolute top-[1.5%] bottom-[1.5%] rounded-r-[8px] overflow-hidden bg-slate-900 cursor-pointer shadow-[4px_6px_14px_rgba(0,0,0,0.38)]"
              >
                <MemoStackThumb src={getThumbSrc(thumbPhoto)} />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-white/15 border-r border-white/25" />
              </button>
            );
          })}

          {/* STATIC INSIDE-LEFT COVER BASE (Spread 0 Left Half) */}
          <div
            style={{ zIndex: 14, transform: 'translateZ(0px)' }}
            className="absolute left-0 top-0 w-1/2 h-full rounded-l-[14px] rounded-r-[1px] overflow-hidden bg-[var(--blank-page-bg)] shadow-[-6px_16px_32px_rgba(0,0,0,0.32)]"
          >
            <MemoSpreadHalf spread={spreads[0]} side="left" isFirst={true} getOpenSrc={getOpenSrc} />
          </div>

          {/* STATIC INSIDE-RIGHT BACK COVER BASE (Last Spread Right Half) */}
          <div
            style={{ zIndex: 14, transform: 'translateZ(0px)' }}
            className="absolute left-1/2 top-0 w-1/2 h-full rounded-r-[14px] rounded-l-[1px] overflow-hidden bg-[var(--blank-page-bg)] shadow-[6px_16px_32px_rgba(0,0,0,0.32)]"
          >
            <MemoSpreadHalf
              spread={spreads[totalSpreads - 1]}
              side="right"
              isFirst={totalSpreads === 1}
              getOpenSrc={getOpenSrc}
            />
          </div>

          {/* PERSISTENT VIRTUALIZED 2-SIDED PHYSICAL SHEETS */}
          {desktopSheetWindow.map((sheetIdx) => {
            const frontSpread = spreads[sheetIdx];
            const backSpread = spreads[sheetIdx + 1];
            const rest = getRestingSheetStyle(sheetIdx);

            return (
              <div
                key={`desktop-sheet-${sheetIdx}`}
                ref={(el) => {
                  if (el) sheetRefs.current.set(sheetIdx, el);
                  else sheetRefs.current.delete(sheetIdx);
                }}
                style={{
                  transformOrigin: 'left center',
                  transformStyle: 'preserve-3d',
                  transform: rest.transform,
                  zIndex: rest.zIndex,
                  contain: 'layout style',
                }}
                className="pointer-events-none absolute left-1/2 top-0 w-1/2 h-full"
              >
                {/* FRONT FACE (Spread k Right Half) */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'translateZ(0.5px)',
                  }}
                  className="absolute inset-0 rounded-r-[14px] rounded-l-[1px] overflow-hidden bg-[var(--blank-page-bg)]"
                >
                  <MemoSpreadHalf
                    spread={frontSpread}
                    side="right"
                    isFirst={sheetIdx === 0}
                    getOpenSrc={getOpenSrc}
                  />
                  <div
                    ref={(el) => {
                      if (el) shadowFrontRefs.current.set(sheetIdx, el);
                      else shadowFrontRefs.current.delete(sheetIdx);
                    }}
                    style={{ opacity: 0 }}
                    className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/50 to-black/20"
                  />
                </div>

                {/* BACK FACE (Spread k+1 Left Half) */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg) translateZ(0.5px)',
                  }}
                  className="absolute inset-0 rounded-l-[14px] rounded-r-[1px] overflow-hidden bg-[var(--blank-page-bg)]"
                >
                  <MemoSpreadHalf
                    spread={backSpread}
                    side="left"
                    isFirst={false}
                    getOpenSrc={getOpenSrc}
                  />
                  <div
                    ref={(el) => {
                      if (el) shadowBackRefs.current.set(sheetIdx, el);
                      else shadowBackRefs.current.delete(sheetIdx);
                    }}
                    style={{ opacity: 0 }}
                    className="absolute inset-0 bg-gradient-to-l from-black/15 via-black/50 to-black/20"
                  />
                </div>
              </div>
            );
          })}

          {/* CENTER SPINE CREASE LINE (ultra-subtle on continuous landscape spread so image flows unbroken) */}
          <div
            style={{ zIndex: 35 }}
            className={`pointer-events-none absolute left-1/2 top-0 bottom-0 -translate-x-1/2 ${
              isLandscapeSpread ? 'w-[1px] bg-black/30' : 'w-[2px] bg-black/65'
            }`}
          />
        </div>
      </div>
    );
  }

  // ==================== MOBILE PORTRAIT PERSISTENT SHEETS (1 Photo Per Page, Native Ratio) ====================
  const activePhoto = items[safeIndex];
  const activeIsLandscape = isLandscapePhoto(activePhoto);
  const rawRatio = getPhotoAspectRatio(activePhoto);
  const clampedRatio = activeIsLandscape
    ? Math.max(1.1, Math.min(2.1, rawRatio))
    : Math.max(0.56, Math.min(1, rawRatio));

  // Landscape photo: ~89% viewport width uncropped + max 3 ultra-thin sheets (~9px protrusion -> >=11px screen margin)
  // Portrait photo: ~80% viewport width, max 64dvh + max 5 thin sheets (~21px protrusion -> >=15px screen margin)
  const mobileMaxStack = activeIsLandscape ? 3 : 5;
  const mobileStackWidth = activeIsLandscape ? '10px' : '15px';
  const mobileStackStep = activeIsLandscape ? 3 : 4.5;

  const mobileLeftCount = Math.min(mobileMaxStack, safeIndex);
  const mobileRightCount = Math.min(mobileMaxStack, Math.max(0, totalItems - 1 - safeIndex));

  const mobileStageWidth = activeIsLandscape
    ? `min(89vw, calc(64dvh * ${clampedRatio}), 404px)`
    : `min(80vw, calc(64dvh * ${clampedRatio}), 360px)`;

  return (
    <div
      className="relative w-full flex items-center justify-center select-none overflow-visible"
      style={{ perspective: '1900px' }}
    >
      {/* Subtle ambient glow behind mobile book */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 -inset-y-8 transition-opacity duration-500"
        style={{
          background: `radial-gradient(ellipse 68% 58% at 50% 48%, ${ambientTint} 0%, rgba(0,0,0,0) 74%)`,
        }}
      />

      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        data-mobile-orientation={activeIsLandscape ? 'landscape' : 'portrait'}
        className="relative touch-pan-y cursor-grab active:cursor-grabbing"
        style={{
          transformStyle: 'preserve-3d',
          aspectRatio: String(clampedRatio),
          width: mobileStageWidth,
          maxHeight: '64dvh',
        }}
        aria-label={`Halaman jurnal ${safeIndex + 1} dari ${totalItems}. Geser atau ketuk sisi kiri dan kanan untuk membalik halaman.`}
      >
        {/* Depth below mobile book: theme-adapted blurred ellipse + faint ~40px reflection (pure CSS) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-[8%] -bottom-6 h-11 rounded-full"
          style={{
            background: 'var(--book-shadow)',
            filter: 'blur(13px)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 top-[100.5%] h-10 rounded-b-[16px]"
          style={{
            background: 'var(--book-reflect)',
            maskImage: 'linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)',
          }}
        />

        {/* LEFT THIN STACK */}
        {Array.from({ length: mobileLeftCount }, (_, idx) => {
          const step = idx + 1;
          const targetIdx = safeIndex - step;
          const photo = items[targetIdx];
          if (!photo) return null;
          return (
            <button
              key={`m-left-${targetIdx}`}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onIndexChange(targetIdx);
              }}
              aria-label={`Ke foto ${targetIdx + 1}`}
              style={{
                right: `calc(100% + ${(step - 1) * mobileStackStep}px)`,
                width: mobileStackWidth,
                transformOrigin: 'right center',
                transform: `translate3d(0px, 0px, ${-step * 6}px) rotateY(${68 + step * 1.4}deg)`,
                zIndex: 10 - step,
              }}
              className="absolute top-[2%] bottom-[2%] rounded-l-[5px] overflow-hidden bg-slate-900 cursor-pointer"
            >
              <MemoStackThumb src={getThumbSrc(photo)} />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/55 to-white/15 border-l border-white/22" />
            </button>
          );
        })}

        {/* RIGHT THIN STACK */}
        {Array.from({ length: mobileRightCount }, (_, idx) => {
          const step = idx + 1;
          const targetIdx = safeIndex + step;
          const photo = items[targetIdx];
          if (!photo) return null;
          return (
            <button
              key={`m-right-${targetIdx}`}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onIndexChange(targetIdx);
              }}
              aria-label={`Ke foto ${targetIdx + 1}`}
              style={{
                left: `calc(100% + ${(step - 1) * mobileStackStep}px)`,
                width: mobileStackWidth,
                transformOrigin: 'left center',
                transform: `translate3d(0px, 0px, ${-step * 6}px) rotateY(${-(68 + step * 1.4)}deg)`,
                zIndex: 10 - step,
              }}
              className="absolute top-[2%] bottom-[2%] rounded-r-[5px] overflow-hidden bg-slate-900 cursor-pointer"
            >
              <MemoStackThumb src={getThumbSrc(photo)} />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 to-white/15 border-r border-white/22" />
            </button>
          );
        })}

        {/* PERSISTENT VIRTUALIZED MOBILE SHEETS */}
        {mobileSheetWindow.map((sheetIdx) => {
          const photo = items[sheetIdx];
          if (!photo) return null;

          const rest = getRestingSheetStyle(sheetIdx);
          const isCurrent = sheetIdx === safeIndex;

          return (
            <div
              key={`mobile-sheet-${sheetIdx}`}
              ref={(el) => {
                if (el) sheetRefs.current.set(sheetIdx, el);
                else sheetRefs.current.delete(sheetIdx);
              }}
              style={{
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                transform: rest.transform,
                opacity: rest.opacity,
                zIndex: rest.zIndex,
                contain: 'layout style',
                transition: shouldReduceMotion ? 'opacity 0.2s ease' : undefined,
              }}
              className="pointer-events-none absolute inset-0"
            >
              {/* FRONT FACE */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translateZ(0.5px)',
                }}
                className={`absolute inset-0 rounded-r-[14px] rounded-l-[3px] overflow-hidden bg-[var(--blank-page-bg)] ${
                  isCurrent ? 'shadow-[6px_14px_30px_rgba(0,0,0,0.42)]' : ''
                }`}
              >
                <MemoSheetImage
                  src={getOpenSrc(photo)}
                  alt={photo.title}
                  width={photo.width}
                  height={photo.height}
                  isFirst={sheetIdx === 0}
                />
                {/* Page curvature shading: narrow spine shadow on left + soft ridge sheen + right rim highlight */}
                <div className="absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-black/52 via-black/16 to-transparent" />
                <div className="absolute inset-y-0 left-0 w-[2px] bg-black/70" />
                <div className="absolute inset-y-0 left-[16px] w-4 bg-gradient-to-r from-transparent via-white/[0.07] to-transparent" />
                <div className="absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-white/18 via-white/[0.05] to-transparent border-r border-white/15" />
                <div
                  ref={(el) => {
                    if (el) shadowFrontRefs.current.set(sheetIdx, el);
                    else shadowFrontRefs.current.delete(sheetIdx);
                  }}
                  style={{ opacity: 0 }}
                  className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/50 to-black/25"
                />
              </div>

              {/* BACK FACE */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg) translateZ(0.5px)',
                }}
                className="absolute inset-0 rounded-l-[14px] rounded-r-[3px] overflow-hidden bg-[var(--blank-page-bg)]"
              >
                <div className="absolute inset-0 bg-gradient-to-l from-black/45 via-transparent to-white/10" />
                <div
                  ref={(el) => {
                    if (el) shadowBackRefs.current.set(sheetIdx, el);
                    else shadowBackRefs.current.delete(sheetIdx);
                  }}
                  style={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/28"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
