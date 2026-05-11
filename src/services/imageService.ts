import { GalleryImage } from '../types';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'mapper_pro_user_gallery';
const MAX_IMAGE_DIMENSION = 1200; // px
const JPEG_QUALITY = 0.85;
const MAX_USER_IMAGES = 100;

// --- Sécurité : Validation de schéma pour les images du localStorage ---
const isValidGalleryImage = (obj: any): obj is GalleryImage => {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' && obj.id.length > 0 &&
    typeof obj.url === 'string' && obj.url.length > 0 &&
    typeof obj.name === 'string' &&
    Array.isArray(obj.tags)
  );
};

// --- Sécurité : compression avant stockage localStorage + rejet SVG ---
const compressImageDataUrl = (dataUrl: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    // Les data: non-image sont rejetées
    if (!dataUrl.startsWith('data:image/')) {
      reject(new Error('Type de données non supporté.'));
      return;
    }
    // --- Sécurité : Bloquer les SVG (peuvent contenir du JS embarqué) ---
    if (/^data:image\/svg/i.test(dataUrl)) {
      reject(new Error('Les images SVG ne sont pas acceptées pour des raisons de sécurité.'));
      return;
    }
    // Détecter si l'image est un PNG (peut contenir de la transparence)
    const isPng = /^data:image\/png/i.test(dataUrl);
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      // Redimensionner si trop grande
      if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
        const ratio = Math.min(MAX_IMAGE_DIMENSION / width, MAX_IMAGE_DIMENSION / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(dataUrl); return; }
      // Pour les PNG, ne pas remplir le fond afin de préserver la transparence
      // Pour les autres formats (JPEG, WEBP…), ajouter un fond blanc avant conversion JPEG
      if (!isPng) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);
      // Conserver le PNG pour préserver la transparence ; sinon encoder en JPEG
      if (isPng) {
        resolve(canvas.toDataURL('image/png'));
      } else {
        resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
      }
    };
    img.onerror = () => reject(new Error('Impossible de décoder l\'image.')); // Rejeter en cas d'erreur
    img.src = dataUrl;
  });
};

export const getUserImages = (): GalleryImage[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    // --- Sécurité : Valider le schéma de chaque entrée ---
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidGalleryImage);
  } catch (error) {
    console.error("Failed to load images from storage", error);
    return [];
  }
};

export const saveUserImage = async (url: string, name: string, tags: string[]): Promise<GalleryImage> => {
  let compressedUrl = url;
  if (url.startsWith('data:')) {
    try {
      compressedUrl = await compressImageDataUrl(url);
    } catch (err: any) {
      throw new Error(err.message || 'Erreur lors du traitement de l\'image.');
    }
  }

  const newImage: GalleryImage = {
    id: uuidv4(),
    url: compressedUrl,
    name: name.slice(0, 200), // Limiter la longueur
    tags: tags.slice(0, 20).map(t => t.slice(0, 50)), // Limiter les tags
    isUserUploaded: true
  };

  const currentImages = getUserImages();
  // --- Sécurité : Limiter le nombre d'images stockées ---
  const updatedImages = [newImage, ...currentImages].slice(0, MAX_USER_IMAGES);
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedImages));
  } catch (error) {
    alert("Espace de stockage plein. Impossible de sauvegarder l'image. Essayez de supprimer des images existantes.");
    console.error("Storage full", error);
  }

  return newImage;
};

export const deleteUserImage = (id: string): GalleryImage[] => {
  const currentImages = getUserImages();
  const updatedImages = currentImages.filter(img => img.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedImages));
  return updatedImages;
};