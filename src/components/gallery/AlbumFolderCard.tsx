import type { MouseEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { AlbumSummary } from '@/data/albums';

export interface FolderCardItem extends AlbumSummary {
  /** Custom destination route (defaults to `/album/${slug}`) */
  href?: string;
  /** Custom count label (defaults to `${photoCount} Foto`) */
  countLabel?: string;
  /** Tune peeking thumbnail crop for landscape certificates */
  isCertificate?: boolean;
}

interface AlbumFolderCardProps {
  album: FolderCardItem;
  priority?: boolean;
  onSelect?: (e: MouseEvent<HTMLAnchorElement>, album: FolderCardItem, href: string) => void;
}

export function AlbumFolderCard({ album, priority = false, onSelect }: AlbumFolderCardProps) {
  const [leftCover, centerCover, rightCover] = [
    album.coverPhotos[0],
    album.coverPhotos[1] || album.coverPhotos[0],
    album.coverPhotos[2] || album.coverPhotos[0],
  ];

  const targetHref = album.href || `/album/${album.slug}`;
  const countText = album.countLabel || `${album.photoCount} Foto`;
  const coverObjectClass = album.isCertificate
    ? 'w-full h-full object-cover object-[50%_18%]'
    : 'w-full h-full object-cover object-[50%_72%]';

  return (
    <Link
      href={targetHref}
      onClick={(e) => onSelect?.(e, album, targetHref)}
      aria-label={`Buka ${album.judul}, ${countText}`}
      className="folder-card-root group relative block w-full max-w-[320px] sm:max-w-[340px] mx-auto pt-4 pb-2 focus-visible:outline-none"
    >
      {/* Interactive container: desktop hover lift (-6px) + photo fan-out; mobile press scale(0.98) */}
      <div className="folder-card-shell relative aspect-[1.22/1] w-full">
        {/* Soft ground shadow below folder */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-2 -bottom-4 h-10 rounded-full"
          style={{
            background: 'var(--folder-ground-shadow)',
            filter: 'blur(10px)',
          }}
        />

        {/* LAYER 1: BACK FOLDER PANEL (seamless top-left tab silhouette, theme-adapted) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 340 278"
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_12px_26px_rgba(0,0,0,0.22)]"
        >
          <path
            d="M22 1 H116 C128 1 135 6 142 15 L146 20 C150 24 155 26 162 26 H318 C329.6 26 339 35.4 339 47 V256 C339 267.6 329.6 277 318 277 H22 C10.4 277 1 267.6 1 256 V22 C1 10.4 10.4 1 22 1 Z"
            className="folder-back-path"
            style={{
              fill: 'var(--folder-back-fill)',
              stroke: 'var(--folder-back-stroke)',
            }}
            strokeWidth="1.25"
          />
        </svg>

        {/* LAYER 2: 3 COVER PHOTOS PEEKING ~38-42% ABOVE FRONT GLASS POCKET */}
        <div className="pointer-events-none absolute inset-x-3 top-2 bottom-3 overflow-visible">
          {/* Left photo (-6 deg, fans out subtly on desktop hover & open) */}
          {leftCover && (
            <div className="folder-photo-left absolute left-[4%] top-[11%] w-[45%] aspect-[4/5] rounded-[14px] overflow-hidden bg-slate-900 shadow-[0_10px_24px_rgba(0,0,0,0.34)] border border-white/20">
              <Image
                src={leftCover}
                alt=""
                width={300}
                height={375}
                unoptimized
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className={coverObjectClass}
              />
            </div>
          )}

          {/* Right photo (+6 deg, fans out subtly on desktop hover & open) */}
          {rightCover && (
            <div className="folder-photo-right absolute right-[4%] top-[11%] w-[45%] aspect-[4/5] rounded-[14px] overflow-hidden bg-slate-900 shadow-[0_10px_24px_rgba(0,0,0,0.34)] border border-white/20">
              <Image
                src={rightCover}
                alt=""
                width={300}
                height={375}
                unoptimized
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className={coverObjectClass}
              />
            </div>
          )}

          {/* Center photo (straight, tallest, lifts subtly on desktop hover & open) */}
          {centerCover && (
            <div className="folder-photo-center absolute left-[25.5%] top-[3%] w-[49%] aspect-[4/5] z-10 rounded-[14px] overflow-hidden bg-slate-900 shadow-[0_12px_28px_rgba(0,0,0,0.4)] border border-white/25">
              <Image
                src={centerCover}
                alt={`Sampul ${album.judul}`}
                width={300}
                height={375}
                unoptimized
                preload={priority}
                fetchPriority={priority ? 'high' : undefined}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className={coverObjectClass}
              />
            </div>
          )}
        </div>

        {/* LAYER 3: FRONT FROSTED-GLASS FOLDER POCKET */}
        <div className="folder-front-glass absolute inset-x-0 bottom-0 h-[59%] z-20 rounded-[22px] p-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              className="text-[15px] sm:text-base font-semibold leading-snug line-clamp-2"
              style={{ color: 'var(--folder-text)' }}
            >
              {album.judul}
            </h2>
            <p
              className="text-xs font-medium mt-1 truncate"
              style={{ color: 'var(--folder-text-sub)' }}
            >
              {countText} &bull; {album.tanggal}
            </p>
          </div>

          {album.logo && (
            <div className="w-9 h-9 rounded-full overflow-hidden border border-[var(--circle-border)] bg-[var(--circle-bg)] shrink-0 shadow-[0_4px_12px_rgba(0,0,0,0.2)]">
              <Image
                src={album.logo}
                alt={`Logo ${album.judul}`}
                width={36}
                height={36}
                unoptimized
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
