// Réécrit les adresses absolues des images de la galerie locale pour qu'elles
// pointent vers l'emplacement actuel de l'application.
//
// Pourquoi : Fabric.js enregistre les images avec leur adresse complète, par ex.
//   https://moodle.exemple/pluginfile.php/390124/mod_resource/content/23/galerie/images/gymnase.png
// Le nombre 390124 identifie UNE activité Moodle. Si le fichier .json est rouvert
// dans une autre activité (copie, restauration, autre cours), ces images ne se
// chargent plus et apparaissent grisées. On les redirige vers ./galerie/... de
// l'activité courante.

const MOODLE_GALLERY_RE = /^https?:\/\/[^\s]*?\/pluginfile\.php\/\d+\/mod_resource\/content\/\d+\/(galerie\/.+)$/i;
const ANY_GALLERY_RE = /^https?:\/\/[^\s]*?\/(galerie\/(?:images|thumbnails)\/.+)$/i;

export const relinkGalleryUrl = (url: string): string => {
  if (typeof url !== 'string' || !url.startsWith('http')) return url;
  try {
    let match = url.match(MOODLE_GALLERY_RE);
    if (!match) {
      // Hors Moodle : uniquement les adresses du même site que l'application
      const sameOrigin = new URL(url).origin === window.location.origin;
      if (sameOrigin) match = url.match(ANY_GALLERY_RE);
    }
    if (!match) return url;
    return new URL('./' + match[1], document.baseURI).href;
  } catch {
    return url;
  }
};

// Parcourt récursivement un objet (projet, feuille, canvasState...) et réécrit
// chaque chaîne qui est une adresse de la galerie. Retourne une copie.
export const relinkGalleryUrls = <T>(value: T): T => {
  if (typeof value === 'string') return relinkGalleryUrl(value) as unknown as T;
  if (Array.isArray(value)) return value.map(v => relinkGalleryUrls(v)) as unknown as T;
  if (value && typeof value === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(value as any)) out[k] = relinkGalleryUrls(v);
    return out;
  }
  return value;
};
