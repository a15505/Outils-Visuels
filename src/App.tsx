import React, { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';

import Toolbar from './components/Toolbar';
import WhiteboardToolbar from './components/WhiteboardToolbar';
import PropertyPanel from './components/PropertyPanel';
import ImagePickerModal from './components/ImagePickerModal';
import FabricBoard from './components/FabricBoard';
import CardNode from './components/CardNode';
import ConnectionLayer from './components/ConnectionLayer';
import FloatingText from './components/FloatingText';
import FabricConnectionHandles from './components/FabricConnectionHandles';
import TermsModal from './components/TermsModal';
import { Position, AppState, ShapeType, PaperType } from './types';
import { saveProject, loadProject } from './services/storageService';
import { exportToPdf, exportToPng } from './services/exportService';
import { snapToGrid } from './utils/geometry';
import { addShapeToCanvas, addImageToCanvas, toggleImageCircularClip, updateGroupMarkers } from './utils/fabricShapes';
import { useAppState } from './hooks/useAppState';

const App: React.FC = () => {
  const fabricCanvasRef = useRef<any | null>(null);
  const appState = useAppState(fabricCanvasRef);

  // Transient State
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [brushColor, setBrushColor] = useState('#000000');
  const [strokeWidth, setStrokeWidth] = useState(3);

  const [selectedFabricData, setSelectedFabricData] = useState<Record<string, unknown> | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<'card' | 'shape' | 'logo'>('card');
  const [activeCardForImage, setActiveCardForImage] = useState<string | null>(null);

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

  // Effect: Load Fabric when Active Sheet changes
  useEffect(() => {
    if (!fabricCanvasRef.current) return;

    fabricCanvasRef.current.clear();
    fabricCanvasRef.current.setBackgroundColor('transparent', () => fabricCanvasRef.current.renderAll());

    const sheetToLoad = appState.sheets.find(s => s.id === appState.activeSheetId);
    if (sheetToLoad && sheetToLoad.canvasState) {
      fabricCanvasRef.current.loadFromJSON(sheetToLoad.canvasState, () => {
        fabricCanvasRef.current.renderAll();
        appState.updateFabricFonts(appState.globalFont);
      });
    }
  }, [appState.activeSheetId]);

  // Handlers
  const handleSave = () => {
    const state = appState.getCurrentStateSnapshot();
    saveProject(state, appState.projectTitle);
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
        isSnappingEnabled: loadedData.isSnappingEnabled ?? true,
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
      addShapeToCanvas(fabricCanvasRef.current, type, color);
    }
  };

  const handleDuplicateSelection = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      appState.saveToHistory();
      active.clone((cloned: any) => {
        canvas.discardActiveObject();
        cloned.set({ left: cloned.left + 20, top: cloned.top + 20, evented: true });
        if (cloned.type === 'activeSelection') {
          cloned.canvas = canvas;
          cloned.forEachObject((obj: any) => canvas.add(obj));
          cloned.setCoords();
        } else {
          canvas.add(cloned);
        }
        canvas.setActiveObject(cloned);
        canvas.requestRenderAll();
      });
    }
  };

  const handleConnectStart = (id: string, e: React.MouseEvent) => {
    const container = document.getElementById('canvas-container');
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    setConnectStartId(id);
    setTempConnection({ start: pos, end: pos });
  };

  const handleConnectMove = (e: React.MouseEvent) => {
    if (!connectStartId || !tempConnection) return;
    const container = document.getElementById('canvas-container');
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setTempConnection({ ...tempConnection, end: { x: e.clientX - rect.left, y: e.clientY - rect.top } });
  };

  const handleConnectEnd = (targetId: string, isFabricTarget: boolean = false) => {
    if (connectStartId && targetId && targetId !== connectStartId && targetId !== 'CANVAS_RELEASE') {
      appState.saveToHistory();

      // If connecting a fabric shape to another fabric shape
      if (isFabricTarget) {
        const canvas = fabricCanvasRef.current;
        if (canvas) {
          const startObj = canvas.getObjects().find((o: any) => o.id === connectStartId);
          const endObj = canvas.getObjects().find((o: any) => o.id === targetId);

          if (startObj && endObj) {
            // Connect centers
            const c1 = startObj.getCenterPoint();
            const c2 = endObj.getCenterPoint();

            // @ts-ignore
            const line = new (window as any).fabric.Line([c1.x, c1.y, c2.x, c2.y], {
              stroke: '#212529',
              strokeWidth: 3,
              selectable: false,
              evented: false,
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
  };

  const handleCanvasMouseUp = (e: React.MouseEvent) => {
    if (isWhiteboardActive && connectStartId) {
      const canvas = fabricCanvasRef.current;
      if (canvas) {
        const targetObj = canvas.findTarget(e.nativeEvent, false);
        if (targetObj && targetObj.id && targetObj.id !== connectStartId && !targetObj.isConnection) {
          handleConnectEnd(targetObj.id, true);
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
    if (props.left !== undefined) active.set('left', props.left);
    if (props.top !== undefined) active.set('top', props.top);
    if (props.width !== undefined) active.scaleToWidth(props.width);
    if (props.height !== undefined) active.scaleToHeight(props.height);
    if (props.angle !== undefined) active.set('angle', props.angle);
    if (props.rx !== undefined) { active.set('rx', props.rx); active.set('ry', props.rx); }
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
    if (props.isCircular !== undefined && active.type === 'image') {
      toggleImageCircularClip(active, props.isCircular as boolean);
    }
    if (props.shadowEnabled !== undefined) {
      // @ts-ignore
      active.set('shadow', props.shadowEnabled ? new (window as any).fabric.Shadow(selectedFabricData.shadow) : null);
    }
    if (active.shadow) {
      if (props.shadowBlur !== undefined) active.shadow.blur = props.shadowBlur;
      if (props.shadowOffsetX !== undefined) active.shadow.offsetX = props.shadowOffsetX;
      if (props.shadowOffsetY !== undefined) active.shadow.offsetY = props.shadowOffsetY;
    }
    active.setCoords();
    canvas.requestRenderAll();
    setSelectedFabricData({ ...selectedFabricData, ...props });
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

  return (
    <div className={`d-flex flex-column h-100 ${isVisualizeMode ? 'overflow-hidden' : ''}`} onMouseMove={handleConnectMove} onMouseUp={handleCanvasMouseUp}>
      <Toolbar
        projectTitle={appState.projectTitle} onTitleChange={appState.setProjectTitle}
        onAddCard={() => { appState.saveToHistory(); appState.updateCurrentCards(prev => [...prev, { id: uuidv4(), title: 'Action', hasTitle: true, size: 'small', aspectRatio: '1:1', borderWidth: 2, position: { x: 100, y: 100 }, connections: [] }]); }}
        onSave={handleSave}
        onOpen={handleLoad}
        onExportPdf={() => exportToPdf('canvas-container', appState.paperSettings, appState.projectTitle)}
        onExportPng={() => exportToPng('canvas-container', appState.projectTitle)}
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
        logoSettings={appState.logoSettings}
        onToggleLogoVisibility={() => { appState.saveToHistory(); appState.setLogoSettings({ ...appState.logoSettings, visible: !appState.logoSettings.visible }) }}
        onPickLogo={() => { setPickerMode('logo'); setModalOpen(true); }}
      />

      <div className="d-flex flex-grow-1 overflow-hidden position-relative">
        <div className={`flex-grow-1 p-4 d-flex justify-content-center ${isVisualizeMode ? 'align-items-center overflow-hidden' : 'align-items-start overflow-auto'}`}>
          <div
            id="canvas-container"
            className="canvas-container-bg position-relative shadow"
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
              zIndex: (isWhiteboardActive || isVisualizeMode) ? 500 : 10,
              pointerEvents: (isWhiteboardActive || isVisualizeMode) ? 'auto' : 'none',
              opacity: isCardsActive ? 0.7 : 1
            }}>
              <FabricBoard
                paperSettings={appState.paperSettings} viewMode={appState.viewMode}
                onCanvasReady={(c) => fabricCanvasRef.current = c}
                isDrawingMode={isDrawingMode && isWhiteboardActive} brushColor={brushColor} brushWidth={strokeWidth}
                isSnapping={appState.isSnapping}
                onSelectionChange={(type, data) => setSelectedFabricData(data)}
                onCanvasModified={appState.saveFabricToCurrentSheet}
              />
              <FabricConnectionHandles
                selectedObject={selectedFabricData}
                isEditable={isWhiteboardActive}
                onConnectStart={handleConnectStart}
                onConnectEnd={(id) => handleConnectEnd(id, true)}
                isDrawingMode={isDrawingMode}
              />
            </div>

            {/* Layer Cartes (DOM) */}
            <div style={{
              position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
              zIndex: isCardsActive ? 500 : 20,
              pointerEvents: isCardsActive ? 'auto' : 'none',
              opacity: isWhiteboardActive ? 0.4 : 1
            }}>
              <ConnectionLayer
                cards={appState.cards}
                width={appState.paperSettings.width}
                height={appState.paperSettings.height}
                isEditable={isCardsActive}
                onRemoveConnection={(sid, tid) => { appState.saveToHistory(); appState.updateCurrentCards(prev => prev.map(c => c.id === sid ? { ...c, connections: c.connections.filter(id => id !== tid) } : c)); }}
                tempConnection={tempConnection}
              />
              {appState.cards.map(c => (
                <CardNode
                  key={c.id}
                  card={c}
                  isEditable={isCardsActive}
                  onMove={(id, x, y) => appState.updateCurrentCards(prev => prev.map(card => card.id === id ? { ...card, position: { x: snapToGrid(x), y: snapToGrid(y) } } : card))}
                  onUpdate={(id, data) => { appState.saveToHistory(); appState.updateCurrentCards(prev => prev.map(card => card.id === id ? { ...card, ...data } : card)); }}
                  onDuplicate={(id) => { appState.saveToHistory(); const original = appState.cards.find(x => x.id === id); if (original) appState.updateCurrentCards(prev => [...prev, { ...JSON.parse(JSON.stringify(original)), id: uuidv4(), position: { x: original.position.x + 20, y: original.position.y + 20 }, connections: [] }]); }}
                  onDelete={(id) => { appState.saveToHistory(); appState.updateCurrentCards(prev => prev.filter(card => card.id !== id).map(card => ({ ...card, connections: card.connections.filter(tid => tid !== id) }))); }}
                  onImageClick={(id) => { setActiveCardForImage(id); setPickerMode('card'); setModalOpen(true); }}
                  onConnectStart={handleConnectStart}
                  onConnectEnd={handleConnectEnd}
                  onSelect={() => { setActiveCardId(c.id); setActiveLabelId(null); setSelectedFabricData(null); }}
                  isSelected={activeCardId === c.id}
                  isTargeted={connectStartId !== null && connectStartId !== c.id}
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

            {/* Logo Overlay */}
            {appState.logoSettings.visible && appState.logoSettings.url && (
              <div className="position-absolute bottom-0 end-0 m-3" style={{ zIndex: 600, pointerEvents: 'auto' }}>
                <a href={appState.logoSettings.linkUrl || '#'} target="_blank" rel="noreferrer">
                  <img src={appState.logoSettings.url} style={{ height: '35px', opacity: 0.8 }} alt="Logo" />
                </a>
              </div>
            )}

            {/* Bottom Left: CC Logo & Terms */}
            <div className="position-absolute bottom-0 start-0 m-3 d-flex align-items-end gap-2" style={{ zIndex: 600, pointerEvents: 'auto' }}>
              <img src="./rect-by-nc-sa-300x105.png" alt="Creative Commons BY-NC-SA" style={{ height: '40px', opacity: 0.8 }} />
              <button
                onClick={() => setIsTermsOpen(true)}
                className="btn btn-link btn-sm text-secondary p-0 text-decoration-none shadow-none mb-1"
                style={{ fontSize: '12px' }}
              >
                Conditions d'utilisation
              </button>
            </div>
          </div>
        </div>

        {isWhiteboardActive && selectedFabricData && (
          <PropertyPanel
            selectedObject={selectedFabricData}
            onUpdate={updateFabricObject}
            onClose={() => { fabricCanvasRef.current?.discardActiveObject().renderAll(); setSelectedFabricData(null); }}
          />
        )}
      </div>

      {isWhiteboardActive && (
        <WhiteboardToolbar
          onAddShape={handleAddShape}
          onAddImage={() => { setPickerMode('shape'); setModalOpen(true); }}
          isDrawingMode={isDrawingMode} onToggleDrawingMode={() => setIsDrawingMode(!isDrawingMode)}
          brushColor={brushColor} onBrushColorChange={setBrushColor}
          onOpacityChange={(v) => updateFabricObject({ opacity: v })} opacity={selectedFabricData?.opacity || 1}
          isSnapping={appState.isSnapping} onToggleSnapping={() => appState.setIsSnapping(!appState.isSnapping)}
          onGroup={() => { appState.saveToHistory(); fabricCanvasRef.current?.getActiveObject()?.toGroup(); fabricCanvasRef.current?.requestRenderAll(); }}
          onUngroup={() => { appState.saveToHistory(); fabricCanvasRef.current?.getActiveObject()?.toActiveSelection(); fabricCanvasRef.current?.requestRenderAll(); }}
          canGroup={selectedFabricData?.count > 1 && selectedFabricData?.type !== 'group'}
          canUngroup={selectedFabricData?.type === 'group'}
          onDeleteSelection={() => { appState.saveToHistory(); fabricCanvasRef.current?.remove(...fabricCanvasRef.current.getActiveObjects()); fabricCanvasRef.current?.discardActiveObject().renderAll(); }}
          onDuplicateSelection={handleDuplicateSelection} strokeWidth={strokeWidth} onStrokeWidthChange={setStrokeWidth}
          selectedShapeType={selectedFabricData?.type} arrowTipSize={20} onArrowTipSizeChange={() => { }}
          startMarker="none" onStartMarkerChange={() => { }} endMarker="arrow" onEndMarkerChange={() => { }}
          selectedTokenText="" onTokenTextChange={() => { }} isImageCircular={false} onToggleImageClip={() => { }}
          isShapeFilled={true} onToggleShapeFill={() => { }}
        />
      )}

      <ImagePickerModal
        show={modalOpen}
        onClose={() => setModalOpen(false)}
        onSelectImage={(url) => {
          if (pickerMode === 'card' && activeCardForImage) {
            appState.saveToHistory();
            appState.updateCurrentCards(prev => prev.map(c => c.id === activeCardForImage ? { ...c, imageUrl: url } : c));
          } else if (pickerMode === 'shape') {
            addImageToCanvas(fabricCanvasRef.current, url);
          } else if (pickerMode === 'logo') {
            appState.setLogoSettings((prev: any) => ({ ...prev, url }));
          }
          setModalOpen(false);
        }}
        galleryImages={[]} onUploadImage={() => { }} onDeleteImage={() => { }}
      />

      <TermsModal show={isTermsOpen} onClose={() => setIsTermsOpen(false)} />
    </div>
  );
};

export default App;
