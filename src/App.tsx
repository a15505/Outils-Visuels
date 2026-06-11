
import React, { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';

import Toolbar from './components/Toolbar';
import WhiteboardToolbar from './components/WhiteboardToolbar';
import PropertyPanel from './components/PropertyPanel';
import ImagePickerModal from './components/ImagePickerModal';
import FabricBoard from './components/FabricBoard';
import CardNode from './components/CardNode';
import CardPropertyPanel from './components/CardPropertyPanel';
import ConnectionLayer from './components/ConnectionLayer';
import FloatingText from './components/FloatingText';
import FabricConnectionHandles from './components/FabricConnectionHandles';
import TermsModal from './components/TermsModal';
import { Position, AppState, ShapeType, PaperType } from './types';
import { saveProject, loadProject } from './services/storageService';
import { exportToPdf, exportToPng } from './services/exportService';
import { snapToGrid, getFabricBorderIntersection } from './utils/geometry';
import { addShapeToCanvas, addImageToCanvas, toggleImageCircularClip, updateGroupMarkers, applyImageFill } from './utils/fabricShapes';
import { useAppState } from './hooks/useAppState';

// Propriétés custom Fabric.js à inclure dans clone() — doit correspondre à useAppState.ts
const FABRIC_CUSTOM_PROPS = ['id', 'data', 'fromId', 'toId', 'isConnection', 'x1', 'y1', 'x2', 'y2'];


// --- Sécurité (Risque 4) : assainit les URLs dynamiques utilisées comme href ---
const sanitizeLogoUrl = (url: string | undefined): string => {
  const fallback = 'https://www.arasaac.org';
  if (!url || typeof url !== 'string') return fallback;
  try {
    const parsed = new URL(url);
    if (['https:', 'http:'].includes(parsed.protocol)) return parsed.href;
  } catch { /* URL invalide */ }
  return fallback;
};

const App: React.FC = () => {
  const fabricCanvasRef = useRef<any | null>(null);
  const appState = useAppState(fabricCanvasRef);

  // Transient State
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [brushColor, setBrushColor] = useState('#000000');
  const [strokeWidth, setBrushStrokeWidth] = useState(3);

  const [selectedFabricData, setSelectedFabricData] = useState<Record<string, unknown> | null>(null);
  const [hoveredFabricData, setHoveredFabricData] = useState<any>(null);
  const [showPropertyPanel, setShowPropertyPanel] = useState(false);
  const [showCardPropertyPanel, setShowCardPropertyPanel] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<'card' | 'shape' | 'logo' | 'shape-bg'>('card');
  const [activeCardForImage, setActiveCardForImage] = useState<string | null>(null);
  const [activeFabricObjectForImage, setActiveFabricObjectForImage] = useState<string | null>(null);

  const [tempConnection, setTempConnection] = useState<{ start: Position, end: Position } | null>(null);
  const [connectStartId, setConnectStartId] = useState<string | null>(null);
  const [isTermsOpen, setIsTermsOpen] = useState(false);

  // Selection React Side
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);

  // Resize Listener for Scale-to-Fit
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  useEffect(() => {
    const handleResize = () => setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Effect: Auto-exit fullscreen when returning to edit mode
  useEffect(() => {
    if (appState.viewMode === 'edit' && document.fullscreenElement) {
      document.exitFullscreen().catch(err => console.error("Error exiting fullscreen:", err));
    }
  }, [appState.viewMode]);

  // Effect: Load Fabric when Active Sheet changes
  useEffect(() => {
    const fabric = (window as any).fabric;
    if (fabric && fabric.Object) {
      fabric.Object.prototype.strokeUniform = true;
    }

    if (!fabricCanvasRef.current) return;

    fabricCanvasRef.current.clear();
    fabricCanvasRef.current.setBackgroundColor('transparent', () => fabricCanvasRef.current.renderAll());

    // Réinitialiser la sélection React lors d'un changement de feuille
    setSelectedFabricData(null);

    const sheetToLoad = appState.sheets.find(s => s.id === appState.activeSheetId);
    if (sheetToLoad && sheetToLoad.canvasState) {
      fabricCanvasRef.current.loadFromJSON(sheetToLoad.canvasState, () => {
        // S'assurer que oCoords est calculé sur tous les objets avant tout rendu
        fabricCanvasRef.current.getObjects().forEach((obj: any) => obj.setCoords());
        fabricCanvasRef.current.renderAll();
        appState.updateFabricFonts(appState.globalFont);
      });
    }
  }, [appState.activeSheetId]);

  // Effect: Suppression avec la touche "Suppr"
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;

      if (e.key === 'Escape') {
        if (activeEl instanceof HTMLElement) activeEl.blur();
        if (fabricCanvasRef.current) {
          const activeObj = fabricCanvasRef.current.getActiveObject();
          if (activeObj && activeObj.isEditing) {
            activeObj.exitEditing();
          }
          fabricCanvasRef.current.discardActiveObject().renderAll();
        }
        setActiveCardId(null);
        setActiveLabelId(null);
        return;
      }

      const isInput = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || (activeEl as HTMLElement).isContentEditable);

      if (!isInput && (e.key === 'Delete' || e.key === 'Backspace')) {
        const isWhiteboardActive = appState.viewMode === 'edit' && appState.editSubMode === 'whiteboard';
        const isCardsActive = appState.viewMode === 'edit' && appState.editSubMode === 'cards';

        if (isWhiteboardActive) {
          if (fabricCanvasRef.current) {
            const activeObjects = fabricCanvasRef.current.getActiveObjects();
            if (activeObjects && activeObjects.length > 0) {
              appState.saveToHistory();
              fabricCanvasRef.current.remove(...activeObjects);
              fabricCanvasRef.current.discardActiveObject().renderAll();
              appState.saveFabricToCurrentSheet();
            }
          }
        } else if (isCardsActive) {
          if (activeCardId) {
            appState.saveToHistory();
            appState.updateCurrentCards(prev => prev.filter(card => card.id !== activeCardId).map(card => {
              const locked = { ...card.lockedConnections };
              delete locked[activeCardId];
              return { ...card, connections: card.connections.filter(tid => tid !== activeCardId), lockedConnections: locked };
            }));
            setActiveCardId(null);
          } else if (activeLabelId) {
            appState.saveToHistory();
            appState.updateCurrentLabels(prev => prev.filter(lbl => lbl.id !== activeLabelId));
            setActiveLabelId(null);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [appState.viewMode, appState.editSubMode, activeCardId, activeLabelId]);

  // Handlers
  const projectImageUrls = React.useMemo(() => {
    const urls = new Set<string>();
    appState.sheets.forEach(sheet => {
      sheet.cards?.forEach(card => { if (card.imageUrl) urls.add(card.imageUrl); });
      if (sheet.canvasState && typeof sheet.canvasState === 'object') {
        const objects = (sheet.canvasState as any).objects || [];
        objects.forEach((obj: any) => {
          if (obj.type === 'image' && obj.src) urls.add(obj.src);
          // Handle images inside groups
          if (obj.type === 'group' && obj.objects) {
            obj.objects.forEach((inner: any) => { if (inner.type === 'image' && inner.src) urls.add(inner.src); });
          }
        });
      }
    });
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.getObjects().forEach((obj: any) => {
        if (obj.type === 'image') {
          const src = obj.getSrc();
          if (src) urls.add(src);
        }
        if (obj.type === 'group') {
          obj.getObjects().forEach((inner: any) => {
            if (inner.type === 'image') {
              const src = inner.getSrc();
              if (src) urls.add(src);
            }
          });
        }
      });
    }
    return Array.from(urls);
  }, [appState.sheets, modalOpen]);

  const handleSave = async () => {
    const state = appState.getCurrentStateSnapshot();
    await saveProject(state, appState.projectTitle);
  };

  const handleLoad = async (file: File) => {
    try {
      const loadedData = await loadProject(file);

      const sanitizeCards = (cards: any[]) => (cards || []).map(card => ({
        ...card,
        connections: card.connections || [],
        titleFontSize: card.titleFontSize || 14,
        titleColor: card.titleColor || '#000000',
        isTitleBold: card.isTitleBold ?? true,
        titlePadding: card.titlePadding ?? 5
      }));

      let loadedSheets = [];
      if (loadedData.sheets && Array.isArray(loadedData.sheets)) {
        loadedSheets = loadedData.sheets.map((sheet: any) => ({
          ...sheet,
          id: sheet.id || uuidv4(),
          name: sheet.name || 'Feuille 1',
          cards: sanitizeCards(sheet.cards),
          labels: sheet.labels || [],
          canvasState: sheet.canvasState || null
        }));
      } else {
        loadedSheets = [{
          id: uuidv4(),
          name: 'Feuille 1',
          cards: sanitizeCards(loadedData.cards),
          labels: loadedData.labels || [],
          canvasState: loadedData.canvasState || null
        }];
      }

      let parsedPaperType: any = loadedData.paperType;
      if (parsedPaperType === 'LETTER') parsedPaperType = PaperType.LETTER;
      else if (parsedPaperType === 'LEGAL') parsedPaperType = PaperType.LEGAL;
      else if (parsedPaperType === 'TABLOID') parsedPaperType = PaperType.TABLOID;

      const snapshot: AppState = {
        title: loadedData.title || appState.projectTitle,
        sheets: loadedSheets,
        activeSheetId: loadedData.activeSheetId || loadedSheets[0].id,
        paper: loadedData.paper || appState.paperSettings,
        paperType: parsedPaperType || appState.paperType,
        orientation: loadedData.orientation || appState.orientation,
        logo: loadedData.logo || appState.logoSettings,
        gallery: loadedData.gallery || [],
        globalFont: loadedData.globalFont || 'Ubuntu',
        isSnappingEnabled: loadedData.isSnappingEnabled ?? false,
        viewMode: 'edit',
        editSubMode: 'cards'
      };

      appState.applySnapshot(snapshot);
    } catch (e) {
      console.error("Load Failed", e);
      alert("Erreur lors du chargement du fichier.");
    }
  };

  const handleAddShape = (type: ShapeType | "text", color: string) => {
    if (fabricCanvasRef.current) {
      appState.saveToHistory();
      const options = type === 'text' ? { fontFamily: appState.globalFont } : undefined;
      addShapeToCanvas(fabricCanvasRef.current, type, color, options);
    }
  };

  const handleDuplicateSelection = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      appState.saveToHistory();
      // Fabric.js n'inclut pas les propriétés custom dans clone() par défaut.
      // Il faut les lister explicitement pour que id, data, etc. soient copiés.
      active.clone((cloned: any) => {
        canvas.discardActiveObject();
        cloned.set({ left: cloned.left + 20, top: cloned.top + 20, evented: true });
        if (cloned.type === 'activeSelection') {
          cloned.canvas = canvas;
          cloned.forEachObject((obj: any) => {
            // Nouveau id pour chaque sous-objet pour éviter les conflits
            obj.set('id', uuidv4());
            obj.setCoords();
            canvas.add(obj);
          });
          cloned.setCoords();
        } else {
          // Nouveau id pour éviter les conflits avec l'original
          cloned.set('id', uuidv4());
          canvas.add(cloned);
          // setCoords() doit être appelé AVANT setActiveObject pour que
          // oCoords soit disponible lors de l'événement selection:created
          cloned.setCoords();
        }
        canvas.setActiveObject(cloned);
        canvas.requestRenderAll();
        appState.saveFabricToCurrentSheet();
      }, FABRIC_CUSTOM_PROPS);
    }
  };

  const handleMoveLayer = (action: 'front' | 'back' | 'forward' | 'backward') => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      appState.saveToHistory();
      switch (action) {
        case 'front': active.bringToFront(); break;
        case 'back': active.sendToBack(); break;
        case 'forward': active.bringForward(); break;
        case 'backward': active.sendBackwards(); break;
      }
      canvas.requestRenderAll();
      appState.saveFabricToCurrentSheet();
    }
  };

  const handleDuplicateCard = (id: string) => {
    appState.saveToHistory();
    const original = appState.cards.find(x => x.id === id);
    if (original) {
      const newId = uuidv4();
      appState.updateCurrentCards(prev => [...prev, { ...JSON.parse(JSON.stringify(original)), id: newId, position: { x: original.position.x + 20, y: original.position.y + 20 }, connections: [] }]);
      setActiveCardId(newId);
      setShowCardPropertyPanel(false);
    }
  }

  const handleConnectStart = (id: string, e: React.MouseEvent) => {
    const container = document.getElementById('canvas-container');
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    setConnectStartId(id);
    setTempConnection({ start: pos, end: pos });
  };

  const handleToggleLockConnection = (sourceId: string, targetId: string, currentStartSide: string, currentEndSide: string) => {
    appState.saveToHistory();
    appState.updateCurrentCards(prev => prev.map(c => {
      if (c.id === sourceId) {
        const locked = { ...(c.lockedConnections || {}) };
        if (locked[targetId]) {
          delete locked[targetId]; // Unlock
        } else {
          locked[targetId] = { startSide: currentStartSide, endSide: currentEndSide }; // Lock
        }
        return { ...c, lockedConnections: locked };
      }
      return c;
    }));
  };

  const handleConnectMove = (e: React.MouseEvent) => {
    if (!connectStartId || !tempConnection) return;
    const container = document.getElementById('canvas-container');
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    setTempConnection({ ...tempConnection, end: pos });

    let isFabric = false;

    // Target detection for Whiteboard shapes
    if (fabricCanvasRef.current) {
      const canvas = fabricCanvasRef.current;
      // Use native event for findTarget
      const target = canvas.findTarget(e.nativeEvent, false);
      if (target && target.id && target.id !== connectStartId && target.type !== 'connection' && !target.isConnection) {
        // Check if this is truly a shape (not a line/arrow)
        const type = target.data?.type || target.type;
        if (['rect', 'circle', 'triangle', 'image', 'group', 'token'].includes(type)) {
          // If hover changed, update state for handles
          if (!hoveredFabricData || hoveredFabricData.id !== target.id) {
            setHoveredFabricData({
              id: target.id,
              type: target.type,
              oCoords: target.oCoords,
              count: 1
            });
          }
          isFabric = true;
          const center = target.getCenterPoint();
          pos.x = center.x;
          pos.y = center.y;
        } else {
          setHoveredFabricData(null);
        }
      } else {
        setHoveredFabricData(null);
      }
    }

    if (!isFabric) {
       const el = document.elementFromPoint(e.clientX, e.clientY);
       const cardEl = el?.closest('[data-card-id]');
       if (cardEl) {
           const id = cardEl.getAttribute('data-card-id');
           if (id && id !== connectStartId) {
               const crect = cardEl.getBoundingClientRect();
               pos.x = (crect.left + crect.width / 2) - rect.left;
               pos.y = (crect.top + crect.height / 2) - rect.top;
           }
       }
    }

    setTempConnection({ ...tempConnection, end: pos });
  };

  const handleConnectEnd = (targetId: string, isFabricTarget: boolean = false) => {
    if (connectStartId && targetId && targetId !== connectStartId && targetId !== 'CANVAS_RELEASE') {
      appState.saveToHistory();

      // If connecting a fabric shape to another fabric shape
      if (isFabricTarget) {
        const canvas = fabricCanvasRef.current;
        if (canvas) {
          // Helper: find an object by ID at root level or return its parent group
          const findFabricObj = (id: string): any => {
            for (const obj of canvas.getObjects()) {
              if ((obj as any).id === id) return obj;
              if ((obj as any).type === 'group' && (obj as any).getObjects) {
                const inner = (obj as any).getObjects().find((o: any) => o.id === id);
                if (inner) return obj; // connect to the group, not the child
              }
            }
            return null;
          };

          const startObj = findFabricObj(connectStartId!);
          const endObj   = findFabricObj(targetId);

          if (startObj && endObj) {
            // Connect centers
            const c1 = startObj.getCenterPoint();
            const c2 = endObj.getCenterPoint();
            const pStart = getFabricBorderIntersection(startObj, c2);
            const pEnd = getFabricBorderIntersection(endObj, c1);

            // @ts-ignore
            const line = new (window as any).fabric.Line([pStart.x, pStart.y, pEnd.x, pEnd.y], {
              stroke: '#212529',
              strokeWidth: 3,
              selectable: true,
              evented: true,
              hasControls: false,
              lockMovementX: true,
              lockMovementY: true,
              padding: 10,
              selectionLineWidth: 5,
              hoverCursor: 'pointer',
              id: uuidv4(),
              fromId: startObj.id,
              toId: endObj.id,
              isConnection: true
            });
            canvas.add(line);
            line.sendToBack();
            canvas.requestRenderAll();
            appState.saveFabricToCurrentSheet();
          }
        }
      } else {
        // Standard card connection
        appState.updateCurrentCards(prev => prev.map(c => c.id === connectStartId ? { ...c, connections: [...new Set([...c.connections, targetId])] } : c));
      }
    }
    setConnectStartId(null);
    setTempConnection(null);
    setHoveredFabricData(null);
  };

  const handleCanvasMouseUp = (e: React.MouseEvent) => {
    if (connectStartId) {
      if (isWhiteboardActive) {
        const canvas = fabricCanvasRef.current;
        if (canvas) {
          const targetObj = canvas.findTarget(e.nativeEvent, false);
          if (targetObj && targetObj.id && targetObj.id !== connectStartId && !targetObj.isConnection) {
            handleConnectEnd(targetObj.id, true);
            return;
          }
        }
      }
      
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cardEl = el?.closest('[data-card-id]');
      if (cardEl) {
          const id = cardEl.getAttribute('data-card-id');
          if (id && id !== connectStartId) {
              handleConnectEnd(id, false);
              return;
          }
      }
    }
    handleConnectEnd('CANVAS_RELEASE');
  };

  const updateFabricObject = (props: Record<string, unknown>) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || !canvas.getActiveObject()) return;
    const active = canvas.getActiveObject();

    if (active.type === 'line' && (
      props.x1 !== undefined ||
      props.y1 !== undefined ||
      props.x2 !== undefined ||
      props.y2 !== undefined
    )) {
      const cx = (active.x1 + active.x2) / 2;
      const cy = (active.y1 + active.y2) / 2;
      const localP1 = new (window as any).fabric.Point(active.x1 - cx, active.y1 - cy);
      const localP2 = new (window as any).fabric.Point(active.x2 - cx, active.y2 - cy);
      const matrix = active.calcTransformMatrix();
      const absP1 = (window as any).fabric.util.transformPoint(localP1, matrix);
      const absP2 = (window as any).fabric.util.transformPoint(localP2, matrix);

      const newX1 = props.x1 !== undefined ? (props.x1 as number) : Math.round(absP1.x);
      const newY1 = props.y1 !== undefined ? (props.y1 as number) : Math.round(absP1.y);
      const newX2 = props.x2 !== undefined ? (props.x2 as number) : Math.round(absP2.x);
      const newY2 = props.y2 !== undefined ? (props.y2 as number) : Math.round(absP2.y);

      active.set({
        x1: newX1,
        y1: newY1,
        x2: newX2,
        y2: newY2,
        scaleX: 1,
        scaleY: 1,
        angle: 0
      });

      if (active._setPositionDimensions) {
        active._setPositionDimensions({});
      }

      props.x1 = newX1;
      props.y1 = newY1;
      props.x2 = newX2;
      props.y2 = newY2;
      props.left = active.left;
      props.top = active.top;
      props.width = active.width;
      props.height = active.height;
      props.angle = 0;

      delete props.left;
      delete props.top;
      delete props.width;
      delete props.height;
      delete props.angle;
    }

    if (props.left !== undefined) active.set('left', props.left);
    if (props.top !== undefined) active.set('top', props.top);
    if (props.width !== undefined) active.scaleToWidth(props.width);
    if (props.height !== undefined) active.scaleToHeight(props.height);
    if (props.angle !== undefined) active.set('angle', props.angle);
    if (props.rx !== undefined) {
      active.set('rx', props.rx);
      active.set('ry', props.rx);
      if (active.type === 'image' && !(active.data?.isCircular)) {
        toggleImageCircularClip(active, false);
      }
    }
    if (props.opacity !== undefined) active.set('opacity', props.opacity);
    if (props.fill !== undefined) active.set('fill', props.fill);
    if (props.stroke !== undefined) {
      if (active.data?.type === 'arrow') {
        active.data.strokeColor = props.stroke;
        active.set('dirty', true);
        updateGroupMarkers(active, active.data.startMarker, active.data.endMarker, props.stroke as string, active.data.markerSize || 18);
      } else {
        active.set('stroke', props.stroke);
      }
    }
    if (props.strokeWidth !== undefined) {
      if (active.data?.type === 'arrow') {
        const sw = props.strokeWidth as number;
        active.data.strokeWidth = sw;
        active.set('dirty', true);
        const line = active.getObjects().find((o: any) => o.type === 'line' || o.name === 'line');
        if (line) line.set('strokeWidth', sw);
        updateGroupMarkers(active, active.data.startMarker, active.data.endMarker, active.data.strokeColor || '#000000', active.data.markerSize || 18);
      } else {
        active.set('strokeWidth', props.strokeWidth);
      }
    }
    if (props.endMarker !== undefined) {
      if (active.data?.type === 'arrow') {
        active.data.endMarker = props.endMarker;
        active.set('dirty', true);
        updateGroupMarkers(active, active.data.startMarker, active.data.endMarker, active.data.strokeColor || '#000000', active.data.markerSize || 18);
      }
    }
    if (props.markerSize !== undefined) {
      if (active.data?.type === 'arrow') {
        active.data.markerSize = props.markerSize as number;
        active.set('dirty', true);
        updateGroupMarkers(active, active.data.startMarker, active.data.endMarker, active.data.strokeColor || '#000000', props.markerSize as number);
      }
    }
    if (props.fontFamily !== undefined) active.set('fontFamily', props.fontFamily);
    if (props.fontWeight !== undefined) active.set('fontWeight', props.fontWeight);
    if (props.textAlign !== undefined) active.set('textAlign', props.textAlign);
    
    if (props.textPadding !== undefined) active.set('textPadding', props.textPadding);
    if (props.backgroundColor !== undefined) active.set('backgroundColor', props.backgroundColor);
    
    if (props.isCircular !== undefined && active.type === 'image') {
      toggleImageCircularClip(active, props.isCircular as boolean);
    }
    if (props.shadowEnabled !== undefined) {
      if (props.shadowEnabled) {
        const shadowParams = {
          color: selectedFabricData.shadow?.color || 'rgba(0,0,0,0.3)',
          blur: selectedFabricData.shadow?.blur || 10,
          offsetX: selectedFabricData.shadow?.offsetX || 5,
          offsetY: selectedFabricData.shadow?.offsetY || 5
        };
        // @ts-ignore
        active.set('shadow', new (window as any).fabric.Shadow(shadowParams));
      } else {
        active.set('shadow', null);
      }
    }
    
    if (active.shadow) {
      if (props.shadowBlur !== undefined) active.shadow.blur = props.shadowBlur as number;
      if (props.shadowOffsetX !== undefined) active.shadow.offsetX = props.shadowOffsetX as number;
      if (props.shadowOffsetY !== undefined) active.shadow.offsetY = props.shadowOffsetY as number;
    }
    
    active.setCoords();
    canvas.requestRenderAll();

    // Prepare updated state, merging shadow properties into the nested shadow object
    const updatedState = { ...selectedFabricData, ...props };
    if (props.shadowEnabled !== undefined || props.shadowBlur !== undefined || props.shadowOffsetX !== undefined || props.shadowOffsetY !== undefined) {
      updatedState.shadow = {
        ...(selectedFabricData.shadow || { color: 'rgba(0,0,0,0.3)', blur: 10, offsetX: 5, offsetY: 5, enabled: false }),
        ...(props.shadowEnabled !== undefined ? { enabled: props.shadowEnabled } : {}),
        ...(props.shadowBlur !== undefined ? { blur: props.shadowBlur as number } : {}),
        ...(props.shadowOffsetX !== undefined ? { offsetX: props.shadowOffsetX as number } : {}),
        ...(props.shadowOffsetY !== undefined ? { offsetY: props.shadowOffsetY as number } : {})
      };
    }

    // Cleanup BG Image if fill color is set to a string (hex)
    if (typeof props.fill === 'string') {
      if (active.data) delete active.data.bgImageUrl;
      active.off('scaling');
      active.off('modified');
    }
    
    setSelectedFabricData(updatedState);
  };

  const isCardsActive = appState.viewMode === 'edit' && appState.editSubMode === 'cards';
  const isWhiteboardActive = appState.viewMode === 'edit' && appState.editSubMode === 'whiteboard';
  const isVisualizeMode = appState.viewMode === 'visualize';

  // Compute Zoom Scale for Visualize Mode
  let scaleRatio = 1;
  if (isVisualizeMode) {
    const padding = 40; // 20px padding on all sides
    const availableWidth = windowSize.width - padding;
    const availableHeight = windowSize.height - padding - 60; // 60px approx for toolbar if still visible

    const widthRatio = availableWidth / appState.paperSettings.width;
    const heightRatio = availableHeight / appState.paperSettings.height;
    scaleRatio = Math.min(widthRatio, heightRatio);

    // Don't upscale infinitely if on a super huge monitor, mostly we scale down
    if (scaleRatio > 1.5) scaleRatio = 1.5;
  }

  const handleSelectImage = (url: string) => {
    if (pickerMode === 'card' && activeCardForImage) {
      appState.saveToHistory();
      appState.updateCurrentCards(prev => prev.map(c => c.id === activeCardForImage ? { ...c, imageUrl: url } : c));
      setActiveCardForImage(null);
    } else if (pickerMode === 'shape-bg') {
      const canvas = fabricCanvasRef.current;
      if (canvas && canvas.getActiveObject()) {
        appState.saveToHistory();
        applyImageFill(canvas, canvas.getActiveObject(), url);
      }
    } else if (pickerMode === 'shape') {
      if (activeFabricObjectForImage) {
        appState.saveToHistory();
        const canvas = fabricCanvasRef.current;
        if (canvas) {
          // @ts-ignore
          const obj = canvas.getObjects().find((o: any) => o.get ? o.get('id') === activeFabricObjectForImage : o.id === activeFabricObjectForImage);
          if (obj) {
            obj.setSrc(url, () => {
              canvas.renderAll();
              appState.saveFabricToCurrentSheet();
            }, { crossOrigin: 'anonymous' });
          }
        }
        setActiveFabricObjectForImage(null);
      } else {
        appState.saveToHistory();
        addImageToCanvas(fabricCanvasRef.current, url);
      }
    } else if (pickerMode === 'logo') {
      appState.setLogoSettings((prev: any) => ({ ...prev, url }));
    }
    setModalOpen(false);
  };

  return (
    <div className={`d-flex flex-column h-100 ${isVisualizeMode ? 'overflow-hidden' : ''}`} onMouseMove={handleConnectMove} onMouseUp={handleCanvasMouseUp}>
      <Toolbar
        projectTitle={appState.projectTitle} onTitleChange={appState.setProjectTitle}
        onAddCard={() => {
          appState.saveToHistory();
          const newId = uuidv4();
          appState.updateCurrentCards(prev => [...prev, { id: newId, title: 'Action', hasTitle: true, size: 'small', aspectRatio: '1:1', borderWidth: 2, position: { x: 100, y: 100 }, connections: [] }]);
          setActiveCardId(newId);
        }}
        onSave={handleSave}
        onOpen={handleLoad}
        onExportPdf={() => {
          const sheetName = appState.sheets.find(s => s.id === appState.activeSheetId)?.name || '';
          const fileName = sheetName ? `${appState.projectTitle} - ${sheetName}` : appState.projectTitle;
          exportToPdf('canvas-container', appState.paperSettings, fileName);
        }}
        onExportPng={() => {
          const sheetName = appState.sheets.find(s => s.id === appState.activeSheetId)?.name || '';
          const fileName = sheetName ? `${appState.projectTitle} - ${sheetName}` : appState.projectTitle;
          exportToPng('canvas-container', fileName);
        }}
        paperType={appState.paperType} onPaperChange={(t) => { appState.saveToHistory(); appState.setPaperType(t); }}
        orientation={appState.orientation} onOrientationChange={(o) => { appState.saveToHistory(); appState.setOrientation(o); }}
        viewMode={appState.viewMode} onViewModeChange={appState.setViewMode}
        editSubMode={appState.editSubMode} onEditSubModeChange={appState.setEditSubMode}
        onUndo={appState.handleUndo} onRedo={appState.handleRedo}
        canUndo={appState.undoStack.length > 0} canRedo={appState.redoStack.length > 0}
        globalFont={appState.globalFont} onFontChange={appState.handleGlobalFontChange}
        sheets={appState.sheets}
        activeSheetId={appState.activeSheetId}
        onSwitchSheet={appState.handleSwitchSheet}
        onAddSheet={appState.handleAddSheet}
        onDeleteSheet={appState.handleDeleteSheet}
        onRenameSheet={appState.handleRenameSheet}
        onDuplicateSheet={appState.handleDuplicateSheet}
        onMoveSheet={appState.handleMoveSheet}
        onExportSheet={appState.handleExportSheet}
        onImportSheet={appState.handleImportSheet}
        logoSettings={appState.logoSettings}
        onToggleLogoVisibility={() => { appState.saveToHistory(); appState.setLogoSettings({ ...appState.logoSettings, visible: !appState.logoSettings.visible }) }}
        onPickLogo={() => { setPickerMode('logo'); setModalOpen(true); }}
        onLogoUpload={(url) => { appState.saveToHistory(); appState.setLogoSettings({ ...appState.logoSettings, url }); }}
        onLogoLinkChange={(linkUrl) => { appState.setLogoSettings({ ...appState.logoSettings, linkUrl }); }}
      />

      <div className="d-flex flex-grow-1 overflow-hidden position-relative">
        <div className={`flex-grow-1 p-4 d-flex justify-content-center ${isVisualizeMode ? 'align-items-center overflow-hidden' : 'align-items-start overflow-auto'}`}>
          <div
            id="canvas-container"
            className={`${isVisualizeMode ? 'bg-white' : 'canvas-container-bg'} position-relative shadow`}
            style={{
              width: appState.paperSettings.width,
              height: appState.paperSettings.height,
              transform: isVisualizeMode ? `scale(${scaleRatio})` : 'none',
              transformOrigin: isVisualizeMode ? 'center center' : 'top center',
              transition: 'transform 0.3s ease-out',
              flexShrink: 0
            }}
          >

            {/* Layer Tableau Blanc (Fabric) */}
            <div style={{
              position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
              zIndex: (isWhiteboardActive || isVisualizeMode) ? 900 : 10,
              pointerEvents: 'auto',
              opacity: isCardsActive ? 0.7 : 1
            }}>
              <FabricBoard
                paperSettings={appState.paperSettings} viewMode={appState.viewMode}
                onCanvasReady={(c) => fabricCanvasRef.current = c}
                isDrawingMode={isDrawingMode && isWhiteboardActive} brushColor={brushColor} brushWidth={strokeWidth}
                isSnapping={appState.isSnapping}
                onSelectionChange={(type, data, isRightClick) => {
                  setSelectedFabricData(data);
                  if (data) {
                    // Hide side property panel for standard connections (they have context trash now)
                    const isPureConnection = data.type === 'line' && data.count === 1;
                    setShowPropertyPanel(Boolean(isRightClick) && !isPureConnection);
                    setHoveredFabricData(null); // Clear hover if selection happens
                  } else {
                    setShowPropertyPanel(false);
                  }
                }}
                onCanvasModified={appState.saveFabricToCurrentSheet}
                onImageDblClick={(id) => {
                  setActiveFabricObjectForImage(id);
                  setPickerMode('shape');
                  setModalOpen(true);
                }}
              />
              <FabricConnectionHandles
                selectedObject={selectedFabricData}
                targetObject={hoveredFabricData}
                isEditable={isWhiteboardActive || connectStartId !== null || selectedFabricData !== null}
                onConnectStart={handleConnectStart}
                onConnectEnd={(id) => handleConnectEnd(id, true)}
                onDelete={() => {
                  appState.saveToHistory();
                  fabricCanvasRef.current?.remove(...fabricCanvasRef.current.getActiveObjects());
                  fabricCanvasRef.current?.discardActiveObject().renderAll();
                }}
                isDrawingMode={isDrawingMode}
                onOpenProperties={() => setShowPropertyPanel(true)}
                onUpdateLine={updateFabricObject}
                onSaveToHistory={appState.saveToHistory}
              />
            </div>

            {/* Layer Cartes (DOM) */}
            <div style={{
              position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
              zIndex: isCardsActive ? 900 : 20,
              pointerEvents: isCardsActive ? 'auto' : 'none',
              opacity: isWhiteboardActive ? 0.4 : 1
            }}
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setActiveCardId(null);
                  setActiveLabelId(null);
                  setSelectedFabricData(null);
                  setShowCardPropertyPanel(false);
                }
              }}>
              <ConnectionLayer
                cards={appState.cards}
                width={appState.paperSettings.width}
                height={appState.paperSettings.height}
                isEditable={isCardsActive}
                onRemoveConnection={(sid, tid) => { appState.saveToHistory(); appState.updateCurrentCards(prev => prev.map(c => c.id === sid ? { ...c, connections: c.connections.filter(id => id !== tid), lockedConnections: (() => { const l = { ...c.lockedConnections }; delete l[tid]; return l; })() } : c)); }}
                onToggleLockConnection={handleToggleLockConnection}
                tempConnection={tempConnection}
              />
              {appState.cards.map((c, index) => (
                <CardNode
                  key={c.id}
                  card={c}
                  zIndexBase={index + 1}
                  isEditable={isCardsActive}
                  onMove={(id, x, y) => appState.updateCurrentCards(prev => prev.map(card => card.id === id ? { ...card, position: { x: snapToGrid(x), y: snapToGrid(y) } } : card))}
                  onUpdate={(id, data) => { appState.saveToHistory(); appState.updateCurrentCards(prev => prev.map(card => card.id === id ? { ...card, ...data } : card)); }}
                  onDuplicate={handleDuplicateCard}
                  onDelete={(id) => { appState.saveToHistory(); appState.updateCurrentCards(prev => prev.filter(card => card.id !== id).map(card => ({ ...card, connections: card.connections.filter(tid => tid !== id) }))); }}
                  onImageClick={(id) => { setActiveCardForImage(id); setPickerMode('card'); setModalOpen(true); }}
                  onConnectStart={handleConnectStart}
                  onConnectEnd={handleConnectEnd}
                  onSelect={() => { setActiveCardId(c.id); setActiveLabelId(null); setSelectedFabricData(null); }}
                  onOpenProperties={() => setShowCardPropertyPanel(!showCardPropertyPanel)}
                  isSelected={activeCardId === c.id}
                  isTargeted={connectStartId !== null && connectStartId !== c.id}
                  globalFont={appState.globalFont}
                />
              ))}
              {appState.labels.map(l => (
                <div key={l.id} onMouseDown={() => { setActiveLabelId(l.id); setActiveCardId(null); setSelectedFabricData(null); }}>
                  <FloatingText
                    label={l}
                    onMove={(id, x, y) => appState.updateCurrentLabels(prev => prev.map(lbl => lbl.id === id ? { ...lbl, position: { x: snapToGrid(x), y: snapToGrid(y) } } : lbl))}
                    onUpdate={(id, data) => { appState.saveToHistory(); appState.updateCurrentLabels(prev => prev.map(lbl => lbl.id === id ? { ...lbl, ...data } : lbl)); }}
                    onDelete={(id) => { appState.saveToHistory(); appState.updateCurrentLabels(prev => prev.filter(lbl => lbl.id !== id)); }}
                    isEditable={isCardsActive}
                  />
                </div>
              ))}
            </div>


            {/* Bottom Left: CC Logo & Terms */}
            <div className="position-absolute bottom-0 start-0 m-3 d-flex align-items-end gap-2" style={{ zIndex: 1000, pointerEvents: 'auto' }}>
              <img src="./rect-by-nc-sa-300x105.png" alt="Creative Commons BY-NC-SA" style={{ height: '30px', opacity: 0.8 }} />
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsTermsOpen(true); }}
                className="btn btn-link btn-sm text-secondary p-0 text-decoration-none shadow-none mb-1"
                style={{ fontSize: '11px', lineHeight: '1' }}
              >
                Conditions d'utilisation
              </button>
            </div>

            {/* ARASAAC Logo - Inside Canvas (Bottom Right) */}
            {appState.logoSettings.visible && (
              <div className="position-absolute bottom-0 end-0 m-3" style={{ zIndex: 1000, pointerEvents: 'auto' }}>
                <a href={sanitizeLogoUrl(appState.logoSettings.linkUrl)} target="_blank" rel="noopener noreferrer">
                  <img src={appState.logoSettings.url || "./logo_ARASAAC.png"} style={{ height: '35px', opacity: 0.8 }} alt="ARASAAC Logo" />
                </a>
              </div>
            )}
          </div>
        </div>

        {isWhiteboardActive && selectedFabricData && showPropertyPanel && (
          <PropertyPanel
            selectedObject={selectedFabricData}
            onUpdate={updateFabricObject}
            onPickImage={() => {
              setPickerMode('shape-bg');
              setModalOpen(true);
            }}
            onDuplicate={handleDuplicateSelection}
            onDelete={() => {
              appState.saveToHistory();
              fabricCanvasRef.current?.remove(...fabricCanvasRef.current.getActiveObjects());
              fabricCanvasRef.current?.discardActiveObject().renderAll();
            }}
            onMoveLayer={handleMoveLayer}
            onClose={() => { fabricCanvasRef.current?.discardActiveObject().renderAll(); setSelectedFabricData(null); setShowPropertyPanel(false); }}
          />
        )}

        {isCardsActive && activeCardId && showCardPropertyPanel && (
          <CardPropertyPanel
            card={appState.cards.find(c => c.id === activeCardId)!}
            onUpdate={(id, data) => appState.updateCurrentCards(prev => prev.map(c => c.id === id ? { ...c, ...data } : c))}
            onClose={() => setShowCardPropertyPanel(false)}
            onDuplicate={handleDuplicateCard}
            onDelete={(id) => { appState.saveToHistory(); appState.updateCurrentCards(prev => prev.filter(card => card.id !== id).map(card => ({ ...card, connections: card.connections.filter(tid => tid !== id) }))); setShowCardPropertyPanel(false); setActiveCardId(null); }}
          />
        )}
      </div>

      {isWhiteboardActive && (
        <WhiteboardToolbar
          onAddShape={handleAddShape}
          isDrawingMode={isDrawingMode} onToggleDrawingMode={() => setIsDrawingMode(!isDrawingMode)}
          brushColor={brushColor} onBrushColorChange={setBrushColor}
          onOpacityChange={(v) => updateFabricObject({ opacity: v })} opacity={selectedFabricData?.opacity || 1}
          isSnapping={appState.isSnapping} onToggleSnapping={() => appState.setIsSnapping(!appState.isSnapping)}
          onGroup={() => {
            appState.saveToHistory();
            const canvas = fabricCanvasRef.current;
            const activeObj = canvas?.getActiveObject();
            if (activeObj && activeObj.type === 'activeSelection') {
                const newGroup = activeObj.toGroup();
                if (newGroup && !newGroup.id) {
                    newGroup.set('id', uuidv4());
                    canvas?.fire('selection:updated', { target: newGroup });
                }
            }
            canvas?.requestRenderAll(); 
          }}
          onUngroup={() => { appState.saveToHistory(); fabricCanvasRef.current?.getActiveObject()?.toActiveSelection(); fabricCanvasRef.current?.requestRenderAll(); }}
          canGroup={selectedFabricData?.count > 1 && selectedFabricData?.type !== 'group'}
          canUngroup={selectedFabricData?.type === 'group'}
          onDeleteSelection={() => { appState.saveToHistory(); fabricCanvasRef.current?.remove(...fabricCanvasRef.current.getActiveObjects()); fabricCanvasRef.current?.discardActiveObject().renderAll(); }}
          onDuplicateSelection={handleDuplicateSelection} strokeWidth={strokeWidth} onStrokeWidthChange={setBrushStrokeWidth}
          selectedShapeType={selectedFabricData?.type} arrowTipSize={20} onArrowTipSizeChange={() => { }}
          startMarker="none" onStartMarkerChange={() => { }} endMarker="arrow" onEndMarkerChange={() => { }}
          selectedTokenText="" onTokenTextChange={() => { }} isImageCircular={false} onToggleImageClip={() => { }}
          isShapeFilled={true} onToggleShapeFill={() => { }}
        />
      )}

      <ImagePickerModal
        show={modalOpen}
        onClose={() => setModalOpen(false)}
        onSelectImage={handleSelectImage}
        galleryImages={appState.gallery}
        projectImageUrls={projectImageUrls}
        onUploadImage={async (fileStr, name, tags) => {
          try {
            const { saveUserImage: persistImage } = await import('./services/imageService');
            const saved = await persistImage(fileStr, name, tags);
            const newImg = {
              ...saved,
              category: 'Images locales',
            };
            appState.setGallery((prev: any) => [...prev, newImg]);
            handleSelectImage(saved.url);
          } catch (err: any) {
            alert(err.message || "Erreur lors de l'importation de l'image.");
          }
        }}
        onDeleteImage={(id) => appState.setGallery((prev: any) => prev.filter((img: any) => img.id !== id))}
        onAddGalleryImage={(img) => appState.setGallery((prev: any) => [...prev, img])}
      />

      <TermsModal show={isTermsOpen} onClose={() => setIsTermsOpen(false)} />
    </div>
  );
};

export default App;
