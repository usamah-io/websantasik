'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Download, Menu, X, ExternalLink } from 'lucide-react';
import { SanLogo } from '@/components/ui/SanLogo';
import { MenuDrawer } from '@/components/layout/MenuDrawer';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useOverlayHistory } from '@/lib/useOverlayHistory';

export interface DownloadPhotoItem {
  id: string;
  title: string;
  thumb: string;
  medium: string;
  blur: string;
  download: string;
  fileName: string;
  width: number;
  height: number;
  albumSlug: string;
  albumTitle: string;
  photoNumber: number;
}

export interface DownloadAlbumGroup {
  slug: string;
  judul: string;
  tanggal: string;
  coverBlur?: string;
  photoCount: number;
  photos: DownloadPhotoItem[];
}

interface DownloadGalleryViewProps {
  albums: DownloadAlbumGroup[];
}

const INITIAL_BATCH = 48;
const LOAD_MORE_STEP = 48;

function getDownloadExtension(downloadUrl: string): string {
  const clean = downloadUrl.split('?')[0];
  const dot = clean.lastIndexOf('.');
  if (dot >= 0) {
    const ext = clean.slice(dot).toLowerCase();
    if (ext.length >= 3 && ext.length <= 6) return ext;
  }
  return '.webp';
}

function buildCleanFileName(photo: DownloadPhotoItem): string {
  const num = String(photo.photoNumber).padStart(2, '0');
  const ext = getDownloadExtension(photo.download);
  return `san-tasikmalaya-${photo.albumSlug}-${num}${ext}`;
}

export function DownloadGalleryView({ albums }: DownloadGalleryViewProps) {
  const router = useRouter();
  const { setWallpaperUrl, hasInternalHistory } = useTheme();

  const [selectedSlug, setSelectedSlug] = useState<string>(albums[0]?.slug || 'all');
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_BATCH);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [isIosDevice, setIsIosDevice] = useState(false);

  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  // Detect iOS where <a download> opens image inline instead of triggering direct save
  useEffect(() => {
    const ua = navigator.userAgent || '';
    const ios =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIosDevice(ios);
  }, []);

  const allPhotos = useMemo(() => albums.flatMap((a) => a.photos), [albums]);

  const activePhotos = useMemo(() => {
    if (selectedSlug === 'all') return allPhotos;
    return albums.find((a) => a.slug === selectedSlug)?.photos || [];
  }, [albums, allPhotos, selectedSlug]);

  const visiblePhotos = useMemo(
    () => activePhotos.slice(0, visibleCount),
    [activePhotos, visibleCount]
  );

  const hasMore = visibleCount < activePhotos.length;
  const previewPhoto = previewIndex !== null ? activePhotos[previewIndex] || null : null;

  // Register fullscreen preview overlay in browser history so Back closes Preview first
  const previewHistory = useOverlayHistory(
    'unduh-preview',
    previewIndex !== null,
    () => setPreviewIndex(null)
  );

  // Sync ultra-light 40px wallpaper backdrop
  useEffect(() => {
    if (previewPhoto?.blur) {
      setWallpaperUrl(previewPhoto.blur);
      return;
    }
    const activeAlbum = albums.find((a) => a.slug === selectedSlug) || albums[0];
    if (activeAlbum?.coverBlur) {
      setWallpaperUrl(activeAlbum.coverBlur);
    }
  }, [previewPhoto?.blur, albums, selectedSlug, setWallpaperUrl]);

  // Reset rendered batch to 48 when changing album tab
  const handleSelectAlbum = useCallback((slug: string) => {
    setSelectedSlug(slug);
    setVisibleCount(INITIAL_BATCH);
  }, []);

  // Simple IntersectionObserver to load next batch of 48 thumbnails lazily when scrolled near bottom
  useEffect(() => {
    if (!hasMore) return;
    const node = loadMoreSentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(activePhotos.length, prev + LOAD_MORE_STEP));
        }
      },
      { rootMargin: '260px 0px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [hasMore, activePhotos.length]);

  const stepPreview = useCallback(
    (delta: number) => {
      setPreviewIndex((prev) => {
        if (prev === null || activePhotos.length <= 1) return prev;
        return (prev + delta + activePhotos.length) % activePhotos.length;
      });
    },
    [activePhotos.length]
  );

  // Keyboard navigation in fullscreen preview
  useEffect(() => {
    if (previewIndex === null || drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        previewHistory.closeWithHistory();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPreview(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepPreview(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewIndex, drawerOpen, previewHistory, stepPreview]);

  const handleTopBack = useCallback(() => {
    if (hasInternalHistory) router.back();
    else router.push('/');
  }, [hasInternalHistory, router]);

  const formatCounter = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between relative select-none overflow-x-hidden">
      {/* 1. UNIFIED FLOATING TOP BAR (Back + SAN Logo | Unduh Foto + Count | Menu) */}
      <header className="gallery-header-safe relative z-30 w-full max-w-6xl mx-auto">
        {/* Mobile portrait: 2 tidy rows */}
        <div className="gallery-header-portrait">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleTopBack}
                aria-label="Kembali"
                className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <SanLogo sizeClass="w-[38px] h-[38px]" sizePx={38} />
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>
          </div>

          <div className="w-full text-center mt-1.5 px-1">
            <h1 className="font-semibold text-[16px] leading-snug text-[var(--text-primary)] whitespace-nowrap truncate tracking-tight">
              Unduh Foto
            </h1>
            <p className="text-[11px] leading-tight text-[var(--text-muted)] font-medium mt-0.5">
              {activePhotos.length} Foto Tersedia
            </p>
          </div>
        </div>

        {/* Desktop & Landscape: 1 symmetric row */}
        <div className="gallery-header-wide">
          <div className="justify-self-start flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTopBack}
              aria-label="Kembali"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <SanLogo sizeClass="w-10 h-10" sizePx={40} />
          </div>

          <div className="justify-self-center w-full min-w-0 text-center">
            <h1 className="font-semibold text-sm md:text-base leading-tight text-[var(--text-primary)] whitespace-nowrap truncate tracking-tight">
              Unduh Foto
            </h1>
            <p className="text-[11px] md:text-xs leading-tight text-[var(--text-muted)] font-medium mt-0.5">
              {activePhotos.length} Foto Tersedia
            </p>
          </div>

          <div className="justify-self-end flex items-center">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. ALBUM SELECTOR CHIPS + RESPONSIVE SQUARE THUMBNAIL GRID */}
      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 pb-8 space-y-5">
        {/* Horizontal scrollable album chips (1 per album + "Semua") */}
        <div
          role="tablist"
          aria-label="Pilih album untuk diunduh"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {albums.map((album) => {
            const active = selectedSlug === album.slug;
            return (
              <button
                key={album.slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectAlbum(album.slug)}
                className={`shrink-0 min-h-[42px] px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'glass-pill-active font-semibold' : 'glass-pill'
                }`}
              >
                {album.judul}{' '}
                <span className="opacity-75 text-[11px]">({album.photoCount})</span>
              </button>
            );
          })}

          <button
            type="button"
            role="tab"
            aria-selected={selectedSlug === 'all'}
            onClick={() => handleSelectAlbum('all')}
            className={`shrink-0 min-h-[42px] px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
              selectedSlug === 'all' ? 'glass-pill-active font-semibold' : 'glass-pill'
            }`}
          >
            Semua <span className="opacity-75 text-[11px]">({allPhotos.length})</span>
          </button>
        </div>

        {/* Square Thumbnail Grid: Mobile 3 col, Tablet 4-5 col, Desktop 6 col (thumbs only, lazy-load, fixed 400x400) */}
        <div
          aria-label="Daftar thumbnail foto"
          className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-3"
        >
          {visiblePhotos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setPreviewIndex(idx)}
              aria-label={`Pratinjau ${photo.title}`}
              className="group relative aspect-square rounded-[12px] sm:rounded-[14px] overflow-hidden border border-[var(--glass-border)] bg-[var(--blank-page-bg)] cursor-pointer focus-visible:outline-none"
            >
              <Image
                src={photo.thumb}
                alt={photo.title}
                width={400}
                height={400}
                unoptimized
                preload={idx === 0}
                fetchPriority={idx < 3 ? 'high' : 'low'}
                loading={idx < 3 ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
            </button>
          ))}
        </div>

        {/* Load More Sentinel + Manual Fallback Button */}
        {hasMore && (
          <div ref={loadMoreSentinelRef} className="pt-3 flex justify-center">
            <button
              type="button"
              onClick={() =>
                setVisibleCount((prev) => Math.min(activePhotos.length, prev + LOAD_MORE_STEP))
              }
              className="min-h-[46px] px-6 rounded-full glass-pill text-xs sm:text-sm font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Muat lebih banyak ({activePhotos.length - visibleCount} foto tersisa)
            </button>
          </div>
        )}
      </div>

      {/* 3. BOTTOM BRAND LINE */}
      <footer className="gallery-footer-safe relative z-20 w-full pt-2 flex justify-center">
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[var(--text-subtle)] whitespace-nowrap font-medium">
          SENYUM ANAK NUSANTARA
        </p>
      </footer>

      {/* 4. MENU DRAWER */}
      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* 5. FULLSCREEN PHOTO PREVIEW OVERLAY (medium image + full-res download CTA + swipe/arrows + Back closes) */}
      {previewPhoto && previewIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${previewPhoto.title}`}
          className="fixed inset-0 z-50 overlay-fade-in flex flex-col justify-between"
          style={{ backgroundColor: 'var(--lightbox-bg)' }}
          onClick={previewHistory.closeWithHistory}
        >
          {/* Preview Top Bar */}
          <div
            className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-2 flex items-center justify-between gap-3"
            style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {previewPhoto.albumTitle}
              </p>
              <p className="text-xs font-mono text-[var(--text-muted)]">
                {formatCounter(previewIndex + 1)} / {formatCounter(activePhotos.length)}
              </p>
            </div>

            <button
              type="button"
              onClick={previewHistory.closeWithHistory}
              aria-label="Tutup pratinjau"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Preview Center Stage (supports left/right swipe & side arrow buttons) */}
          <div
            className="relative flex-1 min-h-0 w-full max-w-5xl mx-auto px-3 sm:px-14 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              const t = e.changedTouches[0];
              if (!start || !t) return;
              const dx = t.clientX - start.x;
              const dy = t.clientY - start.y;
              if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy)) {
                stepPreview(dx < 0 ? 1 : -1);
              }
            }}
          >
            {activePhotos.length > 1 && (
              <button
                type="button"
                onClick={() => stepPreview(-1)}
                aria-label="Foto sebelumnya"
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full glass-circle-btn items-center justify-center text-[var(--icon-color)] cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={previewPhoto.medium}
              alt={previewPhoto.title}
              width={previewPhoto.width || 1200}
              height={previewPhoto.height || 1600}
              decoding="async"
              className="max-h-[64dvh] max-w-full w-auto h-auto object-contain rounded-2xl shadow-[0_18px_46px_rgba(0,0,0,0.35)]"
            />

            {activePhotos.length > 1 && (
              <button
                type="button"
                onClick={() => stepPreview(1)}
                aria-label="Foto berikutnya"
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full glass-circle-btn items-center justify-center text-[var(--icon-color)] cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Preview Bottom Controls: Mobile prev/next + Big Pill Full-Res Download Button + iOS fallback hint */}
          <div
            className="w-full max-w-xl mx-auto px-4 pt-3 flex flex-col items-center gap-2.5"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-center gap-3 w-full">
              {activePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPreview(-1)}
                  aria-label="Foto sebelumnya"
                  className="sm:hidden w-12 h-12 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <a
                href={previewPhoto.download}
                download={isIosDevice ? undefined : buildCleanFileName(previewPhoto)}
                target={isIosDevice ? '_blank' : undefined}
                rel={isIosDevice ? 'noopener noreferrer' : undefined}
                data-download-btn="true"
                className="min-h-[52px] px-8 rounded-full bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 shadow-[0_10px_28px_rgba(249,115,22,0.34)] transition-colors"
              >
                <Download className="w-5 h-5 shrink-0" />
                <span>Unduh</span>
              </a>

              {activePhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPreview(1)}
                  aria-label="Foto berikutnya"
                  className="sm:hidden w-12 h-12 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {isIosDevice ? (
              <p className="text-[11px] text-[var(--text-muted)] text-center">
                Di iPhone/iPad: gambar terbuka di tab baru — tekan lama gambar lalu pilih Simpan ke Foto.
              </p>
            ) : (
              <a
                href={previewPhoto.download}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
              >
                <span>Buka resolusi penuh di tab baru (tekan lama untuk simpan)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
