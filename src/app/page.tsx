'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { RetroButton } from '@/components/ui/RetroButton';
import { RetroCard } from '@/components/ui/RetroCard';
import { Badge } from '@/components/ui/Badge';
import { HeroSlideshow, GalleryPhoto, DEFAULT_GALLERY_PHOTOS } from '@/components/landing/HeroSlideshow';
import { MemberCarousel } from '@/components/landing/MemberCarousel';
import { ContactWidget } from '@/components/landing/ContactWidget';
import { getGalleryPhotos } from '@/app/actions/galleryActions';
import { getLatestNews } from '@/app/actions/newsActions';
import { getThumbnailUrl } from '@/lib/imageUtils';
import {
  FileText,
  Users,
  ArrowRight,
  Heart,
  Zap,
  Compass,
  Award,
  Calendar,
  Eye,
  User,
  RotateCw,
  AlertTriangle,
} from 'lucide-react';

const FALLBACK_NEWS_IMAGE = '/images/thumbs/san-activity.webp';

export default function LandingPage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>(DEFAULT_GALLERY_PHOTOS);
  const [latestNews, setLatestNews] = useState<any[]>([]);
  const [loadingNews, setLoadingNews] = useState(false);
  const [errorNews, setErrorNews] = useState<string | null>(null);

  const fetchNews = () => {
    setLoadingNews(true);
    setErrorNews(null);
    getLatestNews(3)
      .then((data) => {
        if (data && Array.isArray(data)) {
          setLatestNews(data);
        } else {
          setLatestNews([]);
        }
      })
      .catch(() => {
        setErrorNews('Gagal memuat berita terbaru.');
        setLatestNews([]);
      })
      .finally(() => {
        setLoadingNews(false);
      });
  };

  useEffect(() => {
    // Defer optional DB sync until browser is idle so initial LCP & TBT are zero-blocked
    const timer = setTimeout(() => {
      getGalleryPhotos()
        .then((fetchedPhotos) => {
          if (fetchedPhotos && fetchedPhotos.length > 0) {
            setPhotos(fetchedPhotos);
          }
        })
        .catch(() => {});

      fetchNews();
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="space-y-16 py-4">
      {/* Hero Section with Grid Layout & Optimized Gallery */}
      <section className="relative overflow-hidden rounded-3xl bg-amber-300 border-2 border-black p-6 md:p-12 shadow-[4px_4px_0px_0px_#000]">
        <div className="absolute top-6 right-8 hidden xl:flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border-2 border-black z-20">
          <Award className="w-5 h-5 text-slate-950" />
          <span className="font-black text-xs text-slate-950 uppercase tracking-wider">
            TASIKMALAYA PRIDE 2026
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left Column: Hero Text & CTA */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tight text-black leading-tight">
                SAN CHAPTER{' '}
                <span className="inline-block bg-white text-black px-4 py-1.5 rounded-2xl border-2 border-black my-1">
                  TASIKMALAYA
                </span>
              </h1>
              <p className="text-lg md:text-xl font-extrabold text-black tracking-wide">
                Senyum Anak Nusantara Chapter Tasikmalaya
              </p>
            </div>

            <p className="text-base md:text-lg font-extrabold text-slate-950 leading-relaxed max-w-2xl">
              Wadah kolaborasi inklusif bagi generasi pemuda Kota & Kabupaten Tasikmalaya untuk berkarya di bidang seni, sosial, pendidikan, dan inovasi kemasyarakatan.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link href="/berita">
                <RetroButton variant="primary" size="lg" className="font-black text-black">
                  <FileText className="w-5 h-5 text-black" /> Jelajahi Berita
                </RetroButton>
              </Link>
              <Link href="/anggota">
                <RetroButton variant="outline" size="lg" className="font-black text-black">
                  <Users className="w-5 h-5 text-black" /> Direktori Pengurus
                </RetroButton>
              </Link>
            </div>
          </div>

          {/* Right Column: Optimized Photo Gallery */}
          <div className="lg:col-span-5 w-full">
            <HeroSlideshow photos={photos} />
          </div>
        </div>
      </section>

      {/* Vision & Mission Grid (Static, Zero Scroll-Reveal Lag) */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-black pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-400 border-2 border-black flex items-center justify-center font-black shrink-0">
              <Compass className="w-6 h-6 text-black" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-black">
                Fokus & Pilar Gerakan
              </h2>
              <p className="text-xs sm:text-sm font-extrabold text-slate-950 mt-0.5">
                Tiga pilar utama pengabdian Senyum Anak Nusantara Chapter Tasikmalaya
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <RetroCard badgeBg="bg-rose-100" className="h-full space-y-4 p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div className="w-14 h-14 rounded-2xl bg-rose-400 border-2 border-black flex items-center justify-center">
                <Heart className="w-7 h-7 text-black fill-rose-100" />
              </div>
              <Badge variant="pink" className="text-xs font-black uppercase text-black">PILAR 01</Badge>
            </div>
            <h3 className="text-2xl font-black text-black tracking-tight">Aksi Social Care</h3>
            <p className="text-sm font-extrabold text-slate-950 leading-relaxed">
              Bakti sosial nyata, tanggap bencana, dan pendampingan pendidikan anak pelosok Tasikmalaya.
            </p>
          </RetroCard>

          <RetroCard badgeBg="bg-amber-100" className="h-full space-y-4 p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div className="w-14 h-14 rounded-2xl bg-amber-400 border-2 border-black flex items-center justify-center">
                <Award className="w-7 h-7 text-black" />
              </div>
              <Badge variant="yellow" className="text-xs font-black uppercase text-black">PILAR 02</Badge>
            </div>
            <h3 className="text-2xl font-black text-black tracking-tight">Seni & Kebudayaan</h3>
            <p className="text-sm font-extrabold text-slate-950 leading-relaxed">
              Pelestarian kekayaan tradisi, kreasi seni daerah, dan kearifan lokal Tasikmalaya.
            </p>
          </RetroCard>

          <RetroCard badgeBg="bg-emerald-100" className="h-full space-y-4 p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div className="w-14 h-14 rounded-2xl bg-emerald-400 border-2 border-black flex items-center justify-center">
                <Zap className="w-7 h-7 text-black fill-yellow-300" />
              </div>
              <Badge variant="green" className="text-xs font-black uppercase text-black">PILAR 03</Badge>
            </div>
            <h3 className="text-2xl font-black text-black tracking-tight">Inovasi Digital</h3>
            <p className="text-sm font-extrabold text-slate-950 leading-relaxed">
              Pengembangan kecakapan digital pemuda dan pemberdayaan kreatif UMKM daerah.
            </p>
          </RetroCard>
        </div>
      </section>

      {/* Member Section */}
      <MemberCarousel />

      {/* Featured News Teaser Section */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-black pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 border-2 border-black flex items-center justify-center font-black shrink-0">
              <FileText className="w-6 h-6 text-black" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-black">
                Berita & Warta Organisasi
              </h2>
              <p className="text-xs sm:text-sm font-extrabold text-slate-950 mt-0.5">
                Rilis berita, liputan kegiatan, dan dokumentasi terkini seputar SAN Chapter Tasikmalaya
              </p>
            </div>
          </div>
          <div className="flex items-center sm:justify-end">
            <Link href="/berita">
              <RetroButton variant="accent" size="sm" className="font-black text-black">
                Lihat Semua Berita <ArrowRight className="w-4 h-4 text-black shrink-0" />
              </RetroButton>
            </Link>
          </div>
        </div>

        {loadingNews && latestNews.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-80 rounded-3xl border-2 border-black bg-white p-5 flex flex-col justify-between"
              >
                <div className="h-44 bg-slate-200 rounded-2xl border-2 border-black" />
                <div className="space-y-2 pt-3">
                  <div className="h-4 bg-slate-200 rounded-lg w-3/4" />
                  <div className="h-3 bg-slate-200 rounded-lg w-full" />
                  <div className="h-3 bg-slate-200 rounded-lg w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : errorNews ? (
          <div className="bg-white border-2 border-black rounded-3xl p-8 md:p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 border-2 border-black flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7 text-rose-600" />
            </div>
            <div className="space-y-1">
              <h3 className="font-black text-black text-lg md:text-xl">
                Gagal Memuat Berita
              </h3>
              <p className="text-xs md:text-sm font-bold text-slate-900 max-w-md mx-auto">
                Terjadi kendala saat menghubungkan ke database. Silakan klik tombol di bawah untuk mencoba kembali.
              </p>
            </div>
            <RetroButton variant="primary" size="sm" onClick={fetchNews} className="mx-auto font-black text-black">
              <RotateCw className="w-4 h-4 mr-1 text-black" /> Coba Lagi
            </RetroButton>
          </div>
        ) : latestNews.length === 0 ? (
          <div className="bg-white border-2 border-black rounded-3xl p-8 md:p-12 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 border-2 border-black flex items-center justify-center mx-auto">
              <FileText className="w-7 h-7 text-black" />
            </div>
            <h3 className="font-black text-black text-lg md:text-xl">
              Belum Ada Warta Berita Dipublikasikan
            </h3>
            <p className="text-xs md:text-sm font-bold text-slate-900 max-w-md mx-auto">
              Artikel dan dokumentasi kegiatan resmi San Chapter Tasikmalaya akan segera hadir di sini setelah dirilis oleh tim redaksi.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestNews.map((article) => (
              <RetroCard
                key={article.id || article.slug}
                badgeBg="bg-white"
                className="h-full flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="relative h-48 rounded-2xl border-2 border-black overflow-hidden bg-slate-100">
                    <Image
                      src={getThumbnailUrl(article.imageUrl) || FALLBACK_NEWS_IMAGE}
                      alt={article.title}
                      width={400}
                      height={300}
                      loading="lazy"
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5">
                      <Badge
                        variant={
                          article.category === 'Kegiatan'
                            ? 'yellow'
                            : article.category === 'Organisasi'
                            ? 'green'
                            : 'blue'
                        }
                        className="text-black font-black"
                      >
                        {article.category || 'Warta'}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-black text-slate-800">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-black" />
                      <span>
                        {article.createdAt
                          ? new Date(article.createdAt).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Terbaru'}
                      </span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5 text-amber-700" />
                      <span>{article.views || 0} dilihat</span>
                    </span>
                  </div>

                  <Link href={`/berita/${article.slug}`}>
                    <h3 className="text-lg font-black text-black leading-snug line-clamp-2 hover:text-amber-600 cursor-pointer">
                      {article.title}
                    </h3>
                  </Link>

                  <p className="text-xs text-slate-950 font-bold line-clamp-3 leading-relaxed">
                    {article.summary}
                  </p>
                </div>

                <div className="pt-3 border-t-2 border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-black flex items-center gap-1 truncate max-w-[120px]">
                    <User className="w-3 h-3 text-black shrink-0" />
                    {article.author || 'Humas'}
                  </span>

                  <Link href={`/berita/${article.slug}`}>
                    <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 border-2 border-black font-black text-xs text-black hover:bg-amber-300">
                      Lihat Selengkapnya <ArrowRight className="w-3.5 h-3.5 text-black" />
                    </button>
                  </Link>
                </div>
              </RetroCard>
            ))}
          </div>
        )}
      </section>

      {/* Contact Section */}
      <ContactWidget />
    </div>
  );
}
