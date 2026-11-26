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
 * - Clean white circular badge frame so the blue bamboo SAN Tasikmalaya emblem stays crisp in all 3 themes
 * - Falls back to clean theme-aware circular "SAN" placeholder if /public/logo-san.png is absent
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
      <span
        className={`${sizeClass} rounded-full overflow-hidden bg-white border border-[var(--circle-border)] shadow-[0_4px_12px_rgba(0,0,0,0.14)] inline-flex items-center justify-center shrink-0`}
      >
        <Image
          src={imgSrc}
          alt={alt}
          width={sizePx}
          height={sizePx}
          unoptimized
          className="w-full h-full object-cover"
        />
      </span>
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
