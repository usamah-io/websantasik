'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';

export type ThemeMode = 'wallpaper' | 'dark' | 'light';

const STORAGE_KEY = 'san-theme';
const THEME_CROSSFADE_MS = 300;

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  wallpaperUrl: string | null;
  setWallpaperUrl: (url: string | null) => void;
  hasSanLogo: boolean;
  hasInternalHistory: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'wallpaper',
  setTheme: () => {},
  wallpaperUrl: null,
  setWallpaperUrl: () => {},
  hasSanLogo: false,
  hasInternalHistory: false,
});

interface ThemeProviderProps {
  children: ReactNode;
  defaultWallpaperUrl?: string | null;
  hasSanLogo?: boolean;
}

interface ThemeFadeState {
  id: number;
  fromTheme: ThemeMode;
  fromWallpaperUrl: string | null;
  fading: boolean;
}

function isValidTheme(val: unknown): val is ThemeMode {
  return val === 'wallpaper' || val === 'dark' || val === 'light';
}

const THEME_SURFACE_STYLE: Record<'dark' | 'light', { backgroundColor: string; backgroundImage: string }> = {
  dark: {
    backgroundColor: '#080c17',
    backgroundImage: 'radial-gradient(circle at 50% 18%, #17223b 0%, #0b101e 55%, #060912 100%)',
  },
  light: {
    backgroundColor: '#e6edf7',
    backgroundImage: 'linear-gradient(180deg, #f3f6fc 0%, #e6edf8 52%, #dce5f3 100%)',
  },
};

export function ThemeProvider({
  children,
  defaultWallpaperUrl = null,
  hasSanLogo = false,
}: ThemeProviderProps) {
  const pathname = usePathname();
  const [theme, setThemeState] = useState<ThemeMode>('wallpaper');
  const [wallpaperUrl, setWallpaperUrlState] = useState<string | null>(defaultWallpaperUrl);
  const [fadeLayer, setFadeLayer] = useState<ThemeFadeState | null>(null);

  // Track internal SPA navigation depth so album Back button knows whether router.back() stays inside the app
  const initialPathRef = useRef<string | null>(null);
  const [hasInternalHistory, setHasInternalHistory] = useState(false);

  const themeRef = useRef<ThemeMode>('wallpaper');
  const wallpaperUrlRef = useRef<string | null>(defaultWallpaperUrl);
  const fadeSeqRef = useRef(0);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeRafRef = useRef<number | null>(null);

  // Sync theme state from DOM attribute (applied synchronously by inline script in layout.tsx before hydration — ZERO initial animation)
  useEffect(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    if (isValidTheme(attr)) {
      themeRef.current = attr;
      setThemeState(attr);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);
      document.documentElement.removeAttribute('data-theme-transition');
    };
  }, []);

  useEffect(() => {
    if (initialPathRef.current === null) {
      initialPathRef.current = pathname;
      return;
    }
    if (pathname !== initialPathRef.current) {
      setHasInternalHistory(true);
    }
  }, [pathname]);

  // Reset wallpaper to default album cover on non-gallery routes
  useEffect(() => {
    if (!pathname?.startsWith('/album/') && pathname !== '/') {
      wallpaperUrlRef.current = defaultWallpaperUrl;
      setWallpaperUrlState(defaultWallpaperUrl);
    }
  }, [pathname, defaultWallpaperUrl]);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      const prev = themeRef.current;
      themeRef.current = next;

      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {}

      if (prev === next) {
        setThemeState(next);
        document.documentElement.setAttribute('data-theme', next);
        document.documentElement.style.colorScheme = next === 'light' ? 'light' : 'dark';
        return;
      }

      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);

      if (reduceMotion) {
        document.documentElement.removeAttribute('data-theme-transition');
        document.documentElement.setAttribute('data-theme', next);
        document.documentElement.style.colorScheme = next === 'light' ? 'light' : 'dark';
        setFadeLayer(null);
        setThemeState(next);
        return;
      }

      // Activate 250ms color transition on main surfaces & mount 2nd absolute backdrop layer at opacity:1 (zero white flash)
      document.documentElement.setAttribute('data-theme-transition', 'true');
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.style.colorScheme = next === 'light' ? 'light' : 'dark';

      const id = ++fadeSeqRef.current;
      setFadeLayer({
        id,
        fromTheme: prev,
        fromWallpaperUrl: wallpaperUrlRef.current || defaultWallpaperUrl,
        fading: false,
      });
      setThemeState(next);

      // Start pure opacity crossfade (1 -> 0 over 300ms) on the next paint frame
      fadeRafRef.current = requestAnimationFrame(() => {
        fadeRafRef.current = requestAnimationFrame(() => {
          setFadeLayer((curr) => (curr && curr.id === id ? { ...curr, fading: true } : curr));
        });
      });

      fadeTimerRef.current = setTimeout(() => {
        setFadeLayer((curr) => (curr && curr.id === id ? null : curr));
        document.documentElement.removeAttribute('data-theme-transition');
        fadeTimerRef.current = null;
      }, THEME_CROSSFADE_MS + 40);
    },
    [defaultWallpaperUrl]
  );

  const setWallpaperUrl = useCallback(
    (url: string | null) => {
      const resolved = url || defaultWallpaperUrl;
      wallpaperUrlRef.current = resolved;
      setWallpaperUrlState(resolved);
    },
    [defaultWallpaperUrl]
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        wallpaperUrl,
        setWallpaperUrl,
        hasSanLogo,
        hasInternalHistory,
      }}
    >
      {/* Layer 1: Current Theme Backdrop (Wallpaper image+scrim OR solid Dark/Light gradient) */}
      <ThemeBackdrop
        theme={theme}
        wallpaperUrl={wallpaperUrl || defaultWallpaperUrl}
        fadeLayer={fadeLayer}
      />
      <div className="relative z-10 min-h-[100dvh] flex flex-col">{children}</div>
    </ThemeContext.Provider>
  );
}

/**
 * 2-Layer GPU-only Theme Backdrop:
 * - Current theme sits at the base layer (with Wallpaper photo crossfade inside it when active).
 * - During an explicit user theme change, a temporary absolute top layer holds the previous theme's
 *   background and fades opacity 1 -> 0 over 300ms (pure opacity, zero white flash, zero initial-load animation).
 */
function ThemeBackdrop({
  theme,
  wallpaperUrl,
  fadeLayer,
}: {
  theme: ThemeMode;
  wallpaperUrl: string | null;
  fadeLayer: ThemeFadeState | null;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ contain: 'strict', transform: 'translateZ(0)' }}
    >
      {/* Base Layer: Active Theme */}
      {theme === 'wallpaper' ? (
        <WallpaperLayer url={wallpaperUrl} />
      ) : (
        <div
          className="absolute inset-0"
          style={THEME_SURFACE_STYLE[theme]}
        />
      )}

      {/* Outgoing Theme Crossfade Layer (mounted ONLY for 300ms during explicit theme switches) */}
      {fadeLayer && (
        <div
          key={fadeLayer.id}
          className="absolute inset-0"
          style={{
            opacity: fadeLayer.fading ? 0 : 1,
            transition: `opacity ${THEME_CROSSFADE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
            willChange: 'opacity',
            transform: 'translateZ(0)',
          }}
        >
          {fadeLayer.fromTheme === 'wallpaper' ? (
            <StaticWallpaperSnapshot url={fadeLayer.fromWallpaperUrl} />
          ) : (
            <div
              className="absolute inset-0"
              style={THEME_SURFACE_STYLE[fadeLayer.fromTheme]}
            />
          )}
        </div>
      )}
    </div>
  );
}

function StaticWallpaperSnapshot({ url }: { url: string | null }) {
  return (
    <div
      className="wallpaper-backdrop absolute inset-0 overflow-hidden"
      style={THEME_SURFACE_STYLE.dark}
    >
      {url && (
        <img
          src={url}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ imageRendering: 'auto', transform: 'translateZ(0)' }}
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(6, 10, 20, 0.78) 0%, rgba(7, 11, 22, 0.56) 22%, rgba(7, 11, 22, 0.56) 78%, rgba(6, 10, 20, 0.8) 100%)',
        }}
      />
    </div>
  );
}

/**
 * Ultra-lightweight Wallpaper Layer:
 * - Uses tiny ~40px pre-softened WebP upscaled natively with smooth bilinear interpolation.
 * - ZERO runtime CSS filter: blur() on large images -> zero GPU blur jank during 60fps page flips!
 */
function WallpaperLayer({ url }: { url: string | null }) {
  const [slots, setSlots] = useState<{ a: string | null; b: string | null; activeSlot: 'a' | 'b' }>({
    a: url,
    b: null,
    activeSlot: 'a',
  });
  const currentUrlRef = useRef<string | null>(url);

  useEffect(() => {
    if (!url || url === currentUrlRef.current) return;
    // Slight debounce avoids redundant full-screen crossfade layers during rapid back-to-back flips
    const timer = setTimeout(() => {
      currentUrlRef.current = url;
      setSlots((prev) => {
        if (prev.activeSlot === 'a') {
          return { a: prev.a, b: url, activeSlot: 'b' };
        }
        return { a: url, b: prev.b, activeSlot: 'a' };
      });
    }, 120);
    return () => clearTimeout(timer);
  }, [url]);

  return (
    <div
      className="wallpaper-backdrop absolute inset-0 overflow-hidden"
      style={THEME_SURFACE_STYLE.dark}
    >
      {slots.a && (
        <img
          src={slots.a}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="low"
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none"
          style={{
            opacity: slots.activeSlot === 'a' ? 1 : 0,
            imageRendering: 'auto',
            transform: 'translateZ(0)',
          }}
        />
      )}
      {slots.b && (
        <img
          src={slots.b}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="low"
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none"
          style={{
            opacity: slots.activeSlot === 'b' ? 1 : 0,
            imageRendering: 'auto',
            transform: 'translateZ(0)',
          }}
        />
      )}
      {/* Scrim with darker top/bottom edge bands so top bar & footer remain >= 4.5:1 legible even over bright white photos */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(6, 10, 20, 0.78) 0%, rgba(7, 11, 22, 0.56) 22%, rgba(7, 11, 22, 0.56) 78%, rgba(6, 10, 20, 0.8) 100%)',
        }}
      />
    </div>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
