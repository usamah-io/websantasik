'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Menu,
  Search,
  X,
  Calendar,
  FolderOpen,
  ArrowLeft,
  ChevronLeft,
} from 'lucide-react';
import { getThumbnailUrl } from '@/lib/imageUtils';
import { MenuDrawer } from '@/components/layout/MenuDrawer';
import { BookGalleryStage, type FlipCommand } from './BookGalleryStage';

export interface GalleryPhoto {
  id: string;
  title: string;
  imageUrl: string;
  mediumUrl?: string;
  thumbUrl?: string;
  kegiatan?: string;
  tanggal?: string;
  caption?: string;
}

interface HeroSlideshowProps {
  photos?: GalleryPhoto[];
  albumTitle?: string;
  albumLogo?: string;
  showBackButton?: boolean;
}

// Ubah ke true setelah file /public/logo-san.png tersedia
const USE_SAN_LOGO_IMAGE = false;
const SAN_LOGO_SRC = '/logo-san.png';

export function HeroSlideshow({
  photos = [],
  albumTitle = 'SAN Chapter Tasikmalaya',
  albumLogo,
  showBackButton = true,
}: HeroSlideshowProps) {
  const shouldReduceMotion = useReducedMotion();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'book' | 'grid'>('book');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [flipCommand, setFlipCommand] = useState<FlipCommand | null>(null);
  const cmdSeqRef = useRef(0);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);

  const allItems = useMemo(
    () =>
      photos.map((item) => ({
        ...item,
        thumbUrl: item.thumbUrl || getThumbnailUrl(item.imageUrl),
      })),
    [photos]
  );

  const items = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.kegiatan && item.kegiatan.toLowerCase().includes(q)) ||
        (item.caption && item.caption.toLowerCase().includes(q)) ||
        (item.tanggal && item.tanggal.toLowerCase().includes(q))
    );
  }, [allItems, searchQuery]);

  const safeIndex = items.length > 0 ? Math.min(currentIndex, items.length - 1) : 0;
  const currentPhoto = items[safeIndex] || allItems[0];

  const triggerFlip = useCallback(
    (direction: 'next' | 'prev') => {
      if (items.length <= 1) return;
      if (viewMode === 'book' && !lightboxOpen) {
        cmdSeqRef.current += 1;
        setFlipCommand({ direction, seq: cmdSeqRef.current });
      } else {
        setCurrentIndex((prev) =>
          direction === 'next' ? (prev + 1) % items.length : (prev - 1 + items.length) % items.length
        );
      }
    },
    [items.length, viewMode, lightboxOpen]
  );

  // Keyboard navigation: ArrowLeft, ArrowRight, Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (drawerOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        triggerFlip('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        triggerFlip('next');
      } else if (e.key === 'Escape') {
        if (lightboxOpen) setLightboxOpen(false);
        else if (searchOpen) setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, triggerFlip, lightboxOpen, searchOpen]);

  const updateIndexFromClientX = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar || items.length <= 1) return;
      const rect = bar.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
      const nextIdx = Math.round(ratio * (items.length - 1));
      setCurrentIndex(nextIdx);
    },
    [items.length]
  );

  const groupedItems = useMemo(() => {
    const groups: Record<string, Array<{ photo: GalleryPhoto; globalIndex: number }>> = {};
    items.forEach((photo, idx) => {
      const key = photo.kegiatan || albumTitle;
      if (!groups[key]) groups[key] = [];
      groups[key].push({ photo, globalIndex: idx });
    });
    return Object.entries(groups);
  }, [items, albumTitle]);

  const formatCounter = (num: number) => String(num).padStart(2, '0');
  const progressPercent = items.length > 1 ? (safeIndex / (items.length - 1)) * 100 : 100;

  const lightboxTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.25, ease: [0.22, 1, 0.36, 1] as const };

  const renderLogo = (sizeClass: string) =>
    albumLogo ? (
      <Image
        src={albumLogo}
        alt={`Logo ${albumTitle}`}
        width={40}
        height={40}
        unoptimized
        className={`${sizeClass} rounded-full object-cover border border-white/15 shrink-0`}
      />
    ) : USE_SAN_LOGO_IMAGE ? (
      <Image
        src={SAN_LOGO_SRC}
        alt="Logo SAN Chapter Tasikmalaya"
        width={40}
        height={40}
        unoptimized
        className={`${sizeClass} rounded-full object-cover border border-white/15 shrink-0`}
      />
    ) : (
      <div
        aria-label="Logo SAN"
        className={`${sizeClass} rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[11px] font-bold tracking-wider text-white shrink-0`}
      >
        SAN
      </div>
    );

  const isBookView = viewMode === 'book';

  return (
    <div
      className={`${
        isBookView ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh] overflow-x-hidden'
      } flex flex-col justify-between relative select-none`}
    >
      {/* 1. FLOATING TOP BAR — 2 tidy rows on mobile portrait, 1 centered row on desktop & landscape phone */}
      <header className="gallery-header-safe relative z-30 shrink-0 w-full max-w-5xl mx-auto">
        {/* MOBILE PORTRAIT: 2-ROW TOP BAR */}
        <div className="gallery-header-portrait">
          {/* Row 1: Back chevron (if album) + SAN Logo on left | Menu & Search (40px, 9px gap) on right */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 shrink-0">
              {showBackButton && (
                <Link
                  href="/"
                  aria-label="Kembali ke Semua Album"
                  className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-slate-100 hover:text-white shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </Link>
              )}
              {renderLogo('w-[38px] h-[38px]')}
            </div>

            <div className="flex items-center gap-[9px] shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu"
                className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-slate-100 hover:text-white cursor-pointer"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label="Cari foto"
                aria-expanded={searchOpen}
                className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                  searchOpen || searchQuery
                    ? 'glass-pill-active'
                    : 'glass-circle-btn text-slate-100 hover:text-white'
                }`}
              >
                <Search className="w-[17px] h-[17px]" />
              </button>
            </div>
          </div>

          {/* Row 2: Strictly screen-centered Title (16px, single-line ellipsis) + dynamic photo count */}
          <div className="w-full text-center mt-1.5 px-1">
            <h1 className="font-semibold text-[16px] leading-snug text-white whitespace-nowrap truncate tracking-tight">
              {albumTitle}
            </h1>
            <p className="text-[11px] leading-tight text-slate-400 font-medium mt-0.5">
              {items.length} Foto
            </p>
          </div>
        </div>

        {/* DESKTOP & LANDSCAPE PHONE: 1-ROW SYMMETRIC TOP BAR */}
        <div className="gallery-header-wide">
          {/* Left: Back button + SAN/Album Logo */}
          <div className="justify-self-start flex items-center gap-2 shrink-0">
            {showBackButton && (
              <Link
                href="/"
                aria-label="Kembali ke Semua Album"
                className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-slate-100 hover:text-white shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </Link>
            )}
            {renderLogo('w-10 h-10')}
          </div>

          {/* Center: Screen-centered Album Title + Photo Count */}
          <div className="justify-self-center w-full min-w-0 text-center">
            <h1 className="font-semibold text-sm md:text-base leading-tight text-white whitespace-nowrap truncate tracking-tight">
              {albumTitle}
            </h1>
            <p className="text-[11px] md:text-xs leading-tight text-slate-400 font-medium mt-0.5">
              {items.length} Foto
            </p>
          </div>

          {/* Right: Menu & Search circular glass buttons */}
          <div className="justify-self-end flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-slate-100 hover:text-white cursor-pointer"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Cari foto"
              aria-expanded={searchOpen}
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                searchOpen || searchQuery
                  ? 'glass-pill-active'
                  : 'glass-circle-btn text-slate-100 hover:text-white'
              }`}
            >
              <Search className="w-[17px] h-[17px]" />
            </button>
          </div>
        </div>

        {/* Collapsible Minimal Search Input (floats over content without shifting layout height) */}
        {searchOpen && (
          <div className="absolute left-4 right-4 top-full mt-1.5 z-40">
            <div className="glass-panel max-w-sm mx-auto rounded-full px-4 py-2 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentIndex(0);
                }}
                placeholder="Cari foto di album ini..."
                autoFocus
                className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Bersihkan pencarian"
                  className="text-xs text-slate-400 hover:text-white px-1.5"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* 2. CENTER: 3D OPEN-BOOK JOURNAL (positioned slightly above vertical center ~45%) + PROGRESS RIGHT BELOW */}
      {items.length === 0 ? (
        <div className="flex-1 min-h-0 flex items-center justify-center p-6">
          <div className="text-center max-w-xs space-y-3">
            <p className="text-sm font-medium text-white">Foto tidak ditemukan</p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] px-5 py-2 rounded-full glass-circle-btn text-xs font-medium text-white cursor-pointer"
              >
                Tampilkan Semua Foto
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center min-h-[44px] px-5 py-2 rounded-full glass-circle-btn text-xs font-medium text-white"
              >
                Kembali ke Semua Album
              </Link>
            )}
          </div>
        </div>
      ) : viewMode === 'book' ? (
        <div className="flex-1 min-h-0 flex flex-col items-center w-full">
          {/* Slightly smaller top flex spacer than bottom so the book sits visually around ~45% of content height */}
          <div className="flex-[0.75] min-h-[8px]" aria-hidden="true" />

          <div className="w-full flex flex-col items-center shrink-0">
            <BookGalleryStage
              items={items}
              currentIndex={safeIndex}
              onIndexChange={setCurrentIndex}
              flipCommand={flipCommand}
            />

            {/* Counter + Thin Draggable Progress Line (20-24px below book/shadow, 55-60% width, >=32px vertical hit area) */}
            <div className="gallery-progress-gap relative z-20 flex flex-col items-center">
              <span className="text-[11px] font-mono tracking-wider text-white/75 leading-none">
                {formatCounter(safeIndex + 1)} / {formatCounter(items.length)}
              </span>

              <div
                ref={progressBarRef}
                role="slider"
                tabIndex={0}
                aria-label="Progres halaman galeri"
                aria-valuemin={1}
                aria-valuemax={items.length}
                aria-valuenow={safeIndex + 1}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') triggerFlip('prev');
                  else if (e.key === 'ArrowRight') triggerFlip('next');
                }}
                onPointerDown={(e) => {
                  scrubbingRef.current = true;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {}
                  updateIndexFromClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!scrubbingRef.current) return;
                  updateIndexFromClientX(e.clientX);
                }}
                onPointerUp={(e) => {
                  scrubbingRef.current = false;
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  } catch {}
                }}
                onPointerCancel={() => {
                  scrubbingRef.current = false;
                }}
                className="w-[58vw] max-w-[260px] min-h-[34px] h-[34px] flex items-center cursor-pointer touch-none"
              >
                <div className="w-full h-[2.5px] rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-orange-400/90 rounded-full"
                    style={{ width: `${Math.max(4, progressPercent)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex-[1] min-h-[6px]" aria-hidden="true" />
        </div>
      ) : (
        <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 pb-12 space-y-7">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMode('book')}
              className="min-h-[44px] px-4 rounded-full glass-circle-btn inline-flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-orange-400" />
              <span>Kembali ke Buku</span>
            </button>
          </div>

          {groupedItems.map(([kegiatanName, groupPhotos]) => (
            <section key={kegiatanName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-orange-400 shrink-0" />
                  <h2 className="font-semibold text-sm sm:text-base text-white">
                    {kegiatanName}
                  </h2>
                </div>
                <span className="text-xs text-slate-400">{groupPhotos.length} Foto</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {groupPhotos.map(({ photo, globalIndex }) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(globalIndex);
                      setLightboxOpen(true);
                    }}
                    className="relative aspect-[3/4] rounded-[16px] overflow-hidden border border-white/10 bg-slate-900 text-left cursor-pointer"
                  >
                    <Image
                      src={photo.thumbUrl || getThumbnailUrl(photo.imageUrl)}
                      alt={photo.title}
                      width={300}
                      height={400}
                      unoptimized
                      loading="lazy"
                      sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 230px"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                      <p className="text-[10px] text-orange-300 truncate">{photo.tanggal}</p>
                      <p className="text-xs font-medium text-white truncate">{photo.title}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 3. BOTTOM BRAND LINE (pinned cleanly with env(safe-area-inset-bottom)) */}
      <footer className="gallery-footer-safe relative z-20 shrink-0 w-full pt-1 flex justify-center">
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-white/60 whitespace-nowrap font-medium">
          SENYUM ANAK NUSANTARA
        </p>
      </footer>

      {/* 4. GLASS MENU DRAWER */}
      <MenuDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        viewMode={viewMode}
        onSelectViewMode={(mode) => {
          setViewMode(mode);
          setLightboxOpen(false);
        }}
      />

      {/* 5. LIGHTBOX FULLSCREEN (Grid View) */}
      <AnimatePresence>
        {lightboxOpen && currentPhoto && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={lightboxTransition}
            style={{ willChange: 'opacity' }}
            className="fixed inset-0 z-50 bg-black/92 flex flex-col justify-between p-4 sm:p-6"
            onClick={() => setLightboxOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={currentPhoto.title}
          >
            <div className="max-w-4xl w-full mx-auto flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-white/70">
                {formatCounter(safeIndex + 1)} / {formatCounter(items.length)}
              </span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Tutup foto"
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full glass-circle-btn flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <motion.div
              initial={shouldReduceMotion ? { scale: 1, opacity: 1 } : { scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={shouldReduceMotion ? { scale: 1, opacity: 0 } : { scale: 0.96, opacity: 0 }}
              transition={lightboxTransition}
              style={{ willChange: 'transform, opacity' }}
              className="relative flex-1 max-w-4xl w-full mx-auto my-3 flex items-center justify-center overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={currentPhoto.imageUrl}
                alt={currentPhoto.title}
                width={1200}
                height={1600}
                unoptimized={currentPhoto.imageUrl.startsWith('/images/')}
                quality={80}
                sizes="(max-width: 1024px) 95vw, 850px"
                className="max-h-[72vh] w-auto h-auto object-contain rounded-2xl"
              />
            </motion.div>

            <div
              className="max-w-xl w-full mx-auto text-center space-y-1 pb-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-center gap-2 text-xs text-orange-400 font-medium">
                <span>{currentPhoto.kegiatan}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {currentPhoto.tanggal}
                </span>
              </div>
              {currentPhoto.caption && (
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {currentPhoto.caption}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
