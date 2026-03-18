
import React, { useEffect, useRef } from 'react';
import { PaperSettings, ViewMode } from '../types';
import { updateGroupMarkers } from '../utils/fabricShapes';

const fabric = (window as any).fabric;

interface FabricBoardProps {
  paperSettings: PaperSettings;
  viewMode: ViewMode;
  onCanvasReady: (canvas: any) => void;
  canvasStateJson?: any;
  isDrawingMode: boolean;
  brushColor: string;
  brushWidth: number;
  isSnapping: boolean; 
  onSelectionChange: (type: string | null, payload?: any) => void;
  onCanvasModified?: () => void;
}

const FabricBoard: React.FC<FabricBoardProps> = ({ 
  paperSettings, viewMode, onCanvasReady, canvasStateJson,
  isDrawingMode, brushColor, brushWidth, isSnapping,
  onSelectionChange, onCanvasModified
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<any | null>(null);
  const isInternalUpdate = useRef(false);
  const snappingRef = useRef(isSnapping);

  // Sync ref with prop to use inside events without re-binding
  useEffect(() => {
    snappingRef.current = isSnapping;
  }, [isSnapping]);

  useEffect(() => {
    if (!canvasRef.current || !fabric) return;

    const canvas = new fabric.Canvas(canvasRef.current, {
      height: paperSettings.height,
      width: paperSettings.width,
      backgroundColor: 'transparent',
      // Permettre la sélection en mode edit ET visualize pour que les objets soient mobiles
      selection: true,
      preserveObjectStacking: true
    });

    fabricRef.current = canvas;
    onCanvasReady(canvas);

    const handleSelection = () => {
        const active = canvas.getActiveObject();
        if (!active) {
            onSelectionChange(null);
            return;
        }

        const objects = canvas.getActiveObjects();
        const payload: Record<string, unknown> = {
            id: active.id || undefined,
            type: active.type,
            oCoords: active.oCoords,
            count: objects.length,
            left: Math.round(active.left),
            top: Math.round(active.top),
            width: Math.round(active.getScaledWidth()),
            height: Math.round(active.getScaledHeight()),
            angle: Math.round(active.angle),
            rx: active.rx || 0,
            opacity: active.opacity ?? 1,
            fill: active.fill,
            stroke: active.data?.type === 'arrow' ? active.data.strokeColor : active.stroke,
            strokeWidth: active.data?.type === 'arrow' ? active.data.strokeWidth : (active.strokeWidth || 0),
            markerSize: active.data?.type === 'arrow' ? (active.data.markerSize || 18) : undefined,
            fontFamily: active.fontFamily || 'Ubuntu',
            shadow: active.shadow ? {
                blur: active.shadow.blur,
                offsetX: active.shadow.offsetX,
                offsetY: active.shadow.offsetY,
                color: active.shadow.color,
                enabled: true
            } : { blur: 10, offsetX: 5, offsetY: 5, color: 'rgba(0,0,0,0.3)', enabled: false },
            data: active.data || {}
        };

        onSelectionChange(active.type, payload);
    };

    canvas.on('selection:created', handleSelection);
    canvas.on('selection:updated', handleSelection);
    canvas.on('selection:cleared', handleSelection);

    canvas.on('object:moving', (options: any) => {
        if (snappingRef.current) {
            options.target.set({
                left: Math.round(options.target.left / 20) * 20,
                top: Math.round(options.target.top / 20) * 20
            });
        }
        
        // Update connected lines if it has them
        const t = options.target;
        if (t.id) {
            const lines = canvas.getObjects().filter((o: any) => o.isConnection && (o.fromId === t.id || o.toId === t.id));
            lines.forEach((line: any) => {
                let startObj, endObj;
                if (line.fromId === t.id) {
                    startObj = t;
                    endObj = canvas.getObjects().find((o: any) => o.id === line.toId);
                } else {
                    endObj = t;
                    startObj = canvas.getObjects().find((o: any) => o.id === line.fromId);
                }
                
                if (startObj && endObj) {
                    const c1 = startObj.getCenterPoint();
                    const c2 = endObj.getCenterPoint();
                    line.set({ x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y });
                    line.setCoords();
                }
            });
        }
        
        handleSelection();
    });

    canvas.on('object:removed', (options: any) => {
        const t = options.target;
        if (t && t.id) {
            // Find and remove lines connected to this object
            const lines = canvas.getObjects().filter((o: any) => o.isConnection && (o.fromId === t.id || o.toId === t.id));
            lines.forEach((line: any) => {
                canvas.remove(line);
            });
        }
    });

    canvas.on('object:scaling', (e: any) => {
        const obj = e.target;
        if (obj && obj.data?.type === 'arrow') {
            const scaleX = obj.scaleX || 1;
            const newWidth = obj.width * scaleX;
            obj.set({ scaleX: 1, scaleY: 1 });
            
            const line = obj.getObjects().find((o: any) => o.type === 'line' || o.name === 'line');
            if (line) {
                const currentW = Math.abs(line.x2 - line.x1);
                const newW = Math.max(10, currentW * scaleX);
                line.set({ width: newW, x2: line.x1 + newW });
                updateGroupMarkers(obj, obj.data.startMarker, obj.data.endMarker, obj.data.strokeColor, obj.data.markerSize || 18);
            }
        }
        handleSelection();
    });

    canvas.on('object:rotating', handleSelection);

    canvas.on('object:modified', () => {
        if (!isInternalUpdate.current) {
            handleSelection();
            onCanvasModified?.();
        }
    });

    if (canvasStateJson) {
        isInternalUpdate.current = true;
        canvas.loadFromJSON(canvasStateJson, () => {
            canvas.renderAll();
            isInternalUpdate.current = false;
        });
    }

    return () => {
        canvas.dispose();
        fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperSettings.width, paperSettings.height]); 

  useEffect(() => {
    if (fabricRef.current) {
        fabricRef.current.isDrawingMode = isDrawingMode;
        if (isDrawingMode) {
            fabricRef.current.freeDrawingBrush.color = brushColor;
            fabricRef.current.freeDrawingBrush.width = brushWidth;
        }
    }
  }, [isDrawingMode, brushColor, brushWidth]);

  return <div className="position-absolute top-0 start-0 w-100 h-100"><canvas ref={canvasRef} /></div>;
};

export default FabricBoard;
