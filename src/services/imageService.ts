import { GalleryImage } from '../types';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'mapper_pro_user_gallery';
const MAX_IMAGE_DIMENSION = 1200; // px
const JPEG_QUALITY = 0.85;

// --- Sécurité (Risque 5) : compression avant stockage localStorage ---
const compressImageDataUrl = (dataUrl: string): Promise<string> => {
  return new Promise((resolve) => {
    // Les data: non-image ou déjà petites sont retournées telles quelles
    if (!dataUrl.startsWith('data:image/')) {
      resolve(dataUrl);
      return;
    }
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
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
    };
    img.onerror = () => resolve(dataUrl); // En cas d'erreur, retourner l'original
    img.src = dataUrl;
  });
};

export const getUserImages = (): GalleryImage[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error("Failed to load images from storage", error);
    return [];
  }
};

export const saveUserImage = async (url: string, name: string, tags: string[]): Promise<GalleryImage> => {
  // Comprimer si c'est une data URL (image importée/uploadée)
  const compressedUrl = url.startsWith('data:') ? await compressImageDataUrl(url) : url;

  const newImage: GalleryImage = {
    id: uuidv4(),
    url: compressedUrl,
    name,
    tags,
    isUserUploaded: true
  };

  const currentImages = getUserImages();
  const updatedImages = [newImage, ...currentImages]; // Prepend new image
  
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