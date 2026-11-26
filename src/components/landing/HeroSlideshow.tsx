'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, X, Maximize2 } from 'lucide-react';
import { getThumbnailUrl } from '@/lib/imageUtils';

export interface GalleryPhoto {
  id: string;
  title: string;
  imageUrl: string;
  thumbUrl?: string;
  caption?: string;
}

interface HeroSlideshowProps {
  photos?: GalleryPhoto[];
}

export const DEFAULT_GALLERY_PHOTOS: GalleryPhoto[] = Array.from({ length: 20 }, (_, i) => ({
  id: `foto-${i + 1}`,
  title: `Dokumentasi Kegiatan #${i + 1}`,
  imageUrl: `/images/foto${i + 1}.webp`,
  thumbUrl: `/images/thumbs/foto${i + 1}.webp`,
  caption:
    i % 2 === 0
      ? `Aksi Sosial & Pendampingan Pembinaan Anak Nusantara #${i + 1}`
      : `Kebersamaan & Musyawarah Pengurus San Chapter Tasikmalaya #${i + 1}`,
}));

export function HeroSlideshow({ photos = [] }: HeroSlideshowProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const items = photos.length > 0 ? photos : DEFAULT_GALLERY_PHOTOS;
  const currentPhoto = items[currentIndex] || items[0];

  const goPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev + 1) % items.length);
  };

  const transitionConfig = shouldReduceMotion
    ? { duration: 0 }
    : { duration: 0.25, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="relative w-full max-w-sm md:max-w-md mx-auto">
      {/* Outer Frame */}
      <div className="relative rounded-3xl bg-amber-400 border-2 border-black p-3 md:p-4 shadow-[4px_4px_0px_0px_#000] overflow-hidden">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between pb-3 px-1 border-b-2 border-black mb-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-rose-500 border border-black" />
            <span className="w-3 h-3 rounded-full bg-yellow-400 border border-black" />
            <span className="w-3 h-3 rounded-full bg-emerald-500 border border-black" />
            <div className="ml-2 flex items-center gap-1.5 bg-white px-2.5 py-0.5 rounded-lg border-2 border-black text-xs font-black text-slate-950">
              <Camera className="w-3.5 h-3.5 text-slate-950" />
              GALERI DOKUMENTASI
            </div>
          </div>
          <span className="text-[11px] font-black bg-white px-2.5 py-0.5 rounded-lg border-2 border-black text-slate-950">
            {currentIndex + 1} / {items.length}
          </span>
        </div>

        {/* Interactive Coverflow / Swipe Photo Viewport (Only transform & opacity animated) */}
        <div className="relative aspect-[3/4] w-full rounded-2xl border-2 border-black bg-slate-950 overflow-hidden select-none">
          <motion.div
            key={currentPhoto.id || currentIndex}
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            transition={transitionConfig}
            drag={shouldReduceMotion ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.15}
            onDragEnd={(_e, info) => {
              if (info.offset.x < -45) goNext();
              else if (info.offset.x > 45) goPrev();
            }}
            style={{ willChange: 'transform, opacity' }}
            className="w-full h-full relative cursor-grab active:cursor-grabbing"
            onClick={() => setLightboxOpen(true)}
          >
            <Image
              src={currentPhoto.imageUrl}
              alt={currentPhoto.title || 'Dokumentasi San Chapter Tasikmalaya'}
              width={1200}
              height={1600}
              quality={80}
              preload={currentIndex === 0}
              loading={currentIndex === 0 ? undefined : 'lazy'}
              sizes="(max-width: 768px) 90vw, 420px"
              className="w-full h-full object-cover object-center pointer-events-none"
            />
          </motion.div>

          {/* Prev / Next & Lightbox Controls */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Foto sebelumnya"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border-2 border-black flex items-center justify-center text-slate-950 cursor-pointer z-10"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Foto berikutnya"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border-2 border-black flex items-center justify-center text-slate-950 cursor-pointer z-10"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Buka layar penuh"
            className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-white border-2 border-black flex items-center gap-1 text-[11px] font-black text-slate-950 cursor-pointer z-10"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Perbesar
          </button>
        </div>

        {/* Thumbnail Strip (Only renders nearby thumbnails lazily using ~400px thumb version) */}
        <div className="flex gap-1.5 mt-3 overflow-x-auto pb-1 justify-center">
          {items.slice(0, 7).map((item, idx) => (
            <button
              key={item.id || idx}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`relative w-10 h-10 rounded-lg border-2 overflow-hidden shrink-0 cursor-pointer ${
                idx === currentIndex ? 'border-black ring-2 ring-white' : 'border-black/60 opacity-75 hover:opacity-100'
              }`}
              aria-label={`Ke foto ${idx + 1}`}
            >
              <Image
                src={item.thumbUrl || getThumbnailUrl(item.imageUrl)}
                alt={item.title || `Thumbnail ${idx + 1}`}
                width={300}
                height={400}
                loading="lazy"
                sizes="40px"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Lightbox Modal (Framer Motion only on transform & opacity) */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={transitionConfig}
            style={{ willChange: 'opacity' }}
            className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <motion.div
              initial={shouldReduceMotion ? { scale: 1, opacity: 1 } : { scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={shouldReduceMotion ? { scale: 1, opacity: 0 } : { scale: 0.94, opacity: 0 }}
              transition={transitionConfig}
              style={{ willChange: 'transform, opacity' }}
              className="relative max-w-3xl w-full bg-slate-900 border-2 border-slate-700 rounded-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 text-white">
                <div className="min-w-0">
                  <h3 className="font-black text-sm truncate">{currentPhoto.title}</h3>
                  {currentPhoto.caption && (
                    <p className="text-xs text-slate-300 truncate">{currentPhoto.caption}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Tutup lightbox"
                  className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer shrink-0 ml-3"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="relative aspect-[3/4] max-h-[75vh] w-full bg-black flex items-center justify-center">
                <Image
                  src={currentPhoto.imageUrl}
                  alt={currentPhoto.title}
                  width={1200}
                  height={1600}
                  quality={80}
                  loading="lazy"
                  sizes="(max-width: 1024px) 95vw, 800px"
                  className="w-full h-full object-contain"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
