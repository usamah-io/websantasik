'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Menu,
  Search,
  LayoutGrid,
  GalleryHorizontalEnd,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Share2,
  Download,
  Maximize2,
  X,
  Calendar,
  FolderOpen,
  Check,
} from 'lucide-react';
import { getThumbnailUrl } from '@/lib/imageUtils';
import { MenuDrawer } from '@/components/layout/MenuDrawer';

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
  const [viewMode, setViewMode] = useState<'coverflow' | 'grid'>('coverflow');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Pointer swipe tracking
  const pointerStartX = useRef<number | null>(null);
  const pointerDeltaX = useRef<number>(0);

  // Enrich items with default kegiatan & tanggal if coming from DB without those fields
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

  const pauseAndNavigate = useCallback(
    (nextIdx: number) => {
      setIsPlaying(false);
      if (items.length === 0) return;
      const wrapped = ((nextIdx % items.length) + items.length) % items.length;
      setCurrentIndex(wrapped);
    },
    [items.length]
  );

  // Slideshow timer (~3.5s to the right, loop)
  useEffect(() => {
    if (!isPlaying || shouldReduceMotion || lightboxOpen || viewMode !== 'coverflow' || items.length <= 1) {
      return;
    }
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % items.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [isPlaying, shouldReduceMotion, lightboxOpen, viewMode, items.length]);

  // Auto-pause on tab hidden (visibilitychange) or lightbox open
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setIsPlaying(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (lightboxOpen) {
      setIsPlaying(false);
    }
  }, [lightboxOpen]);

  // Keyboard navigation (ArrowLeft, ArrowRight, Space, Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (drawerOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        pauseAndNavigate(safeIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        pauseAndNavigate(safeIndex + 1);
      } else if (e.key === ' ' && !lightboxOpen && viewMode === 'coverflow') {
        e.preventDefault();
        if (!shouldReduceMotion) {
          setIsPlaying((prev) => !prev);
        }
      } else if (e.key === 'Escape') {
        if (lightboxOpen) setLightboxOpen(false);
        else if (searchOpen) setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, safeIndex, pauseAndNavigate, lightboxOpen, viewMode, shouldReduceMotion, searchOpen]);

  // Preload 2 next photos only (after initial render or on slide change)
  useEffect(() => {
    if (typeof window === 'undefined' || items.length <= 1) return;
    const timer = setTimeout(() => {
      const next1 = items[(safeIndex + 1) % items.length];
      const next2 = items[(safeIndex + 2) % items.length];
      [next1, next2].forEach((photo) => {
        if (!photo?.thumbUrl) return;
        const img = new window.Image();
        img.src = photo.thumbUrl;
      });
    }, safeIndex === 0 ? 2500 : 150);
    return () => clearTimeout(timer);
  }, [safeIndex, items]);

  // Group items by kegiatan for Grid View
  const groupedItems = useMemo(() => {
    const groups: Record<string, Array<{ photo: GalleryPhoto; globalIndex: number }>> = {};
    items.forEach((photo, idx) => {
      const key = photo.kegiatan || 'Dokumentasi Kegiatan';
      if (!groups[key]) groups[key] = [];
      groups[key].push({ photo, globalIndex: idx });
    });
    return Object.entries(groups);
  }, [items]);

  const handleShare = async () => {
    setIsPlaying(false);
    const shareTitle = currentPhoto?.title || 'Galeri SAN Tasikmalaya';
    const shareUrl = typeof window !== 'undefined' ? window.location.href : 'https://santasikmalaya.vercel.app';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: currentPhoto?.caption || shareTitle,
          url: shareUrl,
        });
        return;
      } catch {}
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const handleDownload = () => {
    setIsPlaying(false);
    if (!currentPhoto) return;
    const link = document.createElement('a');
    link.href = currentPhoto.imageUrl;
    link.download = `${currentPhoto.id || 'san-tasikmalaya'}.webp`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatCounter = (num: number) => String(num).padStart(2, '0');

  // Virtualized ~7 items around active item (offsets -3 to +3)
  const virtualizedCards = useMemo(() => {
    const result: Array<{ photo: GalleryPhoto; index: number; offset: number }> = [];
    for (let idx = 0; idx < items.length; idx++) {
      const offset = idx - safeIndex;
      if (Math.abs(offset) <= 3) {
        result.push({ photo: items[idx], index: idx, offset });
      }
    }
    return result;
  }, [items, safeIndex]);

  const motionTransition = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="min-h-screen flex flex-col justify-between relative select-none overflow-hidden">
      {/* 1. TOP BAR GLASS */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 pt-3 pb-2">
        <div className="glass-panel max-w-5xl mx-auto rounded-[22px] px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
          {/* Left: Menu Button */}
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setDrawerOpen(true);
            }}
            aria-label="Buka menu navigasi"
            className="min-w-[44px] min-h-[44px] rounded-2xl glass-pill flex items-center justify-center text-slate-100 hover:text-white cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Center: Title + Photo Count */}
          <div className="flex items-center gap-2.5 min-w-0 text-center">
            <Image
              src="/logo.webp"
              alt="Logo SAN Tasikmalaya"
              width={30}
              height={30}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-contain shrink-0 hidden xs:block"
            />
            <div className="min-w-0">
              <h1 className="font-bold text-sm sm:text-base text-white truncate leading-tight">
                Galeri SAN Tasikmalaya
              </h1>
              <p className="text-[11px] font-medium text-orange-400 leading-tight">
                {items.length} Foto
              </p>
            </div>
          </div>

          {/* Right: Search + Toggle Coverflow/Grid Icons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setSearchOpen((prev) => !prev);
              }}
              aria-label="Cari foto"
              aria-expanded={searchOpen}
              className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center cursor-pointer ${
                searchOpen || searchQuery ? 'glass-pill-active' : 'glass-pill text-slate-200 hover:text-white'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setViewMode((prev) => (prev === 'coverflow' ? 'grid' : 'coverflow'));
              }}
              aria-label={viewMode === 'coverflow' ? 'Tampilkan Grid per Kegiatan' : 'Tampilkan Coverflow 3D'}
              title={viewMode === 'coverflow' ? 'Tampilan Grid' : 'Tampilan Coverflow 3D'}
              className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center cursor-pointer ${
                viewMode === 'grid' ? 'glass-pill-active' : 'glass-pill text-slate-200 hover:text-white'
              }`}
            >
              {viewMode === 'coverflow' ? (
                <LayoutGrid className="w-4 h-4" />
              ) : (
                <GalleryHorizontalEnd className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Glass Search Input */}
        {searchOpen && (
          <div className="glass-panel max-w-md mx-auto mt-2 rounded-[20px] px-3.5 py-2 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentIndex(0);
              }}
              placeholder="Cari kegiatan, judul, atau tanggal..."
              autoFocus
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Bersihkan pencarian"
                className="text-xs text-slate-400 hover:text-white px-2 py-1"
              >
                Reset
              </button>
            )}
          </div>
        )}
      </header>

      {/* 2. MAIN CONTENT: 3D COVERFLOW OR GROUPED GRID VIEW */}
      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="glass-panel rounded-[24px] p-8 text-center max-w-sm space-y-3">
            <p className="text-base font-semibold text-white">Foto tidak ditemukan</p>
            <p className="text-xs text-slate-300">
              Tidak ada dokumentasi yang cocok dengan kata kunci &quot;{searchQuery}&quot;.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-orange-500 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              Tampilkan Semua Foto
            </button>
          </div>
        </div>
      ) : viewMode === 'coverflow' ? (
        <div className="flex-1 flex flex-col items-center justify-center px-3 sm:px-6 py-2 sm:py-4 gap-4">
          {/* 3D Coverflow Stage — Portrait-friendly vertical center card, wide book spread on tablet/desktop */}
          <div
            className="relative w-full max-w-5xl h-[380px] xs:h-[420px] sm:h-[460px] md:h-[500px] flex items-center justify-center touch-pan-y"
            style={{ perspective: '1200px' }}
            onPointerDown={(e) => {
              pointerStartX.current = e.clientX;
              pointerDeltaX.current = 0;
            }}
            onPointerMove={(e) => {
              if (pointerStartX.current !== null) {
                pointerDeltaX.current = e.clientX - pointerStartX.current;
              }
            }}
            onPointerUp={() => {
              if (pointerStartX.current !== null) {
                const delta = pointerDeltaX.current;
                pointerStartX.current = null;
                pointerDeltaX.current = 0;
                if (delta < -38) {
                  pauseAndNavigate(safeIndex + 1);
                } else if (delta > 38) {
                  pauseAndNavigate(safeIndex - 1);
                }
              }
            }}
            onPointerCancel={() => {
              pointerStartX.current = null;
              pointerDeltaX.current = 0;
            }}
          >
            {virtualizedCards.map(({ photo, index, offset }) => {
              const isCenter = offset === 0;
              const abs = Math.abs(offset);
              const sign = offset > 0 ? 1 : -1;

              // 3D book-like Coverflow transform (only transform & opacity animated)
              const translateX = isCenter ? 0 : sign * (abs === 1 ? 135 : abs === 2 ? 235 : 315);
              const translateZ = isCenter ? 0 : -abs * 115;
              const rotateY = isCenter ? 0 : -sign * (30 + abs * 6);
              const scale = isCenter ? 1 : Math.max(0.68, 1 - abs * 0.12);
              const opacity = isCenter ? 1 : Math.max(0.25, 1 - abs * 0.25);
              const zIndex = 30 - abs * 5;

              const transformString = shouldReduceMotion
                ? `translate3d(${offset * 105}%, 0px, 0px) scale(${isCenter ? 1 : 0.88})`
                : `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`;

              return (
                <motion.div
                  key={photo.id}
                  initial={false}
                  animate={{
                    transform: transformString,
                    opacity,
                  }}
                  transition={motionTransition}
                  style={{
                    zIndex,
                    willChange: isCenter ? 'transform, opacity' : undefined,
                    transformStyle: 'preserve-3d',
                  }}
                  onClick={() => {
                    if (isCenter) {
                      setIsPlaying(false);
                      setLightboxOpen(true);
                    } else {
                      pauseAndNavigate(index);
                    }
                  }}
                  role="button"
                  tabIndex={isCenter ? 0 : -1}
                  aria-label={`${photo.title} (${index + 1} dari ${items.length})`}
                  className={`absolute w-[240px] xs:w-[265px] sm:w-[310px] md:w-[340px] aspect-[3/4] rounded-[22px] overflow-hidden border cursor-pointer ${
                    isCenter
                      ? 'border-white/25 shadow-[0_20px_50px_rgba(0,0,0,0.65)]'
                      : 'border-white/10 shadow-[0_10px_25px_rgba(0,0,0,0.45)]'
                  } bg-slate-900`}
                >
                  <Image
                    src={photo.thumbUrl || getThumbnailUrl(photo.imageUrl)}
                    alt={photo.title}
                    width={300}
                    height={400}
                    unoptimized
                    preload={index === 0}
                    loading={index === 0 ? undefined : 'lazy'}
                    sizes="(max-width: 640px) 240px, 320px"
                    className="w-full h-full object-cover pointer-events-none"
                  />

                  {/* Subtle dark bottom vignette on center card for visual depth without backdrop-filter */}
                  {isCenter && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 to-transparent" />
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Active Card Caption Glass Panel */}
          {currentPhoto && (
            <div className="glass-panel w-full max-w-lg rounded-[20px] px-4 py-3 text-center space-y-1">
              <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-orange-400">
                <span>{currentPhoto.kegiatan}</span>
                <span>•</span>
                <span>{currentPhoto.tanggal}</span>
              </div>
              <h2 className="font-bold text-sm sm:text-base text-white truncate">
                {currentPhoto.title}
              </h2>
              {currentPhoto.caption && (
                <p className="text-xs text-slate-300 line-clamp-1">
                  {currentPhoto.caption}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        /* 5. GRID VIEW (Thumbnails grouped per kegiatan) */
        <div className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-4 pb-28 space-y-8">
          {groupedItems.map(([kegiatanName, groupPhotos]) => (
            <section key={kegiatanName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-orange-400 shrink-0" />
                  <h2 className="font-bold text-sm sm:text-base text-white">
                    {kegiatanName}
                  </h2>
                </div>
                <span className="text-xs text-slate-400 font-medium">
                  {groupPhotos.length} Foto
                </span>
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
                    className="group relative aspect-[3/4] rounded-[20px] overflow-hidden border border-white/12 bg-slate-900 text-left cursor-pointer focus-visible:ring-2 focus-visible:ring-orange-500"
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
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
                      <p className="text-[10px] font-medium text-orange-300 truncate">
                        {photo.tanggal}
                      </p>
                      <p className="text-xs font-semibold text-white truncate">
                        {photo.title}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 3. BOTTOM CONTROL BAR GLASS (Floating) */}
      {items.length > 0 && (
        <div className="sticky bottom-0 z-30 px-3 sm:px-6 pb-3 pt-1">
          <div className="glass-panel max-w-2xl mx-auto rounded-[22px] px-3 sm:px-4 py-2 flex items-center justify-between gap-2 sm:gap-3">
            {/* Transport Controls: Prev, Play/Pause, Next */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => pauseAndNavigate(safeIndex - 1)}
                aria-label="Foto sebelumnya"
                className="min-w-[44px] min-h-[44px] rounded-2xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (shouldReduceMotion) return;
                  if (viewMode !== 'coverflow') setViewMode('coverflow');
                  setIsPlaying((prev) => !prev);
                }}
                aria-label={isPlaying ? 'Jeda slideshow' : 'Putar slideshow'}
                className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center cursor-pointer ${
                  isPlaying
                    ? 'bg-orange-500 text-slate-950 font-bold'
                    : 'glass-pill text-slate-100 hover:text-white'
                }`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => pauseAndNavigate(safeIndex + 1)}
                aria-label="Foto berikutnya"
                className="min-w-[44px] min-h-[44px] rounded-2xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Counter + Progress Slider */}
            <div className="flex-1 flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-mono font-semibold text-slate-200 whitespace-nowrap">
                {formatCounter(safeIndex + 1)} / {formatCounter(items.length)}
              </span>

              <input
                type="range"
                min={0}
                max={Math.max(0, items.length - 1)}
                value={safeIndex}
                onChange={(e) => pauseAndNavigate(Number(e.target.value))}
                aria-label="Slider navigasi foto"
                className="gallery-slider w-full cursor-pointer"
              />
            </div>

            {/* Share, Download & Fullscreen Lightbox */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleShare}
                aria-label="Bagikan foto"
                title="Bagikan"
                className="min-w-[44px] min-h-[44px] rounded-2xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
              >
                {copiedShare ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={handleDownload}
                aria-label="Unduh foto"
                title="Unduh Foto"
                className="min-w-[44px] min-h-[44px] rounded-2xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setLightboxOpen(true);
                }}
                aria-label="Layar penuh"
                title="Layar Penuh"
                className="min-w-[44px] min-h-[44px] rounded-2xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. MENU DRAWER GLASS */}
      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* 5. LIGHTBOX FULLSCREEN (Framer Motion only on transform & opacity) */}
      <AnimatePresence>
        {lightboxOpen && currentPhoto && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={motionTransition}
            style={{ willChange: 'opacity' }}
            className="fixed inset-0 z-50 bg-black/92 flex flex-col justify-between p-3 sm:p-6"
            onClick={() => setLightboxOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={currentPhoto.title}
          >
            {/* Top Lightbox Bar */}
            <div
              className="glass-panel max-w-4xl w-full mx-auto rounded-[20px] px-4 py-2.5 flex items-center justify-between gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-orange-400 truncate">
                  {currentPhoto.kegiatan}
                </p>
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {currentPhoto.title}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-mono text-slate-300 px-2 hidden sm:inline">
                  {formatCounter(safeIndex + 1)} / {formatCounter(items.length)}
                </span>
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Bagikan foto"
                  className="min-w-[44px] min-h-[44px] rounded-xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
                >
                  {copiedShare ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  aria-label="Unduh foto"
                  className="min-w-[44px] min-h-[44px] rounded-xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Tutup layar penuh"
                  className="min-w-[44px] min-h-[44px] rounded-xl glass-pill flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Center Full Resolution Photo */}
            <motion.div
              initial={shouldReduceMotion ? { scale: 1, opacity: 1 } : { scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={shouldReduceMotion ? { scale: 1, opacity: 0 } : { scale: 0.95, opacity: 0 }}
              transition={motionTransition}
              style={{ willChange: 'transform, opacity' }}
              className="relative flex-1 max-w-4xl w-full mx-auto my-3 flex items-center justify-center overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => pauseAndNavigate(safeIndex - 1)}
                aria-label="Foto sebelumnya"
                className="absolute left-2 z-10 min-w-[44px] min-h-[44px] rounded-2xl glass-panel flex items-center justify-center text-white cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <Image
                src={currentPhoto.imageUrl}
                alt={currentPhoto.title}
                width={1200}
                height={1600}
                unoptimized={currentPhoto.imageUrl.startsWith('/images/')}
                quality={80}
                sizes="(max-width: 1024px) 95vw, 850px"
                className="max-h-[68vh] w-auto h-auto object-contain rounded-2xl"
              />

              <button
                type="button"
                onClick={() => pauseAndNavigate(safeIndex + 1)}
                aria-label="Foto berikutnya"
                className="absolute right-2 z-10 min-w-[44px] min-h-[44px] rounded-2xl glass-panel flex items-center justify-center text-white cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </motion.div>

            {/* Bottom Caption, Kegiatan & Tanggal */}
            <div
              className="glass-panel max-w-2xl w-full mx-auto rounded-[20px] px-4 py-3 text-center space-y-1"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-center gap-2 text-xs text-orange-400 font-medium">
                <span>{currentPhoto.kegiatan}</span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {currentPhoto.tanggal}
                </span>
              </div>
              {currentPhoto.caption && (
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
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
