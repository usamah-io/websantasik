import type { Metadata } from 'next';
import { getCertificates } from '@/data/certificates';
import { CertificatesView } from '@/components/certificates/CertificatesView';

export const metadata: Metadata = {
  title: 'Sertifikat Volunteer | SAN Chapter Tasikmalaya',
  description:
    'Cari, lihat, dan unduh sertifikat volunteer & partner kegiatan Senyum Anak Nusantara Chapter Tasikmalaya.',
};

export default function SertifikatPage() {
  const certificates = getCertificates();
  return <CertificatesView certificates={certificates} />;
}
