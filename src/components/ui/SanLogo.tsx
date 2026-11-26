'use client';

import Image from 'next/image';
import { useTheme } from '@/components/theme/ThemeProvider';

interface SanLogoProps {
  /** Optional event/album logo override (e.g. from /public/images/foto-san26/logo*.png) */
  customSrc?: string;
  alt?: string;
  sizeClass?: string;
  sizePx?: number;
}

/**
 * Circular SAN logo:
 * - Uses customSrc if provided (e.g. Sekolah Nusantara event logo)
 * - Otherwise automatically renders /public/logo-san.png once the file exists (detected on server with zero 404)
 * - Falls back to clean theme-aware circular "SAN" placeholder until /public/logo-san.png is added
 */
export function SanLogo({
  customSrc,
  alt = 'Logo SAN Chapter Tasikmalaya',
  sizeClass = 'w-10 h-10',
  sizePx = 40,
}: SanLogoProps) {
  const { hasSanLogo } = useTheme();
  const imgSrc = customSrc || (hasSanLogo ? '/logo-san.png' : null);

  if (imgSrc) {
    return (
      <Image
        src={imgSrc}
        alt={alt}
        width={sizePx}
        height={sizePx}
        unoptimized
        className={`${sizeClass} rounded-full object-cover border border-[var(--circle-border)] shrink-0`}
      />
    );
  }

  return (
    <div
      aria-label="Logo SAN"
      className={`${sizeClass} rounded-full bg-[var(--circle-bg)] border border-[var(--circle-border)] flex items-center justify-center text-[11px] font-bold tracking-wider text-[var(--text-primary)] shrink-0`}
    >
      SAN
    </div>
  );
}
