import type { Metadata } from 'next';
import { getAlbumsIndex, getAlbumBySlug } from '@/data/albums';
import { getCertificates } from '@/data/certificates';
import { DownloadGalleryView, type DownloadAlbumGroup } from '@/components/gallery/DownloadGalleryView';

export const metadata: Metadata = {
  title: 'Unduh Foto & Sertifikat | SAN Chapter Tasikmalaya',
  description:
    'Cari dan unduh dokumentasi foto resolusi penuh serta sertifikat volunteer Senyum Anak Nusantara Chapter Tasikmalaya.',
};

export default function UnduhFotoPage() {
  const summaries = getAlbumsIndex();
  const certificates = getCertificates();

  const albums: DownloadAlbumGroup[] = summaries.map((summary) => {
    const full = getAlbumBySlug(summary.slug);
    const photos = full?.photos || [];
    const landscapeCount = photos.filter((p) => p.orientation === 'landscape').length;
    const portraitCount = photos.length - landscapeCount;

    return {
      slug: summary.slug,
      judul: summary.judul,
      tanggal: summary.tanggal,
      coverBlur: summary.coverBlur,
      bookOrientationFilter: summary.bookOrientationFilter,
      photoCount: photos.length,
      landscapeCount,
      portraitCount,
      photos: photos.map((p, idx) => ({
        id: p.id,
        title: p.title,
        thumb: p.thumb,
        medium: p.medium,
        blur: p.blur,
        download: p.download || p.src,
        fileName: p.fileName,
        width: p.width,
        height: p.height,
        orientation: p.orientation,
        albumSlug: summary.slug,
        albumTitle: summary.judul,
        photoNumber: idx + 1,
      })),
    };
  });

  return <DownloadGalleryView albums={albums} certificates={certificates} />;
}
