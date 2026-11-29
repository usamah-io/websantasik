'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Loader2,
  Menu,
  Search,
  Share2,
  X,
} from 'lucide-react';
import type { CertificateItem } from '@/data/certificates';
import { SanLogo } from '@/components/ui/SanLogo';
import { MenuDrawer } from '@/components/layout/MenuDrawer';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useOverlayHistory } from '@/lib/useOverlayHistory';

interface CertificatesViewProps {
  certificates: CertificateItem[];
}

interface ToastState {
  message: string;
  fallbackUrl?: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CertificatesView({ certificates }: CertificatesViewProps) {
  const router = useRouter();
  const { setWallpaperUrl, hasInternalHistory } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [enteredFromFolder, setEnteredFromFolder] = useState(false);

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Play brief 300ms fade-in + translateY(8px -> 0) ONLY when navigated from Home folder card
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem('san-folder-enter') === '1') {
        window.sessionStorage.removeItem('san-folder-enter');
        setEnteredFromFolder(true);
      }
    } catch {}
  }, []);

  const showToast = useCallback((message: string, fallbackUrl?: string, durationMs = 3600) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, fallbackUrl });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const roles = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of certificates) {
      counts.set(c.peran, (counts.get(c.peran) || 0) + 1);
    }
    return Array.from(counts.entries());
  }, [certificates]);

  const filteredCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter((cert) => {
      if (selectedRole !== 'all' && cert.peran !== selectedRole) return false;
      if (!q) return true;
      return (
        cert.namaPenerima.toLowerCase().includes(q) ||
        cert.kegiatan.toLowerCase().includes(q) ||
        cert.peran.toLowerCase().includes(q) ||
        cert.tanggal.toLowerCase().includes(q)
      );
    });
  }, [certificates, searchQuery, selectedRole]);

  const previewCert = previewIndex !== null ? filteredCertificates[previewIndex] || null : null;

  const previewHistory = useOverlayHistory(
    'sertifikat-lightbox',
    previewIndex !== null,
    () => {
      setPreviewIndex(null);
      setToast(null);
    }
  );

  // Sync ultra-light 40px wallpaper backdrop
  useEffect(() => {
    if (previewCert?.blur) {
      setWallpaperUrl(previewCert.blur);
      return;
    }
    if (certificates[0]?.blur) {
      setWallpaperUrl(certificates[0].blur);
    }
  }, [previewCert?.blur, certificates, setWallpaperUrl]);

  const stepPreview = useCallback(
    (delta: number) => {
      setPreviewIndex((prev) => {
        if (prev === null || filteredCertificates.length <= 1) return prev;
        return (prev + delta + filteredCertificates.length) % filteredCertificates.length;
      });
    },
    [filteredCertificates.length]
  );

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (previewIndex === null || drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        previewHistory.closeWithHistory();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPreview(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepPreview(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewIndex, drawerOpen, previewHistory, stepPreview]);

  // Blob download of original full-res certificate PNG with recipient filename
  const handleDownloadCertificate = useCallback(
    async (cert: CertificateItem) => {
      if (downloadingId) return;
      setDownloadingId(cert.id);

      try {
        let targetUrl = cert.download;
        let response = await fetch(targetUrl, { cache: 'no-store' });
        if (!response.ok) {
          targetUrl = cert.src;
          response = await fetch(targetUrl, { cache: 'no-store' });
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const blob = await response.blob();
        if (!blob || blob.size === 0) {
          throw new Error('Empty blob');
        }

        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = cert.downloadFileName;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
        showToast(`Mengunduh sertifikat ${cert.namaPenerima}`, undefined, 3000);
      } catch {
        showToast('Gagal mengunduh sertifikat, coba lagi', cert.download, 4000);
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, showToast]
  );

  const handleFallbackOpenTab = useCallback(
    (url: string) => {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('Tekan lama gambar lalu pilih Simpan', undefined, 3600);
    },
    [showToast]
  );

  const handleShare = useCallback(async () => {
    if (!previewCert || isSharing) return;
    setIsSharing(true);

    const shareUrl = `${window.location.origin}/sertifikat`;
    const shareTitle = `Sertifikat ${previewCert.namaPenerima} — ${previewCert.kegiatan}`;
    const shareText = `Sertifikat ${previewCert.peran} ${previewCert.kegiatan} SAN Chapter Tasikmalaya`;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        if (typeof navigator.canShare === 'function') {
          try {
            const res = await fetch(previewCert.download);
            if (res.ok) {
              const blob = await res.blob();
              const file = new File([blob], previewCert.downloadFileName, {
                type: blob.type || 'image/png',
              });
              if (navigator.canShare({ files: [file] })) {
                await navigator.share({
                  files: [file],
                  title: shareTitle,
                  text: shareText,
                });
                return;
              }
            }
          } catch (fileErr) {
            if (fileErr instanceof Error && fileErr.name === 'AbortError') return;
          }
        }
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      }

      await copyTextToClipboard(shareUrl);
      showToast('Tautan halaman sertifikat disalin', undefined, 3400);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      await copyTextToClipboard(shareUrl);
      showToast('Tautan halaman sertifikat disalin', undefined, 3400);
    } finally {
      setIsSharing(false);
    }
  }, [previewCert, isSharing, showToast]);

  const handleTopBack = useCallback(() => {
    try {
      window.sessionStorage.setItem('san-return-home', '1');
    } catch {}
    if (hasInternalHistory) router.back();
    else router.push('/');
  }, [hasInternalHistory, router]);

  const formatCounter = (n: number) => String(n).padStart(2, '0');

  return (
    <div
      className={`${
        enteredFromFolder ? 'page-enter-from-folder' : ''
      } min-h-[100dvh] flex flex-col justify-between relative select-none overflow-x-hidden`}
    >
      {/* 1. UNIFIED FLOATING TOP BAR */}
      <header className="gallery-header-safe relative z-30 w-full max-w-6xl mx-auto">
        {/* Mobile portrait: 2 tidy rows */}
        <div className="gallery-header-portrait">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleTopBack}
                aria-label="Kembali"
                className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <SanLogo sizeClass="w-[38px] h-[38px]" sizePx={38} />
            </div>

            <button
              type="button"
              onClick={(e) => {
                setMenuAnchor(e.currentTarget);
                setDrawerOpen((prev) => !prev);
              }}
              aria-label="Buka menu"
              aria-haspopup="menu"
              aria-expanded={drawerOpen}
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>
          </div>

          <div className="w-full text-center mt-1.5 px-1">
            <h1 className="font-semibold text-[16px] leading-snug text-[var(--text-primary)] whitespace-nowrap truncate tracking-tight">
              Sertifikat Volunteer
            </h1>
            <p className="text-[11px] leading-tight text-[var(--text-muted)] font-medium mt-0.5">
              {filteredCertificates.length} dari {certificates.length} Sertifikat
            </p>
          </div>
        </div>

        {/* Desktop & Landscape: 1 symmetric row */}
        <div className="gallery-header-wide">
          <div className="justify-self-start flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTopBack}
              aria-label="Kembali"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <SanLogo sizeClass="w-10 h-10" sizePx={40} />
          </div>

          <div className="justify-self-center w-full min-w-0 text-center">
            <h1 className="font-semibold text-sm md:text-base leading-tight text-[var(--text-primary)] whitespace-nowrap truncate tracking-tight">
              Sertifikat Volunteer
            </h1>
            <p className="text-[11px] md:text-xs leading-tight text-[var(--text-muted)] font-medium mt-0.5">
              {filteredCertificates.length} dari {certificates.length} Sertifikat
            </p>
          </div>

          <div className="justify-self-end flex items-center">
            <button
              type="button"
              onClick={(e) => {
                setMenuAnchor(e.currentTarget);
                setDrawerOpen((prev) => !prev);
              }}
              aria-label="Buka menu"
              aria-haspopup="menu"
              aria-expanded={drawerOpen}
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. SEARCH BAR + ROLE FILTER + CERTIFICATE GRID */}
      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-3 pb-10 space-y-5">
        {/* Glass Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="glass-panel rounded-full px-4 py-2.5 flex items-center gap-2.5 w-full sm:max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPreviewIndex(null);
              }}
              placeholder="Cari nama penerima sertifikat..."
              aria-label="Cari nama penerima sertifikat"
              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none select-text"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPreviewIndex(null);
                }}
                aria-label="Bersihkan pencarian"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {roles.length > 1 && (
            <div
              role="tablist"
              aria-label="Filter kategori sertifikat"
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedRole === 'all'}
                onClick={() => {
                  setSelectedRole('all');
                  setPreviewIndex(null);
                }}
                className={`shrink-0 min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  selectedRole === 'all' ? 'glass-pill-active font-semibold' : 'glass-pill'
                }`}
              >
                Semua <span className="opacity-75 text-[11px]">({certificates.length})</span>
              </button>
              {roles.map(([role, count]) => (
                <button
                  key={role}
                  type="button"
                  role="tab"
                  aria-selected={selectedRole === role}
                  onClick={() => {
                    setSelectedRole(role);
                    setPreviewIndex(null);
                  }}
                  className={`shrink-0 min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    selectedRole === role ? 'glass-pill-active font-semibold' : 'glass-pill'
                  }`}
                >
                  {role} <span className="opacity-75 text-[11px]">({count})</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Certificate Thumbnail Grid */}
        {filteredCertificates.length === 0 ? (
          <div className="glass-panel rounded-3xl p-8 sm:p-12 text-center space-y-3 max-w-md mx-auto">
            <Award className="w-9 h-9 mx-auto text-[var(--accent-text)] opacity-85" />
            <p className="text-sm sm:text-base font-semibold text-[var(--text-primary)]">
              Sertifikat tidak ditemukan
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Tidak ada penerima yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedRole('all');
              }}
              className="min-h-[44px] px-5 rounded-full glass-pill text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Tampilkan Semua Sertifikat
            </button>
          </div>
        ) : (
          <div
            aria-label="Daftar sertifikat"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
          >
            {filteredCertificates.map((cert, idx) => {
              const isCardDownloading = downloadingId === cert.id;
              return (
                <article
                  key={cert.id}
                  className="group glass-panel rounded-[20px] overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewIndex(idx)}
                    aria-label={`Lihat sertifikat ${cert.namaPenerima}`}
                    className="relative w-full aspect-[2000/1414] overflow-hidden bg-[var(--blank-page-bg)] cursor-pointer focus-visible:outline-none"
                  >
                    <Image
                      src={cert.thumb}
                      alt={`Sertifikat ${cert.namaPenerima} - ${cert.kegiatan}`}
                      width={cert.thumbWidth}
                      height={cert.thumbHeight}
                      unoptimized
                      preload={idx === 0}
                      fetchPriority={idx < 2 ? 'high' : 'low'}
                      loading={idx < 3 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-slate-950/65 text-white text-[10px] font-semibold backdrop-blur-sm border border-white/15"
                    >
                      {cert.peran}
                    </span>
                  </button>

                  <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                    <div className="space-y-1 min-w-0">
                      <h2 className="font-semibold text-[15px] leading-snug text-[var(--text-primary)] truncate">
                        {cert.namaPenerima}
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] flex-wrap">
                        <span className="font-medium text-[var(--accent-text)]">{cert.kegiatan}</span>
                        <span>&bull;</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 shrink-0" />
                          {cert.tanggal}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewIndex(idx)}
                        className="flex-1 min-h-[42px] px-3.5 rounded-full glass-pill text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>Lihat</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDownloadCertificate(cert)}
                        disabled={Boolean(downloadingId)}
                        aria-label={`Unduh sertifikat ${cert.namaPenerima}`}
                        className="flex-1 min-h-[42px] px-3.5 rounded-full bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(249,115,22,0.26)] transition-colors cursor-pointer disabled:opacity-70"
                      >
                        {isCardDownloading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none shrink-0" />
                            <span>Mengunduh...</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5 shrink-0" />
                            <span>Unduh</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. BOTTOM BRAND LINE */}
      <footer className="gallery-footer-safe relative z-20 w-full pt-2 flex justify-center">
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[var(--text-subtle)] whitespace-nowrap font-medium">
          SENYUM ANAK NUSANTARA
        </p>
      </footer>

      {/* 4. MENU DRAWER */}
      <MenuDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} anchorEl={menuAnchor} />

      {/* Page-level Temporary Toast (when lightbox is closed) */}
      {toast && previewIndex === null && (
        <div
          role="status"
          aria-live="polite"
          className="overlay-fade-in fixed bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] glass-panel rounded-full px-4 py-2.5 flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shadow-lg"
        >
          <span>{toast.message}</span>
          {toast.fallbackUrl && (
            <button
              type="button"
              onClick={() => handleFallbackOpenTab(toast.fallbackUrl!)}
              className="underline font-semibold text-[var(--accent-text)] cursor-pointer"
            >
              Buka di tab baru
            </button>
          )}
        </div>
      )}

      {/* 5. FULLSCREEN CERTIFICATE LIGHTBOX (1600px WebP preview + original PNG download) */}
      {previewCert && previewIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Sertifikat ${previewCert.namaPenerima}`}
          className="fixed inset-0 z-50 overlay-fade-in flex flex-col justify-between"
          style={{ backgroundColor: 'var(--lightbox-bg)' }}
          onClick={previewHistory.closeWithHistory}
        >
          {/* Top Bar */}
          <div
            className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-2 flex items-center justify-between gap-3"
            style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate">
                {previewCert.namaPenerima}
              </p>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {previewCert.peran} &bull; {previewCert.kegiatan} ({previewCert.tanggal}) &bull;{' '}
                <span className="font-mono">
                  {formatCounter(previewIndex + 1)} / {formatCounter(filteredCertificates.length)}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={previewHistory.closeWithHistory}
              aria-label="Tutup pratinjau sertifikat"
              className="w-10 h-10 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center Image Stage (1600px WebP, touch-swipeable) */}
          <div
            className="relative flex-1 min-h-0 w-full max-w-5xl mx-auto px-4 sm:px-10 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              const t = e.changedTouches[0];
              if (!start || !t) return;
              const dx = t.clientX - start.x;
              const dy = t.clientY - start.y;
              if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy)) {
                stepPreview(dx < 0 ? 1 : -1);
              }
            }}
          >
            <img
              src={previewCert.src}
              alt={`Sertifikat ${previewCert.namaPenerima} - ${previewCert.kegiatan}`}
              width={previewCert.width}
              height={previewCert.height}
              decoding="async"
              className="max-h-[68dvh] max-w-full w-auto h-auto object-contain rounded-2xl shadow-[0_18px_46px_rgba(0,0,0,0.35)]"
            />
          </div>

          {/* Bottom Action Row */}
          <div
            className="relative w-full max-w-xl mx-auto px-3 sm:px-4 pt-3 flex flex-col items-center"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {toast && (
              <div
                role="status"
                aria-live="polite"
                className="overlay-fade-in absolute -top-12 left-1/2 -translate-x-1/2 max-w-[92vw] glass-panel rounded-full px-4 py-2 flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shadow-lg"
              >
                <span>{toast.message}</span>
                {toast.fallbackUrl && (
                  <button
                    type="button"
                    onClick={() => handleFallbackOpenTab(toast.fallbackUrl!)}
                    className="underline font-semibold text-[var(--accent-text)] cursor-pointer"
                  >
                    Buka di tab baru
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-center gap-2.5 sm:gap-3">
              {filteredCertificates.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPreview(-1)}
                  aria-label="Sertifikat sebelumnya"
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleDownloadCertificate(previewCert)}
                disabled={Boolean(downloadingId)}
                className="min-h-[52px] px-7 sm:px-8 rounded-full bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 shadow-[0_10px_28px_rgba(249,115,22,0.34)] transition-colors cursor-pointer disabled:opacity-75 shrink-0"
              >
                {downloadingId === previewCert.id ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none shrink-0" />
                    <span>Mengunduh...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5 shrink-0" />
                    <span>Unduh Asli</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                disabled={isSharing}
                aria-label="Bagikan sertifikat"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer disabled:opacity-70 shrink-0"
              >
                {isSharing ? (
                  <Loader2 className="w-[18px] h-[18px] animate-spin motion-reduce:animate-none" />
                ) : (
                  <Share2 className="w-[18px] h-[18px]" />
                )}
              </button>

              {filteredCertificates.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPreview(1)}
                  aria-label="Sertifikat berikutnya"
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-full glass-circle-btn flex items-center justify-center text-[var(--icon-color)] cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
