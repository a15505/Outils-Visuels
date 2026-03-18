
import { useState, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { ShapeData, ShapeType, InteractionMode, Position } from '../types';
import { getDistance, getAngle, getBoundingBox } from '../utils/geometry';

interface UseShapeDrawingProps {
  interactionMode: InteractionMode;
  setInteractionMode: (mode: InteractionMode) => void;
  onShapeCreated: (shape: ShapeData) => void;
  currentColor: string;
}

export const useShapeDrawing = ({ 
  interactionMode, 
  setInteractionMode, 
  onShapeCreated,
  currentColor 
}: UseShapeDrawingProps) => {
  
  const [drawingShape, setDrawingShape] = useState<Partial<ShapeData> | null>(null);
  const startPosRef = useRef<Position | null>(null);

  const isDrawingMode = interactionMode.startsWith('draw_');

  const startDrawing = (x: number, y: number) => {
    if (!isDrawingMode) return;

    startPosRef.current = { x, y };

    // Map mode to shape type
    let type: ShapeType = 'rectangle';
    if (interactionMode === 'draw_arrow') type = 'arrow';
    else if (interactionMode === 'draw_circle') type = 'circle';
    else if (interactionMode === 'draw_triangle') type = 'triangle';
    else if (interactionMode === 'draw_token') type = 'token';

    // Initial shape state
    setDrawingShape({
      id: uuidv4(),
      type,
      color: currentColor,
      position: { x, y },
      width: 0,
      height: 0,
      rotation: 0
    });
  };

  const updateDrawing = (x: number, y: number) => {
    if (!drawingShape || !startPosRef.current) return;

    const start = startPosRef.current;
    const current = { x, y };

    if (drawingShape.type === 'arrow') {
      // Arrow Logic: Vector based
      const distance = getDistance(start, current);
      const angle = getAngle(start, current);

      setDrawingShape(prev => ({
        ...prev,
        width: distance,
        height: 20, // Default thickness
        rotation: angle,
        // Arrow stays pinned at start point
        position: start 
      }));

    } else {
      // Box Shape Logic: Top-Left based
      const box = getBoundingBox(start, current);
      
      setDrawingShape(prev => ({
        ...prev,
        position: { x: box.x, y: box.y },
        width: box.width,
        height: box.height
      }));
    }
  };

  const finishDrawing = () => {
    if (drawingShape) {
      // Only commit if significant size (prevent accidental clicks)
      if ((drawingShape.width || 0) > 10) {
        onShapeCreated(drawingShape as ShapeData);
      }
      setDrawingShape(null);
      startPosRef.current = null;
      setInteractionMode('select'); // Reset to select mode
    }
  };

  return {
    drawingShape,
    startDrawing,
    updateDrawing,
    finishDrawing,
    isDrawing: !!drawingShape
  };
};
