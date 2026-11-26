'use client';

import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import Image from 'next/image';
import {
  animate,
  useReducedMotion,
  type AnimationPlaybackControls,
} from 'framer-motion';
import { getMediumUrl, getThumbnailUrl } from '@/lib/imageUtils';
import { preloadAndDecodeImage, preloadAndDecodeBatch, waitForDecoded } from '@/lib/imagePreload';
import type { GalleryPhoto } from './HeroSlideshow';

export interface FlipCommand {
  direction: 'next' | 'prev';
  seq: number;
  isManual: boolean;
}

interface BookGalleryStageProps {
  items: GalleryPhoto[];
  currentIndex: number;
  onIndexChange: (nextIndex: number, isManual: boolean) => void;
  onOpenLightbox: (photoIndex: number) => void;
  onManualInteraction: () => void;
  flipCommand: FlipCommand | null;
}

/**
 * Unified flip descriptor used identically for forward ('next') and backward ('prev') flips.
 * - sheetIdx: persistent physical sheet key being rotated.
 * - fromDeg -> toDeg: exact start and end rotateY angles.
 * - targetIndex: committed ONLY in onComplete after flip finishes.
 */
interface ActiveFlip {
  sheetIdx: number;
  direction: 'next' | 'prev';
  fromDeg: number;
  toDeg: number;
  targetIndex: number;
  isManual: boolean;
}

const FLIP_EASE = [0.42, 0, 0.22, 1] as const;

const MemoSheetImage = memo(function MemoSheetImage({
  src,
  alt,
  isFirst,
}: {
  src: string;
  alt: string;
  isFirst: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={600}
      height={800}
      unoptimized
      preload={isFirst}
      fetchPriority={isFirst ? 'high' : undefined}
      loading="eager"
      decoding="async"
      data-sheet-img="true"
      className="w-full h-full object-cover"
    />
  );
});

const MemoStackThumb = memo(function MemoStackThumb({ src }: { src: string }) {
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

export function BookGalleryStage({
  items,
  currentIndex,
  onIndexChange,
  onOpenLightbox,
  onManualInteraction,
  flipCommand,
}: BookGalleryStageProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isDesktopSpread, setIsDesktopSpread] = useState(false);
  const [poolReady, setPoolReady] = useState(false);

  // Direct DOM refs for zero-overhead 60fps compositor-only updates (0 <motion.div> reconcile cost)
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
  } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktopSpread(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const totalItems = items.length;
  const totalSpreads = Math.max(1, Math.ceil(totalItems / 2));
  const safeIndex = totalItems > 0 ? ((currentIndex % totalItems) + totalItems) % totalItems : 0;
  const currentSpread = Math.floor(safeIndex / 2);

  const getOpenSrc = useCallback(
    (photo?: GalleryPhoto) => (photo ? getMediumUrl(photo.imageUrl) : '/images/medium/foto1.webp'),
    []
  );
  const getThumbSrc = useCallback(
    (photo?: GalleryPhoto) =>
      photo ? photo.thumbUrl || getThumbnailUrl(photo.imageUrl) : '/images/thumbs/foto1.webp',
    []
  );

  // ==================== 1. PRELOAD + DECODE (4+ pages ahead & 2 pages behind) ====================
  useEffect(() => {
    if (totalItems === 0) return;

    const urlsToDecode: string[] = [];
    if (isDesktopSpread) {
      for (let delta = -2; delta <= 4; delta++) {
        const s = ((currentSpread + delta) % totalSpreads + totalSpreads) % totalSpreads;
        if (items[s * 2]) urlsToDecode.push(getOpenSrc(items[s * 2]));
        if (items[s * 2 + 1]) urlsToDecode.push(getOpenSrc(items[s * 2 + 1]));
      }
    } else {
      for (let delta = -2; delta <= 4; delta++) {
        const idx = ((safeIndex + delta) % totalItems + totalItems) % totalItems;
        if (items[idx]) urlsToDecode.push(getOpenSrc(items[idx]));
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
          ).requestIdleCallback(() => {
            if (!cancelled) fn();
          }, { timeout: 300 });
        } else {
          fn();
        }
      }, delayMs);
      return () => clearTimeout(id);
    };

    if (!poolReady) {
      // First paint: let photo 0 finish decoding uncontested for optimal LCP, then expand sheet pool
      // and decode 4+ ahead / 2 behind sequentially with frame yields so no Long Task occurs.
      const firstUrl = getOpenSrc(items[0]);
      preloadAndDecodeImage(firstUrl).then(() => {
        if (cancelled) return;
        setPoolReady(true);
        preloadAndDecodeBatch(urlsToDecode, true);
      });
      return () => {
        cancelled = true;
      };
    }

    const cancelIdle = scheduleIdle(() => {
      preloadAndDecodeBatch(urlsToDecode, true);
    }, 80);

    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [items, totalItems, totalSpreads, safeIndex, currentSpread, isDesktopSpread, poolReady, getOpenSrc]);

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

      // Dynamic moving fold shadow (peaks smoothly at midpoint p = 0.5)
      const shadowOp = Math.sin(progress * Math.PI) * 0.44;
      const frontShadow = shadowFrontRefs.current.get(flip.sheetIdx);
      const backShadow = shadowBackRefs.current.get(flip.sheetIdx);
      if (frontShadow) frontShadow.style.opacity = shadowOp.toFixed(3);
      if (backShadow) backShadow.style.opacity = shadowOp.toFixed(3);
    },
    [isDesktopSpread]
  );

  const resetSheetShadowAndWillChange = useCallback((sheetIdx: number) => {
    const sheetEl = sheetRefs.current.get(sheetIdx);
    if (sheetEl) {
      sheetEl.style.willChange = '';
    }
    const frontShadow = shadowFrontRefs.current.get(sheetIdx);
    const backShadow = shadowBackRefs.current.get(sheetIdx);
    if (frontShadow) frontShadow.style.opacity = '0';
    if (backShadow) backShadow.style.opacity = '0';
  }, []);

  // ==================== UNIFIED FLIP DESCRIPTOR (IDENTICAL FOR FORWARD & BACKWARD) ====================
  const buildFlipDescriptor = useCallback(
    (direction: 'next' | 'prev', isManual: boolean): ActiveFlip | null => {
      if (totalItems <= 1) return null;

      if (isDesktopSpread) {
        if (direction === 'next') {
          if (currentSpread >= totalSpreads - 1) {
            return {
              sheetIdx: -1,
              direction: 'next',
              fromDeg: 0,
              toDeg: -180,
              targetIndex: 0,
              isManual,
            };
          }
          return {
            sheetIdx: currentSpread,
            direction: 'next',
            fromDeg: 0,
            toDeg: -180,
            targetIndex: Math.min(totalItems - 1, (currentSpread + 1) * 2),
            isManual,
          };
        } else {
          if (currentSpread <= 0) {
            return {
              sheetIdx: -1,
              direction: 'prev',
              fromDeg: -180,
              toDeg: 0,
              targetIndex: Math.max(0, (totalSpreads - 1) * 2),
              isManual,
            };
          }
          return {
            sheetIdx: currentSpread - 1,
            direction: 'prev',
            fromDeg: -180,
            toDeg: 0,
            targetIndex: (currentSpread - 1) * 2,
            isManual,
          };
        }
      }

      if (direction === 'next') {
        if (safeIndex >= totalItems - 1) {
          return {
            sheetIdx: -1,
            direction: 'next',
            fromDeg: 0,
            toDeg: -140,
            targetIndex: 0,
            isManual,
          };
        }
        return {
          sheetIdx: safeIndex,
          direction: 'next',
          fromDeg: 0,
          toDeg: -140,
          targetIndex: safeIndex + 1,
          isManual,
        };
      } else {
        if (safeIndex <= 0) {
          return {
            sheetIdx: -1,
            direction: 'prev',
            fromDeg: -140,
            toDeg: 0,
            targetIndex: totalItems - 1,
            isManual,
          };
        }
        return {
          sheetIdx: safeIndex - 1,
          direction: 'prev',
          fromDeg: -140,
          toDeg: 0,
          targetIndex: safeIndex - 1,
          isManual,
        };
      }
    },
    [isDesktopSpread, currentSpread, totalSpreads, safeIndex, totalItems]
  );

  const getTargetDecodeUrls = useCallback(
    (flip: ActiveFlip): string[] => {
      const urls: string[] = [];
      if (isDesktopSpread) {
        const targetSpread = Math.floor(flip.targetIndex / 2);
        const p1 = items[targetSpread * 2];
        const p2 = items[targetSpread * 2 + 1];
        const p3 = items[flip.sheetIdx >= 0 ? flip.sheetIdx * 2 + 1 : 0];
        if (p1) urls.push(getOpenSrc(p1));
        if (p2) urls.push(getOpenSrc(p2));
        if (p3) urls.push(getOpenSrc(p3));
      } else {
        const targetPhoto = items[flip.targetIndex];
        const nextAfter = items[(flip.targetIndex + 1) % totalItems];
        if (targetPhoto) urls.push(getOpenSrc(targetPhoto));
        if (nextAfter) urls.push(getOpenSrc(nextAfter));
      }
      return urls;
    },
    [isDesktopSpread, items, totalItems, getOpenSrc]
  );

  // ==================== UNIFIED FLIP ANIMATION ENGINE (SAME PATH FOR FORWARD & BACKWARD) ====================
  const animateFlip = useCallback(
    (flip: ActiveFlip, startProgress: number, complete: boolean, durationOverride?: number) => {
      activeAnimRef.current?.stop();

      if (shouldReduceMotion || flip.sheetIdx < 0 || !sheetRefs.current.has(flip.sheetIdx)) {
        activeFlipRef.current = null;
        flipProgressRef.current = 0;
        if (complete) {
          onIndexChange(flip.targetIndex, flip.isManual);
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
          resetSheetShadowAndWillChange(flip.sheetIdx);
          // 3. STATE: update active page index ONLY AFTER flip animation completes!
          if (complete) {
            onIndexChange(flip.targetIndex, flip.isManual);
          } else {
            // Re-sync resting style cleanly if drag was cancelled
            const sheetEl = sheetRefs.current.get(flip.sheetIdx);
            if (sheetEl) {
              sheetEl.style.zIndex = flip.direction === 'next' ? '30' : '12';
            }
          }
        },
      });
      activeAnimRef.current = controls;
    },
    [shouldReduceMotion, applyFlipVisual, resetSheetShadowAndWillChange, onIndexChange]
  );

  // ==================== 2. TOMBOL NEXT / PREV: WAIT FOR DECODE (MAX 300ms) BEFORE FLIP ====================
  useEffect(() => {
    if (!flipCommand || flipCommand.seq === lastCommandSeqRef.current) return;
    lastCommandSeqRef.current = flipCommand.seq;
    if (totalItems <= 1 || isPreparingFlipRef.current) return;

    if (activeAnimRef.current) {
      activeAnimRef.current.complete();
    }

    const flip = buildFlipDescriptor(flipCommand.direction, flipCommand.isManual);
    if (!flip) return;

    let cancelled = false;
    isPreparingFlipRef.current = true;
    setPoolReady(true);

    const targetUrls = getTargetDecodeUrls(flip);
    waitForDecoded(targetUrls, 300).then(() => {
      isPreparingFlipRef.current = false;
      if (cancelled) return;
      animateFlip(flip, 0, true, 0.68);
    });

    return () => {
      cancelled = true;
      isPreparingFlipRef.current = false;
    };
  }, [flipCommand, totalItems, buildFlipDescriptor, getTargetDecodeUrls, animateFlip]);

  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
    };
  }, []);

  // ==================== INTERACTIVE DRAG GESTURE (IDENTICAL FOR FORWARD & BACKWARD) ====================
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || totalItems <= 1) return;
    if (activeAnimRef.current) {
      activeAnimRef.current.complete();
    }
    setPoolReady(true);

    const rect = stageRef.current?.getBoundingClientRect();
    const relX = rect ? e.clientX - rect.left : 0;
    const tappedSide: 'left' | 'right' = rect && relX < rect.width / 2 ? 'left' : 'right';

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
      onManualInteraction();
    }

    if (drag.lockedAxis !== 'x') return;

    const dir: 'next' | 'prev' = dx < 0 ? 'next' : 'prev';
    if (drag.direction !== dir || !drag.flip) {
      if (drag.flip && drag.flip.sheetIdx >= 0) {
        applyFlipVisual(drag.flip, 0);
        resetSheetShadowAndWillChange(drag.flip.sheetIdx);
      }
      drag.direction = dir;
      const flip = buildFlipDescriptor(dir, true);
      drag.flip = flip;
      if (flip && flip.sheetIdx >= 0 && !shouldReduceMotion) {
        preloadAndDecodeBatch(getTargetDecodeUrls(flip));
        activeFlipRef.current = flip;
      }
    }

    if (drag.flip && drag.flip.sheetIdx >= 0 && !shouldReduceMotion) {
      const rectWidth = stageRef.current?.getBoundingClientRect().width || 320;
      const dragSpan = isDesktopSpread ? Math.max(220, rectWidth * 0.55) : Math.max(180, rectWidth * 0.85);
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
      onManualInteraction();
      if (isDesktopSpread) {
        const leftIdx = currentSpread * 2;
        const rightIdx = Math.min(totalItems - 1, currentSpread * 2 + 1);
        onOpenLightbox(drag.tappedSide === 'left' ? leftIdx : rightIdx);
      } else {
        onOpenLightbox(safeIndex);
      }
      return;
    }

    if (drag.lockedAxis === 'x' && drag.flip) {
      const currentP = flipProgressRef.current;
      const elapsed = Math.max(16, performance.now() - drag.startTime);
      const velocity = Math.abs(e.clientX - drag.startX) / elapsed;
      const shouldComplete = currentP >= 0.5 || (velocity > 0.35 && currentP > 0.12);
      animateFlip(drag.flip, currentP, shouldComplete);
    }
  };

  // Persistent virtualized sheet pools (stable keys, never unmount/remount active sheet!)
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
    if (!poolReady && safeIndex === 0) return [0];
    const start = Math.max(0, safeIndex - 2);
    const end = Math.min(totalItems - 1, safeIndex + 3);
    const arr: number[] = [];
    for (let k = start; k <= end; k++) arr.push(k);
    return arr;
  }, [isDesktopSpread, totalItems, safeIndex, poolReady]);

  if (totalItems === 0) return null;

  // ==================== DESKTOP / TABLET 2-PAGE PERSISTENT SHEET SPREAD ====================
  if (isDesktopSpread) {
    const insideLeftCoverPhoto = items[0];
    const insideRightBackPhoto = items[(totalSpreads - 1) * 2 + 1];

    const leftStackCount = Math.min(8, currentSpread);
    const leftStackSpreads = Array.from({ length: leftStackCount }, (_, idx) => {
      const step = idx + 1;
      const spreadIdx = currentSpread - step;
      return { step, spreadIdx, photo: items[spreadIdx * 2] };
    });

    const rightRemaining = Math.max(0, totalSpreads - 1 - currentSpread);
    const rightStackCount = Math.min(8, rightRemaining);
    const rightStackSpreads = Array.from({ length: rightStackCount }, (_, idx) => {
      const step = idx + 1;
      const spreadIdx = currentSpread + step;
      return {
        step,
        spreadIdx,
        photo: items[Math.min(totalItems - 1, spreadIdx * 2 + 1)],
      };
    });

    return (
      <div
        className="relative w-full max-w-6xl mx-auto flex items-center justify-center py-2 px-16 md:px-24 select-none"
        style={{ perspective: '2200px' }}
      >
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="relative w-full max-w-[740px] aspect-[16/10] touch-pan-y cursor-grab active:cursor-grabbing"
          style={{ transformStyle: 'preserve-3d' }}
          aria-label={`Spread buku halaman ${currentSpread + 1} dari ${totalSpreads}`}
        >
          {/* Ambient ground shadow */}
          <div
            className="pointer-events-none absolute -inset-x-4 -bottom-6 h-12"
            style={{
              background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0) 70%)',
            }}
          />

          {/* LEFT FANNED STACK (Max 8 thin angled page edges) */}
          {leftStackSpreads.map(({ step, spreadIdx, photo }) => {
            if (!photo) return null;
            return (
              <button
                key={`left-stack-${spreadIdx}`}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onManualInteraction();
                  onIndexChange(spreadIdx * 2, true);
                }}
                aria-label={`Buka halaman ${spreadIdx * 2 + 1}: ${photo.title}`}
                style={{
                  right: `calc(100% + ${(step - 1) * 13}px)`,
                  width: '44px',
                  transformOrigin: 'right center',
                  transform: `translate3d(0px, 0px, ${-step * 12}px) rotateY(${66 + step * 1.1}deg)`,
                  zIndex: 12 - step,
                }}
                className="absolute top-[1.5%] bottom-[1.5%] rounded-l-[8px] overflow-hidden bg-slate-900 cursor-pointer shadow-[-4px_6px_14px_rgba(0,0,0,0.45)] focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <MemoStackThumb src={getThumbSrc(photo)} />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/55 via-black/15 to-white/15 border-l border-white/25" />
              </button>
            );
          })}

          {/* RIGHT FANNED STACK (Max 8 thin angled page edges) */}
          {rightStackSpreads.map(({ step, spreadIdx, photo }) => {
            if (!photo) return null;
            return (
              <button
                key={`right-stack-${spreadIdx}`}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onManualInteraction();
                  onIndexChange(spreadIdx * 2, true);
                }}
                aria-label={`Buka halaman ${spreadIdx * 2 + 1}: ${photo.title}`}
                style={{
                  left: `calc(100% + ${(step - 1) * 13}px)`,
                  width: '44px',
                  transformOrigin: 'left center',
                  transform: `translate3d(0px, 0px, ${-step * 12}px) rotateY(${-(66 + step * 1.1)}deg)`,
                  zIndex: 12 - step,
                }}
                className="absolute top-[1.5%] bottom-[1.5%] rounded-r-[8px] overflow-hidden bg-slate-900 cursor-pointer shadow-[4px_6px_14px_rgba(0,0,0,0.45)] focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <MemoStackThumb src={getThumbSrc(photo)} />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-white/15 border-r border-white/25" />
              </button>
            );
          })}

          {/* STATIC INSIDE-LEFT COVER BASE (Photo 0) */}
          <div
            style={{ zIndex: 14, transform: 'translateZ(0px)' }}
            className="absolute left-0 top-0 w-1/2 h-full rounded-l-[14px] rounded-r-[2px] overflow-hidden bg-slate-950 shadow-[-6px_16px_32px_rgba(0,0,0,0.5)]"
          >
            {insideLeftCoverPhoto && (
              <MemoSheetImage
                src={getOpenSrc(insideLeftCoverPhoto)}
                alt={insideLeftCoverPhoto.title}
                isFirst={true}
              />
            )}
            <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-black/60 via-black/20 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-white/12 to-transparent" />
          </div>

          {/* STATIC INSIDE-RIGHT BACK COVER BASE (Last Photo) */}
          <div
            style={{ zIndex: 14, transform: 'translateZ(0px)' }}
            className="absolute left-1/2 top-0 w-1/2 h-full rounded-r-[14px] rounded-l-[2px] overflow-hidden bg-slate-950 shadow-[6px_16px_32px_rgba(0,0,0,0.5)]"
          >
            {insideRightBackPhoto ? (
              <MemoSheetImage
                src={getOpenSrc(insideRightBackPhoto)}
                alt={insideRightBackPhoto.title}
                isFirst={false}
              />
            ) : (
              <div className="w-full h-full bg-[#0f1629] flex items-center justify-center text-xs text-slate-400">
                Akhir Jurnal Foto
              </div>
            )}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-2 bg-gradient-to-l from-white/12 to-transparent" />
          </div>

          {/* PERSISTENT VIRTUALIZED 2-SIDED PHYSICAL SHEETS (Pure DOM divs + GPU refs, ZERO key/src changes!) */}
          {desktopSheetWindow.map((sheetIdx) => {
            const frontPhoto = items[sheetIdx * 2 + 1];
            const backPhoto = items[(sheetIdx + 1) * 2];
            const isTurnedLeft = sheetIdx < currentSpread;

            let zIndex: number;
            let staticZPx: number;
            if (isTurnedLeft) {
              const distFromTop = currentSpread - 1 - sheetIdx;
              zIndex = 28 - distFromTop * 2;
              staticZPx = Math.max(0.5, 3 - distFromTop * 0.5);
            } else {
              const distFromTop = sheetIdx - currentSpread;
              zIndex = 28 - distFromTop * 2;
              staticZPx = Math.max(0.5, 3 - distFromTop * 0.5);
            }

            const staticTransform = isTurnedLeft
              ? `translateZ(${staticZPx}px) rotateY(-180deg)`
              : `translateZ(${staticZPx}px) rotateY(0deg)`;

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
                  transform: staticTransform,
                  zIndex,
                  contain: 'layout style',
                }}
                className="pointer-events-none absolute left-1/2 top-0 w-1/2 h-full"
              >
                {/* FRONT FACE (Photo 2k+1) */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'translateZ(0.5px)',
                  }}
                  className="absolute inset-0 rounded-r-[14px] rounded-l-[2px] overflow-hidden bg-slate-950"
                >
                  {frontPhoto && (
                    <MemoSheetImage
                      src={getOpenSrc(frontPhoto)}
                      alt={frontPhoto.title}
                      isFirst={sheetIdx === 0}
                    />
                  )}
                  <div className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
                  <div className="absolute inset-y-0 right-0 w-2 bg-gradient-to-l from-white/12 to-transparent" />
                  <div
                    ref={(el) => {
                      if (el) shadowFrontRefs.current.set(sheetIdx, el);
                      else shadowFrontRefs.current.delete(sheetIdx);
                    }}
                    style={{ opacity: 0 }}
                    className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/55 to-black/20"
                  />
                </div>

                {/* BACK FACE (Photo 2(k+1)) */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg) translateZ(0.5px)',
                  }}
                  className="absolute inset-0 rounded-l-[14px] rounded-r-[2px] overflow-hidden bg-slate-950"
                >
                  {backPhoto && (
                    <MemoSheetImage
                      src={getOpenSrc(backPhoto)}
                      alt={backPhoto.title}
                      isFirst={false}
                    />
                  )}
                  <div className="absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-black/60 via-black/20 to-transparent" />
                  <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-white/12 to-transparent" />
                  <div
                    ref={(el) => {
                      if (el) shadowBackRefs.current.set(sheetIdx, el);
                      else shadowBackRefs.current.delete(sheetIdx);
                    }}
                    style={{ opacity: 0 }}
                    className="absolute inset-0 bg-gradient-to-l from-black/15 via-black/55 to-black/20"
                  />
                </div>
              </div>
            );
          })}

          {/* CENTER SPINE CREASE LINE */}
          <div
            style={{ zIndex: 35 }}
            className="pointer-events-none absolute left-1/2 top-0 bottom-0 w-[2px] -translate-x-1/2 bg-black/75"
          />
        </div>
      </div>
    );
  }

  // ==================== MOBILE PORTRAIT PERSISTENT SHEETS (Spine on Left) ====================
  const mobileLeftCount = Math.min(4, safeIndex);
  const mobileRightCount = Math.min(4, Math.max(0, totalItems - 1 - safeIndex));

  return (
    <div
      className="relative w-full flex items-center justify-center py-1 px-8 select-none overflow-hidden"
      style={{ perspective: '1900px' }}
    >
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="relative w-[76vw] max-w-[310px] aspect-[3/4] touch-pan-y cursor-grab active:cursor-grabbing"
        style={{ transformStyle: 'preserve-3d' }}
        aria-label={`Halaman jurnal ${safeIndex + 1} dari ${totalItems}`}
      >
        {/* Ambient shadow */}
        <div
          className="pointer-events-none absolute -inset-x-3 -bottom-5 h-9"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 70%)',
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
                onManualInteraction();
                onIndexChange(targetIdx, true);
              }}
              aria-label={`Ke foto ${targetIdx + 1}`}
              style={{
                right: `calc(100% + ${(step - 1) * 7}px)`,
                width: '26px',
                transformOrigin: 'right center',
                transform: `translate3d(0px, 0px, ${-step * 8}px) rotateY(${68 + step * 1.2}deg)`,
                zIndex: 10 - step,
              }}
              className="absolute top-[2%] bottom-[2%] rounded-l-[6px] overflow-hidden bg-slate-900 cursor-pointer"
            >
              <MemoStackThumb src={getThumbSrc(photo)} />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/55 to-white/15 border-l border-white/20" />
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
                onManualInteraction();
                onIndexChange(targetIdx, true);
              }}
              aria-label={`Ke foto ${targetIdx + 1}`}
              style={{
                left: `calc(100% + ${(step - 1) * 7}px)`,
                width: '26px',
                transformOrigin: 'left center',
                transform: `translate3d(0px, 0px, ${-step * 8}px) rotateY(${-(68 + step * 1.2)}deg)`,
                zIndex: 10 - step,
              }}
              className="absolute top-[2%] bottom-[2%] rounded-r-[6px] overflow-hidden bg-slate-900 cursor-pointer"
            >
              <MemoStackThumb src={getThumbSrc(photo)} />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 to-white/15 border-r border-white/20" />
            </button>
          );
        })}

        {/* PERSISTENT VIRTUALIZED MOBILE SHEETS (Pure DOM divs + GPU refs, ZERO Long Tasks!) */}
        {mobileSheetWindow.map((sheetIdx) => {
          const photo = items[sheetIdx];
          if (!photo) return null;

          const isTurnedLeft = sheetIdx < safeIndex;
          const isCurrent = sheetIdx === safeIndex;

          let zIndex: number;
          let staticZPx: number;
          if (isTurnedLeft) {
            const dist = safeIndex - 1 - sheetIdx;
            zIndex = 12 - dist;
            staticZPx = 0.5;
          } else {
            const dist = sheetIdx - safeIndex;
            zIndex = 30 - dist * 2;
            staticZPx = Math.max(0.5, 4 - dist * 0.6);
          }

          const staticTransform = isTurnedLeft
            ? `translateZ(${staticZPx}px) rotateY(-140deg)`
            : `translateZ(${staticZPx}px) rotateY(0deg)`;

          const staticOpacity = isTurnedLeft ? 0 : 1;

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
                transform: staticTransform,
                opacity: staticOpacity,
                zIndex,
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
                className={`absolute inset-0 rounded-r-[14px] rounded-l-[3px] overflow-hidden bg-slate-950 ${
                  isCurrent ? 'shadow-[6px_14px_30px_rgba(0,0,0,0.55)]' : ''
                }`}
              >
                <MemoSheetImage
                  src={getOpenSrc(photo)}
                  alt={photo.title}
                  isFirst={sheetIdx === 0}
                />
                <div className="absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
                <div className="absolute inset-y-0 left-0 w-[2px] bg-black/80" />
                <div
                  ref={(el) => {
                    if (el) shadowFrontRefs.current.set(sheetIdx, el);
                    else shadowFrontRefs.current.delete(sheetIdx);
                  }}
                  style={{ opacity: 0 }}
                  className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/55 to-black/25"
                />
              </div>

              {/* BACK FACE */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg) translateZ(0.5px)',
                }}
                className="absolute inset-0 rounded-l-[14px] rounded-r-[3px] overflow-hidden bg-[#12192c]"
              >
                <div className="absolute inset-0 bg-gradient-to-l from-black/55 via-transparent to-white/10" />
                <div
                  ref={(el) => {
                    if (el) shadowBackRefs.current.set(sheetIdx, el);
                    else shadowBackRefs.current.delete(sheetIdx);
                  }}
                  style={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/30"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
