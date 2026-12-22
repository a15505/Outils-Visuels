import React, { useState, useCallback, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { AppState, Sheet, PaperSettings, PaperType, Orientation, ViewMode, EditSubMode, FontFamily, CardData, FloatingLabel, LogoSettings, GalleryImage } from '../types';
import { PAPER_SIZES } from '../constants';
import { relinkGalleryUrls } from '../utils/relinkGalleryUrls';

// Propriétés custom Fabric.js à inclure dans toJSON() et clone()
// Sans cette liste, id/data/etc. sont perdus lors de la sauvegarde, du chargement et du undo/redo
const FABRIC_CUSTOM_PROPS = ['id', 'data', 'fromId', 'toId', 'isConnection', 'x1', 'y1', 'x2', 'y2'];

export const useAppState = (fabricCanvasRef: React.MutableRefObject<any>) => {
  const [projectTitle, setProjectTitle] = useState("Mon Projet");
  
  const [sheets, setSheets] = useState<Sheet[]>([
      { id: uuidv4(), name: 'Feuille 1', cards: [], labels: [], canvasState: null }
  ]);
  const [activeSheetId, setActiveSheetId] = useState<string>(sheets[0].id);

  const [isSnapping, setIsSnapping] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [editSubMode, setEditSubMode] = useState<EditSubMode>('cards');
  const [paperType, setPaperType] = useState<PaperType>(PaperType.LETTER);
  const [orientation, setOrientation] = useState<Orientation>('landscape');
  const [paperSettings, setPaperSettings] = useState<PaperSettings>(PAPER_SIZES[PaperType.LETTER]);
  const [globalFont, setGlobalFont] = useState<FontFamily>('Ubuntu');
  const [logoSettings, setLogoSettings] = useState<LogoSettings>({ url: './logo_ARASAAC.png', visible: true, linkUrl: 'https://arasaac.org/' });
  const [gallery, setGallery] = useState<GalleryImage[]>([]);

  const activeSheetIndex = sheets.findIndex(s => s.id === activeSheetId);
  const activeSheet = activeSheetIndex >= 0 ? sheets[activeSheetIndex] : sheets[0];
  const cards = activeSheet.cards;
  const labels = activeSheet.labels;

  const [undoStack, setUndoStack] = useState<AppState[]>([]);
  const [redoStack, setRedoStack] = useState<AppState[]>([]);
  const isHistoryAction = useRef(false);

  useEffect(() => {
    const base = PAPER_SIZES[paperType];
    setPaperSettings(orientation === 'landscape' ? { ...base, width: base.height, height: base.width } : base);
  }, [paperType, orientation]);

  const saveFabricToCurrentSheet = () => {
    if (fabricCanvasRef.current && activeSheetId) {
        const json = fabricCanvasRef.current.toJSON(FABRIC_CUSTOM_PROPS);
        setSheets(prev => prev.map(s => s.id === activeSheetId ? { ...s, canvasState: json } : s));
    }
  };

  const updateFabricFonts = (font: string) => {
    if (!fabricCanvasRef.current) return;
    const canvas = fabricCanvasRef.current;
    canvas.getObjects().forEach((obj: any) => {
        if (obj.type === 'i-text' || obj.type === 'text' || obj.type === 'textbox') {
            obj.set('fontFamily', font);
        }
        if (obj.type === 'group') {
            obj.getObjects().forEach((inner: any) => {
                if (inner.type === 'i-text' || inner.type === 'text' || inner.type === 'textbox') {
                    inner.set('fontFamily', font);
                }
            });
        }
    });
    canvas.requestRenderAll();
  };

  const getCurrentStateSnapshot = useCallback((): AppState => {
    let currentCanvasState = null;
    if (fabricCanvasRef.current) {
        currentCanvasState = fabricCanvasRef.current.toJSON(FABRIC_CUSTOM_PROPS);
    }
    const currentSheetsSnapshot = sheets.map(s => 
        s.id === activeSheetId ? { ...s, canvasState: currentCanvasState } : s
    );

    return {
        title: projectTitle,
        sheets: JSON.parse(JSON.stringify(currentSheetsSnapshot)),
        activeSheetId,
        paper: paperSettings,
        paperType,
        orientation,
        globalFont,
        logo: logoSettings,
        gallery,
        isSnappingEnabled: isSnapping,
        viewMode,
        editSubMode
    };
  }, [projectTitle, sheets, activeSheetId, paperSettings, paperType, orientation, globalFont, logoSettings, gallery, isSnapping, viewMode, editSubMode, fabricCanvasRef]);

  const saveToHistory = useCallback(() => {
    if (isHistoryAction.current) return;
    const snapshot = getCurrentStateSnapshot();
    setUndoStack(prev => [...prev, snapshot].slice(-50));
    setRedoStack([]);
  }, [getCurrentStateSnapshot]);

  const applySnapshot = (snapshot: AppState) => {
    isHistoryAction.current = true;
    setProjectTitle(snapshot.title || "Projet");
    if (snapshot.sheets) setSheets(snapshot.sheets);
    if (snapshot.activeSheetId) setActiveSheetId(snapshot.activeSheetId);
    if (snapshot.paperType) setPaperType(snapshot.paperType);
    if (snapshot.orientation) setOrientation(snapshot.orientation);
    if (snapshot.globalFont) setGlobalFont(snapshot.globalFont);
    if (snapshot.logo) setLogoSettings(snapshot.logo);
    if (snapshot.gallery) setGallery(snapshot.gallery);
    if (snapshot.viewMode) setViewMode(snapshot.viewMode);
    if (snapshot.editSubMode) setEditSubMode(snapshot.editSubMode);

    // Si le format du papier change, FabricBoard va détruire le canvas actuel et en
    // recréer un nouveau, qui chargera lui-même la feuille active (prop canvasStateJson).
    // Charger dans le canvas actuel serait inutile (il va disparaître) et provoquait
    // l'erreur « reading 'clearRect' » + un tableau blanc vide à la première ouverture.
    const targetPaperType = snapshot.paperType || paperType;
    const targetOrientation = snapshot.orientation || orientation;
    const basePaper = PAPER_SIZES[targetPaperType];
    const targetWidth = basePaper ? (targetOrientation === 'landscape' ? basePaper.height : basePaper.width) : paperSettings.width;
    const targetHeight = basePaper ? (targetOrientation === 'landscape' ? basePaper.width : basePaper.height) : paperSettings.height;
    const paperWillChange = targetWidth !== paperSettings.width || targetHeight !== paperSettings.height;

    const targetSheet = snapshot.sheets.find(s => s.id === snapshot.activeSheetId);
    if (paperWillChange) {
        isHistoryAction.current = false;
    } else if (targetSheet && targetSheet.canvasState) {
        const canvas = fabricCanvasRef.current;
        if (!canvas) { isHistoryAction.current = false; return; }
        canvas.loadFromJSON(targetSheet.canvasState, () => {
            isHistoryAction.current = false;
            if (fabricCanvasRef.current !== canvas) return; // canvas remplacé entre-temps
            canvas.getObjects().forEach((obj: any) => obj.setCoords());
            canvas.renderAll();
            updateFabricFonts(snapshot.globalFont || 'Ubuntu');
        });
    } else {
        fabricCanvasRef.current?.clear();
        isHistoryAction.current = false;
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const current = getCurrentStateSnapshot();
    const prev = undoStack[undoStack.length - 1];
    setRedoStack(prevStack => [...prevStack, current]);
    setUndoStack(prevStack => prevStack.slice(0, -1));
    applySnapshot(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const current = getCurrentStateSnapshot();
    const next = redoStack[redoStack.length - 1];
    setUndoStack(prevStack => [...prevStack, current]);
    setRedoStack(prevStack => prevStack.slice(0, -1));
    applySnapshot(next);
  };

  // Vide le canvas Fabric et charge le canvasState de la feuille cible de façon synchrone.
  // Gérer les opérations canvas directement ici (et non via un useEffect React) élimine
  // toute dépendance à une fermeture obsolète et garantit l'isolation stricte des feuilles.
  const clearAndLoadCanvas = (sheet: Sheet | undefined) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    canvas.clear();
    canvas.setBackgroundColor('transparent', () => canvas.renderAll());
    if (sheet?.canvasState) {
      canvas.loadFromJSON(sheet.canvasState, () => {
        canvas.getObjects().forEach((obj: any) => obj.setCoords());
        canvas.renderAll();
        updateFabricFonts(globalFont);
      });
    }
  };

  const handleAddSheet = () => {
    saveFabricToCurrentSheet();
    saveToHistory();
    const newId = uuidv4();
    const newSheet: Sheet = {
        id: newId,
        name: `Feuille ${sheets.length + 1}`,
        cards: [],
        labels: [],
        canvasState: null
    };
    setSheets(prev => [...prev, newSheet]);
    setActiveSheetId(newId);
    clearAndLoadCanvas(newSheet); // Vide immédiatement le canvas pour la nouvelle feuille vide
  };

  const handleSwitchSheet = (targetId: string) => {
    if (targetId === activeSheetId) return;
    saveFabricToCurrentSheet();
    setActiveSheetId(targetId);
    // Charger directement le canvas de la feuille cible — sans attendre le useEffect React
    const targetSheet = sheets.find(s => s.id === targetId);
    clearAndLoadCanvas(targetSheet);
  };

  const handleDeleteSheet = (id: string) => {
    if (sheets.length <= 1) return;
    saveToHistory();
    const idx = sheets.findIndex(s => s.id === id);
    const newSheets = sheets.filter(s => s.id !== id);
    setSheets(newSheets);
    if (activeSheetId === id) {
        const newActive = newSheets[Math.max(0, idx - 1)];
        setActiveSheetId(newActive.id);
        clearAndLoadCanvas(newActive); // Charger directement la nouvelle feuille active
    }
  };

  const handleRenameSheet = (id: string, name: string) => {
    setSheets(prev => prev.map(s => s.id === id ? { ...s, name } : s));
  };

  const handleDuplicateSheet = (id: string) => {
    saveFabricToCurrentSheet();
    saveToHistory();
    const original = sheets.find(s => s.id === id);
    if (!original) return;
    const newId = uuidv4();
    const duplicate: Sheet = {
      ...JSON.parse(JSON.stringify(original)),
      id: newId,
      name: `${original.name} (copie)`
    };

    // Régénérer les id Fabric pour éviter les doublons inter-feuilles.
    // On construit un mapping ancien→nouveau pour mettre à jour aussi les
    // références fromId/toId des connexions internes à la feuille.
    if (duplicate.canvasState && Array.isArray((duplicate.canvasState as any).objects)) {
      const idMap: Record<string, string> = {};
      (duplicate.canvasState as any).objects.forEach((obj: any) => {
        if (obj.id) idMap[obj.id] = uuidv4();
      });
      (duplicate.canvasState as any).objects = (duplicate.canvasState as any).objects.map((obj: any) => ({
        ...obj,
        ...(obj.id     ? { id:     idMap[obj.id]     ?? obj.id     } : {}),
        ...(obj.fromId ? { fromId: idMap[obj.fromId] ?? obj.fromId } : {}),
        ...(obj.toId   ? { toId:   idMap[obj.toId]   ?? obj.toId   } : {}),
      }));
    }
    const idx = sheets.findIndex(s => s.id === id);
    setSheets(prev => {
      const next = [...prev];
      next.splice(idx + 1, 0, duplicate);
      return next;
    });
    setActiveSheetId(newId);
    clearAndLoadCanvas(duplicate); // Charger directement le canvas de la feuille dupliquée
  };

  const handleMoveSheet = (id: string, direction: 'up' | 'down') => {
    saveFabricToCurrentSheet();
    setSheets(prev => {
      const idx = prev.findIndex(s => s.id === id);
      if (idx < 0) return prev;
      if (direction === 'up' && idx === 0) return prev;
      if (direction === 'down' && idx === prev.length - 1) return prev;
      const next = [...prev];
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return next;
    });
  };

  const handleExportSheet = (id: string) => {
    const sheet = sheets.find(s => s.id === id);
    if (!sheet) return;
    // If it's the active sheet, grab current canvas state
    const exportData = id === activeSheetId && fabricCanvasRef.current
      ? { ...sheet, canvasState: fabricCanvasRef.current.toJSON(FABRIC_CUSTOM_PROPS) }
      : sheet;
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sheet.name.replace(/[^a-z0-9]/gi, '_')}.feuille.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSheet = (file: File) => {
    // --- Sécurité : Limite de taille ---
    if (file.size > 50 * 1024 * 1024) {
      alert('Le fichier dépasse la limite de 50 Mo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = relinkGalleryUrls(JSON.parse(e.target?.result as string)) as Sheet;
        if (!data || typeof data !== 'object' || !Array.isArray(data.cards)) {
          alert("Fichier de feuille invalide.");
          return;
        }
        // --- Sécurité : Valider la structure du canvasState ---
        if (data.canvasState !== null && data.canvasState !== undefined) {
          if (typeof data.canvasState !== 'object' || Array.isArray(data.canvasState)) {
            alert("Structure du tableau blanc invalide dans le fichier importé.");
            return;
          }
          const objects = (data.canvasState as any).objects;
          if (objects !== undefined && !Array.isArray(objects)) {
            alert("Structure du tableau blanc invalide dans le fichier importé.");
            return;
          }
          // Vérifier que seuls des types d'objets Fabric connus sont présents
          const ALLOWED_FABRIC_TYPES = ['rect', 'circle', 'triangle', 'i-text', 'image', 'line', 'group', 'path', 'polygon'];
          if (Array.isArray(objects)) {
            const hasInvalidType = objects.some(
              (obj: any) => obj && typeof obj === 'object' && obj.type && !ALLOWED_FABRIC_TYPES.includes(obj.type)
            );
            if (hasInvalidType) {
              alert("Type d'objet non autorisé détecté dans le tableau blanc importé.");
              return;
            }
          }
        }
        saveFabricToCurrentSheet();
        saveToHistory();
        const newId = uuidv4();

        // Régénérer les id Fabric du canvasState importé pour garantir
        // l'isolation du contexte : chaque feuille possède ses propres objets.
        let importedCanvasState = data.canvasState || null;
        if (importedCanvasState && Array.isArray((importedCanvasState as any).objects)) {
          const idMap: Record<string, string> = {};
          (importedCanvasState as any).objects.forEach((obj: any) => {
            if (obj.id) idMap[obj.id] = uuidv4();
          });
          importedCanvasState = {
            ...importedCanvasState,
            objects: (importedCanvasState as any).objects.map((obj: any) => ({
              ...obj,
              ...(obj.id     ? { id:     idMap[obj.id]     ?? obj.id     } : {}),
              ...(obj.fromId ? { fromId: idMap[obj.fromId] ?? obj.fromId } : {}),
              ...(obj.toId   ? { toId:   idMap[obj.toId]   ?? obj.toId   } : {}),
            }))
          };
        }

        const imported: Sheet = {
          cards: data.cards || [],
          labels: data.labels || [],
          canvasState: importedCanvasState,
          id: newId,
          name: data.name || 'Feuille importée'
        };
        setSheets(prev => [...prev, imported]);
        setActiveSheetId(newId);
        clearAndLoadCanvas(imported); // Charger directement le canvas de la feuille importée
      } catch {
        alert("Erreur lors de la lecture du fichier de feuille.");
      }
    };
    reader.readAsText(file);
  };

  const updateCurrentCards = (newCards: CardData[] | ((prev: CardData[]) => CardData[])) => {
    setSheets(prevSheets => prevSheets.map(sheet => {
        if (sheet.id === activeSheetId) {
            const updatedCards = typeof newCards === 'function' ? newCards(sheet.cards) : newCards;
            return { ...sheet, cards: updatedCards };
        }
        return sheet;
    }));
  };

  const updateCurrentLabels = (newLabels: FloatingLabel[] | ((prev: FloatingLabel[]) => FloatingLabel[])) => {
    setSheets(prevSheets => prevSheets.map(sheet => {
        if (sheet.id === activeSheetId) {
            const updatedLabels = typeof newLabels === 'function' ? newLabels(sheet.labels) : newLabels;
            return { ...sheet, labels: updatedLabels };
        }
        return sheet;
    }));
  };

  return {
    projectTitle, setProjectTitle,
    sheets, setSheets,
    activeSheetId, setActiveSheetId,
    activeSheet, cards, labels,
    isSnapping, setIsSnapping,
    viewMode, setViewMode,
    editSubMode, setEditSubMode,
    paperType, setPaperType,
    orientation, setOrientation,
    paperSettings, setPaperSettings,
    globalFont, handleGlobalFontChange: (font: FontFamily) => {
      saveToHistory();
      setGlobalFont(font);
      updateFabricFonts(font);
    },
    logoSettings, setLogoSettings,
    gallery, setGallery,
    undoStack, redoStack,
    getCurrentStateSnapshot, saveToHistory, applySnapshot, handleUndo, handleRedo,
    handleAddSheet, handleSwitchSheet, handleDeleteSheet, handleRenameSheet,
    handleDuplicateSheet, handleMoveSheet, handleExportSheet, handleImportSheet,
    updateCurrentCards, updateCurrentLabels, saveFabricToCurrentSheet, updateFabricFonts
  };
};
