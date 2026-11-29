'use client';

import { useState, useEffect, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  FolderOpen,
  BookOpen,
  LayoutGrid,
  Download,
  Award,
  FileText,
  Users,
  Info,
  LogIn,
  LogOut,
  LayoutDashboard,
  X,
  MessageCircle,
  MapPin,
  Mail,
  ExternalLink,
  Image as ImageIcon,
  Moon,
  Sun,
} from 'lucide-react';
import { InstagramIcon, YoutubeIcon } from '@/components/ui/SocialIcons';
import { SanLogo } from '@/components/ui/SanLogo';
import { useTheme, type ThemeMode } from '@/components/theme/ThemeProvider';
import { useOverlayHistory } from '@/lib/useOverlayHistory';

interface MenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional Grid/Book view switcher when opened from an album page */
  viewMode?: 'book' | 'grid';
  onSelectViewMode?: (mode: 'book' | 'grid', fromMenu?: boolean) => void;
}

const OFFICIAL_IG = 'https://www.instagram.com/san.tasikmalaya.2020/';
const OFFICIAL_YT = 'https://www.youtube.com/@sanchaptertasikmalaya3661';
const OFFICIAL_WA = 'https://wa.me/6281234567890?text=Halo%20SAN%20Chapter%20Tasikmalaya';
const OFFICIAL_EMAIL = 'san.tasikmalaya.2020@gmail.com';

// Disembunyikan sementara dari menu tanpa menghapus kodenya (Anggota, Tentang Kami, WhatsApp)
const SHOW_LEGACY_MENU_ITEMS = false;

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  Icon: typeof ImageIcon;
}> = [
  { id: 'wallpaper', label: 'Wallpaper', Icon: ImageIcon },
  { id: 'dark', label: 'Gelap', Icon: Moon },
  { id: 'light', label: 'Terang', Icon: Sun },
];

// Cache auth session in memory once fetched so reopening the menu never triggers redundant requests
let cachedMenuSession: any | undefined = undefined;

export function MenuDrawer({
  isOpen,
  onClose,
  viewMode = 'book',
  onSelectViewMode,
}: MenuDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [session, setSession] = useState<any>(cachedMenuSession ?? null);

  const { closeWithHistory, consumeForNavigation, hasPushedEntry } = useOverlayHistory(
    'menu',
    isOpen,
    onClose
  );

  // Prefetch main menu destinations immediately; defer /api/auth/session check so cold auth never blocks route clicks
  useEffect(() => {
    if (!isOpen) return;
    router.prefetch('/');
    router.prefetch('/unduh');
    router.prefetch('/sertifikat');
    router.prefetch('/berita');

    if (cachedMenuSession !== undefined) {
      setSession(cachedMenuSession);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      import('next-auth/react')
        .then((mod) => mod.getSession())
        .then((sess) => {
          cachedMenuSession = sess || null;
          if (!cancelled && sess) setSession(sess);
        })
        .catch(() => {
          cachedMenuSession = null;
        });
    }, 900);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, router]);

  // Close with Esc key
  useEffect(() => {
    if (!isOpen && !aboutOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (aboutOpen) setAboutOpen(false);
        else closeWithHistory();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, aboutOpen, closeWithHistory]);

  // Navigate to a route cleanly from inside Menu without leaving a ghost menu history entry
  const navigateFromMenu = useCallback(
    (href: string) => {
      if (pathname === href) {
        closeWithHistory();
        return;
      }
      const hadMenuEntry = hasPushedEntry() && window.history.state?.__sanOverlay === 'menu';
      consumeForNavigation();
      onClose();
      if (hadMenuEntry) {
        // Replaces the temporary menu overlay entry -> history becomes [..., previousPage, href]
        router.replace(href);
      } else {
        router.push(href);
      }
    },
    [pathname, closeWithHistory, hasPushedEntry, consumeForNavigation, onClose, router]
  );

  const handleToggleViewMode = useCallback(() => {
    if (!onSelectViewMode) return;
    const nextMode: 'book' | 'grid' = viewMode === 'grid' ? 'book' : 'grid';
    if (nextMode === 'grid') {
      // Convert the open menu history entry in-place into the grid overlay entry (no ghost menu entry!)
      if (typeof window !== 'undefined' && window.history.state?.__sanOverlay === 'menu') {
        window.history.replaceState({ ...window.history.state, __sanOverlay: 'grid' }, '');
      }
      consumeForNavigation();
      onClose();
      onSelectViewMode('grid', true);
    } else {
      closeWithHistory();
      onSelectViewMode('book', true);
    }
  }, [onSelectViewMode, viewMode, consumeForNavigation, onClose, closeWithHistory]);

  const handleSignOut = async () => {
    closeWithHistory();
    const { signOut } = await import('next-auth/react');
    signOut({ callbackUrl: '/' });
  };

  const userRole = (session?.user as any)?.role || 'user';
  const isAdmin = userRole === 'super_admin' || userRole === 'admin';
  const isHome = pathname === '/';
  const isAlbumPage = pathname?.startsWith('/album/');
  const isDownloadPage = pathname === '/unduh';
  const isCertificatePage = pathname === '/sertifikat' || pathname?.startsWith('/sertifikat/');

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          style={{ backgroundColor: 'var(--backdrop-dim)' }}
          onClick={closeWithHistory}
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi"
        >
          {/* Mobile: FULL-SCREEN glass overlay | Desktop/Tablet: 360px full-height right side panel (fade opacity only) */}
          <div
            className="menu-surface-glass overlay-fade-in w-full h-full md:w-[360px] text-[var(--text-primary)] flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              {/* Menu Header — aligned cleanly with top bar safe-area */}
              <div
                className="flex items-center justify-between gap-3 px-5 md:px-6 pb-4 border-b border-[var(--divider)]"
                style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)' }}
              >
                <button
                  type="button"
                  onClick={() => navigateFromMenu('/')}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                >
                  <SanLogo sizeClass="w-10 h-10" sizePx={40} />
                  <div className="min-w-0">
                    <p className="font-semibold text-[15px] text-[var(--text-primary)] truncate leading-snug">
                      Senyum Anak Nusantara
                    </p>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      SAN Chapter Tasikmalaya
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={closeWithHistory}
                  aria-label="Tutup menu"
                  className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Items — large spacious rows (~56px, 18-20px text on mobile), left-aligned */}
              <nav className="px-5 md:px-6 pt-5 space-y-2" aria-label="Menu Utama">
                {/* 1. Semua Album */}
                <button
                  type="button"
                  onClick={() => navigateFromMenu('/')}
                  className={`w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer transition-colors ${
                    isHome
                      ? 'glass-pill-active'
                      : 'text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]'
                  }`}
                >
                  <FolderOpen
                    className={`w-5 h-5 shrink-0 ${
                      isHome ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>Semua Album</span>
                </button>

                {/* 2. Lihat Semua Foto / Tampilan Buku (toggle on album pages) */}
                {isAlbumPage && onSelectViewMode && (
                  <button
                    type="button"
                    onClick={handleToggleViewMode}
                    className={`w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer transition-colors ${
                      viewMode === 'grid'
                        ? 'glass-pill-active'
                        : 'text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]'
                    }`}
                  >
                    {viewMode === 'grid' ? (
                      <>
                        <BookOpen className="w-5 h-5 shrink-0 text-[var(--accent-text)]" />
                        <span>Tampilan Buku</span>
                      </>
                    ) : (
                      <>
                        <LayoutGrid className="w-5 h-5 shrink-0 text-[var(--text-muted)]" />
                        <span>Lihat Semua Foto</span>
                      </>
                    )}
                  </button>
                )}

                {/* 3. Unduh Foto (right below Lihat Semua Foto) */}
                <button
                  type="button"
                  onClick={() => navigateFromMenu('/unduh')}
                  className={`w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer transition-colors ${
                    isDownloadPage
                      ? 'glass-pill-active'
                      : 'text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]'
                  }`}
                >
                  <Download
                    className={`w-5 h-5 shrink-0 ${
                      isDownloadPage ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>Unduh Foto</span>
                </button>

                {/* 4. Sertifikat */}
                <button
                  type="button"
                  onClick={() => navigateFromMenu('/sertifikat')}
                  className={`w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer transition-colors ${
                    isCertificatePage
                      ? 'glass-pill-active'
                      : 'text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]'
                  }`}
                >
                  <Award
                    className={`w-5 h-5 shrink-0 ${
                      isCertificatePage ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>Sertifikat</span>
                </button>

                {/* 5. Berita */}
                <button
                  type="button"
                  onClick={() => navigateFromMenu('/berita')}
                  className={`w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer transition-colors ${
                    pathname?.startsWith('/berita')
                      ? 'glass-pill-active'
                      : 'text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]'
                  }`}
                >
                  <FileText
                    className={`w-5 h-5 shrink-0 ${
                      pathname?.startsWith('/berita')
                        ? 'text-[var(--accent-text)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>Berita</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigateFromMenu('/admin')}
                    className={`w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer transition-colors ${
                      pathname?.startsWith('/admin')
                        ? 'glass-pill-active'
                        : 'text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]'
                    }`}
                  >
                    <LayoutDashboard className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
                    <span>Dashboard Admin</span>
                  </button>
                )}

                {/* Hidden legacy menu items (code preserved for future activation) */}
                {SHOW_LEGACY_MENU_ITEMS && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateFromMenu('/anggota')}
                      className="w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]"
                    >
                      <Users className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                      <span>Anggota</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        closeWithHistory();
                        setAboutOpen(true);
                      }}
                      className="w-full min-h-[56px] px-4 rounded-2xl flex items-center gap-4 text-[19px] md:text-[16px] font-medium text-left cursor-pointer text-[var(--text-primary)] hover:bg-[var(--pill-bg-hover)]"
                    >
                      <Info className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                      <span>Tentang Kami</span>
                    </button>
                  </>
                )}
              </nav>

              {/* 4. Tema: 3-option Segmented Control (Wallpaper / Gelap / Terang) */}
              <div className="px-5 md:px-6 pt-6 mt-5 border-t border-[var(--divider)] space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
                  Tema Tampilan
                </p>
                <div
                  role="radiogroup"
                  aria-label="Pilih tema tampilan"
                  className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[var(--pill-bg)] border border-[var(--pill-border)]"
                >
                  {THEME_OPTIONS.map(({ id, label, Icon }) => {
                    const active = theme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setTheme(id)}
                        className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? 'glass-pill-active shadow-sm'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--pill-bg-hover)]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-[var(--accent-text)]' : ''}`} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Social Icons: Instagram & YouTube */}
              <div className="px-5 md:px-6 pt-5 space-y-2.5">
                <div className="flex items-center gap-3">
                  <a
                    href={OFFICIAL_IG}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Instagram SAN Tasikmalaya"
                    className="flex-1 min-h-[48px] px-4 rounded-2xl glass-pill flex items-center justify-center gap-2.5 text-sm font-medium text-[var(--text-primary)]"
                  >
                    <InstagramIcon className="w-[18px] h-[18px] text-rose-500 shrink-0" />
                    <span>Instagram</span>
                  </a>
                  <a
                    href={OFFICIAL_YT}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="YouTube SAN Tasikmalaya"
                    className="flex-1 min-h-[48px] px-4 rounded-2xl glass-pill flex items-center justify-center gap-2.5 text-sm font-medium text-[var(--text-primary)]"
                  >
                    <YoutubeIcon className="w-[18px] h-[18px] text-red-500 shrink-0" />
                    <span>YouTube</span>
                  </a>
                </div>
              </div>
            </div>

            {/* 6. Auth Button at Bottom */}
            <div
              className="px-5 md:px-6 pt-5 mt-6 border-t border-[var(--divider)]"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}
            >
              {session ? (
                <div className="space-y-2.5">
                  <div className="px-1 text-xs text-[var(--text-muted)] truncate">
                    Masuk sebagai{' '}
                    <strong className="text-[var(--text-primary)]">
                      {session.user?.name || session.user?.email}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full min-h-[50px] px-4 rounded-2xl flex items-center justify-center gap-2.5 text-sm font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--danger-bg)',
                      border: '1px solid var(--danger-border)',
                      color: 'var(--danger-text)',
                    }}
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Keluar</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => navigateFromMenu('/login')}
                  className="w-full min-h-[52px] px-5 rounded-2xl flex items-center justify-center gap-2.5 text-base font-semibold bg-orange-500 hover:bg-orange-400 text-slate-950 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>Masuk</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Preserved Tentang Kami Modal (activated when SHOW_LEGACY_MENU_ITEMS is re-enabled) */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setAboutOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
        >
          <div
            className="glass-panel w-full max-w-md rounded-[24px] p-6 text-[var(--text-primary)] space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--divider)] pb-3">
              <div className="flex items-center gap-3">
                <SanLogo sizeClass="w-10 h-10" sizePx={40} />
                <div>
                  <h2 id="about-modal-title" className="font-bold text-base">
                    SAN Chapter Tasikmalaya
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">Senyum Anak Nusantara</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                aria-label="Tutup dialog Tentang Kami"
                className="min-w-[44px] min-h-[44px] rounded-full glass-pill flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Wadah kolaborasi pemuda Kota & Kabupaten Tasikmalaya dalam pengabdian sosial, pendampingan pendidikan anak, serta pelestarian seni dan budaya daerah.
            </p>

            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-orange-500 shrink-0" />
                <span>Kota & Kabupaten Tasikmalaya, Jawa Barat</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-orange-500 shrink-0" />
                <a href={`mailto:${OFFICIAL_EMAIL}`} className="hover:text-orange-400 underline">
                  {OFFICIAL_EMAIL}
                </a>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--divider)]">
              <a
                href={OFFICIAL_WA}
                target="_blank"
                rel="noreferrer"
                className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Hubungi via WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
