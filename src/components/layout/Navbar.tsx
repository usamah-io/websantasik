'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Images } from 'lucide-react';
import { MenuDrawer } from './MenuDrawer';

export function Navbar() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Homepage (/) renders its own integrated gallery Top Bar Glass with photo count, search & view toggle
  if (pathname === '/') {
    return null;
  }

  return (
    <>
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2">
        <div className="glass-panel max-w-5xl mx-auto rounded-[22px] px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
          {/* Left: Menu Button */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu navigasi"
            className="min-w-[44px] min-h-[44px] rounded-2xl glass-pill flex items-center justify-center text-slate-100 hover:text-white cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Center: Title */}
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <Image
              src="/logo.webp"
              alt="Logo SAN Tasikmalaya"
              width={28}
              height={28}
              className="w-7 h-7 rounded-lg object-contain shrink-0"
            />
            <span className="font-bold text-sm sm:text-base text-white truncate">
              Galeri SAN Tasikmalaya
            </span>
          </Link>

          {/* Right: Quick Back to Gallery */}
          <Link
            href="/"
            aria-label="Kembali ke Galeri"
            className="min-w-[44px] min-h-[44px] px-3 rounded-2xl glass-pill flex items-center justify-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white"
          >
            <Images className="w-4 h-4 text-orange-400 shrink-0" />
            <span className="hidden sm:inline">Galeri</span>
          </Link>
        </div>
      </header>

      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
