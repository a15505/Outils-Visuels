import React, { useRef, useState } from 'react';
import Draggable, { DraggableData, DraggableEvent } from 'react-draggable';
import { ShapeData } from '../types';
import { GRID_SIZE } from '../constants';

interface ShapeNodeProps {
  shape: ShapeData;
  onMove: (id: string, x: number, y: number) => void;
  onUpdate: (id: string, data: Partial<ShapeData>) => void;
  onDelete: (id: string) => void;
  isEditable: boolean; 
  isMovable: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

const ShapeNode: React.FC<ShapeNodeProps> = ({ 
    shape, 
    onMove, 
    onUpdate, 
    onDelete, 
    isEditable, 
    isMovable,
    isSelected = false,
    onSelect
}) => {
  const nodeRef = useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [isRotating, setIsRotating] = useState(false);

  // Defaults
  const width = shape.width || 100;
  const height = shape.height || 100;
  const rotation = shape.rotation || 0;

  const handleStop = (e: DraggableEvent, data: DraggableData) => {
    if (!isResizing && !isRotating) {
        onMove(shape.id, data.x, data.y);
    }
  };

  // --- Resize Logic ---
  const handleResizeStart = (e: React.MouseEvent, direction: string) => {
    e.stopPropagation();
    e.preventDefault();
    setIsResizing(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = width;
    const startHeight = height;

    const onMouseMove = (moveEvent: MouseEvent) => {
        const deltaX = moveEvent.clientX - startX;
        const deltaY = moveEvent.clientY - startY;

        if (shape.type === 'arrow') {
            // For arrow, resizing 'e' just changes width (length)
            const newWidth = Math.max(20, startWidth + deltaX);
            onUpdate(shape.id, { width: newWidth });
        } else {
             // Standard resizing (simplified, no rotation math correction for now)
            let newWidth = startWidth;
            let newHeight = startHeight;
            
            if (direction.includes('e')) newWidth = Math.max(20, startWidth + deltaX);
            if (direction.includes('s')) newHeight = Math.max(20, startHeight + deltaY);
            
            onUpdate(shape.id, { width: newWidth, height: newHeight });
        }
    };

    const onMouseUp = () => {
        setIsResizing(false);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  // --- Rotation Logic ---
  const handleRotateStart = (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      setIsRotating(true);
      
      if (!nodeRef.current) return;
      
      // Get center of element
      const rect = nodeRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const onMouseMove = (moveEvent: MouseEvent) => {
          // Calculate angle relative to center
          const deltaX = moveEvent.clientX - centerX;
          const deltaY = moveEvent.clientY - centerY;
          const angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);
          // Snap to 45 deg? Optional.
          // Correct angle by +90 deg because the handle is at the top (-90 from positive X)
          // Actually, let's keep it raw
          onUpdate(shape.id, { rotation: angle + 90 }); 
      };

      const onMouseUp = () => {
          setIsRotating(false);
          document.removeEventListener('mousemove', onMouseMove);
          document.removeEventListener('mouseup', onMouseUp);
      };
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
  };

  // --- Rendering Content ---

  const renderContent = () => {
      if (shape.type === 'image') {
          return (
            <img src={shape.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
          );
      }
      if (shape.type === 'arrow') {
          return (
            <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{overflow: 'visible'}}>
                <defs>
                    <marker id={`arrowhead-${shape.id}`} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                        <polygon points="0 0, 10 3.5, 0 7" fill={shape.color} />
                    </marker>
                </defs>
                {/* Arrow line always centered vertically in the bounding box */}
                <line x1="0" y1="50%" x2="100%" y2="50%" stroke={shape.color} strokeWidth="4" markerEnd={`url(#arrowhead-${shape.id})`} vectorEffect="non-scaling-stroke" />
            </svg>
          );
      }
      if (shape.type === 'token') {
           return <i className="bi bi-person-fill text-white" style={{ fontSize: Math.min(width, height) * 0.6 }}></i>;
      }
      return null;
  };

  const getContainerStyle = (): React.CSSProperties => {
      return {
          position: 'absolute',
          width: `${width}px`,
          height: `${height}px`,
          zIndex: isSelected ? 201 : 200,
          cursor: isMovable ? 'move' : 'default',
          // The Draggable handles x/y translate. 
          // We apply Rotation here.
          // Note: react-draggable uses 'transform' style. We need to be careful.
          // Actually react-draggable puts transform on the element. 
          // If we add rotate to it, we might conflict or overwrite.
          // BETTER: Apply rotate to an INNER wrapper.
      };
  };

  const getInnerStyle = (): React.CSSProperties => {
      const base: React.CSSProperties = {
          width: '100%',
          height: '100%',
          transform: `rotate(${rotation}deg)`,
          transformOrigin: shape.type === 'arrow' ? '0 50%' : 'center center', // Arrow rotates around start
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative'
      };

      if (shape.type === 'arrow' || shape.type === 'image') return base;

      const visualStyle: React.CSSProperties = {
        backgroundColor: shape.color,
        boxShadow: '0 4px 6px rgba(0,0,0,0.2)',
        opacity: 0.9,
    };

    if (shape.type === 'circle' || shape.type === 'token') {
        return { ...base, ...visualStyle, borderRadius: '50%', border: shape.type === 'token' ? '3px solid white' : 'none' };
    }
    if (shape.type === 'rectangle') {
        return { ...base, ...visualStyle, borderRadius: '4px' };
    }
    if (shape.type === 'triangle') {
        return { ...base, ...visualStyle, clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' };
    }
    return { ...base, ...visualStyle };
  };

  return (
    <Draggable
      nodeRef={nodeRef}
      position={shape.position}
      // grid={[GRID_SIZE, GRID_SIZE]} // Disable grid for smoother drawing feel? or Keep it? Keep it for alignment.
      onStop={handleStop}
      handle=".drag-area"
      bounds="parent"
      disabled={!isMovable || isResizing || isRotating}
    >
      <div 
        ref={nodeRef} 
        style={getContainerStyle()}
        onMouseDown={(e) => {
            e.stopPropagation();
            if(onSelect) onSelect();
        }}
        onClick={(e) => e.stopPropagation()} 
      >
        <div style={getInnerStyle()} className="drag-area">
            {renderContent()}

            {/* --- CONTROLS (Only visible when selected) --- */}
            {isSelected && isEditable && (
                <>
                    {/* Border indicator */}
                    <div className="position-absolute top-0 start-0 w-100 h-100 border border-primary border-2" style={{pointerEvents: 'none'}}></div>

                    {/* Resize Handle (Bottom Right) - For Shapes */}
                    {shape.type !== 'arrow' && (
                        <div
                            className="position-absolute bg-white border border-primary rounded-circle shadow-sm"
                            style={{
                                width: '12px', height: '12px', 
                                right: '-6px', bottom: '-6px',
                                cursor: 'se-resize', 
                                pointerEvents: 'auto'
                            }}
                            onMouseDown={(e) => handleResizeStart(e, 'se')}
                        ></div>
                    )}

                     {/* Resize Handle (Right) - For Arrows (Length) */}
                     {shape.type === 'arrow' && (
                        <div
                            className="position-absolute bg-white border border-primary rounded-circle shadow-sm"
                            style={{
                                width: '12px', height: '12px', 
                                right: '-6px', top: '50%', transform: 'translateY(-50%)',
                                cursor: 'e-resize', 
                                pointerEvents: 'auto'
                            }}
                            onMouseDown={(e) => handleResizeStart(e, 'e')}
                        ></div>
                    )}

                    {/* Rotation Handle (Top Center) */}
                    <div
                        className="position-absolute bg-white border border-primary rounded-circle shadow-sm d-flex justify-content-center align-items-center"
                        style={{
                            width: '24px', height: '24px', 
                            left: '50%', top: '-30px', transform: 'translateX(-50%)',
                            cursor: 'grab', 
                            pointerEvents: 'auto'
                        }}
                        onMouseDown={handleRotateStart}
                        title="Rotation"
                    >
                        <i className="bi bi-arrow-clockwise" style={{fontSize: '12px'}}></i>
                    </div>
                    {/* Stem connecting rotation handle */}
                    <div className="position-absolute bg-primary" style={{width: '1px', height: '20px', left: '50%', top: '-20px'}}></div>

                     {/* Quick Delete Button (Top Right) */}
                    <button 
                        className="btn btn-sm btn-dark p-0 rounded-circle position-absolute border border-white" 
                        style={{width: '20px', height: '20px', top: '-10px', right: '-10px', zIndex: 300}}
                        onClick={(e) => { e.stopPropagation(); onDelete(shape.id); }}
                    >
                        <i className="bi bi-x"></i>
                    </button>
                </>
            )}
        </div>
      </div>
    </Draggable>
  );
};

export default ShapeNode;