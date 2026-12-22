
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
  const callbacksRef = useRef({ onSelectionChange, onCanvasModified });

  // Sync ref with prop to use inside events without re-binding
  useEffect(() => {
    snappingRef.current = isSnapping;
  }, [isSnapping]);

  useEffect(() => {
    callbacksRef.current = { onSelectionChange, onCanvasModified };
  }, [onSelectionChange, onCanvasModified]);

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
            callbacksRef.current.onSelectionChange(null, undefined, isRightClick);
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
            fontWeight: active.fontWeight || 'normal',
            textAlign: active.textAlign || 'center',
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

        if (active.type === 'line') {
            const cx = (active.x1 + active.x2) / 2;
            const cy = (active.y1 + active.y2) / 2;
            const localP1 = new fabric.Point(active.x1 - cx, active.y1 - cy);
            const localP2 = new fabric.Point(active.x2 - cx, active.y2 - cy);
            const matrix = active.calcTransformMatrix();
            const absP1 = fabric.util.transformPoint(localP1, matrix);
            const absP2 = fabric.util.transformPoint(localP2, matrix);

            payload.x1 = Math.round(absP1.x);
            payload.y1 = Math.round(absP1.y);
            payload.x2 = Math.round(absP2.x);
            payload.y2 = Math.round(absP2.y);
        }

        callbacksRef.current.onSelectionChange(active.type, payload, isRightClick);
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

    // Resolve a connection ID to its Fabric object (or parent group if it's a child)
    const findObjForConnection = (id: string) => {
        for (const obj of canvas.getObjects()) {
            if ((obj as any).id === id) return obj;
            if ((obj as any).type === 'group' && (obj as any).getObjects) {
                const inner = (obj as any).getObjects().find((o: any) => o.id === id);
                if (inner) return obj;
            }
        }
        return null;
    };

    // Recompute the endpoints of a single connection line using the current
    // getFabricBorderIntersection logic. pTarget for each side is the CENTER
    // of the other shape (not its border intersection), which is the correct
    // direction vector to use for the ray-casting.
    const recomputeConnector = (line: any) => {
        const startObj = findObjForConnection(line.fromId);
        const endObj   = findObjForConnection(line.toId);
        if (!startObj || !endObj) return;
        const c1 = startObj.getCenterPoint();
        const c2 = endObj.getCenterPoint();
        const pStart = getFabricBorderIntersection(startObj, c2);
        const pEnd   = getFabricBorderIntersection(endObj,   c1);
        line.set({ x1: pStart.x, y1: pStart.y, x2: pEnd.x, y2: pEnd.y });
        line.setCoords();
    };

    // Recompute ALL connectors on the canvas (used after load)
    const recomputeAllConnectors = () => {
        canvas.getObjects()
            .filter((o: any) => o.isConnection)
            .forEach((line: any) => recomputeConnector(line));
        canvas.requestRenderAll();
    };

    const updateConnectedLines = (t: any) => {
        if (!t) return;

        const targetIds = [t.id].filter(Boolean);
        if (t.type === 'group' && t.getObjects) {
            t.getObjects().forEach((child: any) => {
                if (child.id) targetIds.push(child.id);
            });
        }

        if (targetIds.length === 0) return;

        canvas.getObjects()
            .filter((o: any) => o.isConnection &&
                (targetIds.includes(o.fromId) || targetIds.includes(o.toId)))
            .forEach((line: any) => recomputeConnector(line));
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
        updateConnectedLines(obj);
        handleSelection();
    });

    canvas.on('object:rotating', (e: any) => {
        updateConnectedLines(e.target);
        handleSelection();
    });

    canvas.on('object:modified', (options: any) => {
        if (!isInternalUpdate.current) {
            const obj = options.target;
            if (obj && obj.data?.type === 'arrow') {
                const scaleX = obj.scaleX || 1;
                
                const line = obj.getObjects().find((o: any) => o.type === 'line' || o.name === 'line');
                if (line) {
                    const currentW = line.width || Math.abs(line.x2 - line.x1) || 10;
                    const newW = Math.max(10, currentW * Math.abs(scaleX));
                    line.set({ width: newW });
                    
                    if ((scaleX < 0) !== obj.flipX) {
                        const temp = obj.data.startMarker;
                        obj.data.startMarker = obj.data.endMarker;
                        obj.data.endMarker = temp;
                    }
                    
                    obj.set({ scaleX: 1, scaleY: 1, flipX: false, flipY: false });
                    
                    updateGroupMarkers(
                        obj,
                        obj.data.startMarker || 'none',
                        obj.data.endMarker || 'arrow',
                        obj.data.strokeColor || '#000000',
                        obj.data.markerSize || 60
                    );
                }
            }
            handleSelection();
            callbacksRef.current.onCanvasModified?.();
        }
    });

    // Réinitialiser le drapeau : un chargement interrompu sur un ancien canvas
    // ne doit pas le laisser bloqué à true.
    isInternalUpdate.current = false;
    if (canvasStateJson) {
        isInternalUpdate.current = true;
        canvas.loadFromJSON(canvasStateJson, () => {
            // Le canvas a pu être détruit (changement de format) avant la fin du chargement
            if (fabricRef.current !== canvas) return;
            // S'assurer que oCoords est calculé sur tous les objets et nettoyer les traits corrompus
            canvas.getObjects().forEach((obj: any) => {
                if (obj.type === 'line' || obj.data?.type === 'line') {
                    if (obj.scaleY > 1000) obj.scaleY = 1; // Repair lines corrupted by the vertical scale bug
                    obj.setControlsVisibility({ mt: false, mb: false });
                    obj.lockScalingY = true;
                }
                obj.setCoords();
            });
            // Recalculate all connector endpoints now that all objects are
            // positioned — this corrects any stale stored coordinates.
            recomputeAllConnectors();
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
