import certificatesMeta from './generated/certificates-meta.json';

export interface CertificateConfig {
  id: string;
  /** Nama file asli di /public/images/sertifikat/, mis. "dafa-dzulfikar-baidowi.png" */
  fileName: string;
  /** Nama lengkap penerima sertifikat */
  namaPenerima: string;
  /** Peran penerima, mis. "Volunteer" atau "Partner Kegiatan" */
  peran: string;
  /** Nama kegiatan */
  kegiatan: string;
  /** Tanggal pelaksanaan kegiatan */
  tanggal: string;
}

export interface CertificateItem extends CertificateConfig {
  /** Preview resolusi tinggi (~1600px WebP, kualitas 80) untuk lightbox */
  src: string;
  /** Thumbnail ringan (~400px WebP) untuk grid */
  thumb: string;
  /** File asli resolusi penuh untuk diunduh */
  download: string;
  /** Varian blur 40px untuk latar tema Wallpaper */
  blur: string;
  /** Nama file bersih saat diunduh (berdasarkan nama penerima) */
  downloadFileName: string;
  width: number;
  height: number;
  thumbWidth: number;
  thumbHeight: number;
}

interface CertMetaEntry {
  width: number;
  height: number;
  thumbWidth: number;
  thumbHeight: number;
  origWidth?: number;
  origHeight?: number;
  origKB?: number;
  fullKB?: number;
  thumbKB?: number;
}

const META_MAP = certificatesMeta as Record<string, CertMetaEntry>;

function toDownloadFileName(namaPenerima: string, fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const ext = dot >= 0 ? fileName.slice(dot).toLowerCase() : '.png';
  const cleanName = namaPenerima
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '-');
  return `Sertifikat-${cleanName || 'SAN-Tasikmalaya'}${ext}`;
}

/**
 * DAFTAR SERTIFIKAT SAN CHAPTER TASIKMALAYA
 * -----------------------------------------
 * Cara menambah sertifikat baru:
 *   1. Taruh file gambar asli (PNG/JPG/WebP) ke folder `/public/images/sertifikat/`
 *      (disarankan dinamai sesuai nama penerima, mis. `nama-penerima.png`)
 *   2. Tambahkan 1 entri objek pada array `CERTIFICATES_CONFIG` di bawah ini
 *   3. Jalankan `npm run generate:certificates` (otomatis jalan saat `npm run dev` / `npm run build`)
 *      untuk membuat thumbnail (~400px WebP) dan versi preview (~1600px WebP) secara otomatis.
 */
export const CERTIFICATES_CONFIG: CertificateConfig[] = [
  {
    id: 'cert-sn-aldi-riyadi-romdiansyah',
    fileName: 'aldi-riyadi-romdiansyah.png',
    namaPenerima: 'Aldi Riyadi Romdiansyah',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-amelia-nurul-atqiya',
    fileName: 'amelia-nurul-atqiya.png',
    namaPenerima: 'Amelia Nurul Atqiya',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-dafa-dzulfikar-baidowi',
    fileName: 'dafa-dzulfikar-baidowi.png',
    namaPenerima: 'Dafa Dzulfikar Baidowi',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-lia-nuraeni',
    fileName: 'lia-nuraeni.png',
    namaPenerima: 'Lia Nuraeni',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-nabila-kamilia-fitri',
    fileName: 'nabila-kamilia-fitri.png',
    namaPenerima: 'Nabila Kamilia Fitri',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-nizam-habu-rohman',
    fileName: 'nizam-habu-rohman.png',
    namaPenerima: 'Nizam Habu Rohman',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-rachma-dewi-zharatusipa',
    fileName: 'rachma-dewi-zharatusipa.png',
    namaPenerima: 'Rachma Dewi Zharatusipa',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-risna-nuraeni',
    fileName: 'risna-nuraeni.png',
    namaPenerima: 'Risna Nuraeni',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-salwa-achmad-ramadhani',
    fileName: 'salwa-achmad-ramadhani.png',
    namaPenerima: 'Salwa Achmad Ramadhani',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-siska-seftiyani',
    fileName: 'siska-seftiyani.png',
    namaPenerima: 'Siska Seftiyani',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-siti-muzaiyannah',
    fileName: 'siti-muzaiyannah.png',
    namaPenerima: 'Siti Muzaiyannah',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-tazqiya-marsha-maulida',
    fileName: 'tazqiya-marsha-maulida.png',
    namaPenerima: 'Tazqiya Marsha Maulida',
    peran: 'Volunteer',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
  {
    id: 'cert-sn-madrasah-al-abror',
    fileName: 'madrasah-al-abror.png',
    namaPenerima: 'Madrasah Al Abror',
    peran: 'Partner Kegiatan',
    kegiatan: 'Sekolah Nusantara',
    tanggal: '31 Oktober 2026',
  },
];

export const CERTIFICATES: CertificateItem[] = CERTIFICATES_CONFIG.map((item) => {
  const dot = item.fileName.lastIndexOf('.');
  const baseName = dot >= 0 ? item.fileName.slice(0, dot) : item.fileName;
  const meta = META_MAP[item.fileName];

  return {
    ...item,
    src: `/images/sertifikat/full/${baseName}.webp`,
    thumb: `/images/sertifikat/thumbs/${baseName}.webp`,
    blur: `/images/sertifikat/blur/${baseName}.webp`,
    download: `/images/sertifikat/${item.fileName}`,
    downloadFileName: toDownloadFileName(item.namaPenerima, item.fileName),
    width: meta?.width || 1600,
    height: meta?.height || 1131,
    thumbWidth: meta?.thumbWidth || 400,
    thumbHeight: meta?.thumbHeight || 283,
  };
});

export function getCertificates(): CertificateItem[] {
  return CERTIFICATES;
}
