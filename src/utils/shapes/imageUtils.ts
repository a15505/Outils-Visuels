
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
      stroke: '#000000',
      strokeWidth: 2,
      strokeUniform: true,
      rx: 5,
      ry: 5,
      shadow: new fabric.Shadow({ color: 'rgba(0,0,0,0.2)', blur: 5, offsetX: 2, offsetY: 2 })
    });
    
    // Custom renderStroke for perfectly matching clipped border radius / circle
    img._renderStroke = function(ctx: CanvasRenderingContext2D) {
        if (!this.stroke || this.strokeWidth === 0) return;
        ctx.save();
        ctx.beginPath();
        const sw = this.strokeWidth;
        const halfSw = sw / 2;
        const w = this.width;
        const h = this.height;
        const rx = Math.max(0, (this.rx || 0) - halfSw); // Inset radius
        const ry = Math.max(0, (this.ry || 0) - halfSw);

        if (this.data && this.data.isCircular) {
            ctx.arc(0, 0, Math.min(w, h)/2 - halfSw, 0, Math.PI * 2);
        } else if (this.rx > 0 || this.ry > 0) {
            // Rounded rect path but slightly inset
            const x = -w/2 + halfSw;
            const y = -h/2 + halfSw;
            const rw = w - sw;
            const rh = h - sw;
            
            ctx.moveTo(x + rx, y);
            ctx.lineTo(x + rw - rx, y);
            ctx.quadraticCurveTo(x + rw, y, x + rw, y + ry);
            ctx.lineTo(x + rw, y + rh - ry);
            ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rx, y + rh);
            ctx.lineTo(x + rx, y + rh);
            ctx.quadraticCurveTo(x, y + rh, x, y + rh - ry);
            ctx.lineTo(x, y + ry);
            ctx.quadraticCurveTo(x, y, x + rx, y);
        } else {
            ctx.rect(-w/2 + halfSw, -h/2 + halfSw, w - sw, h - sw);
        }
        ctx.closePath();
        
        ctx.lineWidth = sw;
        ctx.strokeStyle = this.stroke;
        ctx.stroke();
        ctx.restore();
    };

    // Set custom data
    if (!img.data) img.data = {};
    img.data = { type: 'image', isCircular: false };

    if (!img.id) {
        img.set('id', uuidv4());
    }

    // Apply square clip by default
    toggleImageCircularClip(img, false);

    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.renderAll();
  }, { crossOrigin: 'anonymous' });
};

// Helper to toggle circular clip
export const toggleImageCircularClip = (img: any, isCircular: boolean) => {
    const width = img.width || 0;
    const height = img.height || 0;
    
    if (isCircular) {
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
        const rx = img.rx || 5;
        const ry = img.ry || 5;
        img.clipPath = new fabric.Rect({
            width: width,
            height: height,
            rx: rx / (img.scaleX || 1),
            ry: ry / (img.scaleY || 1),
            originX: 'center',
            originY: 'center',
            left: 0,
            top: 0
        });
        // @ts-ignore
        if (!img.data) img.data = {};
        // @ts-ignore
        img.data.isCircular = false;
    }
    img.dirty = true;
};

// Apply Image as a Fill Pattern (Cover mode)
export const applyImageFill = (canvas: any, object: any, url: string) => {
    if (!object) return;

    fabric.Image.fromURL(url, (img: any) => {
        if (!img) return;

        const updatePattern = () => {
            const scaleX = object.scaleX || 1;
            const scaleY = object.scaleY || 1;
            const objW = object.width * scaleX;
            const objH = object.height * scaleY;
            const imgW = img.width;
            const imgH = img.height;

            // Calculate overall cover scale in screen/canvas pixels
            const coverScale = Math.max(objW / imgW, objH / imgH);
            
            // Normalize scale relative to the object's local (unscaled) dimensions
            const localScaleX = coverScale / scaleX;
            const localScaleY = coverScale / scaleY;

            // Center relative to unscaled object dimensions
            const offsetX = (object.width - (imgW * localScaleX)) / 2;
            const offsetY = (object.height - (imgH * localScaleY)) / 2;

            const pattern = new fabric.Pattern({
                source: img._element,
                repeat: 'no-repeat'
            });

            // patternTransform is in local object coordinates if patternUnits is default
            pattern.patternTransform = [localScaleX, 0, 0, localScaleY, offsetX, offsetY];

            object.set('fill', pattern);
            canvas.renderAll();
        };

        // Attach listeners for dynamic scaling
        object.on('scaling', updatePattern);
        object.on('modified', updatePattern);

        // Initial apply
        updatePattern();
        
        // Save URL in data for persistence/UI
        if(!object.data) object.data = {};
        object.data.bgImageUrl = url;
        
        canvas.renderAll();
    }, { crossOrigin: 'anonymous' });
};
