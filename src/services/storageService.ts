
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

export const loadProject = (file: File): Promise<AppState> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        // Basic validation could go here
        resolve(json as AppState);
      } catch (e) {
        reject(e);
      }
    };
    reader.readAsText(file);
  });
};
