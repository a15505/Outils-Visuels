
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { PaperSettings } from '../types';

const sanitizeFileName = (name: string): string => {
  // Allow alphanumeric, French accents (\u00C0-\u024F), spaces, underscores, and hyphens
  return name.replace(/[^a-z0-9\u00C0-\u024F\s_-]/gi, '').trim() || 'export_mapper_pro';
};

export const exportToPdf = async (elementId: string, paper: PaperSettings, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;

  try {
    const canvas = await html2canvas(element, {
      scale: 2, // Higher quality
      logging: false,
      useCORS: true, // Important for external images
      backgroundColor: '#ffffff'
    });

    const imgData = canvas.toDataURL('image/png');
    
    // Calculate orientation
    const orientation = paper.width > paper.height ? 'l' : 'p';
    
    // eslint-disable-next-line new-cap
    const pdf = new jsPDF({
      orientation,
      unit: 'px',
      format: [paper.width, paper.height]
    });

    pdf.addImage(imgData, 'PNG', 0, 0, paper.width, paper.height);
    
    const safeName = sanitizeFileName(fileName);
    pdf.save(`${safeName}.pdf`);
  } catch (error) {
    console.error("Export failed", error);
    alert("Could not export PDF. Ensure images are accessible.");
  }
};

export const exportToPng = async (elementId: string, fileName: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;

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
  }
};
