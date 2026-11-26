'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import {
  motion,
  useMotionValue,
  useTransform,
  animate,
  useReducedMotion,
  type AnimationPlaybackControls,
} from 'framer-motion';
import { getMediumUrl, getThumbnailUrl } from '@/lib/imageUtils';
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

interface FlipState {
  direction: 'next' | 'prev';
  fromSpread: number;
  toSpread: number;
  fromIndex: number;
  toIndex: number;
  isManual: boolean;
}

const FLIP_EASE = [0.42, 0, 0.22, 1] as const;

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
  const [flipState, setFlipState] = useState<FlipState | null>(null);

  // MotionValue drives 3D rotateY & dynamic paper shadows directly on GPU with 0 React re-renders per frame
  const flipProgress = useMotionValue(0);
  const flipDirRef = useRef<'next' | 'prev'>('next');
  const activeAnimRef = useRef<AnimationPlaybackControls | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lastCommandSeqRef = useRef<number>(0);

  // Drag gesture state stored in ref to avoid re-renders during drag
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    lockedAxis: 'none' | 'x' | 'y';
    direction: 'next' | 'prev' | null;
    tappedSide: 'left' | 'right';
    flipPayload: FlipState | null;
  } | null>(null);

  // Detect desktop/tablet landscape (>= 768px) for 2-page spread vs mobile portrait 1-page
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

  // Compute target index/spread for next or prev navigation
  const computeTarget = useCallback(
    (direction: 'next' | 'prev', isManual: boolean): FlipState => {
      if (isDesktopSpread) {
        const toSpread =
          direction === 'next'
            ? (currentSpread + 1) % totalSpreads
            : (currentSpread - 1 + totalSpreads) % totalSpreads;
        return {
          direction,
          fromSpread: currentSpread,
          toSpread,
          fromIndex: safeIndex,
          toIndex: Math.min(totalItems - 1, toSpread * 2),
          isManual,
        };
      }

      const toIndex =
        direction === 'next'
          ? (safeIndex + 1) % totalItems
          : (safeIndex - 1 + totalItems) % totalItems;
      return {
        direction,
        fromSpread: currentSpread,
        toSpread: Math.floor(toIndex / 2),
        fromIndex: safeIndex,
        toIndex,
        isManual,
      };
    },
    [isDesktopSpread, currentSpread, totalSpreads, safeIndex, totalItems]
  );

  // Run animated flip to completion (1) or cancel back (0)
  const runFlipAnimation = useCallback(
    (payload: FlipState, startProgress: number, complete: boolean, durationOverride?: number) => {
      activeAnimRef.current?.stop();

      if (shouldReduceMotion) {
        setFlipState(null);
        flipProgress.set(0);
        if (complete) {
          onIndexChange(payload.toIndex, payload.isManual);
        }
        return;
      }

      flipDirRef.current = payload.direction;
      flipProgress.set(startProgress);
      setFlipState(payload);

      const target = complete ? 1 : 0;
      const dist = Math.abs(target - startProgress);
      const duration = durationOverride ?? Math.max(0.24, dist * 0.7);

      const controls = animate(flipProgress, target, {
        duration,
        ease: FLIP_EASE,
        onComplete: () => {
          activeAnimRef.current = null;
          if (complete) {
            onIndexChange(payload.toIndex, payload.isManual);
          }
          setFlipState(null);
          flipProgress.set(0);
        },
      });
      activeAnimRef.current = controls;
    },
    [shouldReduceMotion, flipProgress, onIndexChange]
  );

  // Respond to external prev/next/keyboard/slideshow flip commands
  useEffect(() => {
    if (!flipCommand || flipCommand.seq === lastCommandSeqRef.current) return;
    lastCommandSeqRef.current = flipCommand.seq;
    if (totalItems <= 1) return;

    // If a previous animation is still running, finish it cleanly before starting a new flip
    if (activeAnimRef.current) {
      activeAnimRef.current.stop();
      activeAnimRef.current = null;
    }

    const payload = computeTarget(flipCommand.direction, flipCommand.isManual);
    runFlipAnimation(payload, 0, true, 0.68);
  }, [flipCommand, totalItems, computeTarget, runFlipAnimation]);

  // Cleanup animation on unmount
  useEffect(() => {
    return () => {
      activeAnimRef.current?.stop();
    };
  }, []);

  // Derived GPU-only MotionValues (transform & opacity ONLY, reading flipDirRef for 0 stale closures)
  const desktopFlipTransform = useTransform(flipProgress, (p) => {
    const dir = flipDirRef.current;
    const angle = dir === 'next' ? -180 * p : -180 + 180 * p;
    return `rotateY(${angle.toFixed(2)}deg) translateZ(2px)`;
  });

  const mobileFlipTransform = useTransform(flipProgress, (p) => {
    const dir = flipDirRef.current;
    const angle = dir === 'next' ? -138 * p : -138 + 138 * p;
    return `rotateY(${angle.toFixed(2)}deg) translateZ(2px)`;
  });

  const mobileFlipOpacity = useTransform(flipProgress, (p) => {
    const dir = flipDirRef.current;
    if (dir === 'next') {
      return p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
    }
    return p < 0.22 ? Math.min(1, p / 0.22) : 1;
  });

  // Moving shadow across turning paper sheet (peaks at midpoint p = 0.5)
  const turningShadowOpacity = useTransform(flipProgress, [0, 0.25, 0.5, 0.75, 1], [0, 0.26, 0.44, 0.26, 0]);
  // Cast shadow onto stationary right page underneath
  const underRightShadowOpacity = useTransform(flipProgress, (p) => {
    return flipDirRef.current === 'next' ? Math.max(0, (0.55 - p) * 0.85) : Math.max(0, (p - 0.45) * 0.85);
  });
  // Cast shadow onto stationary left page underneath
  const underLeftShadowOpacity = useTransform(flipProgress, (p) => {
    return flipDirRef.current === 'next' ? Math.max(0, (p - 0.45) * 0.85) : Math.max(0, (0.55 - p) * 0.85);
  });

  // Pointer drag handlers for interactive page-turn following finger/mouse
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || totalItems <= 1) return;
    if (activeAnimRef.current) {
      activeAnimRef.current.stop();
      activeAnimRef.current = null;
      setFlipState(null);
      flipProgress.set(0);
    }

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
      flipPayload: null,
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

    // Initialize or switch direction if user reverses across 0
    if (drag.direction !== dir || !drag.flipPayload) {
      drag.direction = dir;
      const payload = computeTarget(dir, true);
      drag.flipPayload = payload;
      if (!shouldReduceMotion) {
        flipDirRef.current = dir;
        flipProgress.set(0);
        setFlipState(payload);
      }
    }

    const rectWidth = stageRef.current?.getBoundingClientRect().width || 320;
    const dragSpan = isDesktopSpread ? Math.max(220, rectWidth * 0.55) : Math.max(180, rectWidth * 0.85);
    const progress = Math.min(1, Math.max(0, Math.abs(dx) / dragSpan));
    flipProgress.set(progress);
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

    // Tap (no drag) -> open Lightbox for clicked page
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

    if (drag.lockedAxis === 'x' && drag.flipPayload) {
      const currentP = flipProgress.get();
      const elapsed = Math.max(16, performance.now() - drag.startTime);
      const velocity = Math.abs(e.clientX - drag.startX) / elapsed; // px/ms
      const shouldComplete = currentP >= 0.5 || (velocity > 0.35 && currentP > 0.12);
      runFlipAnimation(drag.flipPayload, currentP, shouldComplete);
    }
  };

  if (totalItems === 0) return null;

  // Helper to get medium photo src safely
  const getOpenSrc = (photo?: GalleryPhoto) =>
    photo ? getMediumUrl(photo.imageUrl) : '/images/medium/foto1.webp';

  const getThumbSrc = (photo?: GalleryPhoto) =>
    photo ? photo.thumbUrl || getThumbnailUrl(photo.imageUrl) : '/images/thumbs/foto1.webp';

  // ==================== DESKTOP / TABLET 2-PAGE SPREAD ====================
  if (isDesktopSpread) {
    const activeSpread = flipState ? flipState.fromSpread : currentSpread;
    const isFlipNext = flipState?.direction === 'next';
    const isFlipPrev = flipState?.direction === 'prev';

    // Stationary Base Left & Right Photos underneath any flipping sheet
    const baseLeftSpread = isFlipPrev ? flipState!.toSpread : activeSpread;
    const baseRightSpread = isFlipNext ? flipState!.toSpread : activeSpread;

    const baseLeftPhoto = items[baseLeftSpread * 2];
    const baseRightPhoto = items[baseRightSpread * 2 + 1];

    // Turning Sheet Front (0deg, right side) & Back (180deg, left side)
    const sheetFrontPhoto = flipState
      ? isFlipNext
        ? items[flipState.fromSpread * 2 + 1]
        : items[flipState.toSpread * 2 + 1]
      : undefined;
    const sheetBackPhoto = flipState
      ? isFlipNext
        ? items[flipState.toSpread * 2]
        : items[flipState.fromSpread * 2]
      : undefined;

    // Virtualized side stacks: max 8 sheets on left (already turned), max 8 sheets on right (upcoming)
    const leftStackCount = Math.min(8, isFlipPrev ? Math.max(0, activeSpread - 1) : activeSpread);
    const leftStackSpreads = Array.from({ length: leftStackCount }, (_, idx) => {
      const step = idx + 1;
      const spreadIdx = (isFlipPrev ? activeSpread - 1 : activeSpread) - step;
      return {
        step,
        spreadIdx,
        photo: items[spreadIdx * 2],
      };
    });

    const rightStartSpread = isFlipNext ? activeSpread + 1 : activeSpread;
    const rightRemaining = Math.max(0, totalSpreads - 1 - rightStartSpread);
    const rightStackCount = Math.min(8, rightRemaining);
    const rightStackSpreads = Array.from({ length: rightStackCount }, (_, idx) => {
      const step = idx + 1;
      const spreadIdx = rightStartSpread + step;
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
        {/* Main Book Spread Container (Wide Landscape Journal Ratio, NO glass effect on book) */}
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
          {/* Soft ambient shadow under the physical book (pure gradient, zero blur pass) */}
          <div
            className="pointer-events-none absolute -inset-x-4 -bottom-6 h-12"
            style={{
              background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0) 70%)',
            }}
          />

          {/* LEFT FANNED STACK (Already turned thin page edges, max 8 sheets, sharply rotated 66-75deg) */}
          {leftStackSpreads.map(({ step, spreadIdx, photo }) => {
            if (!photo) return null;
            const offsetPx = (step - 1) * 13;
            const rotY = 66 + step * 1.1;
            const zDepth = -step * 12;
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
                  right: `calc(100% + ${offsetPx}px)`,
                  width: '44px',
                  transformOrigin: 'right center',
                  transform: `translate3d(0px, 0px, ${zDepth}px) rotateY(${rotY}deg)`,
                  zIndex: 18 - step,
                }}
                className="absolute top-[1.5%] bottom-[1.5%] rounded-l-[8px] overflow-hidden bg-slate-900 cursor-pointer shadow-[-4px_6px_14px_rgba(0,0,0,0.45)] focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <Image
                  src={getThumbSrc(photo)}
                  alt=""
                  width={300}
                  height={400}
                  unoptimized
                  loading="lazy"
                  className="w-full h-full object-cover opacity-85"
                />
                {/* Inner stack depth shadow + thin crisp paper edge */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/55 via-black/15 to-white/15 border-l border-white/25" />
              </button>
            );
          })}

          {/* RIGHT FANNED STACK (Upcoming thin page edges, max 8 sheets, sharply rotated -66 to -75deg) */}
          {rightStackSpreads.map(({ step, spreadIdx, photo }) => {
            if (!photo) return null;
            const offsetPx = (step - 1) * 13;
            const rotY = -(66 + step * 1.1);
            const zDepth = -step * 12;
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
                  left: `calc(100% + ${offsetPx}px)`,
                  width: '44px',
                  transformOrigin: 'left center',
                  transform: `translate3d(0px, 0px, ${zDepth}px) rotateY(${rotY}deg)`,
                  zIndex: 18 - step,
                }}
                className="absolute top-[1.5%] bottom-[1.5%] rounded-r-[8px] overflow-hidden bg-slate-900 cursor-pointer shadow-[4px_6px_14px_rgba(0,0,0,0.45)] focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <Image
                  src={getThumbSrc(photo)}
                  alt=""
                  width={300}
                  height={400}
                  unoptimized
                  loading="lazy"
                  className="w-full h-full object-cover opacity-85"
                />
                {/* Inner stack depth shadow + thin crisp paper edge */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-white/15 border-r border-white/25" />
              </button>
            );
          })}

          {/* BASE STATIONARY LEFT PAGE */}
          <motion.div
            key={shouldReduceMotion ? `rm-left-${baseLeftSpread}` : 'base-left'}
            initial={shouldReduceMotion ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={shouldReduceMotion ? { duration: 0.2 } : { duration: 0 }}
            className="absolute left-0 top-0 w-1/2 h-full rounded-l-[14px] rounded-r-[2px] overflow-hidden bg-slate-950 shadow-[-6px_16px_32px_rgba(0,0,0,0.5)]"
          >
            {baseLeftPhoto && (
              <Image
                src={getOpenSrc(baseLeftPhoto)}
                alt={baseLeftPhoto.title}
                width={600}
                height={800}
                unoptimized
                preload={baseLeftSpread === 0}
                loading={baseLeftSpread === 0 ? undefined : 'lazy'}
                className="w-full h-full object-cover pointer-events-none"
              />
            )}
            {/* Spine inner curve shadow on right edge of left page */}
            <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-black/60 via-black/20 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-white/12 to-transparent" />
            {/* Cast shadow from landing/lifting sheet */}
            {flipState && (
              <motion.div
                style={{ opacity: underLeftShadowOpacity }}
                className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/75 via-black/35 to-transparent"
              />
            )}
          </motion.div>

          {/* BASE STATIONARY RIGHT PAGE */}
          <motion.div
            key={shouldReduceMotion ? `rm-right-${baseRightSpread}` : 'base-right'}
            initial={shouldReduceMotion ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={shouldReduceMotion ? { duration: 0.2 } : { duration: 0 }}
            className="absolute left-1/2 top-0 w-1/2 h-full rounded-r-[14px] rounded-l-[2px] overflow-hidden bg-slate-950 shadow-[6px_16px_32px_rgba(0,0,0,0.5)]"
          >
            {baseRightPhoto ? (
              <Image
                src={getOpenSrc(baseRightPhoto)}
                alt={baseRightPhoto.title}
                width={600}
                height={800}
                unoptimized
                preload={baseRightSpread === 0}
                loading={baseRightSpread === 0 ? undefined : 'lazy'}
                className="w-full h-full object-cover pointer-events-none"
              />
            ) : (
              <div className="w-full h-full bg-[#0f1629] flex items-center justify-center text-xs text-slate-400">
                Akhir Jurnal Foto
              </div>
            )}
            {/* Spine inner curve shadow on left edge of right page */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-2 bg-gradient-to-l from-white/12 to-transparent" />
            {/* Cast shadow from lifting/landing sheet */}
            {flipState && (
              <motion.div
                style={{ opacity: underRightShadowOpacity }}
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent"
              />
            )}
          </motion.div>

          {/* CENTER BOOK SPINE CREASE LINE */}
          <div className="pointer-events-none absolute left-1/2 top-0 bottom-0 w-[2px] -translate-x-1/2 bg-black/75 z-30" />

          {/* ACTIVE 2-SIDED FLIPPING SHEET (Only mounted during flip/drag, transform & opacity ONLY) */}
          {flipState && (
            <motion.div
              style={{
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
                transform: desktopFlipTransform,
                willChange: 'transform',
                zIndex: 40,
              }}
              className="pointer-events-none absolute left-1/2 top-0 w-1/2 h-full"
            >
              {/* FRONT FACE (Visible 0deg -> -90deg) */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translateZ(1px)',
                }}
                className="absolute inset-0 rounded-r-[14px] rounded-l-[2px] overflow-hidden bg-slate-950 shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
              >
                {sheetFrontPhoto ? (
                  <Image
                    src={getOpenSrc(sheetFrontPhoto)}
                    alt={sheetFrontPhoto.title}
                    width={600}
                    height={800}
                    unoptimized
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#0f1629]" />
                )}
                {/* Spine curve shadow */}
                <div className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-black/55 via-black/15 to-transparent" />
                {/* Moving paper-turn shadow */}
                <motion.div
                  style={{ opacity: turningShadowOpacity }}
                  className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/55 to-black/20"
                />
              </div>

              {/* BACK FACE (Pre-rotated 180deg so it lands un-mirrored on left page, visible -90deg -> -180deg) */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg) translateZ(1px)',
                }}
                className="absolute inset-0 rounded-l-[14px] rounded-r-[2px] overflow-hidden bg-slate-950 shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
              >
                {sheetBackPhoto ? (
                  <Image
                    src={getOpenSrc(sheetBackPhoto)}
                    alt={sheetBackPhoto.title}
                    width={600}
                    height={800}
                    unoptimized
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#0f1629]" />
                )}
                {/* Spine curve shadow on right edge (which sits at center spine after landing on left) */}
                <div className="absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black/55 via-black/15 to-transparent" />
                {/* Moving paper-turn shadow */}
                <motion.div
                  style={{ opacity: turningShadowOpacity }}
                  className="absolute inset-0 bg-gradient-to-l from-black/15 via-black/55 to-black/20"
                />
              </div>
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  // ==================== MOBILE PORTRAIT SINGLE UPRIGHT PAGE (Spine on Left) ====================
  const isFlipNext = flipState?.direction === 'next';
  const isFlipPrev = flipState?.direction === 'prev';

  const mobileBasePhoto = isFlipNext ? items[flipState!.toIndex] : items[safeIndex];
  const mobileSheetFrontPhoto = flipState
    ? isFlipNext
      ? items[flipState.fromIndex]
      : items[flipState.toIndex]
    : undefined;

  // Compact thin edge stacks on mobile (max 4 sheets per side for ultra-smooth 60 FPS on mobile GPU)
  const mobileLeftCount = Math.min(4, isFlipPrev ? Math.max(0, safeIndex - 1) : safeIndex);
  const mobileRightCount = Math.min(4, Math.max(0, totalItems - 1 - (isFlipNext ? safeIndex + 1 : safeIndex)));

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
        {/* Ambient shadow below book (pure gradient, zero blur pass) */}
        <div
          className="pointer-events-none absolute -inset-x-3 -bottom-5 h-9"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 70%)',
          }}
        />

        {/* LEFT THIN STACK (Turned pages peeking at left edge of screen) */}
        {Array.from({ length: mobileLeftCount }, (_, idx) => {
          const step = idx + 1;
          const targetIdx = (isFlipPrev ? safeIndex - 1 : safeIndex) - step;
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
                zIndex: 14 - step,
              }}
              className="absolute top-[2%] bottom-[2%] rounded-l-[6px] overflow-hidden bg-slate-900 cursor-pointer"
            >
              <Image
                src={getThumbSrc(photo)}
                alt=""
                width={300}
                height={400}
                unoptimized
                loading="lazy"
                className="w-full h-full object-cover opacity-80"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/55 to-white/15 border-l border-white/20" />
            </button>
          );
        })}

        {/* RIGHT THIN STACK (Upcoming pages peeking at right edge of screen) */}
        {Array.from({ length: mobileRightCount }, (_, idx) => {
          const step = idx + 1;
          const targetIdx = (isFlipNext ? safeIndex + 1 : safeIndex) + step;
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
                zIndex: 14 - step,
              }}
              className="absolute top-[2%] bottom-[2%] rounded-r-[6px] overflow-hidden bg-slate-900 cursor-pointer"
            >
              <Image
                src={getThumbSrc(photo)}
                alt=""
                width={300}
                height={400}
                unoptimized
                loading="lazy"
                className="w-full h-full object-cover opacity-80"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 to-white/15 border-r border-white/20" />
            </button>
          );
        })}

        {/* STATIONARY BASE PAGE (Single Upright Page with Left Spine) */}
        <motion.div
          key={shouldReduceMotion ? `rm-mobile-${safeIndex}` : 'base-mobile'}
          initial={shouldReduceMotion ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={shouldReduceMotion ? { duration: 0.2 } : { duration: 0 }}
          className="absolute inset-0 rounded-r-[14px] rounded-l-[3px] overflow-hidden bg-slate-950 shadow-[6px_14px_30px_rgba(0,0,0,0.55)]"
        >
          {mobileBasePhoto && (
            <Image
              src={getOpenSrc(mobileBasePhoto)}
              alt={mobileBasePhoto.title}
              width={600}
              height={800}
              unoptimized
              preload={!flipState && safeIndex === 0}
              fetchPriority={!flipState && safeIndex === 0 ? 'high' : undefined}
              loading={!flipState && safeIndex === 0 ? undefined : 'lazy'}
              className="w-full h-full object-cover pointer-events-none"
            />
          )}
          {/* Left Spine Crease Shading */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 left-0 w-[2px] bg-black/80" />
          {flipState && (
            <motion.div
              style={{ opacity: underRightShadowOpacity }}
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent"
            />
          )}
        </motion.div>

        {/* ACTIVE FLIPPING SHEET (Left Spine Pivot, Only Mounted During Flip/Drag) */}
        {flipState && mobileSheetFrontPhoto && (
          <motion.div
            style={{
              transformOrigin: 'left center',
              transformStyle: 'preserve-3d',
              transform: mobileFlipTransform,
              opacity: mobileFlipOpacity,
              willChange: 'transform, opacity',
              zIndex: 40,
            }}
            className="pointer-events-none absolute inset-0"
          >
            {/* Front Face */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'translateZ(1px)',
              }}
              className="absolute inset-0 rounded-r-[14px] rounded-l-[3px] overflow-hidden bg-slate-950 shadow-[0_12px_28px_rgba(0,0,0,0.5)]"
            >
              <Image
                src={getOpenSrc(mobileSheetFrontPhoto)}
                alt={mobileSheetFrontPhoto.title}
                width={600}
                height={800}
                unoptimized
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
              <motion.div
                style={{ opacity: turningShadowOpacity }}
                className="absolute inset-0 bg-gradient-to-r from-black/15 via-black/55 to-black/25"
              />
            </div>

            {/* Back Face (Paper reverse side visible as page clears 90deg) */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg) translateZ(1px)',
              }}
              className="absolute inset-0 rounded-l-[14px] rounded-r-[3px] overflow-hidden bg-[#12192c]"
            >
              <div className="absolute inset-0 bg-gradient-to-l from-black/55 via-transparent to-white/10" />
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
