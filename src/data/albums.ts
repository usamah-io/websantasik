import fs from 'fs';
import path from 'path';
import albumsIndex from './generated/albums-index.json';

export interface AlbumConfig {
  slug: string;
  judul: string;
  tanggal: string;
  /** Folder relatif dari /public, mis. "/images" atau "/images/foto-san26" */
  folder: string;
  /** Opsional: path logo acara (jika kosong, script otomatis mendeteksi file *logo* di dalam folder) */
  logo?: string;
  /** Opsional: 3 nama file atau path foto cover (default: 3 foto pertama album) */
  coverPhotos?: string[];
  /** Opsional: regex filter nama file sumber agar file lain di folder yang sama tidak ikut masuk */
  includePattern?: string;
  /** Opsional: batasi orientasi foto pada tampilan buku/coverflow (foto orientasi lain tetap ada di halaman /unduh) */
  bookOrientationFilter?: 'landscape' | 'portrait';
}

export interface AlbumPhoto {
  id: string;
  fileName: string;
  title: string;
  src: string;
  medium: string;
  thumb: string;
  blur: string;
  download: string;
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait';
  kegiatan: string;
  tanggal: string;
  caption: string;
}

export interface AlbumSummary {
  slug: string;
  judul: string;
  tanggal: string;
  folder: string;
  logo?: string;
  coverBlur?: string;
  photoCount: number;
  landscapeCount?: number;
  portraitCount?: number;
  bookOrientationFilter?: 'landscape' | 'portrait';
  coverPhotos: string[];
}

export interface AlbumData extends AlbumSummary {
  photos: AlbumPhoto[];
}

/**
 * KONFIGURASI DAFTAR ALBUM GALERI SAN CHAPTER TASIKMALAYA
 * -------------------------------------------------------
 * Cara menambah album baru:
 *   1. Taruh foto-foto acara di folder baru, mis. /public/images/acara-baru/
 *   2. Tambahkan 1 entri objek di array ALBUM_CONFIGS di bawah ini
 *   3. Jalankan `npm run generate:albums` (atau otomatis saat `npm run dev` / `npm run build`)
 *
 * Cara mengganti 3 foto cover:
 *   Isi field `coverPhotos: ['nama-foto-1.jpg', 'nama-foto-2.jpg', 'nama-foto-3.jpg']`
 *   (boleh pakai nama file asli atau path /thumbs/...webp).
 *
 * Cara mengganti judul / tanggal:
 *   Cukup ubah field `judul` atau `tanggal` di bawah lalu jalankan ulang dev/build.
 */
export const ALBUM_CONFIGS: AlbumConfig[] = [
  {
    slug: 'pertemuan-divisi',
    judul: 'Pertemuan Pertama Seluruh Divisi',
    tanggal: 'Januari 2026',
    folder: '/images',
    includePattern: '^foto\\d+\\.',
    // coverPhotos: ['foto1.webp', 'foto2.webp', 'foto3.webp'],
  },
  {
    slug: 'sekolah-nusantara',
    judul: 'Sekolah Nusantara',
    tanggal: 'Oktober 2026',
    folder: '/images/foto-san26',
    bookOrientationFilter: 'landscape',
    // logo: '/images/foto-san26/logo.png', // Otomatis terdeteksi jika ada file mengandung "logo" di folder
    // coverPhotos: ['20261031_090031.jpg', '20261031_090041.jpg', '20261031_091749.jpg'],
  },
];

export function getAlbumsIndex(): AlbumSummary[] {
  return albumsIndex as AlbumSummary[];
}

export function getAlbumBySlug(slug: string): AlbumData | null {
  const summary = getAlbumsIndex().find((a) => a.slug === slug);
  if (!summary) return null;

  const manifestPath = path.join(
    process.cwd(),
    'src',
    'data',
    'generated',
    `album-${slug}.json`
  );

  if (!fs.existsSync(manifestPath)) {
    return { ...summary, photos: [] };
  }

  const raw = fs.readFileSync(manifestPath, 'utf8');
  return JSON.parse(raw) as AlbumData;
}
