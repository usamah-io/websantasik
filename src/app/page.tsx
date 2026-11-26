'use client';

import { useState, useEffect } from 'react';
import { HeroSlideshow, GalleryPhoto, DEFAULT_GALLERY_PHOTOS } from '@/components/landing/HeroSlideshow';
import { getGalleryPhotos } from '@/app/actions/galleryActions';

export default function LandingPage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>(DEFAULT_GALLERY_PHOTOS);

  useEffect(() => {
    const timer = setTimeout(() => {
      getGalleryPhotos()
        .then((fetchedPhotos) => {
          if (!fetchedPhotos || fetchedPhotos.length === 0) return;
          const isSameAsDefault =
            fetchedPhotos.length === DEFAULT_GALLERY_PHOTOS.length &&
            fetchedPhotos.every((p, i) => p.imageUrl === DEFAULT_GALLERY_PHOTOS[i].imageUrl);
          if (!isSameAsDefault) {
            setPhotos(fetchedPhotos);
          }
        })
        .catch(() => {});
    }, 9000);

    return () => clearTimeout(timer);
  }, []);

  return <HeroSlideshow photos={photos} />;
}
