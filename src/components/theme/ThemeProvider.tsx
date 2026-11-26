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

function isValidTheme(val: unknown): val is ThemeMode {
  return val === 'wallpaper' || val === 'dark' || val === 'light';
}

export function ThemeProvider({
  children,
  defaultWallpaperUrl = null,
  hasSanLogo = false,
}: ThemeProviderProps) {
  const pathname = usePathname();
  const [theme, setThemeState] = useState<ThemeMode>('wallpaper');
  const [wallpaperUrl, setWallpaperUrlState] = useState<string | null>(defaultWallpaperUrl);

  // Track internal SPA navigation depth so album Back button knows whether router.back() stays inside the app
  const initialPathRef = useRef<string | null>(null);
  const [hasInternalHistory, setHasInternalHistory] = useState(false);

  // Sync theme state from DOM attribute (applied synchronously by inline script in layout.tsx before hydration)
  useEffect(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    if (isValidTheme(attr)) {
      setThemeState(attr);
    }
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
      setWallpaperUrlState(defaultWallpaperUrl);
    }
  }, [pathname, defaultWallpaperUrl]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next === 'light' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  const setWallpaperUrl = useCallback(
    (url: string | null) => {
      setWallpaperUrlState(url || defaultWallpaperUrl);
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
      <WallpaperBackdrop active={theme === 'wallpaper'} url={wallpaperUrl || defaultWallpaperUrl} />
      <div className="relative z-10 min-h-[100dvh] flex flex-col">{children}</div>
    </ThemeContext.Provider>
  );
}

/**
 * Ultra-lightweight Wallpaper Backdrop:
 * - Uses tiny ~40px pre-softened WebP upscaled natively with smooth bilinear interpolation.
 * - ZERO runtime CSS filter: blur() on large images -> zero GPU blur jank during 60fps page flips!
 * - Isolated compositor layer (contain: strict, translateZ(0)) + flat 54% dark scrim + debounced 300ms opacity crossfade.
 */
function WallpaperBackdrop({ active, url }: { active: boolean; url: string | null }) {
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

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="wallpaper-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        contain: 'strict',
        transform: 'translateZ(0)',
        backgroundColor: '#080c17',
        backgroundImage: 'radial-gradient(circle at 50% 18%, #17223b 0%, #0b101e 55%, #060912 100%)',
      }}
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
