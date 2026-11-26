import Image from 'next/image';
import Link from 'next/link';
import type { AlbumSummary } from '@/data/albums';

interface AlbumFolderCardProps {
  album: AlbumSummary;
  priority?: boolean;
}

export function AlbumFolderCard({ album, priority = false }: AlbumFolderCardProps) {
  const [leftCover, centerCover, rightCover] = [
    album.coverPhotos[0],
    album.coverPhotos[1] || album.coverPhotos[0],
    album.coverPhotos[2] || album.coverPhotos[0],
  ];

  return (
    <Link
      href={`/album/${album.slug}`}
      aria-label={`Buka album ${album.judul}, ${album.photoCount} foto`}
      className="group relative block w-full max-w-[320px] sm:max-w-[340px] mx-auto pt-4 pb-2 focus-visible:outline-none"
    >
      {/* Interactive container: only subtle 5px upward lift on hover/press, respects prefers-reduced-motion */}
      <div className="relative aspect-[1.22/1] w-full transition-transform duration-200 ease-out group-hover:-translate-y-1.5 group-active:translate-y-0 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
        {/* Soft ground shadow below folder */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-2 -bottom-4 h-10 rounded-full"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0) 72%)',
            filter: 'blur(10px)',
          }}
        />

        {/* LAYER 1: BACK FOLDER PANEL (seamless top-left tab silhouette, no inner seam) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 340 278"
          fill="none"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_14px_30px_rgba(0,0,0,0.42)]"
        >
          <path
            d="M22 1 H116 C128 1 135 6 142 15 L146 20 C150 24 155 26 162 26 H318 C329.6 26 339 35.4 339 47 V256 C339 267.6 329.6 277 318 277 H22 C10.4 277 1 267.6 1 256 V22 C1 10.4 10.4 1 22 1 Z"
            fill="rgba(255, 255, 255, 0.065)"
            stroke="rgba(255, 255, 255, 0.14)"
            strokeWidth="1.25"
          />
        </svg>

        {/* LAYER 2: 3 COVER PHOTOS PEEKING ~38-42% ABOVE FRONT GLASS POCKET */}
        <div className="pointer-events-none absolute inset-x-3 top-2 bottom-3 overflow-visible">
          {/* Left photo (-6 deg) */}
          {leftCover && (
            <div className="absolute left-[4%] top-[11%] w-[45%] aspect-[4/5] -rotate-6 rounded-[14px] overflow-hidden bg-slate-900 shadow-[0_10px_24px_rgba(0,0,0,0.45)] border border-white/15">
              <Image
                src={leftCover}
                alt=""
                width={300}
                height={375}
                unoptimized
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover object-[50%_72%]"
              />
            </div>
          )}

          {/* Right photo (+6 deg) */}
          {rightCover && (
            <div className="absolute right-[4%] top-[11%] w-[45%] aspect-[4/5] rotate-6 rounded-[14px] overflow-hidden bg-slate-900 shadow-[0_10px_24px_rgba(0,0,0,0.45)] border border-white/15">
              <Image
                src={rightCover}
                alt=""
                width={300}
                height={375}
                unoptimized
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover object-[50%_72%]"
              />
            </div>
          )}

          {/* Center photo (straight, tallest, in front of left/right) */}
          {centerCover && (
            <div className="absolute left-1/2 -translate-x-1/2 top-[3%] w-[49%] aspect-[4/5] z-10 rounded-[14px] overflow-hidden bg-slate-900 shadow-[0_12px_28px_rgba(0,0,0,0.52)] border border-white/20">
              <Image
                src={centerCover}
                alt={`Sampul album ${album.judul}`}
                width={300}
                height={375}
                unoptimized
                preload={priority}
                fetchPriority={priority ? 'high' : undefined}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover object-[50%_72%]"
              />
            </div>
          )}
        </div>

        {/* LAYER 3: FRONT FROSTED-GLASS FOLDER POCKET (backdrop-filter ONLY here; diffuses colors of 3 photos behind) */}
        <div className="folder-front-glass absolute inset-x-0 bottom-0 h-[59%] z-20 rounded-[22px] p-5 flex items-end justify-between gap-3">
          {/* Bottom-left: Title + "xx Foto • tanggal" */}
          <div className="min-w-0">
            <h2 className="text-[15px] sm:text-base font-semibold text-white leading-snug line-clamp-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]">
              {album.judul}
            </h2>
            <p className="text-xs text-white/75 font-medium mt-1 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              {album.photoCount} Foto &bull; {album.tanggal}
            </p>
          </div>

          {/* Bottom-right: Optional circular album logo (~36px) */}
          {album.logo && (
            <div className="w-9 h-9 rounded-full overflow-hidden border border-white/25 bg-black/25 shrink-0 shadow-[0_4px_12px_rgba(0,0,0,0.3)]">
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
