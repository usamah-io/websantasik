'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { getNewsList } from '@/app/actions/newsActions';
import { getThumbnailUrl } from '@/lib/imageUtils';
import { Search, Calendar, User, FileText, ArrowRight } from 'lucide-react';

const FALLBACK_NEWS_IMAGE = '/images/thumbs/san-activity.webp';

export default function NewsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadNews() {
      setLoading(true);
      try {
        const data = await getNewsList(searchQuery, 'Semua');
        setArticles(data || []);
      } catch {
        setArticles([]);
      } finally {
        setLoading(false);
      }
    }
    const timer = setTimeout(loadNews, 150);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      {/* Simple Glass Header + Search (Theme-aware) */}
      <div className="glass-panel rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
            Berita SAN Tasikmalaya
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Dokumentasi warta dan catatan kegiatan Senyum Anak Nusantara Chapter Tasikmalaya.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari berita..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-2xl glass-pill text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>
      </div>

      {/* Articles List */}
      {loading ? (
        <div className="glass-panel rounded-[24px] p-12 text-center">
          <p className="text-sm text-[var(--text-secondary)]">Memuat berita...</p>
        </div>
      ) : articles.length === 0 ? (
        <div className="glass-panel rounded-[24px] p-12 text-center space-y-2">
          <FileText className="w-8 h-8 text-orange-500 mx-auto" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {searchQuery ? 'Berita Tidak Ditemukan' : 'Belum Ada Warta Berita'}
          </h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {searchQuery
              ? 'Coba gunakan kata kunci pencarian lain.'
              : 'Belum ada artikel berita yang dipublikasikan.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {articles.map((article) => (
            <article
              key={article.id || article.slug}
              className="glass-panel rounded-[22px] p-4 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[var(--blank-page-bg)] border border-[var(--glass-border)]">
                  <Image
                    src={getThumbnailUrl(article.imageUrl) || FALLBACK_NEWS_IMAGE}
                    alt={article.title}
                    width={400}
                    height={300}
                    loading="lazy"
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>
                    {new Date(article.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <Link href={`/berita/${article.slug}`}>
                  <h2 className="text-base font-bold text-[var(--text-primary)] leading-snug line-clamp-2 hover:text-[var(--accent-text)]">
                    {article.title}
                  </h2>
                </Link>

                <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                  {article.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--divider)] flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                  <User className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  {article.author}
                </span>

                <Link
                  href={`/berita/${article.slug}`}
                  className="min-h-[44px] px-3.5 rounded-xl glass-pill flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:text-[var(--text-primary)]"
                >
                  <span>Baca</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
