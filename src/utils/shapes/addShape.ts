
import { ShapeType } from '../../types';
import { createRectangle } from './createRectangle';
import { createCircle } from './createCircle';
import { createTriangle } from './createTriangle';
import { createToken } from './createToken';
import { createArrow } from './createArrow';
import { createText } from './createText';
import { createLine } from './createLine';
import { v4 as uuidv4 } from 'uuid';

const fabric = (window as any).fabric;

export const addShapeToCanvas = (canvas: any, type: ShapeType | 'text', color: string, options?: any) => {
    if (!fabric) return;
    
    // Calculate Bottom Center Position
    const canvasWidth = canvas.width || 800;
    const canvasHeight = canvas.height || 600;
    
    // Approximate default size
    const defaultWidth = options?.width || 100;
    const defaultHeight = options?.height || 100;
    
    const left = options?.left ?? (canvasWidth / 2 - defaultWidth / 2);
    const top = options?.top ?? (canvasHeight - defaultHeight - 50); // 50px padding from bottom

    const width = options?.width;
    const height = options?.height;
    const rotation = options?.rotation || 0;

    let obj: any | null = null;

    switch (type) {
        case 'rectangle':
            obj = createRectangle(color, left, top, width, height);
            break;
        case 'circle':
            const radius = width ? width / 2 : 50;
            obj = createCircle(color, left, top, radius);
            break;
        case 'triangle':
            obj = createTriangle(color, left, top, width, height);
            break;
        case 'token':
            obj = createToken(color, left, top);
            break;
        case 'arrow':
            obj = createArrow(color, left, top, width || 100, rotation);
            break;
        case 'line':
            obj = createLine(color, left, top, width || 100);
            break;
        case 'text':
            obj = createText('Texte', color, left, top, options);
            break;
    }

    if (obj) {
        if (type !== 'arrow' && rotation) {
            obj.set({ angle: rotation });
        }
        
        // Ensure every shape gets a unique ID for connections
        if (!obj.id) {
            obj.set('id', uuidv4());
        }
        
        canvas.add(obj);
        canvas.setActiveObject(obj);
        canvas.renderAll();
        
        // Auto-enter editing mode for text
        if (type === 'text') {
            obj.enterEditing();
            obj.selectAll();
        }
    }
};
