
import { AppState } from '../types';

export const saveProject = async (state: AppState, fileName: string) => {
  const dataStr = JSON.stringify(state, null, 2);
  
  // Clean filename for fallback and as a suggestion
  const safeName = fileName.replace(/[^a-z0-9\u00C0-\u024F\s_-]/gi, '').trim() || 'mon_projet';
  const exportFileName = `${safeName}.json`;

  // Try File System Access API (Chrome/Edge)
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await (window as any).showSaveFilePicker({
        suggestedName: exportFileName,
        types: [{
          description: 'Fichier Projet JSON',
          accept: { 'application/json': ['.json'] },
        }],
      });
      const writable = await handle.createWritable();
      await writable.write(dataStr);
      await writable.close();
      return; // Success
    } catch (err: any) {
      // If user canceled, don't fallback to automatic download
      if (err.name === 'AbortError') return;
      console.error("Native save failed, falling back to legacy method", err);
    }
  }

  // Fallback: Legacy <a> download
  const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
  const linkElement = document.createElement('a');
  linkElement.setAttribute('href', dataUri);
  linkElement.setAttribute('download', exportFileName);
  linkElement.click();
};


const MAX_FILE_SIZE_MB = 50;

export const loadProject = (file: File): Promise<AppState> => {
  return new Promise((resolve, reject) => {
    // --- Sécurité (Risque 2) : limite de taille ---
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      reject(new Error(`Le fichier dépasse la limite de ${MAX_FILE_SIZE_MB} Mo.`));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);

        // --- Sécurité (Risque 2) : validation de schéma minimal ---
        if (!json || typeof json !== 'object' || Array.isArray(json)) {
          throw new Error("Format de fichier invalide.");
        }
        if (json.sheets !== undefined && !Array.isArray(json.sheets)) {
          throw new Error("Le champ 'sheets' doit être un tableau.");
        }
        if (json.cards !== undefined && !Array.isArray(json.cards)) {
          throw new Error("Le champ 'cards' doit être un tableau.");
        }

        // --- Sécurité (Risque 4) : assainir logoSettings.linkUrl au chargement ---
        if (json.logo && typeof json.logo.linkUrl === 'string') {
          try {
            const parsed = new URL(json.logo.linkUrl);
            if (!['https:', 'http:'].includes(parsed.protocol)) {
              json.logo.linkUrl = 'https://www.arasaac.org';
            }
          } catch {
            json.logo.linkUrl = 'https://www.arasaac.org';
          }
        }

        resolve(json as AppState);
      } catch (e) {
        reject(e);
      }
    };
    reader.readAsText(file);
  });
};
