
import { PaperType, PaperSettings, GalleryImage } from './types';

// Assuming 96 DPI for screen display logic (1cm ≈ 37.8px)
export const PAPER_SIZES: Record<PaperType, PaperSettings> = {
  [PaperType.LETTER]: { name: 'Lettre (8.5 x 11)', width: 816, height: 1056 },
  [PaperType.LEGAL]: { name: 'Legal (8.5 x 14)', width: 816, height: 1344 },
  [PaperType.TABLOID]: { name: '11 x 17', width: 1056, height: 1632 },
};

export const GRID_SIZE = 20;

// Dimensions de l'IMAGE dans la carte (snap à 20px pour la grille)
export const CARD_DIMENSIONS = {
  small: { width: 120, height: 120 },   // ~3cm x 3cm
  medium: { width: 200, height: 200 },  // ~5cm x 5cm
  large: { width: 300, height: 300 },   // ~8cm x 8cm
  xl: { width: 380, height: 380 },      // ~10cm x 10cm
};

export const DEFAULT_GALLERY_IMAGES: GalleryImage[] = [];
