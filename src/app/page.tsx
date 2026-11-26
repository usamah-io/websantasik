import { getAlbumsIndex } from '@/data/albums';
import { HomeAlbumsView } from '@/components/gallery/HomeAlbumsView';

export default function HomePage() {
  const albums = getAlbumsIndex();
  return <HomeAlbumsView albums={albums} />;
}
