
import React, { useRef, useState, useLayoutEffect } from 'react';
import Draggable, { DraggableData, DraggableEvent } from 'react-draggable';
import { FloatingLabel, FontSize, FontFamily } from '../types';
import { GRID_SIZE } from '../constants';

interface FloatingTextProps {
  label: FloatingLabel;
  onMove: (id: string, x: number, y: number) => void;
  onUpdate: (id: string, data: Partial<FloatingLabel>) => void;
  onDelete: (id: string) => void;
  isEditable: boolean;
  blockInteractions?: boolean;
}

const FloatingText: React.FC<FloatingTextProps> = ({ 
    label, 
    onMove, 
    onUpdate, 
    onDelete, 
    isEditable, 
    blockInteractions = false 
}) => {
  const nodeRef = useRef(null);
  // Change inputRef to textarea
  const inputRef = useRef<HTMLTextAreaElement>(null);
  
  const handleStop = (e: DraggableEvent, data: DraggableData) => {
    onMove(label.id, data.x, data.y);
  };

  const getFontSize = () => {
      switch(label.fontSize) {
          case 'xs': return '0.75rem';
          case 'small': return '1rem';
          case 'medium': return '1.5rem';
          case 'large': return '2rem';
          case 'xl': return '3rem';
          case 'xxl': return '4.5rem';
          case 'xxxl': return '6rem';
          default: return '1.5rem';
      }
  };

  const getFontFamily = () => {
      switch(label.fontFamily) {
          case 'Viga': return '"Viga", sans-serif';
          case 'Ubuntu': return '"Ubuntu", sans-serif';
          case 'Comic Sans MS': return '"Comic Sans MS", "Comic Sans", cursive';
          case 'Times New Roman': return '"Times New Roman", Times, serif';
          case 'Century Gothic': return '"Century Gothic", "Avant Garde", Arial, sans-serif';
          case 'Arial': default: return 'Arial, Helvetica, sans-serif';
      }
  };

  // Auto-resize logic (Width via helper span, Height via scrollHeight)
  const adjustSize = () => {
      if (inputRef.current) {
          const input = inputRef.current;
          
          // 1. Calculate Width
          const span = document.createElement('span');
          span.style.fontFamily = input.style.fontFamily;
          span.style.fontSize = input.style.fontSize;
          span.style.fontWeight = input.style.fontWeight;
          span.style.whiteSpace = 'pre';
          span.style.visibility = 'hidden';
          span.style.position = 'absolute';
          span.textContent = input.value || input.placeholder || '';
          
          document.body.appendChild(span);
          const width = span.offsetWidth;
          document.body.removeChild(span);
          
          input.style.width = (width + 25) + 'px'; // +25 buffer for width

          // 2. Calculate Height (Reset height to auto first to get correct scrollHeight)
          input.style.height = 'auto';
          // Removed extra buffer, rely on scrollHeight for cleaner fit
          input.style.height = input.scrollHeight + 'px';
      }
  };

  // Trigger resize on content or style change
  useLayoutEffect(() => {
      adjustSize();
  }, [label.text, label.fontSize, label.fontFamily, label.isBold]);

  return (
    <Draggable
      nodeRef={nodeRef}
      position={label.position}
      grid={[GRID_SIZE, GRID_SIZE]}
      onStop={handleStop}
      handle=".drag-handle"
      bounds="parent"
      disabled={!isEditable || blockInteractions}
    >
      <div 
        ref={nodeRef}
        className="position-absolute d-flex flex-column align-items-start"
        style={{ 
            zIndex: 100, 
            pointerEvents: blockInteractions ? 'none' : 'auto',
            // CARD-LIKE STYLES for export stability
            padding: '4px',
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            borderRadius: '4px',
            boxSizing: 'border-box'
        }}
        onContextMenu={(e) => {
            if(isEditable && !blockInteractions) {
                // Prevent browser menu
                e.preventDefault(); 
                e.stopPropagation();
                // Trigger hidden bootstrap dropdown via attribute or JS if needed. 
                const toggle = nodeRef.current?.querySelector('.dropdown-toggle') as HTMLElement;
                if(toggle) toggle.click();
            }
        }}
      >
        {/* Hidden Context Menu Trigger & Structure */}
        {isEditable && !blockInteractions && (
            <div className="position-absolute top-0 start-0">
                <button 
                    className="btn btn-sm p-0 visually-hidden dropdown-toggle" 
                    data-bs-toggle="dropdown" 
                    aria-expanded="false"
                ></button>
                <ul className="dropdown-menu shadow">
                    <li><h6 className="dropdown-header">Police</h6></li>
                    <li><button className="dropdown-item" style={{fontFamily: '"Ubuntu", sans-serif'}} onClick={() => onUpdate(label.id, { fontFamily: 'Ubuntu' })}>Ubuntu</button></li>
                    <li><button className="dropdown-item" style={{fontFamily: '"Viga", sans-serif'}} onClick={() => onUpdate(label.id, { fontFamily: 'Viga' })}>Viga</button></li>
                    <li><button className="dropdown-item" style={{fontFamily: 'Arial, sans-serif'}} onClick={() => onUpdate(label.id, { fontFamily: 'Arial' })}>Arial</button></li>
                    <li><button className="dropdown-item" style={{fontFamily: '"Times New Roman", serif'}} onClick={() => onUpdate(label.id, { fontFamily: 'Times New Roman' })}>Times New Roman</button></li>
                    <li><button className="dropdown-item" style={{fontFamily: '"Comic Sans MS", cursive'}} onClick={() => onUpdate(label.id, { fontFamily: 'Comic Sans MS' })}>Comic Sans</button></li>
                    <li><button className="dropdown-item" style={{fontFamily: '"Century Gothic", "Avant Garde", Arial, sans-serif'}} onClick={() => onUpdate(label.id, { fontFamily: 'Century Gothic' })}>Century Gothic</button></li>
                    
                    <li><hr className="dropdown-divider" /></li>
                    <li><h6 className="dropdown-header">Taille</h6></li>
                    <li><button className="dropdown-item" onClick={() => onUpdate(label.id, { fontSize: 'small' })}>Petit</button></li>
                    <li><button className="dropdown-item" onClick={() => onUpdate(label.id, { fontSize: 'medium' })}>Moyen</button></li>
                    <li><button className="dropdown-item" onClick={() => onUpdate(label.id, { fontSize: 'large' })}>Grand</button></li>
                    <li><button className="dropdown-item" onClick={() => onUpdate(label.id, { fontSize: 'xl' })}>XL</button></li>
                    <li><button className="dropdown-item" onClick={() => onUpdate(label.id, { fontSize: 'xxl' })}>Géant</button></li>
                    
                    <li><hr className="dropdown-divider" /></li>
                    <li>
                        <div className="d-flex justify-content-center gap-2 px-3 py-1">
                            <button 
                                className={`btn btn-sm btn-outline-secondary w-100 ${label.isBold ? 'active bg-secondary text-white' : ''}`}
                                onClick={(e) => { e.stopPropagation(); onUpdate(label.id, { isBold: !label.isBold }); }}
                                title="Gras"
                            >
                                <i className="bi bi-type-bold"></i>
                            </button>
                            <input 
                                type="color" 
                                className="form-control form-control-color" 
                                style={{cursor: 'pointer'}}
                                value={label.color || '#000000'}
                                onChange={(e) => onUpdate(label.id, { color: e.target.value })}
                                onClick={(e) => e.stopPropagation()}
                                title="Couleur"
                            />
                        </div>
                    </li>
                    
                    <li><hr className="dropdown-divider" /></li>
                    <li>
                        <button className="dropdown-item text-danger" onClick={() => onDelete(label.id)}>
                            <i className="bi bi-trash me-2"></i>Supprimer
                        </button>
                    </li>
                </ul>
            </div>
        )}

        <div className="d-flex align-items-center">
            {isEditable && !blockInteractions && (
                <span className="drag-handle me-2 text-muted opacity-50" style={{ cursor: 'move' }}>
                    <i className="bi bi-grip-vertical"></i>
                </span>
            )}
            
            <textarea 
                ref={inputRef}
                rows={1}
                className="form-control bg-transparent border-0 shadow-none p-0"
                style={{ 
                    minWidth: '50px', 
                    width: 'auto',
                    color: label.color || '#000000',
                    fontSize: getFontSize(),
                    fontFamily: getFontFamily(),
                    fontWeight: label.isBold ? 'bold' : 'normal',
                    cursor: isEditable && !blockInteractions ? 'text' : 'default',
                    lineHeight: 1.2,
                    resize: 'none',
                    overflow: 'hidden',
                    padding: '0',
                    margin: '0',
                    textAlign: 'center' // Center text inside the box
                }}
                value={label.text}
                onChange={(e) => onUpdate(label.id, { text: e.target.value })}
                onMouseDown={(e) => isEditable && !blockInteractions && e.stopPropagation()}
                readOnly={!isEditable || blockInteractions}
            />
        </div>
      </div>
    </Draggable>
  );
};

export default FloatingText;
