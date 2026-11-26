'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const [sessionUser, setSessionUser] = useState<{ name?: string | null; email?: string | null; role?: string } | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const getTargetCallback = () => {
    if (typeof window === 'undefined') return '/admin';
    const params = new URLSearchParams(window.location.search);
    const rawCallback = params.get('callbackUrl');
    return rawCallback &&
      !rawCallback.includes('/login') &&
      !rawCallback.includes('/admin/login') &&
      rawCallback !== '/'
      ? rawCallback
      : '/admin';
  };

  // Lazy-load next-auth/react ONLY after initial paint so the Google button renders immediately
  useEffect(() => {
    let mounted = true;
    import('next-auth/react')
      .then((mod) => mod.getSession())
      .then((session) => {
        if (!mounted || !session?.user) return;
        const userRole = (session.user as any)?.role || 'user';
        setSessionUser({
          name: session.user.name,
          email: session.user.email,
          role: userRole,
        });
        const targetCallback = getTargetCallback();
        if (userRole === 'super_admin' || userRole === 'admin') {
          const dest = targetCallback.startsWith('/admin') ? targetCallback : '/admin';
          router.replace(dest);
        } else {
          router.replace('/');
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [router]);

  const handleGoogleSignIn = async () => {
    setIsRedirecting(true);
    const targetCallback = getTargetCallback();
    const { signIn } = await import('next-auth/react');
    await signIn('google', { callbackUrl: targetCallback });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="glass-panel rounded-[24px] p-6 sm:p-8 space-y-6 text-slate-100">
        {/* Header Branding */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center p-1 shrink-0">
            <Image
              src="/logo.webp"
              alt="Logo SAN Tasikmalaya"
              width={40}
              height={40}
              preload={true}
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <div>
            <p className="font-bold text-sm text-white">SAN Chapter Tasikmalaya</p>
            <p className="text-xs text-slate-400">Portal Autentikasi Pengurus</p>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Masuk ke Panel
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Gunakan akun Google resmi yang terdaftar untuk mengelola galeri, berita, dan anggota.
          </p>
        </div>

        {sessionUser && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 space-y-1 text-emerald-200">
            <div className="flex items-center gap-2 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Berhasil Masuk</span>
            </div>
            <p className="text-xs text-slate-200">
              Mengalihkan <strong className="text-white">{sessionUser.name || sessionUser.email}</strong>...
            </p>
          </div>
        )}

        {/* Instant Google OAuth Button (>= 44px touch target) */}
        <button
          type="button"
          disabled={isRedirecting}
          onClick={handleGoogleSignIn}
          className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-sm sm:text-base font-bold inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
        >
          <svg className="w-5 h-5 mr-2.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="currentColor"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="currentColor"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="currentColor"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>{isRedirecting ? 'Menghubungkan ke Google...' : 'Masuk dengan Google'}</span>
        </button>

        <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <Link href="/" className="min-h-[44px] inline-flex items-center gap-1.5 text-slate-300 hover:text-white font-medium">
            <ArrowLeft className="w-4 h-4 text-orange-400" />
            <span>Kembali ke Galeri</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
