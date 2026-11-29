'use client';

import { useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
import { InstagramIcon, YoutubeOutlineIcon } from '@/components/ui/SocialIcons';
import { SanLogo } from '@/components/ui/SanLogo';
import { useTheme, type ThemeMode } from '@/components/theme/ThemeProvider';
import { useOverlayHistory } from '@/lib/useOverlayHistory';

interface MenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Menu trigger button element used to position the floating popover directly below it */
  anchorEl?: HTMLElement | null;
  /** Optional Grid/Book view switcher when opened from an album page */
  viewMode?: 'book' | 'grid';
  onSelectViewMode?: (mode: 'book' | 'grid', fromMenu?: boolean) => void;
}

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  originX: number;
}

const OFFICIAL_IG = 'https://www.instagram.com/san.tasikmalaya.2020/';
const OFFICIAL_YT = 'https://www.youtube.com/@sanchaptertasikmalaya3661';
const OFFICIAL_WA = 'https://wa.me/6281234567890?text=Halo%20SAN%20Chapter%20Tasikmalaya';
const OFFICIAL_EMAIL = 'san.tasikmalaya.2020@gmail.com';

// Disembunyikan sementara dari menu tanpa menghapus kodenya (Anggota, Tentang Kami, WhatsApp)
const SHOW_LEGACY_MENU_ITEMS = false;

const POPOVER_DESIRED_WIDTH = 280;
const VIEWPORT_MARGIN = 12;
const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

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

function findVisibleMenuButton(anchorEl?: HTMLElement | null): HTMLElement | null {
  if (anchorEl && anchorEl.isConnected) {
    const r = anchorEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return anchorEl;
  }
  if (typeof document === 'undefined') return null;
  const candidates = document.querySelectorAll<HTMLElement>(
    'button[aria-label="Buka menu"], button[aria-label="Buka menu navigasi"]'
  );
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

function computePopoverCoords(anchorEl?: HTMLElement | null): PopoverCoords {
  if (typeof window === 'undefined') {
    return { top: 64, left: 12, width: POPOVER_DESIRED_WIDTH, maxHeight: 520, originX: 256 };
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(POPOVER_DESIRED_WIDTH, Math.max(220, vw - VIEWPORT_MARGIN * 2));
  const trigger = findVisibleMenuButton(anchorEl);

  if (trigger) {
    const rect = trigger.getBoundingClientRect();
    const top = Math.min(Math.max(VIEWPORT_MARGIN, rect.bottom + 8), Math.max(VIEWPORT_MARGIN, vh - 220));
    const preferredLeft = rect.right - width;
    const left = Math.max(VIEWPORT_MARGIN, Math.min(preferredLeft, vw - width - VIEWPORT_MARGIN));
    const triggerCenterX = rect.left + rect.width / 2;
    const originX = Math.max(18, Math.min(width - 18, triggerCenterX - left));
    const maxHeight = Math.max(200, vh - top - VIEWPORT_MARGIN);
    return { top, left, width, maxHeight, originX };
  }

  const top = 62;
  const left = Math.max(VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
  return {
    top,
    left,
    width,
    maxHeight: Math.max(200, vh - top - VIEWPORT_MARGIN),
    originX: width - 24,
  };
}

export function MenuDrawer({
  isOpen,
  onClose,
  anchorEl,
  viewMode = 'book',
  onSelectViewMode,
}: MenuDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [session, setSession] = useState<any>(cachedMenuSession ?? null);
  const [coords, setCoords] = useState<PopoverCoords>(() => computePopoverCoords(anchorEl));

  const panelRef = useRef<HTMLDivElement>(null);
  const lastAnchorRef = useRef<HTMLElement | null>(null);

  const { closeWithHistory, consumeForNavigation, hasPushedEntry } = useOverlayHistory(
    'menu',
    isOpen,
    onClose
  );

  // Sync popover anchor coordinates right before paint when opening and on resize/scroll
  useLayoutEffect(() => {
    if (!isOpen) return;
    lastAnchorRef.current = findVisibleMenuButton(anchorEl);
    const sync = () => setCoords(computePopoverCoords(anchorEl));
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('scroll', sync, { passive: true });
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('scroll', sync);
    };
  }, [isOpen, anchorEl]);

  // Focus panel cleanly on open so keyboard Arrow/Tab navigation starts immediately
  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen]);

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

  const closeAndRestoreFocus = useCallback(() => {
    closeWithHistory();
    requestAnimationFrame(() => {
      lastAnchorRef.current?.focus({ preventScroll: true });
    });
  }, [closeWithHistory]);

  // Keyboard accessibility: Esc, ArrowUp/ArrowDown, Home/End, and Tab focus cycling
  useEffect(() => {
    if (!isOpen && !aboutOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (aboutOpen) setAboutOpen(false);
        else closeAndRestoreFocus();
        return;
      }

      if (!isOpen || aboutOpen) return;
      const panel = panelRef.current;
      if (!panel) return;

      const menuItems = Array.from(
        panel.querySelectorAll<HTMLElement>('[data-menu-item="true"]:not([disabled])')
      );
      const allFocusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      );

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (menuItems.length === 0) return;
        e.preventDefault();
        const active = document.activeElement as HTMLElement | null;
        const idx = menuItems.indexOf(active as HTMLElement);
        const nextIdx =
          e.key === 'ArrowDown'
            ? idx < 0
              ? 0
              : (idx + 1) % menuItems.length
            : idx <= 0
            ? menuItems.length - 1
            : idx - 1;
        menuItems[nextIdx]?.focus();
      } else if (e.key === 'Home') {
        if (menuItems.length === 0) return;
        e.preventDefault();
        menuItems[0]?.focus();
      } else if (e.key === 'End') {
        if (menuItems.length === 0) return;
        e.preventDefault();
        menuItems[menuItems.length - 1]?.focus();
      } else if (e.key === 'Tab' && allFocusable.length > 0) {
        const first = allFocusable[0];
        const last = allFocusable[allFocusable.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || active === panel || !panel.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !panel.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, aboutOpen, closeAndRestoreFocus]);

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

  // Subtle sequential stagger (25ms step, capped so total duration never exceeds 250ms; instant if reduced motion)
  const itemMotionProps = (index: number) => {
    if (prefersReducedMotion) {
      return {
        initial: { opacity: 1, y: 0 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0 },
      };
    }
    const delay = Math.min(index * 0.025, 0.125);
    return {
      initial: { opacity: 0, y: 4 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.125, delay, ease: EASE_SMOOTH },
    };
  };

  const userRole = (session?.user as any)?.role || 'user';
  const isAdmin = userRole === 'super_admin' || userRole === 'admin';
  const isHome = pathname === '/';
  const isAlbumPage = pathname?.startsWith('/album/');
  const isDownloadPage = pathname === '/unduh';
  const isCertificatePage = pathname === '/sertifikat' || pathname?.startsWith('/sertifikat/');
  const isNewsPage = pathname?.startsWith('/berita');
  const isAdminPage = pathname?.startsWith('/admin');

  const userName = session?.user?.name || session?.user?.email || 'Pengguna';
  const userImage = session?.user?.image as string | undefined;
  const userInitial = String(userName).trim().charAt(0).toUpperCase() || 'U';

  let itemIdx = 0;

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <div
            key="menu-popover-backdrop"
            className="fixed inset-0 z-50 bg-transparent"
            onClick={closeWithHistory}
          >
            {/* Floating Monochrome Popover anchored directly below the menu trigger button */}
            <motion.div
              ref={panelRef}
              role="menu"
              tabIndex={-1}
              aria-label="Menu navigasi utama"
              initial={prefersReducedMotion ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.96, y: -6 }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
                transition: prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: EASE_SMOOTH },
              }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0 } }
                  : { opacity: 0, scale: 0.96, y: -6, transition: { duration: 0.12, ease: 'easeOut' } }
              }
              className="menu-popover-surface fixed overflow-y-auto focus:outline-none select-none"
              style={{
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: `${coords.width}px`,
                maxWidth: 'calc(100vw - 24px)',
                maxHeight: `${coords.maxHeight}px`,
                transformOrigin: `${coords.originX}px 0px`,
                willChange: 'transform, opacity',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Group 1: Main Navigation */}
              <div className="space-y-0.5">
                <motion.button
                  {...itemMotionProps(itemIdx++)}
                  type="button"
                  role="menuitem"
                  data-menu-item="true"
                  data-active={isHome ? 'true' : undefined}
                  aria-current={isHome ? 'page' : undefined}
                  onClick={() => navigateFromMenu('/')}
                  className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                >
                  <FolderOpen
                    className="w-[17px] h-[17px] shrink-0"
                    strokeWidth={1.75}
                    style={{ color: 'var(--popover-icon)' }}
                  />
                  <span className="truncate">Semua Album</span>
                </motion.button>

                {isAlbumPage && onSelectViewMode && (
                  <motion.button
                    {...itemMotionProps(itemIdx++)}
                    type="button"
                    role="menuitem"
                    data-menu-item="true"
                    data-active={viewMode === 'grid' ? 'true' : undefined}
                    onClick={handleToggleViewMode}
                    className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                  >
                    {viewMode === 'grid' ? (
                      <>
                        <BookOpen
                          className="w-[17px] h-[17px] shrink-0"
                          strokeWidth={1.75}
                          style={{ color: 'var(--popover-icon)' }}
                        />
                        <span className="truncate">Tampilan Buku</span>
                      </>
                    ) : (
                      <>
                        <LayoutGrid
                          className="w-[17px] h-[17px] shrink-0"
                          strokeWidth={1.75}
                          style={{ color: 'var(--popover-icon)' }}
                        />
                        <span className="truncate">Lihat Semua Foto</span>
                      </>
                    )}
                  </motion.button>
                )}

                <motion.button
                  {...itemMotionProps(itemIdx++)}
                  type="button"
                  role="menuitem"
                  data-menu-item="true"
                  data-active={isDownloadPage ? 'true' : undefined}
                  aria-current={isDownloadPage ? 'page' : undefined}
                  onClick={() => navigateFromMenu('/unduh')}
                  className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                >
                  <Download
                    className="w-[17px] h-[17px] shrink-0"
                    strokeWidth={1.75}
                    style={{ color: 'var(--popover-icon)' }}
                  />
                  <span className="truncate">Unduh Foto</span>
                </motion.button>

                <motion.button
                  {...itemMotionProps(itemIdx++)}
                  type="button"
                  role="menuitem"
                  data-menu-item="true"
                  data-active={isCertificatePage ? 'true' : undefined}
                  aria-current={isCertificatePage ? 'page' : undefined}
                  onClick={() => navigateFromMenu('/sertifikat')}
                  className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                >
                  <Award
                    className="w-[17px] h-[17px] shrink-0"
                    strokeWidth={1.75}
                    style={{ color: 'var(--popover-icon)' }}
                  />
                  <span className="truncate">Sertifikat</span>
                </motion.button>

                <motion.button
                  {...itemMotionProps(itemIdx++)}
                  type="button"
                  role="menuitem"
                  data-menu-item="true"
                  data-active={isNewsPage ? 'true' : undefined}
                  aria-current={isNewsPage ? 'page' : undefined}
                  onClick={() => navigateFromMenu('/berita')}
                  className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                >
                  <FileText
                    className="w-[17px] h-[17px] shrink-0"
                    strokeWidth={1.75}
                    style={{ color: 'var(--popover-icon)' }}
                  />
                  <span className="truncate">Berita</span>
                </motion.button>

                {isAdmin && (
                  <motion.button
                    {...itemMotionProps(itemIdx++)}
                    type="button"
                    role="menuitem"
                    data-menu-item="true"
                    data-active={isAdminPage ? 'true' : undefined}
                    aria-current={isAdminPage ? 'page' : undefined}
                    onClick={() => navigateFromMenu('/admin')}
                    className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                  >
                    <LayoutDashboard
                      className="w-[17px] h-[17px] shrink-0"
                      strokeWidth={1.75}
                      style={{ color: 'var(--popover-icon)' }}
                    />
                    <span className="truncate">Dashboard Admin</span>
                  </motion.button>
                )}

                {SHOW_LEGACY_MENU_ITEMS && (
                  <>
                    <motion.button
                      {...itemMotionProps(itemIdx++)}
                      type="button"
                      role="menuitem"
                      data-menu-item="true"
                      onClick={() => navigateFromMenu('/anggota')}
                      className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                    >
                      <Users
                        className="w-[17px] h-[17px] shrink-0"
                        strokeWidth={1.75}
                        style={{ color: 'var(--popover-icon)' }}
                      />
                      <span className="truncate">Anggota</span>
                    </motion.button>

                    <motion.button
                      {...itemMotionProps(itemIdx++)}
                      type="button"
                      role="menuitem"
                      data-menu-item="true"
                      onClick={() => {
                        closeWithHistory();
                        setAboutOpen(true);
                      }}
                      className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                    >
                      <Info
                        className="w-[17px] h-[17px] shrink-0"
                        strokeWidth={1.75}
                        style={{ color: 'var(--popover-icon)' }}
                      />
                      <span className="truncate">Tentang Kami</span>
                    </motion.button>
                  </>
                )}
              </div>

              <div className="menu-popover-divider" role="separator" />

              {/* Group 2: Compact Monochrome Theme Segmented Control (sliding 220ms pill) */}
              <motion.div {...itemMotionProps(itemIdx++)} className="px-0.5 py-1">
                <div
                  role="radiogroup"
                  aria-label="Tema tampilan"
                  className="grid grid-cols-[1.26fr_0.87fr_0.87fr] gap-0.5 p-1 rounded-[14px]"
                  style={{ backgroundColor: 'var(--popover-seg-bg)' }}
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
                        className="relative h-[34px] px-1.5 rounded-[10px] flex items-center justify-center gap-1 text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
                        style={{
                          color: active ? 'var(--popover-text)' : 'var(--popover-text-muted)',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="san-theme-seg-pill"
                            aria-hidden="true"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { duration: 0.22, ease: EASE_SMOOTH }
                            }
                            className="pointer-events-none absolute inset-0"
                            style={{
                              borderRadius: 10,
                              backgroundColor: 'var(--popover-seg-active)',
                            }}
                          />
                        )}
                        <Icon className="relative z-10 w-[13px] h-[13px] shrink-0" strokeWidth={1.85} />
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>

              <div className="menu-popover-divider" role="separator" />

              {/* Group 3: Monochrome Social Links (ordinary menu items, no brand color, no thick boxes) */}
              <div className="space-y-0.5">
                <motion.a
                  {...itemMotionProps(itemIdx++)}
                  href={OFFICIAL_IG}
                  target="_blank"
                  rel="noreferrer"
                  role="menuitem"
                  data-menu-item="true"
                  aria-label="Instagram SAN Chapter Tasikmalaya"
                  onClick={closeWithHistory}
                  className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium"
                >
                  <InstagramIcon className="w-[17px] h-[17px] shrink-0 opacity-80" />
                  <span className="truncate">Instagram</span>
                </motion.a>

                <motion.a
                  {...itemMotionProps(itemIdx++)}
                  href={OFFICIAL_YT}
                  target="_blank"
                  rel="noreferrer"
                  role="menuitem"
                  data-menu-item="true"
                  aria-label="YouTube SAN Chapter Tasikmalaya"
                  onClick={closeWithHistory}
                  className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium"
                >
                  <YoutubeOutlineIcon className="w-[17px] h-[17px] shrink-0 opacity-80" />
                  <span className="truncate">YouTube</span>
                </motion.a>
              </div>

              <div className="menu-popover-divider" role="separator" />

              {/* Group 4: Auth (plain item at bottom; avatar + soft-red Keluar after login) */}
              {session ? (
                <motion.div {...itemMotionProps(itemIdx++)}>
                  <div className="px-3 py-2 flex items-center gap-2.5 min-w-0">
                    {userImage ? (
                      <img
                        src={userImage}
                        alt={userName}
                        width={26}
                        height={26}
                        className="w-[26px] h-[26px] rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="w-[26px] h-[26px] rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0"
                        style={{
                          backgroundColor: 'var(--popover-seg-active)',
                          color: 'var(--popover-text)',
                        }}
                      >
                        {userInitial}
                      </span>
                    )}
                    <span
                      className="text-[13px] font-medium truncate"
                      style={{ color: 'var(--popover-text-muted)' }}
                    >
                      {userName}
                    </span>
                  </div>

                  <div className="menu-popover-divider" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    data-menu-item="true"
                    onClick={handleSignOut}
                    className="menu-popover-item menu-popover-danger w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                  >
                    <LogOut className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                    <span>Keluar</span>
                  </button>
                </motion.div>
              ) : (
                <motion.button
                  {...itemMotionProps(itemIdx++)}
                  type="button"
                  role="menuitem"
                  data-menu-item="true"
                  onClick={() => navigateFromMenu('/login')}
                  className="menu-popover-item w-full flex items-center gap-3 text-[14px] font-medium text-left cursor-pointer"
                >
                  <LogIn
                    className="w-[17px] h-[17px] shrink-0"
                    strokeWidth={1.75}
                    style={{ color: 'var(--popover-icon)' }}
                  />
                  <span>Masuk</span>
                </motion.button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
