import Image from 'next/image';
import { getNewsBySlug } from '@/app/actions/newsActions';
import { getThumbnailUrl } from '@/lib/imageUtils';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, User } from 'lucide-react';

export const dynamic = 'force-dynamic';

const FALLBACK_NEWS_IMAGE = '/images/san-activity.webp';

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getNewsBySlug(slug);

  if (!article) {
    notFound();
  }

  const displayImage =
    article.imageUrl && article.imageUrl.trim() !== '' ? article.imageUrl : FALLBACK_NEWS_IMAGE;

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      <Link
        href="/berita"
        className="inline-flex min-h-[44px] px-4 rounded-2xl glass-panel items-center gap-2 text-xs font-semibold text-[var(--text-primary)]"
      >
        <ArrowLeft className="w-4 h-4 text-[var(--accent-text)]" />
        <span>Kembali ke Berita</span>
      </Link>

      <article className="glass-panel rounded-[24px] p-5 sm:p-8 space-y-6">
        <div className="space-y-3 border-b border-[var(--divider)] pb-4">
          <h1 className="text-xl sm:text-3xl font-bold text-[var(--text-primary)] leading-tight">
            {article.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <User className="w-4 h-4 text-[var(--accent-text)]" /> {article.author}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[var(--accent-text)]" />
              {new Date(article.createdAt).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--glass-border)] overflow-hidden max-h-[420px] bg-[var(--blank-page-bg)]">
          <Image
            src={displayImage}
            alt={article.title}
            width={1024}
            height={768}
            quality={80}
            preload={true}
            sizes="(max-width: 1024px) 100vw, 768px"
            className="w-full h-full object-cover"
          />
        </div>

        <p className="glass-pill p-4 rounded-2xl text-[var(--text-secondary)] text-sm leading-relaxed">
          {article.summary}
        </p>

        <div className="text-[var(--text-primary)] text-sm sm:text-base leading-relaxed whitespace-pre-line space-y-4">
          {article.content}
        </div>

        {article.images && article.images.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-[var(--divider)]">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Dokumentasi Terkait ({article.images.length})
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {article.images.map((imgUrl: string, idx: number) => (
                <div
                  key={idx}
                  className="relative aspect-[4/3] rounded-2xl border border-[var(--glass-border)] overflow-hidden bg-[var(--blank-page-bg)]"
                >
                  <Image
                    src={getThumbnailUrl(imgUrl)}
                    alt={`Dokumentasi ${idx + 1}`}
                    width={400}
                    height={300}
                    loading="lazy"
                    sizes="(max-width: 768px) 50vw, 240px"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
