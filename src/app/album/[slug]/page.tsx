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
  return {
    title: `${album.judul} | SAN Chapter Tasikmalaya`,
    description: `Dokumentasi ${album.judul} (${album.photoCount} foto) — Senyum Anak Nusantara Chapter Tasikmalaya.`,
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

  const photos: GalleryPhoto[] = album.photos.map((p) => ({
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
      albumTitle={album.judul}
      albumLogo={album.logo}
      showBackButton={true}
    />
  );
}
