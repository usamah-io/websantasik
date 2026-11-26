'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Menu } from 'lucide-react';
import type { AlbumSummary } from '@/data/albums';
import { AlbumFolderCard } from './AlbumFolderCard';
import { MenuDrawer } from '@/components/layout/MenuDrawer';

interface HomeAlbumsViewProps {
  albums: AlbumSummary[];
}

// Ubah ke true setelah file /public/logo-san.png tersedia
const USE_SAN_LOGO_IMAGE = false;
const SAN_LOGO_SRC = '/logo-san.png';

export function HomeAlbumsView({ albums }: HomeAlbumsViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col justify-between relative select-none overflow-hidden">
      {/* FLOATING TOP BAR (No big container box) */}
      <header className="relative z-30 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-2">
        <div className="grid grid-cols-[44px_1fr_44px] items-center gap-3">
          {/* Left: SAN circular logo (~40px) */}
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

          {/* Center: Title + "Pilih Album" */}
          <div className="min-w-0 text-center">
            <h1 className="font-semibold text-sm sm:text-base text-white truncate tracking-tight">
              SAN Chapter Tasikmalaya
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-400 font-medium mt-0.5">
              Pilih Album &bull; {albums.length} Album
            </p>
          </div>

          {/* Right: Single circular Menu glass button (>= 44px) */}
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full glass-circle-btn flex items-center justify-center text-slate-100 hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* CENTER: FROSTED-GLASS FOLDER GRID (2 columns desktop/tablet, 1 column mobile, generous whitespace) */}
      <section
        aria-label="Daftar Album Foto"
        className="flex-1 flex items-center justify-center px-6 sm:px-10 py-10 sm:py-12"
      >
        <div className="w-full max-w-[740px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-12 items-center">
          {albums.map((album, idx) => (
            <AlbumFolderCard key={album.slug} album={album} priority={idx === 0} />
          ))}
        </div>
      </section>

      {/* BOTTOM: ONLY "SENYUM ANAK NUSANTARA" */}
      <footer className="relative z-20 w-full px-4 pt-2 pb-6 sm:pb-8 flex justify-center">
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-white/60 whitespace-nowrap font-medium">
          SENYUM ANAK NUSANTARA
        </p>
      </footer>

      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
