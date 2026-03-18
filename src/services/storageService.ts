
import { AppState } from '../types';

export const saveProject = (state: AppState, fileName: string) => {
  const dataStr = JSON.stringify(state, null, 2);
  const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
  
  // Clean filename but keep French accents (Unicode ranges \u00C0-\u024F)
  // Also allow spaces, underscores, and hyphens.
  const safeName = fileName.replace(/[^a-z0-9\u00C0-\u024F\s_-]/gi, '').trim() || 'mon_projet';
  const exportFileName = `${safeName}.json`;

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
