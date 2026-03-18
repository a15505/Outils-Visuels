import { GalleryImage } from '../types';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'mapper_pro_user_gallery';

export const getUserImages = (): GalleryImage[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error("Failed to load images from storage", error);
    return [];
  }
};

export const saveUserImage = (url: string, name: string, tags: string[]): GalleryImage => {
  const newImage: GalleryImage = {
    id: uuidv4(),
    url,
    name,
    tags,
    isUserUploaded: true
  };

  const currentImages = getUserImages();
  const updatedImages = [newImage, ...currentImages]; // Prepend new image
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedImages));
  } catch (error) {
    alert("Espace de stockage plein. Impossible de sauvegarder l'image.");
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