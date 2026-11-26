'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FolderOpen,
  BookOpen,
  LayoutGrid,
  FileText,
  Users,
  Info,
  LogIn,
  LogOut,
  LayoutDashboard,
  X,
  MessageCircle,
  MapPin,
  Mail,
  ExternalLink,
} from 'lucide-react';
import { InstagramIcon, YoutubeIcon } from '@/components/ui/SocialIcons';

interface MenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional Grid/Book view switcher when opened from an album page */
  viewMode?: 'book' | 'grid';
  onSelectViewMode?: (mode: 'book' | 'grid') => void;
}

const OFFICIAL_IG = 'https://www.instagram.com/san.tasikmalaya.2020/';
const OFFICIAL_YT = 'https://www.youtube.com/@sanchaptertasikmalaya3661';
const OFFICIAL_WA = 'https://wa.me/6281234567890?text=Halo%20SAN%20Chapter%20Tasikmalaya';
const OFFICIAL_EMAIL = 'san.tasikmalaya.2020@gmail.com';

export function MenuDrawer({
  isOpen,
  onClose,
  viewMode = 'book',
  onSelectViewMode,
}: MenuDrawerProps) {
  const pathname = usePathname();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    if (!isOpen) return;
    import('next-auth/react')
      .then((mod) => mod.getSession())
      .then((sess) => {
        if (sess) setSession(sess);
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen && !aboutOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (aboutOpen) setAboutOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, aboutOpen, onClose]);

  const handleSignOut = async () => {
    onClose();
    const { signOut } = await import('next-auth/react');
    signOut({ callbackUrl: '/' });
  };

  const userRole = (session?.user as any)?.role || 'user';
  const isAdmin = userRole === 'super_admin' || userRole === 'admin';
  const isHome = pathname === '/';
  const isAlbumPage = pathname?.startsWith('/album/');

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-start justify-end p-3 sm:p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi"
        >
          <div
            className="glass-panel w-full max-w-xs rounded-[24px] p-4 text-slate-100 flex flex-col justify-between max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <Link href="/" onClick={onClose} className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-xs font-bold tracking-wider text-white shrink-0">
                    SAN
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-white truncate">SAN Chapter Tasikmalaya</p>
                    <p className="text-[11px] text-slate-400 truncate">Senyum Anak Nusantara</p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup menu"
                  className="min-w-[44px] min-h-[44px] rounded-full glass-pill flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Links */}
              <nav className="space-y-1.5" aria-label="Menu Utama">
                <Link
                  href="/"
                  onClick={onClose}
                  className={`min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium ${
                    isHome ? 'glass-pill-active' : 'glass-pill text-slate-200'
                  }`}
                >
                  <FolderOpen className={`w-4 h-4 shrink-0 ${isHome ? 'text-orange-400' : 'text-slate-400'}`} />
                  <span>Semua Album</span>
                </Link>

                {isAlbumPage && onSelectViewMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectViewMode('book');
                        onClose();
                      }}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium cursor-pointer text-left ${
                        viewMode === 'book' ? 'glass-pill-active' : 'glass-pill text-slate-200'
                      }`}
                    >
                      <BookOpen className={`w-4 h-4 shrink-0 ${viewMode === 'book' ? 'text-orange-400' : 'text-slate-400'}`} />
                      <span>Tampilan Buku</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectViewMode('grid');
                        onClose();
                      }}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium cursor-pointer text-left ${
                        viewMode === 'grid' ? 'glass-pill-active' : 'glass-pill text-slate-200'
                      }`}
                    >
                      <LayoutGrid className={`w-4 h-4 shrink-0 ${viewMode === 'grid' ? 'text-orange-400' : 'text-slate-400'}`} />
                      <span>Lihat Semua Foto</span>
                    </button>
                  </>
                )}

                <Link
                  href="/berita"
                  onClick={onClose}
                  className={`min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium ${
                    pathname?.startsWith('/berita') ? 'glass-pill-active' : 'glass-pill text-slate-200'
                  }`}
                >
                  <FileText className={`w-4 h-4 shrink-0 ${pathname?.startsWith('/berita') ? 'text-orange-400' : 'text-slate-400'}`} />
                  <span>Berita</span>
                </Link>

                <Link
                  href="/anggota"
                  onClick={onClose}
                  className={`min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium ${
                    pathname === '/anggota' ? 'glass-pill-active' : 'glass-pill text-slate-200'
                  }`}
                >
                  <Users className={`w-4 h-4 shrink-0 ${pathname === '/anggota' ? 'text-orange-400' : 'text-slate-400'}`} />
                  <span>Anggota</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setAboutOpen(true);
                  }}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium glass-pill text-slate-200 cursor-pointer text-left"
                >
                  <Info className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Tentang Kami</span>
                </button>

                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={onClose}
                    className={`min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium ${
                      pathname?.startsWith('/admin') ? 'glass-pill-active' : 'glass-pill text-slate-200'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>Dashboard Admin</span>
                  </Link>
                )}
              </nav>

              {/* Social Media & WhatsApp */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Sosial & Kontak
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={OFFICIAL_IG}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Instagram SAN Tasikmalaya"
                    className="min-h-[46px] rounded-2xl glass-pill flex flex-col items-center justify-center gap-1 py-2 text-slate-200 hover:text-white"
                  >
                    <InstagramIcon className="w-4 h-4 text-rose-400" />
                    <span className="text-[11px] font-medium">Instagram</span>
                  </a>
                  <a
                    href={OFFICIAL_YT}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="YouTube SAN Tasikmalaya"
                    className="min-h-[46px] rounded-2xl glass-pill flex flex-col items-center justify-center gap-1 py-2 text-slate-200 hover:text-white"
                  >
                    <YoutubeIcon className="w-4 h-4 text-red-400" />
                    <span className="text-[11px] font-medium">YouTube</span>
                  </a>
                  <a
                    href={OFFICIAL_WA}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="WhatsApp SAN Tasikmalaya"
                    className="min-h-[46px] rounded-2xl glass-pill flex flex-col items-center justify-center gap-1 py-2 text-slate-200 hover:text-white"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-400" />
                    <span className="text-[11px] font-medium">WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Auth Section */}
            <div className="pt-3 mt-4 border-t border-white/10">
              {session ? (
                <div className="space-y-2">
                  <div className="px-2 py-1 text-xs text-slate-400 truncate">
                    Masuk sebagai <strong className="text-slate-200">{session.user?.name || session.user?.email}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl flex items-center gap-3 text-sm font-medium bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Keluar</span>
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={onClose}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl flex items-center justify-center gap-2.5 text-sm font-semibold bg-orange-500 hover:bg-orange-400 text-slate-950"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>Masuk</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tentang Kami Glass Modal */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setAboutOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
        >
          <div
            className="glass-panel w-full max-w-md rounded-[24px] p-6 text-slate-100 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-xs font-bold tracking-wider text-white shrink-0">
                  SAN
                </div>
                <div>
                  <h2 id="about-modal-title" className="font-bold text-base text-white">
                    SAN Chapter Tasikmalaya
                  </h2>
                  <p className="text-xs text-slate-400">Senyum Anak Nusantara</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                aria-label="Tutup dialog Tentang Kami"
                className="min-w-[44px] min-h-[44px] rounded-full glass-pill flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">
              Wadah kolaborasi pemuda Kota & Kabupaten Tasikmalaya dalam pengabdian sosial, pendampingan pendidikan anak, serta pelestarian seni dan budaya daerah.
            </p>

            <div className="space-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-orange-400 shrink-0" />
                <span>Kota & Kabupaten Tasikmalaya, Jawa Barat</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-orange-400 shrink-0" />
                <a href={`mailto:${OFFICIAL_EMAIL}`} className="hover:text-orange-300 underline">
                  {OFFICIAL_EMAIL}
                </a>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <a
                href={OFFICIAL_WA}
                target="_blank"
                rel="noreferrer"
                className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Hubungi via WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
