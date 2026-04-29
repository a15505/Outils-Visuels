
import React, { useEffect, useRef } from 'react';
import { PaperSettings, ViewMode } from '../types';
import { updateGroupMarkers } from '../utils/fabricShapes';
import { getFabricBorderIntersection } from '../utils/geometry';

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
  onSelectionChange: (type: string | null, payload?: any, isRightClick?: boolean) => void;
  onCanvasModified?: () => void;
  onImageDblClick?: (id: string) => void;
}

const FabricBoard: React.FC<FabricBoardProps> = ({ 
  paperSettings, viewMode, onCanvasReady, canvasStateJson,
  isDrawingMode, brushColor, brushWidth, isSnapping,
  onSelectionChange, onCanvasModified, onImageDblClick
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
      uniformScaling: false, // Permettre le redimensionnement libre (non-proportionnel)
      // Permettre la sélection en mode edit ET visualize pour que les objets soient mobiles
      selection: true,
      preserveObjectStacking: true,
      fireRightClick: true,
      stopContextMenu: true
    });

    fabricRef.current = canvas;
    onCanvasReady(canvas);

    const handleSelection = (isRightClick = false) => {
        const active = canvas.getActiveObject();
        if (!active) {
            onSelectionChange(null, undefined, isRightClick);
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
            stroke: active.data?.type === 'arrow' ? active.data.strokeColor : (active.stroke || '#000000'),
            strokeWidth: active.data?.type === 'arrow' ? active.data.strokeWidth : (active.strokeWidth || 0),
            markerSize: active.data?.type === 'arrow' ? (active.data.markerSize || 18) : undefined,
            fontFamily: active.fontFamily || 'Ubuntu',
            textPadding: active.textPadding || 0,
            backgroundColor: active.backgroundColor || '',
            shadow: active.shadow ? {
                blur: active.shadow.blur,
                offsetX: active.shadow.offsetX,
                offsetY: active.shadow.offsetY,
                color: active.shadow.color,
                enabled: true
            } : { blur: 10, offsetX: 5, offsetY: 5, color: 'rgba(0,0,0,0.3)', enabled: false },
            data: active.data || {}
        };

        onSelectionChange(active.type, payload, isRightClick);
    };

    canvas.on('mouse:down', (options: any) => {
        const el = document.activeElement as HTMLElement;
        if (el && (el.tagName === 'INPUT' || (el.classList && el.classList.contains('form-control')))) {
            el.blur();
        }
        if (options.button === 3 && options.target) {
            canvas.setActiveObject(options.target);
            handleSelection(true);
        }
    });

    canvas.on('selection:created', () => handleSelection(false));
    canvas.on('selection:updated', () => handleSelection(false));
    canvas.on('selection:cleared', () => handleSelection(false));

    const updateConnectedLines = (t: any) => {
        if (!t) return;
        
        const targetIds = [t.id].filter(Boolean);
        if (t.type === 'group' && t.getObjects) {
            t.getObjects().forEach((child: any) => {
                if (child.id) targetIds.push(child.id);
            });
        }
        
        if (targetIds.length === 0) return;

        const lines = canvas.getObjects().filter((o: any) => 
            o.isConnection && (targetIds.includes(o.fromId) || targetIds.includes(o.toId))
        );

        const findObjForConnection = (id: string) => {
            for (const obj of canvas.getObjects()) {
                if (obj.id === id) return obj;
                if (obj.type === 'group' && obj.getObjects) {
                    const inner = obj.getObjects().find((o: any) => o.id === id);
                    if (inner) return obj;
                }
            }
            return null;
        };

        lines.forEach((line: any) => {
            const startObj = findObjForConnection(line.fromId);
            const endObj = findObjForConnection(line.toId);

            if (startObj && endObj) {
                const c1 = startObj.getCenterPoint();
                const c2 = endObj.getCenterPoint();
                const pStart = getFabricBorderIntersection(startObj, c2);
                const pEnd = getFabricBorderIntersection(endObj, c1);
                line.set({ x1: pStart.x, y1: pStart.y, x2: pEnd.x, y2: pEnd.y });
                line.setCoords();
            }
        });
    };

    canvas.on('object:moving', (options: any) => {
        if (snappingRef.current) {
            options.target.set({
                left: Math.round(options.target.left / 20) * 20,
                top: Math.round(options.target.top / 20) * 20
            });
        }
        updateConnectedLines(options.target);
        handleSelection();
    });

    canvas.on('object:scaling', (e: any) => {
        const obj = e.target;
        
        // Custom logic for Arrow shapes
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

        updateConnectedLines(obj);
        handleSelection();
    });

    canvas.on('object:rotating', (e: any) => {
        updateConnectedLines(e.target);
        handleSelection();
    });

    canvas.on('object:modified', () => {
        if (!isInternalUpdate.current) {
            handleSelection();
            onCanvasModified?.();
        }
    });

    if (canvasStateJson) {
        isInternalUpdate.current = true;
        canvas.loadFromJSON(canvasStateJson, () => {
            // S'assurer que oCoords est calculé sur tous les objets
            canvas.getObjects().forEach((obj: any) => obj.setCoords());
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
