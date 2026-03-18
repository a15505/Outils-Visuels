
import React, { useRef } from 'react';
import ConnectionLayer from './ConnectionLayer';
import CardNode from './CardNode';
import FloatingText from './FloatingText';
import ShapeNode from './ShapeNode';
import { CardData, FloatingLabel, ShapeData, PaperSettings, InteractionMode, ViewMode } from '../types';
import { useShapeDrawing } from '../hooks/useShapeDrawing';

interface CanvasBoardProps {
  cards: CardData[];
  labels: FloatingLabel[];
  shapes: ShapeData[];
  paperSettings: PaperSettings;
  viewMode: ViewMode;
  interactionMode: InteractionMode;
  setInteractionMode: (mode: InteractionMode) => void;
  // Actions
  onUpdateCard: (id: string, data: Partial<CardData>) => void;
  onMoveCard: (id: string, x: number, y: number) => void;
  onDeleteCard: (id: string) => void;
  onDuplicateCard: (id: string) => void;
  onImageClick: (id: string) => void;
  
  onUpdateLabel: (id: string, data: Partial<FloatingLabel>) => void;
  onMoveLabel: (id: string, x: number, y: number) => void;
  onDeleteLabel: (id: string) => void;

  onUpdateShape: (id: string, data: Partial<ShapeData>) => void;
  onMoveShape: (id: string, x: number, y: number) => void;
  onDeleteShape: (id: string) => void;
  onAddShape: (type: any, color: string, options?: any) => void; // Updated signature

  // Selection
  activeCardId: string | null;
  activeShapeId: string | null;
  setActiveCardId: (id: string | null) => void;
  setActiveShapeId: (id: string | null) => void;
  setActiveLabelId: (id: string | null) => void;

  // Connection
  onConnectStart: (id: string, e: React.MouseEvent) => void;
  onConnectEnd: (id: string) => void;
  tempConnection: { start: {x:number,y:number}, end: {x:number,y:number} } | null;
  
  // Drawing Config
  currentDrawColor: string;
}

const CanvasBoard: React.FC<CanvasBoardProps> = (props) => {
  const canvasRef = useRef<HTMLDivElement>(null);

  // Use the modular Drawing Hook
  const { 
    drawingShape, 
    startDrawing, 
    updateDrawing, 
    finishDrawing, 
    isDrawing 
  } = useShapeDrawing({
    interactionMode: props.interactionMode,
    setInteractionMode: props.setInteractionMode,
    onShapeCreated: (s) => {
        // Pass the full shape data to App level handler which bridges to Fabric
        // @ts-ignore
        props.onAddShape(s.type, s.color, {
            left: s.position.x,
            top: s.position.y,
            width: s.width,
            height: s.height,
            rotation: s.rotation
        });
        // We don't set active ID here because the shape is re-created in Fabric, not kept in React state
        // props.setActiveShapeId(s.id); 
    },
    currentColor: props.currentDrawColor
  });

  // --- Global Mouse Handlers for the Canvas Board ---

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 1. Clear selection on background click
    props.setActiveCardId(null);
    props.setActiveShapeId(null);
    props.setActiveLabelId(null);

    // 2. Delegate to drawing hook
    startDrawing(x, y);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 1. Delegate to drawing hook
    updateDrawing(x, y);
  };

  const handleMouseUp = () => {
    finishDrawing();
    // Also notify parent that global drag ended (for connections)
    props.onConnectEnd('CANVAS_RELEASE'); // Dummy ID to signify release on canvas
  };

  const isEditable = props.viewMode === 'edit';
  // If we are in "Draw Mode", we disable pointer events on existing items to prevent accidental dragging
  const isDrawMode = props.interactionMode !== 'select';

  return (
    <div 
      id="canvas-area"
      ref={canvasRef}
      className="canvas-bg position-relative shadow bg-white"
      style={{ 
        width: props.paperSettings.width, 
        height: props.paperSettings.height,
        cursor: isDrawMode ? 'crosshair' : 'default',
        transition: 'width 0.3s, height 0.3s'
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* 1. Connections Layer (Bottom) */}
      <ConnectionLayer 
        cards={props.cards} 
        width={props.paperSettings.width} 
        height={props.paperSettings.height} 
        tempConnection={props.tempConnection}
      />

      {/* 2. Cards */}
      <div style={{ pointerEvents: isDrawMode ? 'none' : 'auto' }}>
          {props.cards.map(card => (
            <CardNode 
                key={card.id} 
                card={card}
                onMove={props.onMoveCard}
                onUpdate={props.onUpdateCard}
                onDuplicate={props.onDuplicateCard}
                onDelete={props.onDeleteCard}
                onImageClick={props.onImageClick}
                onConnectStart={props.onConnectStart}
                onConnectEnd={props.onConnectEnd}
                onSelect={() => { props.setActiveCardId(card.id); props.setActiveShapeId(null); props.setActiveLabelId(null); }}
                isSelected={props.activeCardId === card.id}
                isEditable={isEditable}
            />
          ))}
      </div>

      {/* 3. Labels */}
      <div style={{ pointerEvents: isDrawMode ? 'none' : 'auto' }}>
          {props.labels.map(label => (
            <FloatingText
              key={label.id}
              label={label}
              onMove={props.onMoveLabel}
              onUpdate={props.onUpdateLabel}
              onDelete={props.onDeleteLabel}
              isEditable={isEditable}
            />
          ))}
      </div>

      {/* 4. Shapes - Only React shapes here, but in this version we delegate shapes to Fabric */}
      <div style={{ pointerEvents: isDrawMode ? 'none' : 'auto' }}>
          {props.shapes.map(shape => (
              <ShapeNode
                key={shape.id}
                shape={shape}
                onMove={props.onMoveShape}
                onUpdate={props.onUpdateShape}
                onDelete={props.onDeleteShape}
                isEditable={isEditable} 
                isMovable={true} 
                isSelected={props.activeShapeId === shape.id}
                onSelect={() => { props.setActiveShapeId(shape.id); props.setActiveCardId(null); props.setActiveLabelId(null); }}
              />
          ))}
      </div>

      {/* 5. Temp Drawing Shape (Ghost) */}
      {isDrawing && drawingShape && drawingShape.position && (
        <div 
        style={{
            position: 'absolute',
            left: drawingShape.position.x,
            top: drawingShape.position.y,
            width: drawingShape.width,
            height: drawingShape.height,
            border: '2px dashed #0d6efd',
            backgroundColor: 'rgba(13, 110, 253, 0.1)',
            transform: `rotate(${drawingShape.rotation || 0}deg)`,
            transformOrigin: drawingShape.type === 'arrow' ? '0 50%' : 'center center',
            pointerEvents: 'none',
            zIndex: 1000
        }}
        />
      )}

    </div>
  );
};

export default CanvasBoard;
