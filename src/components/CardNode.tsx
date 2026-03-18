
import React, { useRef, useState, useLayoutEffect } from 'react';
import Draggable, { DraggableData, DraggableEvent } from 'react-draggable';
import { CardData, AspectRatio } from '../types';
import { CARD_DIMENSIONS, GRID_SIZE } from '../constants';
import { snapToGrid } from '../utils/geometry';

interface CardNodeProps {
  card: CardData;
  onMove: (id: string, x: number, y: number) => void;
  onUpdate: (id: string, data: Partial<CardData>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImageClick: (id: string) => void;
  onConnectStart: (id: string, e: React.MouseEvent) => void;
  onConnectEnd: (id: string) => void;
  onSelect: () => void;
  isSelected: boolean;
  isEditable: boolean;
  blockInteractions?: boolean; 
  isTargeted?: boolean;
}

const CardNode: React.FC<CardNodeProps> = ({ 
  card, 
  onMove, 
  onUpdate,
  onDuplicate,
  onDelete, 
  onImageClick,
  onConnectStart,
  onConnectEnd,
  onSelect,
  isSelected,
  isEditable,
  blockInteractions = false,
  isTargeted = false
}) => {
  const nodeRef = useRef(null);
  const titleInputRef = useRef<HTMLTextAreaElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const baseDims = CARD_DIMENSIONS[card.size];
  const width = card.customWidth || baseDims.width;
  let totalHeight = 0;
  
  if (card.customHeight) {
      totalHeight = card.customHeight;
  } else {
      const getRatioMultiplier = (ratio: AspectRatio) => {
        switch(ratio) {
          case '16:9': return 9/16;
          case '4:3': return 3/4;
          case '1:1': default: return 1;
        }
      };
      const ratioHeight = width * getRatioMultiplier(card.aspectRatio);
      const padding = card.titlePadding ?? 5;
      const titleAreaHeight = card.hasTitle ? (24 + padding * 2) : 0; 
      totalHeight = titleAreaHeight + ratioHeight;
  }

  useLayoutEffect(() => {
      if (titleInputRef.current && card.hasTitle) {
          titleInputRef.current.style.height = 'auto';
          const scrollHeight = titleInputRef.current.scrollHeight;
          titleInputRef.current.style.height = scrollHeight + 'px';
      }
  }, [card.title, card.hasTitle, width, card.titlePadding]);

  const handleStop = (e: DraggableEvent, data: DraggableData) => {
    if (!isResizing) {
        onMove(card.id, data.x, data.y);
    }
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsResizing(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = width;
    const startHeight = totalHeight;

    const onMouseMove = (moveEvent: MouseEvent) => {
        const deltaX = moveEvent.clientX - startX;
        const deltaY = moveEvent.clientY - startY;
        const newW = snapToGrid(Math.max(80, startWidth + deltaX));
        const newH = snapToGrid(Math.max(60, startHeight + deltaY));
        onUpdate(card.id, { customWidth: newW, customHeight: newH });
    };

    const onMouseUp = () => {
        setIsResizing(false);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const renderHandle = (positionClass: string, styleOverride: React.CSSProperties) => (
    <div
        className={`position-absolute ${positionClass}`}
        style={{ 
            width: '24px', 
            height: '24px', 
            cursor: 'crosshair',
            zIndex: 100,
            opacity: (isHovered || isSelected) && isEditable ? 1 : 0, 
            pointerEvents: 'auto',
            transition: 'opacity 0.2s',
            ...styleOverride
        }}
        onMouseDown={(e) => {
            e.stopPropagation(); 
            onConnectStart(card.id, e);
        }}
        onMouseUp={(e) => {
             e.stopPropagation();
             onConnectEnd(card.id);
        }}
    >
        <div className="bg-primary rounded-circle border border-white border-2 shadow-sm" style={{ width: '12px', height: '12px', margin: '6px' }}></div>
    </div>
  );

  return (
    <Draggable
      nodeRef={nodeRef}
      position={card.position}
      grid={[GRID_SIZE, GRID_SIZE]}
      onStop={handleStop}
      handle=".drag-handle"
      bounds="parent"
      disabled={!isEditable || blockInteractions || isResizing} 
    >
      <div 
        ref={nodeRef}
        className={`card rounded-0 ${isSelected && isEditable ? 'border-primary' : 'border-dark'}`}
        style={{ 
          width: width, 
          height: totalHeight,
          position: 'absolute',
          zIndex: isSelected ? 1000 : 1,
          backgroundColor: '#fff',
          borderWidth: isSelected && isEditable ? '4px' : `${card.borderWidth || 2}px`,
          borderStyle: 'solid',
          borderColor: isTargeted ? '#198754' : (isSelected && isEditable ? '#0d6efd' : '#333'),
          boxShadow: isTargeted ? '0 0 10px rgba(25, 135, 84, 0.5)' : (isSelected ? '0 5px 15px rgba(0,0,0,0.2)' : '0 2px 5px rgba(0,0,0,0.1)'),
          pointerEvents: blockInteractions ? 'none' : 'auto',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'visible' 
        }}
        onClick={(e) => { e.stopPropagation(); if(isEditable) onSelect(); }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onContextMenu={(e) => {
            if (isEditable) {
                e.preventDefault();
                onSelect();
                const dropdownBtn = nodeRef.current?.querySelector('[data-bs-toggle="dropdown"]') as HTMLElement;
                if (dropdownBtn) dropdownBtn.click();
            }
        }}
      >
        {renderHandle("top-50 start-100 translate-middle", { right: '-12px' })}
        {renderHandle("top-50 start-0 translate-middle", { left: '-12px' })}
        {renderHandle("top-0 start-50 translate-middle", { top: '-12px' })}
        {renderHandle("top-100 start-50 translate-middle", { bottom: '-12px' })}

        {/* Menu Contextuel - Zone étendue pour éviter la disparition au survol */}
        {isEditable && (isSelected || isHovered) && (
            <div className="position-absolute" style={{ right: '-40px', top: '0', width: '40px', height: '100%', zIndex: 1100 }}>
                <div className="dropdown">
                    <button className="btn btn-sm btn-light border shadow-sm p-0 px-1" type="button" data-bs-toggle="dropdown" onMouseDown={(e) => e.stopPropagation()}>
                        <i className="bi bi-three-dots-vertical"></i>
                    </button>
                    <ul className="dropdown-menu dropdown-menu-start shadow" style={{ minWidth: '200px' }}>
                        <li><button className="dropdown-item" onClick={() => onUpdate(card.id, { hasTitle: !card.hasTitle })}>
                            <i className={`bi bi-text-${card.hasTitle ? 'paragraph' : 'indent-left'} me-2`}></i>
                            {card.hasTitle ? 'Masquer le titre' : 'Afficher le titre'}
                        </button></li>
                        <li><hr className="dropdown-divider" /></li>
                        <li><h6 className="dropdown-header text-primary">Taille de l'image</h6></li>
                        <li><button className="dropdown-item" onClick={() => onUpdate(card.id, { size: 'small', customWidth: undefined, customHeight: undefined })}>3cm x 3cm</button></li>
                        <li><button className="dropdown-item" onClick={() => onUpdate(card.id, { size: 'medium', customWidth: undefined, customHeight: undefined })}>5cm x 5cm</button></li>
                        <li><button className="dropdown-item" onClick={() => onUpdate(card.id, { size: 'xl', customWidth: undefined, customHeight: undefined })}>10cm x 10cm</button></li>
                        <li><hr className="dropdown-divider" /></li>

                        {card.hasTitle && (
                            <>
                                <li><h6 className="dropdown-header text-primary">Style du Titre</h6></li>
                                <li>
                                    <div className="px-3 pb-2">
                                        <label className="form-label small mb-1">Taille de police ({(card.titleFontSize || 14)}px)</label>
                                        <input 
                                            type="range" 
                                            className="form-range" 
                                            min="8" max="48" step="1"
                                            value={card.titleFontSize || 14}
                                            onChange={(e) => onUpdate(card.id, { titleFontSize: parseInt(e.target.value) })}
                                            onMouseDown={(e) => e.stopPropagation()}
                                        />
                                    </div>
                                </li>
                                <li>
                                    <div className="px-3 pb-2 d-flex align-items-center gap-2">
                                        <input 
                                            type="color" 
                                            className="form-control form-control-sm form-control-color border-0 p-0" 
                                            value={card.titleColor || '#000000'} 
                                            onChange={(e) => onUpdate(card.id, { titleColor: e.target.value })}
                                            onClick={(e) => e.stopPropagation()}
                                            style={{ width: '24px', height: '24px' }}
                                        />
                                        <label className="form-label small mb-0 w-100">Couleur du texte</label>
                                    </div>
                                </li>
                                <li>
                                    <div className="px-3 pb-2">
                                        <div className="form-check form-switch w-100 p-0 m-0 d-flex justify-content-between align-items-center" onClick={(e) => e.stopPropagation()}>
                                            <label className="form-check-label small mb-0" htmlFor={`bold-switch-${card.id}`}>Texte en gras</label>
                                            <input 
                                                className="form-check-input ms-2 mt-0" 
                                                type="checkbox" 
                                                id={`bold-switch-${card.id}`}
                                                checked={card.isTitleBold ?? true}
                                                onChange={(e) => onUpdate(card.id, { isTitleBold: e.target.checked })}
                                                style={{ float: 'none' }}
                                            />
                                        </div>
                                    </div>
                                </li>
                                <li><hr className="dropdown-divider" /></li>
                            </>
                        )}

                        <li><h6 className="dropdown-header text-primary">Espace Titre</h6></li>
                        <li>
                            <div className="px-3 pb-2">
                                <input 
                                    type="range" 
                                    className="form-range" 
                                    min="0" max="40" step="2"
                                    value={card.titlePadding ?? 5}
                                    onChange={(e) => onUpdate(card.id, { titlePadding: parseInt(e.target.value) })}
                                    onMouseDown={(e) => e.stopPropagation()}
                                />
                            </div>
                        </li>
                        <li><hr className="dropdown-divider" /></li>
                        <li><button className="dropdown-item" onClick={() => onDuplicate(card.id)}><i className="bi bi-files me-2"></i>Dupliquer</button></li>
                        <li><button className="dropdown-item text-danger" onClick={() => onDelete(card.id)}><i className="bi bi-trash me-2"></i>Supprimer</button></li>
                    </ul>
                </div>
            </div>
        )}

        {card.hasTitle && (
            <div className={`card-header-wrapper rounded-0 d-flex justify-content-center align-items-center bg-white ${isEditable ? 'drag-handle' : ''}`}
                style={{ 
                    cursor: isEditable ? 'move' : 'default', 
                    minHeight: '24px', 
                    padding: `${card.titlePadding ?? 5}px 4px`, 
                    borderBottom: `${isSelected && isEditable ? '3px' : (card.borderWidth || 2) + 'px'} solid ${isSelected ? '#0d6efd' : '#333'}` 
                }}>
                <textarea 
                    ref={titleInputRef} 
                    rows={1} 
                    className="form-control form-control-sm border-0 bg-transparent text-center"
                    value={card.title} 
                    onChange={(e) => onUpdate(card.id, { title: e.target.value })}
                    style={{ 
                        boxShadow: 'none', 
                        resize: 'none', 
                        overflow: 'hidden', 
                        padding: '0', 
                        textAlign: 'center', 
                        lineHeight: 1.2,
                        boxSizing: 'border-box',
                        fontSize: `${card.titleFontSize || 14}px`,
                        color: card.titleColor || '#000000',
                        fontWeight: (card.isTitleBold ?? true) ? 'bold' : 'normal'
                    }}
                    readOnly={!isEditable} 
                    onMouseDown={(e) => e.stopPropagation()} 
                />
            </div>
        )}

        <div className={`card-body p-0 d-flex align-items-center justify-content-center bg-white overflow-hidden position-relative ${isEditable ? 'drag-handle' : ''}`}
          style={{ cursor: isEditable ? 'move' : 'default', flex: 1 }}
          onDoubleClick={() => isEditable && onImageClick(card.id)}
        >
          {card.imageUrl ? <img src={card.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} /> : <div className="text-center text-muted opacity-50"><i className="bi bi-image fs-1"></i></div>}
        </div>

        {isSelected && isEditable && (
            <div className="position-absolute bg-white border border-primary shadow-sm"
                style={{ width: '16px', height: '16px', right: '-8px', bottom: '-8px', cursor: 'nwse-resize', zIndex: 1300, pointerEvents: 'auto' }}
                onMouseDown={handleResizeStart}
            ></div>
        )}
      </div>
    </Draggable>
  );
};

export default CardNode;
