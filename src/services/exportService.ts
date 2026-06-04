
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { PaperSettings } from '../types';

const sanitizeFileName = (name: string): string => {
  // Allow alphanumeric, French accents (\u00C0-\u024F), spaces, underscores, and hyphens
  return name.replace(/[^a-z0-9\u00C0-\u024F\s_-]/gi, '').trim() || 'export_mapper_pro';
};

/**
 * html2canvas ne rend pas correctement les <textarea> : le contenu est souvent
 * tronqué sur une seule ligne ou mal positionné, même avec resize:none et overflow:hidden.
 *
 * Cette fonction remplace temporairement chaque <textarea> dans l'élément cible par un
 * <div> dont les styles visuels sont copiés depuis le style calculé du textarea.
 * Le texte wrappera normalement grâce à white-space:pre-wrap + word-break:break-word.
 *
 * Retourne une fonction de restauration à appeler après la capture (dans un finally).
 */
const replaceTextareasForCapture = (element: HTMLElement): (() => void) => {
  const replacements: Array<{ textarea: HTMLTextAreaElement; overlay: HTMLDivElement }> = [];

  element.querySelectorAll<HTMLTextAreaElement>('textarea').forEach(textarea => {
    const cs = window.getComputedStyle(textarea);

    const overlay = document.createElement('div');
    overlay.textContent = textarea.value;

    // Copier les propriétés typographiques et de mise en page du textarea.
    overlay.style.fontSize      = cs.fontSize;
    overlay.style.fontFamily    = cs.fontFamily;
    overlay.style.fontWeight    = cs.fontWeight;
    overlay.style.fontStyle     = cs.fontStyle;
    overlay.style.color         = cs.color;
    overlay.style.textAlign     = cs.textAlign;
    overlay.style.lineHeight    = cs.lineHeight;
    overlay.style.letterSpacing = cs.letterSpacing;
    // La largeur calculée (en px) garantit que le wrapping du div est identique à celui
    // que le textarea produirait visuellement dans la mise en page.
    overlay.style.width         = cs.width;
    // Forcer le wrapping multi-ligne (comportement attendu du textarea).
    overlay.style.whiteSpace    = 'pre-wrap';
    overlay.style.wordBreak     = 'break-word';
    overlay.style.overflowWrap  = 'break-word';
    overlay.style.margin        = '0';
    overlay.style.padding       = '0';
    overlay.style.boxSizing     = 'border-box';
    overlay.style.background    = 'transparent';
    overlay.style.border        = 'none';
    overlay.style.outline       = 'none';

    // Insérer le div au même endroit que le textarea dans le DOM.
    textarea.parentNode?.insertBefore(overlay, textarea);
    // Masquer le textarea (display:none évite qu'il soit capturé par html2canvas).
    textarea.style.display = 'none';

    replacements.push({ textarea, overlay });
  });

  // Fonction de restauration : retire les overlays et rétablit les textareas.
  return () => {
    replacements.forEach(({ textarea, overlay }) => {
      textarea.style.display = '';
      overlay.remove();
    });
  };
};

export const exportToPdf = async (elementId: string, paper: PaperSettings, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;

  // Remplacer les textareas avant la capture, restaurer dans le finally.
  const restore = replaceTextareasForCapture(element);

  try {
    const canvas = await html2canvas(element, {
      scale: 2, // Higher quality
      logging: false,
      useCORS: true, // Important for external images
      backgroundColor: '#ffffff'
    });

    const imgData = canvas.toDataURL('image/png');

    // Ne pas passer "orientation" avec un format personnalisé : jsPDF échange
    // silencieusement les dimensions [width, height] pour respecter l'orientation,
    // ce qui décale l'image et laisse une bande grise sur le côté.
    // On passe uniquement format + unit, puis on lit les dims réelles de la page.
    // eslint-disable-next-line new-cap
    const pdf = new jsPDF({
      unit: 'px',
      format: [paper.width, paper.height]
    });

    // Dimensions réelles allouées par jsPDF (peuvent différer si conversion interne)
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();

    pdf.addImage(imgData, 'PNG', 0, 0, pageW, pageH);

    const safeName = sanitizeFileName(fileName);
    pdf.save(`${safeName}.pdf`);
  } catch (error) {
    console.error("Export failed", error);
    alert("Could not export PDF. Ensure images are accessible.");
  } finally {
    restore();
  }
};

export const exportToPng = async (elementId: string, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;

  // Remplacer les textareas avant la capture, restaurer dans le finally.
  const restore = replaceTextareasForCapture(element);

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff'
    });

    const link = document.createElement('a');
    const safeName = sanitizeFileName(fileName);
    link.download = `${safeName}.png`;
    link.href = canvas.toDataURL();
    link.click();
  } catch (error) {
    console.error("PNG Export failed", error);
  } finally {
    restore();
  }
};
