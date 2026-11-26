'use client';

import { useState, useEffect, useMemo } from 'react';
import { Menu, Search, X } from 'lucide-react';
import type { AlbumSummary } from '@/data/albums';
import { AlbumFolderCard } from './AlbumFolderCard';
import { MenuDrawer } from '@/components/layout/MenuDrawer';
import { SanLogo } from '@/components/ui/SanLogo';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useOverlayHistory } from '@/lib/useOverlayHistory';

interface HomeAlbumsViewProps {
  albums: AlbumSummary[];
}

export function HomeAlbumsView({ albums }: HomeAlbumsViewProps) {
  const { setWallpaperUrl } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const searchHistory = useOverlayHistory('home-search', searchOpen, () => setSearchOpen(false));

  // Set Wallpaper theme backdrop to first album's ultra-light 40px cover blur
  useEffect(() => {
    if (albums[0]?.coverBlur) {
      setWallpaperUrl(albums[0].coverBlur);
    }
  }, [albums, setWallpaperUrl]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') searchHistory.closeWithHistory();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, searchHistory]);

  const filteredAlbums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return albums;
    return albums.filter(
      (a) => a.judul.toLowerCase().includes(q) || a.tanggal.toLowerCase().includes(q)
    );
  }, [albums, searchQuery]);

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between relative select-none overflow-x-hidden">
      {/* FLOATING TOP BAR — SAN logo left | SAN Chapter Tasikmalaya center | Menu & Search right */}
      <header className="gallery-header-safe relative z-30 w-full max-w-5xl mx-auto">
        {/* Mobile portrait: 2 tidy rows */}
        <div className="gallery-header-portrait">
          <div className="flex items-center justify-between gap-2">
            <SanLogo sizeClass="w-[38px] h-[38px]" sizePx={38} />

            <div className="flex items-center gap-[9px] shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Buka menu"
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
                aria-label="Cari album"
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
              SAN Chapter Tasikmalaya
            </h1>
            <p className="text-[11px] leading-tight text-[var(--text-muted)] font-medium mt-0.5">
              Pilih Album &bull; {albums.length} Album
            </p>
          </div>
        </div>

        {/* Desktop & Landscape: 1 symmetric row */}
        <div className="gallery-header-wide">
          <div className="justify-self-start flex items-center">
            <SanLogo sizeClass="w-10 h-10" sizePx={40} />
          </div>

          <div className="justify-self-center w-full min-w-0 text-center">
            <h1 className="font-semibold text-sm sm:text-base text-[var(--text-primary)] whitespace-nowrap truncate tracking-tight">
              SAN Chapter Tasikmalaya
            </h1>
            <p className="text-[11px] sm:text-xs text-[var(--text-muted)] font-medium mt-0.5">
              Pilih Album &bull; {albums.length} Album
            </p>
          </div>

          <div className="justify-self-end flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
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
              aria-label="Cari album"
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

        {/* Collapsible Minimal Search Bar for Albums */}
        {searchOpen && (
          <div className="absolute left-4 right-4 top-full mt-1.5 z-40 overlay-fade-in">
            <div className="glass-panel max-w-sm mx-auto rounded-full px-4 py-2 flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari album kegiatan..."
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

      {/* CENTER: FROSTED-GLASS FOLDER GRID (2 columns desktop/tablet, 1 column mobile, generous whitespace) */}
      <section
        aria-label="Daftar Album Foto"
        className="flex-1 flex items-center justify-center px-6 sm:px-10 py-8 sm:py-12"
      >
        {filteredAlbums.length === 0 ? (
          <div className="text-center space-y-3">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Album tidak ditemukan
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-h-[44px] px-5 py-2 rounded-full glass-circle-btn text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              Tampilkan Semua Album
            </button>
          </div>
        ) : (
          <div className="w-full max-w-[740px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12 items-center">
            {filteredAlbums.map((album, idx) => (
              <AlbumFolderCard key={album.slug} album={album} priority={idx === 0} />
            ))}
          </div>
        )}
      </section>

      {/* BOTTOM: ONLY "SENYUM ANAK NUSANTARA" */}
      <footer className="gallery-footer-safe relative z-20 w-full pt-2 flex justify-center">
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[var(--text-subtle)] whitespace-nowrap font-medium">
          SENYUM ANAK NUSANTARA
        </p>
      </footer>

      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
