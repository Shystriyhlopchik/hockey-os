import { GalleryPhoto } from '../photo-gallery/photo';

export interface Arena {
  name: string;
  subtitle: string;
  address: string;
  addressSourceUrl: string;
  venueAliases: readonly string[];
  photos: readonly GalleryPhoto[];
  photoNotice?: string;
  entrance: string;
  parking: string;
}
