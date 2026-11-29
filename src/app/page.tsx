import { getAlbumsIndex } from '@/data/albums';
import { getCertificates } from '@/data/certificates';
import { HomeAlbumsView } from '@/components/gallery/HomeAlbumsView';
import type { FolderCardItem } from '@/components/gallery/AlbumFolderCard';

export default function HomePage() {
  const albums = getAlbumsIndex();
  const certificates = getCertificates();

  const folders: FolderCardItem[] = [...albums];

  if (certificates.length > 0) {
    folders.push({
      slug: 'sertifikat',
      judul: 'Sertifikat Volunteer',
      tanggal: certificates[0]?.tanggal || 'Oktober 2026',
      folder: '/images/sertifikat',
      coverBlur: certificates[0]?.blur,
      photoCount: certificates.length,
      countLabel: `${certificates.length} Berkas`,
      coverPhotos: certificates.slice(0, 3).map((c) => c.thumb),
      href: '/sertifikat',
      isCertificate: true,
    });
  }

  return <HomeAlbumsView albums={folders} />;
}
