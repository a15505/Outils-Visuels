
const fabric = (window as any).fabric;

import { v4 as uuidv4 } from 'uuid';

export const addImageToCanvas = (canvas: any, url: string, left?: number, top?: number) => {
  fabric.Image.fromURL(url, (img: any) => {
    if(!img) return;
    
    img.scale(0.5); // Default scale
    
    // Calculate Bottom Center if positions not provided
    const canvasWidth = canvas.width || 800;
    const canvasHeight = canvas.height || 600;
    
    // Get dimensions after scaling
    const imgWidth = img.width * img.scaleX;
    const imgHeight = img.height * img.scaleY;

    const finalLeft = left !== undefined ? left : (canvasWidth / 2 - imgWidth / 2);
    const finalTop = top !== undefined ? top : (canvasHeight - imgHeight - 50); // 50px margin from bottom

    img.set({
      left: finalLeft,
      top: finalTop,
    });
    
    // Set custom data
    if (!img.data) img.data = {};
    img.data = { type: 'image', isCircular: true };

    if (!img.id) {
        img.set('id', uuidv4());
    }

    // Apply circular clip by default
    toggleImageCircularClip(img, true);

    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.renderAll();
  }, { crossOrigin: 'anonymous' });
};

// Helper to toggle circular clip
export const toggleImageCircularClip = (img: any, isCircular: boolean) => {
    if (isCircular) {
        const width = img.width || 0;
        const height = img.height || 0;
        const radius = Math.min(width, height) / 2;

        img.clipPath = new fabric.Circle({
            radius: radius,
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0
        });
        
        // @ts-ignore
        if (!img.data) img.data = {};
        // @ts-ignore
        img.data.isCircular = true;

    } else {
        img.clipPath = undefined;
        // @ts-ignore
        if (!img.data) img.data = {};
        // @ts-ignore
        img.data.isCircular = false;
    }
    img.dirty = true;
};
