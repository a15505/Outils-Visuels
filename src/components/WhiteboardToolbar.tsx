
import React from 'react';
import { ShapeType, MarkerType } from '../types';

interface WhiteboardToolbarProps {
  onAddShape: (type: ShapeType | 'text', color: string) => void;
  onAddImage: () => void;
  isDrawingMode: boolean;
  onToggleDrawingMode: () => void;
  brushColor: string;
  onBrushColorChange: (color: string) => void;
  onDeleteSelection: () => void;
  onDuplicateSelection?: () => void;
  
  // Selection Props
  selectedShapeType: string | null;
  opacity: number;
  onOpacityChange: (val: number) => void;
  isSnapping: boolean;
  onToggleSnapping: () => void;
  
  // Grouping
  onGroup: () => void;
  onUngroup: () => void;
  canGroup: boolean;
  canUngroup: boolean;

  // Existing props
  arrowTipSize: number;
  onArrowTipSizeChange: (size: number) => void;
  startMarker: MarkerType;
  onStartMarkerChange: (m: MarkerType) => void;
  endMarker: MarkerType;
  onEndMarkerChange: (m: MarkerType) => void;
  selectedTokenText: string;
  onTokenTextChange: (text: string) => void;
  isImageCircular: boolean;
  onToggleImageClip: () => void;
  isShapeFilled: boolean;
  onToggleShapeFill: () => void;
  strokeWidth: number;
  onStrokeWidthChange: (width: number) => void;
}

const WhiteboardToolbar: React.FC<WhiteboardToolbarProps> = (props) => {
  const ToolButton = ({ icon, onClick, title, active = false, disabled = false, className = "" }: any) => (
    <button 
      className={`btn d-flex align-items-center justify-content-center p-0 border-0 position-relative hover-lift ${className}`}
      style={{ 
        width: '42px', height: '42px', borderRadius: '8px',
        backgroundColor: active ? '#e9ecef' : 'transparent',
        color: active ? '#0d6efd' : '#495057',
        opacity: disabled ? 0.4 : 1,
        pointerEvents: disabled ? 'none' : 'auto'
      }}
      onClick={onClick}
      title={title}
    >
      {icon}
    </button>
  );

  return (
    <div className="position-fixed bottom-0 start-50 translate-middle-x mb-4 p-2 glass-toolbar rounded-pill shadow-lg d-flex gap-2 align-items-center" style={{ zIndex: 1050, border: '1px solid rgba(226, 232, 240, 0.8)' }}>
      
      {/* 1. MODES & MAGNETISM */}
      <div className="d-flex gap-1 p-1 bg-light rounded-pill border">
          <ToolButton icon={<i className="bi bi-cursor-fill"></i>} onClick={() => props.isDrawingMode && props.onToggleDrawingMode()} active={!props.isDrawingMode} title="Mode Sélection (V)" />
          <ToolButton icon={<i className="bi bi-pencil-fill"></i>} onClick={() => !props.isDrawingMode && props.onToggleDrawingMode()} active={props.isDrawingMode} title="Mode Dessin (P)" />
          <div className="vr mx-1 opacity-25"></div>
          <ToolButton icon={<i className={`bi bi-magnet${props.isSnapping ? '-fill text-primary' : ''}`}></i>} onClick={props.onToggleSnapping} title="Aimanter à la grille" />
      </div>

      <div className="vr opacity-25 mx-1"></div>

      {/* 2. GROUPING & ACTIONS */}
      {!props.isDrawingMode && (
          <>
            <div className="d-flex gap-1 px-2 border-end pe-3">
                <ToolButton icon={<i className="bi bi-intersect"></i>} onClick={props.onGroup} disabled={!props.canGroup} title="Grouper" />
                <ToolButton icon={<i className="bi bi-exclude"></i>} onClick={props.onUngroup} disabled={!props.canUngroup} title="Dégrouper" />
            </div>
          </>
      )}

      {/* 3. SHAPES */}
      <div className="d-flex align-items-center gap-1">
          {['rectangle', 'circle', 'triangle', 'arrow', 'line'].map(type => (
              <button key={type} className="btn btn-light btn-sm border shadow-sm p-1" style={{width:'32px', height:'32px'}} onClick={() => props.onAddShape(type as any, props.brushColor)}>
                  <i className={`bi bi-${type === 'rectangle' ? 'square' : type === 'arrow' ? 'arrow-right' : type === 'line' ? 'dash-lg' : type}`}></i>
              </button>
          ))}
          <button className="btn btn-light btn-sm border shadow-sm p-1" style={{width:'32px', height:'32px'}} onClick={() => props.onAddShape('text', '#000000')}><i className="bi bi-fonts"></i></button>
          <button className="btn btn-success btn-sm shadow-sm p-1" style={{width:'32px', height:'32px'}} onClick={props.onAddImage}><i className="bi bi-image"></i></button>
      </div>

      <div className="vr opacity-25 mx-1"></div>

      {/* 4. ACTIONS */}
      <div className="d-flex gap-1">
          <ToolButton icon={<i className="bi bi-files text-primary"></i>} onClick={props.onDuplicateSelection} title="Dupliquer" />
          <ToolButton icon={<i className="bi bi-trash text-danger"></i>} onClick={props.onDeleteSelection} title="Supprimer" />
      </div>

      <style>{`
        .hover-lift:hover { transform: translateY(-2px); transition: transform 0.2s; }
      `}</style>
    </div>
  );
};

export default WhiteboardToolbar;
