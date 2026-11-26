'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Menu,
  Search,
  X,
  Calendar,
  FolderOpen,
  ArrowLeft,
} from 'lucide-react';
import { getThumbnailUrl } from '@/lib/imageUtils';
import { MenuDrawer } from '@/components/layout/MenuDrawer';
import { BookGalleryStage, type FlipCommand } from './BookGalleryStage';

export interface GalleryPhoto {
  id: string;
  title: string;
  imageUrl: string;
  thumbUrl?: string;
  kegiatan?: string;
  tanggal?: string;
  caption?: string;
}

interface HeroSlideshowProps {
  photos?: GalleryPhoto[];
}

// Ubah ke true setelah file /public/logo-san.png tersedia
const USE_SAN_LOGO_IMAGE = false;
const SAN_LOGO_SRC = '/logo-san.png';

const KEGIATAN_GROUPS = [
  'Bakti Sosial & Pendidikan Anak',
  'Pelestarian Seni & Budaya Tasikmalaya',
  'Aksi Peduli Lingkungan & Relawan',
  'Musyawarah & Kebersamaan Pengurus',
];

const TANGGAL_LIST = [
  '12 Jan 2026',
  '28 Jan 2026',
  '14 Feb 2026',
  '02 Mar 2026',
  '19 Mar 2026',
  '05 Apr 2026',
  '22 Apr 2026',
  '10 Mei 2026',
  '27 Mei 2026',
  '15 Jun 2026',
  '04 Jul 2026',
  '21 Jul 2026',
  '09 Agu 2026',
  '17 Agu 2026',
  '03 Sep 2026',
  '20 Sep 2026',
  '11 Okt 2026',
  '28 Okt 2026',
  '08 Nov 2026',
  '22 Nov 2026',
];

export const DEFAULT_GALLERY_PHOTOS: GalleryPhoto[] = Array.from({ length: 20 }, (_, i) => {
  const kegiatan = KEGIATAN_GROUPS[i % KEGIATAN_GROUPS.length];
  const tanggal = TANGGAL_LIST[i % TANGGAL_LIST.length];
  return {
    id: `foto-${i + 1}`,
    title: `${kegiatan} #${i + 1}`,
    imageUrl: `/images/foto${i + 1}.webp`,
    thumbUrl: `/images/thumbs/foto${i + 1}.webp`,
    kegiatan,
    tanggal,
    caption: `Dokumentasi kegiatan ${kegiatan.toLowerCase()} bersama relawan SAN Chapter Tasikmalaya.`,
  };
});

export function HeroSlideshow({ photos = [] }: HeroSlideshowProps) {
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

  const rawItems = photos.length > 0 ? photos : DEFAULT_GALLERY_PHOTOS;
  const allItems = useMemo(
    () =>
      rawItems.map((item, idx) => ({
        ...item,
        thumbUrl: item.thumbUrl || getThumbnailUrl(item.imageUrl),
        kegiatan: item.kegiatan || KEGIATAN_GROUPS[idx % KEGIATAN_GROUPS.length],
        tanggal: item.tanggal || TANGGAL_LIST[idx % TANGGAL_LIST.length],
        caption:
          item.caption ||
          `Dokumentasi kegiatan ${KEGIATAN_GROUPS[idx % KEGIATAN_GROUPS.length].toLowerCase()} SAN Chapter Tasikmalaya.`,
      })),
    [rawItems]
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

  // Scrub thin 2px progress indicator line (no bulky knob)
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

  // Group items per kegiatan for Grid View ("Lihat Semua Foto")
  const groupedItems = useMemo(() => {
    const groups: Record<string, Array<{ photo: GalleryPhoto; globalIndex: number }>> = {};
    items.forEach((photo, idx) => {
      const key = photo.kegiatan || 'Dokumentasi Kegiatan';
      if (!groups[key]) groups[key] = [];
      groups[key].push({ photo, globalIndex: idx });
    });
    return Object.entries(groups);
  }, [items]);

  const formatCounter = (num: number) => String(num).padStart(2, '0');
  const progressPercent = items.length > 1 ? (safeIndex / (items.length - 1)) * 100 : 100;

  const lightboxTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.25, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="min-h-screen flex flex-col justify-between relative select-none overflow-hidden">
      {/* 1. SUPER CLEAN FLOATING TOP BAR (No big panel box!) */}
      <header className="relative z-30 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-2">
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
          {/* Left: SAN circular logo (~40px; easy swap to /logo-san.png) */}
          <div className="flex items-center">
            {USE_SAN_LOGO_IMAGE ? (
              <Image
                src={SAN_LOGO_SRC}
                alt="Logo SAN Chapter Tasikmalaya"
                width={40}
                height={40}
                unoptimized
                className="w-10 h-10 rounded-full object-cover border border-white/15"
              />
            ) : (
              <div
                aria-label="Logo SAN"
                className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[11px] font-bold tracking-wider text-white shrink-0"
              >
                SAN
              </div>
            )}
          </div>

          {/* Center: Title + Dynamic Photo Count */}
          <div className="min-w-0 text-center">
            <h1 className="font-semibold text-sm sm:text-base text-white truncate tracking-tight">
              SAN Chapter Tasikmalaya
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">
              {items.length} Foto
            </p>
          </div>

          {/* Right: ONLY 2 circular thin-glass buttons (Menu & Search, >= 44px) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full glass-circle-btn flex items-center justify-center text-slate-100 hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Cari foto"
              aria-expanded={searchOpen}
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer ${
                searchOpen || searchQuery
                  ? 'glass-pill-active'
                  : 'glass-circle-btn text-slate-100 hover:text-white'
              }`}
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Collapsible Minimal Search Input */}
        {searchOpen && (
          <div className="glass-panel max-w-sm mx-auto mt-3 rounded-full px-4 py-2 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentIndex(0);
              }}
              placeholder="Cari foto atau kegiatan..."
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
        )}
      </header>

      {/* 2. CENTER: 3D OPEN-BOOK JOURNAL OR GROUPED GRID VIEW ("Lihat Semua Foto") */}
      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center max-w-xs space-y-3">
            <p className="text-sm font-medium text-white">Foto tidak ditemukan</p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-h-[44px] px-5 py-2 rounded-full glass-circle-btn text-xs font-medium text-white cursor-pointer"
            >
              Tampilkan Semua Foto
            </button>
          </div>
        </div>
      ) : viewMode === 'book' ? (
        <div className="flex-1 flex items-center justify-center px-2 sm:px-4">
          <BookGalleryStage
            items={items}
            currentIndex={safeIndex}
            onIndexChange={setCurrentIndex}
            flipCommand={flipCommand}
          />
        </div>
      ) : (
        /* GRID VIEW (Opened from Menu Drawer -> "Lihat Semua Foto") */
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

      {/* 3. SUPER CLEAN BOTTOM AREA (Thin 2px Progress Line + Small Counter + SENYUM ANAK NUSANTARA) */}
      <footer className="relative z-20 w-full px-4 pt-2 pb-5 sm:pb-7 flex flex-col items-center gap-3.5">
        {viewMode === 'book' && items.length > 0 && (
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-[11px] font-mono tracking-wider text-white/70">
              {formatCounter(safeIndex + 1)} / {formatCounter(items.length)}
            </span>

            {/* Draggable 2px thin progress indicator without bulky knob */}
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
              className="w-[220px] sm:w-[260px] h-7 flex items-center cursor-pointer touch-none"
            >
              <div className="w-full h-[2px] rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-orange-400/90 rounded-full"
                  style={{ width: `${Math.max(4, progressPercent)}%` }}
                />
              </div>
            </div>
          </div>
        )}

        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-white/60 whitespace-nowrap font-medium">
          SENYUM ANAK NUSANTARA
        </p>
      </footer>

      {/* 4. GLASS MENU DRAWER (Contains "Lihat Semua Foto" Grid toggle) */}
      <MenuDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        viewMode={viewMode}
        onSelectViewMode={(mode) => {
          setViewMode(mode);
          setLightboxOpen(false);
        }}
      />

      {/* 5. SIMPLE LIGHTBOX FULLSCREEN (Opened when tapping a photo in Grid View) */}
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
