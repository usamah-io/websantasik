'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, ChevronLeft } from 'lucide-react';
import { MenuDrawer } from './MenuDrawer';
import { SanLogo } from '@/components/ui/SanLogo';
import { useTheme } from '@/components/theme/ThemeProvider';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { hasInternalHistory } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  // Homepage (/), album pages (/album/[slug]), download (/unduh), and certificates (/sertifikat) render their own floating Super Clean Top Bar
  if (
    pathname === '/' ||
    pathname?.startsWith('/album/') ||
    pathname === '/unduh' ||
    pathname === '/sertifikat'
  ) {
    return null;
  }

  const handleBack = () => {
    if (hasInternalHistory) router.back();
    else router.push('/');
  };

  return (
    <>
      <header
        className="sticky top-0 z-40 px-4 sm:px-6 pb-3"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        <div className="max-w-5xl mx-auto grid grid-cols-[minmax(88px,1fr)_minmax(0,2fr)_minmax(88px,1fr)] items-center gap-3">
          {/* Left: Back button + SAN circular logo */}
          <div className="justify-self-start flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Kembali"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <Link href="/" aria-label="Beranda SAN Chapter Tasikmalaya">
              <SanLogo sizeClass="w-10 h-10" sizePx={40} />
            </Link>
          </div>

          {/* Center: Title */}
          <Link href="/" className="justify-self-center min-w-0 text-center">
            <span className="font-semibold text-sm sm:text-base text-[var(--text-primary)] truncate block">
              SAN Chapter Tasikmalaya
            </span>
          </Link>

          {/* Right: Circular Menu button */}
          <div className="justify-self-end flex items-center">
            <button
              type="button"
              onClick={(e) => {
                setMenuAnchor(e.currentTarget);
                setDrawerOpen((prev) => !prev);
              }}
              aria-label="Buka menu navigasi"
              aria-haspopup="menu"
              aria-expanded={drawerOpen}
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} anchorEl={menuAnchor} />
    </>
  );
}
