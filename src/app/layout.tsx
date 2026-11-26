import fs from 'fs';
import path from 'path';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { getAlbumsIndex } from '@/data/albums';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#080c17',
};

export const metadata: Metadata = {
  title: 'Galeri SAN Tasikmalaya | Senyum Anak Nusantara',
  description: 'Galeri dokumentasi kegiatan Senyum Anak Nusantara (SAN) Chapter Tasikmalaya.',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

// Runs synchronously before first paint to prevent theme flicker
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('san-theme');if(t!=='wallpaper'&&t!=='dark'&&t!=='light'){t='wallpaper';}document.documentElement.setAttribute('data-theme',t);document.documentElement.style.colorScheme=t==='light'?'light':'dark';}catch(e){document.documentElement.setAttribute('data-theme','wallpaper');}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const hasSanLogo = fs.existsSync(path.join(process.cwd(), 'public', 'logo-san.png'));
  const albums = getAlbumsIndex();
  const defaultWallpaperUrl = albums[0]?.coverBlur || null;

  return (
    <html lang="id" data-theme="wallpaper" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-[100dvh] flex flex-col font-sans antialiased selection:bg-orange-500 selection:text-slate-950">
        <ThemeProvider defaultWallpaperUrl={defaultWallpaperUrl} hasSanLogo={hasSanLogo}>
          <Navbar />
          <main className="flex-1 w-full">
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
