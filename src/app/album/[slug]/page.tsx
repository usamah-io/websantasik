import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getAlbumsIndex, getAlbumBySlug } from '@/data/albums';
import { HeroSlideshow, type GalleryPhoto } from '@/components/landing/HeroSlideshow';

export const dynamicParams = false;

export function generateStaticParams() {
  return getAlbumsIndex().map((album) => ({ slug: album.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const album = getAlbumBySlug(slug);
  if (!album) {
    return { title: 'Album Tidak Ditemukan | SAN Chapter Tasikmalaya' };
  }
  const displayedCount =
    album.bookOrientationFilter === 'landscape'
      ? album.photos.filter((p) => p.orientation === 'landscape').length
      : album.photoCount;

  return {
    title: `${album.judul} | SAN Chapter Tasikmalaya`,
    description: `Dokumentasi ${album.judul} (${displayedCount} foto) — Senyum Anak Nusantara Chapter Tasikmalaya.`,
  };
}

export default async function AlbumDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const album = getAlbumBySlug(slug);

  if (!album) {
    notFound();
  }

  const landscapeOnly = album.bookOrientationFilter === 'landscape';
  const filteredPhotos = album.bookOrientationFilter
    ? album.photos.filter((p) => p.orientation === album.bookOrientationFilter)
    : album.photos;
  const portraitDownloadCount = landscapeOnly
    ? album.photos.filter((p) => p.orientation === 'portrait').length
    : 0;

  const photos: GalleryPhoto[] = filteredPhotos.map((p) => ({
    id: p.id,
    title: p.title,
    imageUrl: p.src,
    mediumUrl: p.medium,
    thumbUrl: p.thumb,
    blurUrl: p.blur,
    width: p.width,
    height: p.height,
    orientation: p.orientation,
    kegiatan: p.kegiatan,
    tanggal: p.tanggal,
    caption: p.caption,
  }));

  return (
    <HeroSlideshow
      photos={photos}
      albumSlug={album.slug}
      albumTitle={album.judul}
      albumLogo={album.logo}
      showBackButton={true}
      landscapeOnly={landscapeOnly}
      portraitDownloadCount={portraitDownloadCount}
    />
  );
}
