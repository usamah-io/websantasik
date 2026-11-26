'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { getMembersList } from '@/app/actions/memberActions';
import { getThumbnailUrl } from '@/lib/imageUtils';
import { Users, Mail, MessageSquare } from 'lucide-react';
import { InstagramIcon } from '@/components/ui/SocialIcons';

export default function AnggotaPage() {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMembers() {
      setLoading(true);
      try {
        const data = await getMembersList('Semua');
        setMembers(data || []);
      } catch {
        setMembers([]);
      } finally {
        setLoading(false);
      }
    }
    loadMembers();
  }, []);

  const getInstagramUrl = (handle?: string) => {
    if (!handle) return '#';
    if (handle.startsWith('http')) return handle;
    return `https://instagram.com/${handle.replace('@', '').trim()}`;
  };

  const getWhatsAppUrl = (number?: string) => {
    if (!number) return '#';
    const digits = number.replace(/[^0-9]/g, '');
    const cleanDigits = digits.startsWith('0') ? '62' + digits.slice(1) : digits;
    return `https://wa.me/${cleanDigits}`;
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      {/* Simple Glass Header (No "Semua Divisi" filter chips) */}
      <div className="glass-panel rounded-[24px] p-5 sm:p-6 space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-white">
          Anggota & Pengurus SAN Tasikmalaya
        </h1>
        <p className="text-xs sm:text-sm text-slate-300">
          Jajaran pengurus dan relawan aktif Senyum Anak Nusantara Chapter Tasikmalaya.
        </p>
      </div>

      {loading ? (
        <div className="glass-panel rounded-[24px] p-12 text-center">
          <p className="text-sm text-slate-300">Memuat daftar anggota...</p>
        </div>
      ) : members.length === 0 ? (
        <div className="glass-panel rounded-[24px] p-12 text-center space-y-2">
          <Users className="w-8 h-8 text-orange-400 mx-auto" />
          <h2 className="text-base font-bold text-white">Belum Ada Data Anggota</h2>
          <p className="text-xs text-slate-300 max-w-md mx-auto">
            Data pengurus dan relawan akan ditampilkan setelah ditambahkan melalui panel admin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {members.map((member) => (
            <div
              key={member.id}
              className="glass-panel rounded-[22px] p-4 flex flex-col justify-between text-center space-y-3"
            >
              <div className="space-y-3">
                <div className="relative w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-2xl border border-white/15 overflow-hidden bg-slate-900">
                  <Image
                    src={getThumbnailUrl(member.photoUrl) || '/images/thumbs/san-activity.webp'}
                    alt={member.name}
                    width={300}
                    height={400}
                    loading="lazy"
                    sizes="96px"
                    className={`w-full h-full object-cover ${member.imagePosition || 'object-center'}`}
                  />
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-orange-400">
                    {member.division}
                  </p>
                  <h2 className="text-sm sm:text-base font-bold text-white leading-snug">
                    {member.name}
                  </h2>
                  <p className="text-xs text-slate-300">{member.role}</p>
                </div>
              </div>

              {(member.email || member.instagram || member.whatsapp) && (
                <div className="pt-2 border-t border-white/10 flex items-center justify-center gap-1.5">
                  {member.email && (
                    <a
                      href={`mailto:${member.email}`}
                      aria-label={`Email ${member.name}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl glass-pill flex items-center justify-center text-slate-200 hover:text-white"
                    >
                      <Mail className="w-4 h-4" />
                    </a>
                  )}
                  {member.instagram && (
                    <a
                      href={getInstagramUrl(member.instagram)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Instagram ${member.name}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl glass-pill flex items-center justify-center text-slate-200 hover:text-white"
                    >
                      <InstagramIcon className="w-4 h-4" />
                    </a>
                  )}
                  {member.whatsapp && (
                    <a
                      href={getWhatsAppUrl(member.whatsapp)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`WhatsApp ${member.name}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl glass-pill flex items-center justify-center text-slate-200 hover:text-white"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
