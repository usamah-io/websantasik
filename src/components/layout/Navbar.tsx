'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { MenuDrawer } from './MenuDrawer';

export function Navbar() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Homepage (/) and album pages (/album/[slug]) render their own floating Super Clean Top Bar
  if (pathname === '/' || pathname?.startsWith('/album/')) {
    return null;
  }

  return (
    <>
      <header className="sticky top-0 z-40 px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          {/* Left: SAN circular logo placeholder (~40px) */}
          <Link
            href="/"
            aria-label="Kembali ke Galeri SAN Chapter Tasikmalaya"
            className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-xs font-bold tracking-wider text-white shrink-0"
          >
            SAN
          </Link>

          {/* Center: Title */}
          <Link href="/" className="min-w-0 text-center">
            <span className="font-semibold text-sm sm:text-base text-white truncate block">
              SAN Chapter Tasikmalaya
            </span>
          </Link>

          {/* Right: Circular Menu button (>= 44px) */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu navigasi"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full glass-circle-btn flex items-center justify-center text-slate-100 hover:text-white cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
