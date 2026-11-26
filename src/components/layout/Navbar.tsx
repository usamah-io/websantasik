'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';
import { RetroButton } from '../ui/RetroButton';
import {
  FileText,
  Users,
  LogOut,
  Menu,
  X,
  LogIn,
  ChevronDown,
  LayoutDashboard,
  Home,
  ArrowRight,
} from 'lucide-react';

export function Navbar() {
  const pathname = usePathname();
  const [session, setSession] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const userRole = (session?.user as any)?.role || 'user';
  const isAdmin = userRole === 'super_admin' || userRole === 'admin';

  // Only lazy-load session on admin pages to keep public pages zero-auth-bundle
  useEffect(() => {
    if (pathname?.startsWith('/admin') && pathname !== '/admin/login') {
      import('next-auth/react')
        .then((mod) => mod.getSession())
        .then((sess) => {
          if (sess) setSession(sess);
        })
        .catch(() => {});
    }
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setProfileDropdownOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    setProfileDropdownOpen(false);
    const { signOut } = await import('next-auth/react');
    signOut({ callbackUrl: '/' });
  };

  const publicNavLinks = [
    { name: 'Berita', href: '/berita', icon: FileText },
    { name: 'Anggota', href: '/anggota', icon: Users },
  ];

  return (
    <header className="sticky top-0 z-50 bg-amber-50 border-b-2 border-black py-3 px-4 md:px-8">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand Logo */}
        <Link href="/" className="group flex items-center gap-2.5 sm:gap-3">
          <div className="w-10 h-10 md:w-11 md:h-11 rounded-2xl bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000] flex items-center justify-center overflow-hidden p-0.5 shrink-0">
            <Image
              src="/logo.webp"
              alt="San Chapter Tasikmalaya Logo"
              width={40}
              height={40}
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-sm sm:text-base md:text-xl tracking-tight text-slate-950 flex items-center gap-1 group-hover:text-amber-600">
              SAN CHAPTER TASIKMALAYA
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-slate-700">
              Senyum Anak Nusantara
            </span>
          </div>
        </Link>

        {/* Desktop Public Nav Links */}
        <nav className="hidden md:flex items-center gap-2">
          {publicNavLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link key={link.href} href={link.href}>
                <div
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-extrabold border-2 ${
                    isActive
                      ? 'bg-amber-400 border-black shadow-[2px_2px_0px_0px_#000] text-slate-950'
                      : 'bg-white/80 border-transparent hover:border-black hover:bg-white text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 text-slate-950" />
                  {link.name}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Auth Control */}
        <div className="hidden md:flex items-center gap-3">
          {session ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2 bg-white pl-2 pr-3 py-1.5 rounded-2xl border-2 border-black shadow-[2px_2px_0px_0px_#000] hover:bg-amber-100 cursor-pointer select-none"
              >
                <div className="relative">
                  <Image
                    src={session.user?.image || '/logo.webp'}
                    alt="Avatar"
                    width={28}
                    height={28}
                    className="w-7 h-7 rounded-full border border-black object-cover"
                  />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-black ${
                      isAdmin ? 'bg-purple-500' : 'bg-emerald-400'
                    }`}
                  />
                </div>
                <div className="flex flex-col text-left max-w-[120px]">
                  <span className="text-xs font-black text-slate-950 truncate leading-tight">
                    {session.user?.name || session.user?.email?.split('@')[0]}
                  </span>
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-600 truncate leading-tight">
                    {userRole === 'super_admin' ? 'Super Admin' : userRole === 'admin' ? 'Admin' : 'Member'}
                  </span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-700 ${
                    profileDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white border-2 border-black rounded-2xl shadow-[4px_4px_0px_0px_#000] p-2 space-y-1.5 z-50 overflow-hidden">
                  <div className="p-3 bg-amber-50 rounded-xl border-2 border-black space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-slate-950 truncate max-w-[130px]">
                        {session.user?.name || 'Pengguna'}
                      </span>
                      <span
                        className={`text-[9px] px-2 py-0.5 rounded-full border border-black font-black uppercase whitespace-nowrap ${
                          userRole === 'super_admin'
                            ? 'bg-purple-200 text-purple-950'
                            : userRole === 'admin'
                            ? 'bg-emerald-200 text-emerald-950'
                            : 'bg-amber-200 text-amber-950'
                        }`}
                      >
                        {userRole === 'super_admin' ? 'SUPER ADMIN' : userRole === 'admin' ? 'ADMIN' : 'MEMBER'}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono font-bold text-slate-600 truncate" title={session.user?.email || ''}>
                      {session.user?.email}
                    </p>
                  </div>

                  <div className="space-y-0.5 pt-1">
                    {isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="flex items-center justify-between p-2 rounded-xl bg-cyan-100 hover:bg-cyan-200 border-2 border-black text-xs font-black text-slate-950"
                      >
                        <div className="flex items-center gap-2">
                          <LayoutDashboard className="w-4 h-4 text-cyan-800" />
                          <span>Dashboard Admin</span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-700" />
                      </Link>
                    )}

                    <Link
                      href="/"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-slate-100 text-xs font-bold text-slate-800"
                    >
                      <Home className="w-4 h-4 text-slate-700" />
                      <span>Beranda Utama</span>
                    </Link>

                    <Link
                      href="/berita"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-slate-100 text-xs font-bold text-slate-800"
                    >
                      <FileText className="w-4 h-4 text-slate-700" />
                      <span>Berita & Kegiatan</span>
                    </Link>

                    <Link
                      href="/anggota"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-slate-100 text-xs font-bold text-slate-800"
                    >
                      <Users className="w-4 h-4 text-slate-700" />
                      <span>Jajaran Pengurus</span>
                    </Link>
                  </div>

                  <div className="pt-1 border-t-2 border-slate-200">
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center justify-center gap-2 p-2 rounded-xl bg-rose-100 hover:bg-rose-200 border-2 border-black text-xs font-black text-rose-950 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-rose-800" />
                      <span>Keluar (Logout)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link href="/login">
              <RetroButton variant="primary" size="sm">
                <LogIn className="w-3.5 h-3.5" /> Masuk
              </RetroButton>
            </Link>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle Menu"
          className="md:hidden p-2 rounded-xl border-2 border-black bg-amber-400 text-slate-950 shadow-[2px_2px_0px_0px_#000]"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-3 pt-3 border-t-2 border-black flex flex-col gap-2">
          {publicNavLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 p-3 rounded-xl bg-white border-2 border-black font-black text-sm text-slate-950 shadow-[2px_2px_0px_0px_#000]"
              >
                <Icon className="w-4 h-4 text-slate-950" />
                {link.name}
              </Link>
            );
          })}

          {session ? (
            <div className="pt-2 flex flex-col gap-2">
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl bg-cyan-200 border-2 border-black font-black text-sm text-slate-950 shadow-[2px_2px_0px_0px_#000] text-center"
                >
                  <LayoutDashboard className="w-4 h-4 text-slate-950" />
                  <span>Dashboard Admin</span>
                </Link>
              )}

              <RetroButton
                variant="danger"
                size="md"
                className="w-full justify-center"
                onClick={handleSignOut}
              >
                <LogOut className="w-4 h-4" /> Keluar (Logout)
              </RetroButton>
            </div>
          ) : (
            <div className="pt-2">
              <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                <RetroButton variant="primary" size="md" className="w-full justify-center">
                  <LogIn className="w-4 h-4" /> Masuk
                </RetroButton>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
