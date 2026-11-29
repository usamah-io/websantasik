'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Menu,
  Search,
  X,
  Calendar,
  FolderOpen,
  ArrowLeft,
  ChevronLeft,
  Download,
} from 'lucide-react';
import { getThumbnailUrl } from '@/lib/imageUtils';
import { buildBookSpreads, findSpreadIndexForPhoto } from '@/lib/bookSpreads';
import { useOverlayHistory } from '@/lib/useOverlayHistory';
import { useTheme } from '@/components/theme/ThemeProvider';
import { SanLogo } from '@/components/ui/SanLogo';
import { MenuDrawer } from '@/components/layout/MenuDrawer';
import { BookGalleryStage, type FlipCommand } from './BookGalleryStage';

export interface GalleryPhoto {
  id: string;
  title: string;
  imageUrl: string;
  mediumUrl?: string;
  thumbUrl?: string;
  blurUrl?: string;
  width?: number;
  height?: number;
  orientation?: 'landscape' | 'portrait';
  kegiatan?: string;
  tanggal?: string;
  caption?: string;
}

interface HeroSlideshowProps {
  photos?: GalleryPhoto[];
  albumSlug?: string;
  albumTitle?: string;
  albumLogo?: string;
  showBackButton?: boolean;
  landscapeOnly?: boolean;
  portraitDownloadCount?: number;
}

export function HeroSlideshow({
  photos = [],
  albumSlug,
  albumTitle = 'SAN Chapter Tasikmalaya',
  albumLogo,
  showBackButton = true,
  landscapeOnly = false,
  portraitDownloadCount = 0,
}: HeroSlideshowProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { setWallpaperUrl, hasInternalHistory } = useTheme();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [viewMode, setViewMode] = useState<'book' | 'grid'>('book');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [flipCommand, setFlipCommand] = useState<FlipCommand | null>(null);
  const [isDesktopSpread, setIsDesktopSpread] = useState(false);
  const [enteredFromFolder, setEnteredFromFolder] = useState(false);

  const cmdSeqRef = useRef(0);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);

  // Play brief 300ms fade-in + translateY(8px -> 0) ONLY when navigated from Home folder card (zero cold-load LCP impact)
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem('san-folder-enter') === '1') {
        window.sessionStorage.removeItem('san-folder-enter');
        setEnteredFromFolder(true);
      }
    } catch {}
  }, []);

  // History-aware overlays so Back (including Android Back) closes Lightbox -> Grid -> Search -> Menu cleanly first
  const searchHistory = useOverlayHistory('search', searchOpen, () => setSearchOpen(false));
  const gridHistory = useOverlayHistory('grid', viewMode === 'grid', () => {
    setLightboxOpen(false);
    setViewMode('book');
  });
  const lightboxHistory = useOverlayHistory('lightbox', lightboxOpen, () => setLightboxOpen(false));

  useEffect(() => {
    const mq = window.matchMedia(
      '(min-width: 768px), (orientation: landscape) and (min-width: 560px)'
    );
    const update = () => setIsDesktopSpread(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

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
  const spreads = useMemo(() => buildBookSpreads(items), [items]);
  const activeSpreadIdx = useMemo(
    () => findSpreadIndexForPhoto(spreads, safeIndex),
    [spreads, safeIndex]
  );
  const activeSpread = spreads[activeSpreadIdx];
  const displayIndex = isDesktopSpread && activeSpread ? activeSpread.firstPhotoIndex : safeIndex;
  const currentPhoto = items[displayIndex] || items[safeIndex] || allItems[0];

  // Sync ultra-lightweight 40px wallpaper backdrop to the currently displayed photo
  useEffect(() => {
    const blurSrc = currentPhoto?.blurUrl || null;
    if (blurSrc) {
      setWallpaperUrl(blurSrc);
    }
  }, [currentPhoto?.blurUrl, setWallpaperUrl]);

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
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape' && searchOpen) {
          searchHistory.closeWithHistory();
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        triggerFlip('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        triggerFlip('next');
      } else if (e.key === 'Escape') {
        if (lightboxOpen) lightboxHistory.closeWithHistory();
        else if (searchOpen) searchHistory.closeWithHistory();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, triggerFlip, lightboxOpen, searchOpen, lightboxHistory, searchHistory]);

  const updateIndexFromClientX = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar || items.length <= 1) return;
      const rect = bar.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));

      if (isDesktopSpread && spreads.length > 1) {
        const spreadIdx = Math.round(ratio * (spreads.length - 1));
        setCurrentIndex(spreads[spreadIdx]?.firstPhotoIndex ?? 0);
      } else {
        const nextIdx = Math.round(ratio * (items.length - 1));
        setCurrentIndex(nextIdx);
      }
    },
    [items.length, isDesktopSpread, spreads]
  );

  // Circular Back button on album top bar: step back in internal history if available, else go to Home (/)
  const handleTopBack = useCallback(() => {
    if (viewMode === 'grid') {
      gridHistory.closeWithHistory();
      return;
    }
    try {
      window.sessionStorage.setItem('san-return-home', '1');
    } catch {}
    if (hasInternalHistory) {
      router.back();
    } else {
      router.push('/');
    }
  }, [viewMode, gridHistory, hasInternalHistory, router]);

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
  const progressPercent = isDesktopSpread
    ? spreads.length > 1
      ? (activeSpreadIdx / (spreads.length - 1)) * 100
      : 100
    : items.length > 1
    ? (safeIndex / (items.length - 1)) * 100
    : 100;

  const lightboxTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.25, ease: [0.22, 1, 0.36, 1] as const };

  const isBookView = viewMode === 'book';

  return (
    <div
      className={`${
        isBookView ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh] overflow-x-hidden'
      } ${
        enteredFromFolder ? 'page-enter-from-folder' : ''
      } flex flex-col justify-between relative select-none`}
    >
      {/* 1. FLOATING TOP BAR — 2 tidy rows on mobile portrait, 1 symmetric row on desktop & landscape phone */}
      <header className="gallery-header-safe relative z-30 shrink-0 w-full max-w-5xl mx-auto">
        {/* MOBILE PORTRAIT: 2-ROW TOP BAR */}
        <div className="gallery-header-portrait">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 shrink-0">
              {showBackButton && (
                <button
                  type="button"
                  onClick={handleTopBack}
                  aria-label="Kembali"
                  className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <SanLogo
                customSrc={albumLogo}
                alt={albumLogo ? `Logo ${albumTitle}` : 'Logo SAN Chapter Tasikmalaya'}
                sizeClass="w-[38px] h-[38px]"
                sizePx={38}
              />
            </div>

            <div className="flex items-center gap-[9px] shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  setMenuAnchor(e.currentTarget);
                  setDrawerOpen((prev) => !prev);
                }}
                aria-label="Buka menu"
                aria-haspopup="menu"
                aria-expanded={drawerOpen}
                className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (searchOpen) searchHistory.closeWithHistory();
                  else setSearchOpen(true);
                }}
                aria-label="Cari foto"
                aria-expanded={searchOpen}
                className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                  searchOpen || searchQuery
                    ? 'glass-pill-active'
                    : 'glass-circle-btn text-[var(--text-primary)]'
                }`}
              >
                <Search className="w-[17px] h-[17px]" />
              </button>
            </div>
          </div>

          <div className="w-full text-center mt-1.5 px-1">
            <h1 className="font-semibold text-[16px] leading-snug text-[var(--text-primary)] whitespace-nowrap truncate tracking-tight">
              {albumTitle}
            </h1>
            <p className="text-[11px] leading-tight text-[var(--text-muted)] font-medium mt-0.5">
              {items.length} Foto
            </p>
          </div>
        </div>

        {/* DESKTOP & LANDSCAPE PHONE: 1-ROW SYMMETRIC TOP BAR */}
        <div className="gallery-header-wide">
          <div className="justify-self-start flex items-center gap-2 shrink-0">
            {showBackButton && (
              <button
                type="button"
                onClick={handleTopBack}
                aria-label="Kembali"
                className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <SanLogo
              customSrc={albumLogo}
              alt={albumLogo ? `Logo ${albumTitle}` : 'Logo SAN Chapter Tasikmalaya'}
              sizeClass="w-10 h-10"
              sizePx={40}
            />
          </div>

          <div className="justify-self-center w-full min-w-0 text-center">
            <h1 className="font-semibold text-sm md:text-base leading-tight text-[var(--text-primary)] whitespace-nowrap truncate tracking-tight">
              {albumTitle}
            </h1>
            <p className="text-[11px] md:text-xs leading-tight text-[var(--text-muted)] font-medium mt-0.5">
              {items.length} Foto
            </p>
          </div>

          <div className="justify-self-end flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                setMenuAnchor(e.currentTarget);
                setDrawerOpen((prev) => !prev);
              }}
              aria-label="Buka menu"
              aria-haspopup="menu"
              aria-expanded={drawerOpen}
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (searchOpen) searchHistory.closeWithHistory();
                else setSearchOpen(true);
              }}
              aria-label="Cari foto"
              aria-expanded={searchOpen}
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                searchOpen || searchQuery
                  ? 'glass-pill-active'
                  : 'glass-circle-btn text-[var(--text-primary)]'
              }`}
            >
              <Search className="w-[17px] h-[17px]" />
            </button>
          </div>
        </div>

        {/* Collapsible Minimal Search Input */}
        {searchOpen && (
          <div className="absolute left-4 right-4 top-full mt-1.5 z-40 overlay-fade-in">
            <div className="glass-panel max-w-sm mx-auto rounded-full px-4 py-2 flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentIndex(0);
                }}
                placeholder="Cari foto di album ini..."
                autoFocus
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Bersihkan pencarian"
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] px-1.5 cursor-pointer"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={searchHistory.closeWithHistory}
                aria-label="Tutup pencarian"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 2. CENTER: 3D OPEN-BOOK JOURNAL (positioned around ~45-47% content height) + PROGRESS RIGHT BELOW */}
      {items.length === 0 ? (
        <div className="flex-1 min-h-0 flex items-center justify-center p-6">
          <div className="text-center max-w-xs space-y-3">
            <p className="text-sm font-medium text-[var(--text-primary)]">Foto tidak ditemukan</p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] px-5 py-2 rounded-full glass-circle-btn text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                Tampilkan Semua Foto
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center min-h-[44px] px-5 py-2 rounded-full glass-circle-btn text-xs font-medium text-[var(--text-primary)]"
              >
                Kembali ke Semua Album
              </Link>
            )}
          </div>
        </div>
      ) : viewMode === 'book' ? (
        <div className="flex-1 min-h-0 flex flex-col items-center w-full">
          {/* Balanced vertical spacers placing the book at ~45-47% of content height */}
          <div className="flex-[0.88] min-h-[8px]" aria-hidden="true" />

          <div className="w-full flex flex-col items-center shrink-0">
            <BookGalleryStage
              items={items}
              currentIndex={safeIndex}
              onIndexChange={setCurrentIndex}
              flipCommand={flipCommand}
            />

            {/* Counter + Thin Draggable Progress Line (~22px below book/shadow, 58% width, 34px touch height) */}
            <div className="gallery-progress-gap relative z-20 flex flex-col items-center">
              <span className="text-[11px] font-mono tracking-wider text-[var(--text-secondary)] leading-none">
                {formatCounter(displayIndex + 1)} / {formatCounter(items.length)}
              </span>

              <div
                ref={progressBarRef}
                role="slider"
                tabIndex={0}
                aria-label="Progres halaman galeri"
                aria-valuemin={1}
                aria-valuemax={items.length}
                aria-valuenow={displayIndex + 1}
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
                <div
                  className="w-full h-[2.5px] rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--progress-track)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, progressPercent)}%`,
                      backgroundColor: 'var(--accent-bar)',
                    }}
                  />
                </div>
              </div>

              {portraitDownloadCount > 0 && albumSlug && (
                <Link
                  href={`/unduh?album=${albumSlug}&bagian=potret`}
                  className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full glass-pill text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Download className="w-3 h-3 text-[var(--accent-text)] shrink-0" />
                  <span>{portraitDownloadCount} Foto Potret di Unduh</span>
                </Link>
              )}
            </div>
          </div>

          <div className="flex-[1] min-h-[6px]" aria-hidden="true" />
        </div>
      ) : (
        <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 pb-12 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={gridHistory.closeWithHistory}
              className="min-h-[44px] px-4 rounded-full glass-circle-btn inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Tampilan Buku</span>
            </button>

            {portraitDownloadCount > 0 && albumSlug && (
              <Link
                href={`/unduh?album=${albumSlug}&bagian=potret`}
                className="min-h-[44px] px-4 rounded-full glass-pill inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                <span>Foto Potret ({portraitDownloadCount})</span>
              </Link>
            )}
          </div>

          {groupedItems.map(([kegiatanName, groupPhotos]) => (
            <section key={kegiatanName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--divider)] pb-2">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                  <h2 className="font-semibold text-sm sm:text-base text-[var(--text-primary)]">
                    {kegiatanName}
                  </h2>
                </div>
                <span className="text-xs text-[var(--text-muted)]">{groupPhotos.length} Foto</span>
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
                    className={`relative ${
                      landscapeOnly ? 'aspect-[4/3]' : 'aspect-[3/4]'
                    } rounded-[16px] overflow-hidden border border-[var(--glass-border)] bg-[var(--blank-page-bg)] text-left cursor-pointer`}
                  >
                    <Image
                      src={photo.thumbUrl || getThumbnailUrl(photo.imageUrl)}
                      alt={photo.title}
                      width={landscapeOnly ? 400 : 300}
                      height={landscapeOnly ? 300 : 400}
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
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[var(--text-subtle)] whitespace-nowrap font-medium">
          SENYUM ANAK NUSANTARA
        </p>
      </footer>

      {/* 4. FULL-SCREEN / SIDE-PANEL GLASS MENU DRAWER */}
      <MenuDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        anchorEl={menuAnchor}
        viewMode={viewMode}
        onSelectViewMode={(mode) => {
          if (mode === 'book') {
            gridHistory.closeWithHistory();
          } else {
            setLightboxOpen(false);
            setViewMode('grid');
          }
        }}
      />

      {/* 5. LIGHTBOX FULLSCREEN (Grid View, theme-adapted + history-aware Back) */}
      <AnimatePresence>
        {lightboxOpen && currentPhoto && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={lightboxTransition}
            style={{ willChange: 'opacity', backgroundColor: 'var(--lightbox-bg)' }}
            className="fixed inset-0 z-50 flex flex-col justify-between p-4 sm:p-6"
            onClick={lightboxHistory.closeWithHistory}
            role="dialog"
            aria-modal="true"
            aria-label={currentPhoto.title}
          >
            <div
              className="max-w-4xl w-full mx-auto flex items-center justify-between gap-3"
              style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
            >
              <span className="text-xs font-mono text-[var(--text-secondary)]">
                {formatCounter(safeIndex + 1)} / {formatCounter(items.length)}
              </span>
              <button
                type="button"
                onClick={lightboxHistory.closeWithHistory}
                aria-label="Tutup foto"
                className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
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
                width={currentPhoto.width || 1200}
                height={currentPhoto.height || 1600}
                unoptimized={currentPhoto.imageUrl.startsWith('/images/')}
                quality={80}
                sizes="(max-width: 1024px) 95vw, 850px"
                className="max-h-[72dvh] w-auto h-auto object-contain rounded-2xl"
              />
            </motion.div>

            <div
              className="max-w-xl w-full mx-auto text-center space-y-1 pb-2"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-center gap-2 text-xs text-[var(--accent-text)] font-semibold">
                <span>{currentPhoto.kegiatan}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {currentPhoto.tanggal}
                </span>
              </div>
              {currentPhoto.caption && (
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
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
