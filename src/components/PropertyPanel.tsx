
import React, { useState, useEffect } from 'react';

interface PropertyPanelProps {
  selectedObject: any;
  onUpdate: (props: any) => void;
  onPickImage: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveLayer: (action: 'front' | 'back' | 'forward' | 'backward') => void;
  onClose: () => void;
}

const InputField = ({ label, value, prop, type = "number", step = 1, min = 0, onChange }: any) => (
  <div className="mb-2">
    <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>{label}</label>
    <input
      type={type}
      step={step}
      min={min}
      className="form-control form-control-sm shadow-none"
      value={value ?? ''}
      onChange={(e) => onChange(prop, type === "number" ? parseFloat(e.target.value) : e.target.value)}
      style={{ fontSize: '0.8rem' }}
    />
  </div>
);

const PropertyPanel: React.FC<PropertyPanelProps> = ({ selectedObject, onUpdate, onPickImage, onDuplicate, onDelete, onMoveLayer, onClose }) => {
  // Local state to prevent focus loss during App-level re-renders
  const [localValues, setLocalValues] = useState<any>(null);

  useEffect(() => {
    if (selectedObject) {
      setLocalValues(selectedObject);
    }
  }, [selectedObject]);

  if (!selectedObject || !localValues) return null;

  const handleInputChange = (prop: string, val: any) => {
    const updated = { ...localValues, [prop]: val };
    setLocalValues(updated);
    onUpdate({ [prop]: val });
  };

  return (
    <div className="position-absolute shadow-lg bg-white border rounded-3 p-3"
      style={{ top: '80px', right: '20px', width: '260px', zIndex: 1100, maxHeight: 'calc(100% - 100px)', overflowY: 'auto' }}>
      <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
        <h6 className="fw-bold m-0 text-uppercase small"><i className="bi bi-sliders me-2"></i>Propriétés</h6>
        <div className="d-flex align-items-center gap-2">
          <button className="btn btn-sm btn-outline-primary border-0 p-1" onClick={onDuplicate} title="Dupliquer">
            <i className="bi bi-files" style={{ fontSize: '0.9rem' }}></i>
          </button>
          <button className="btn btn-sm btn-outline-danger border-0 p-1" onClick={onDelete} title="Supprimer">
            <i className="bi bi-trash" style={{ fontSize: '0.9rem' }}></i>
          </button>
          <div className="vr mx-1" style={{ height: '1.2rem' }}></div>
          <button className="btn-close" style={{ fontSize: '0.7rem' }} onClick={onClose}></button>
        </div>
      </div>

      {/* GEOMETRY */}
      {localValues.type === 'line' ? (
        <div className="row g-2 mb-3">
          <div className="col-12"><span className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>EXTRÉMITÉ 1</span></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="X1" value={localValues.x1} prop="x1" /></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="Y1" value={localValues.y1} prop="y1" /></div>
          <div className="col-12 mt-1"><span className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>EXTRÉMITÉ 2</span></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="X2" value={localValues.x2} prop="x2" /></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="Y2" value={localValues.y2} prop="y2" /></div>
        </div>
      ) : (
        <div className="row g-2 mb-3">
          <div className="col-6"><InputField onChange={handleInputChange} label="X (Pos)" value={localValues.left} prop="left" /></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="Y (Pos)" value={localValues.top} prop="top" /></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="Largeur" value={localValues.width} prop="width" /></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="Hauteur" value={localValues.height} prop="height" /></div>
          <div className="col-6"><InputField onChange={handleInputChange} label="Rotation (°)" value={localValues.angle} prop="angle" step={5} /></div>
          {(localValues.type === 'rect' || localValues.type === 'i-text' || (localValues.type === 'image' && !(localValues.isCircular ?? localValues.data?.isCircular))) && (
            <div className="col-6"><InputField onChange={handleInputChange} label="Arrondi (px)" value={localValues.rx} prop="rx" min={0} /></div>
          )}
        </div>
      )}

      <hr className="my-3 opacity-10" />

      {/* STYLE & OPACITY */}
      <h6 className="small fw-bold text-muted mb-2" style={{ fontSize: '0.7rem' }}>APPARENCE</h6>

      {localValues.type === 'i-text' && (
        <div className="mb-2">
          <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Police</label>
          <select
            className="form-select form-select-sm shadow-none"
            value={localValues.fontFamily}
            onChange={(e) => handleInputChange('fontFamily', e.target.value)}
            style={{ fontSize: '0.8rem' }}
          >
            <option value="Ubuntu">Ubuntu</option>
            <option value="Viga">Viga</option>
            <option value="Arial">Arial</option>
            <option value="Times New Roman">Times New Roman</option>
            <option value="Comic Sans MS">Comic Sans MS</option>
            <option value="Century Gothic">Century Gothic</option>
          </select>
        </div>
      )}
      
      {localValues.type === 'i-text' && (
        <div className="mb-2 d-flex align-items-center gap-2">
          <button
            className={`btn btn-sm flex-shrink-0 ${(localValues.fontWeight === 'bold' || localValues.isBold) ? 'btn-dark' : 'btn-outline-secondary'}`}
            onClick={() => {
              const isBold = localValues.fontWeight === 'bold' || localValues.isBold;
              handleInputChange('fontWeight', isBold ? 'normal' : 'bold');
            }}
            title="Gras"
            style={{ fontWeight: 'bold', minWidth: '36px' }}
          >
            <i className="bi bi-type-bold"></i>
          </button>
          <span className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Gras</span>
        </div>
      )}

      {localValues.type === 'i-text' && (
        <div className="mb-2">
          <label className="form-label small fw-bold mb-1 text-secondary d-block" style={{ fontSize: '0.7rem' }}>Alignement</label>
          <div className="btn-group w-100" role="group">
            {(['left', 'center', 'right'] as const).map((align) => (
              <button
                key={align}
                type="button"
                className={`btn btn-sm ${(localValues.textAlign || 'center') === align ? 'btn-dark' : 'btn-outline-secondary'}`}
                onClick={() => handleInputChange('textAlign', align)}
                title={align === 'left' ? 'Gauche' : align === 'center' ? 'Centré' : 'Droite'}
              >
                <i className={`bi bi-text-${align === 'left' ? 'left' : align === 'center' ? 'center' : 'right'}`}></i>
              </button>
            ))}
          </div>
        </div>
      )}

      {localValues.type === 'i-text' && (
        <div className="mb-2">
           <InputField onChange={handleInputChange} label="Espacement (Padding)" value={localValues.textPadding || 0} prop="textPadding" min={0} />
        </div>
      )}

      {localValues.type === 'image' && (
        <div className="mb-2">
          <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Forme de l'image</label>
          <select
            className="form-select form-select-sm shadow-none"
            value={(localValues.isCircular ?? localValues.data?.isCircular) ? 'true' : 'false'}
            onChange={(e) => handleInputChange('isCircular', e.target.value === 'true')}
            style={{ fontSize: '0.8rem' }}
          >
            <option value="true">Cercle</option>
            <option value="false">Carré</option>
          </select>
        </div>
      )}

      <div className="mb-3">
        <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Opacité ({Math.round((localValues.opacity || 1) * 100)}%)</label>
        <input
          type="range"
          className="form-range"
          min="0" max="1" step="0.05"
          value={localValues.opacity ?? 1}
          onChange={(e) => handleInputChange('opacity', parseFloat(e.target.value))}
        />
      </div>

      {localValues.type === 'line' ? (
        <div className="mb-2">
          <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Couleur du trait</label>
          <input type="color" className="form-control form-control-sm form-control-color w-100"
            value={localValues.stroke || '#000000'}
            onChange={(e) => handleInputChange('stroke', e.target.value)} />
        </div>
      ) : (
        <div className="row g-2 mb-2">
          <div className="col-6">
            <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>
              {localValues.type === 'i-text' ? 'Couleur Texte' : 'Fond'}
            </label>
            <div className="d-flex gap-1 align-items-center">
              <input type="color" className="form-control form-control-sm form-control-color border"
                value={typeof localValues.fill === 'string' ? (localValues.fill === 'transparent' ? '#ffffff' : localValues.fill) : '#000000'}
                onChange={(e) => handleInputChange('fill', e.target.value)} 
                style={{ width: '40px' }}
              />
              {['rect', 'circle', 'triangle'].includes(localValues.type) && (
                <button 
                  className={`btn btn-sm ${typeof localValues.fill === 'object' ? 'btn-primary' : 'btn-outline-primary'} flex-grow-1 p-1`} 
                  onClick={onPickImage}
                  title="Image d'arrière-plan"
                  style={{ fontSize: '0.7rem' }}
                >
                  <i className="bi bi-image"></i>
                </button>
              )}
              {typeof localValues.fill === 'object' && (
                <button 
                  className="btn btn-sm btn-outline-danger p-1" 
                  onClick={() => handleInputChange('fill', '#ffffff')}
                  title="Supprimer l'image"
                >
                  <i className="bi bi-x-circle"></i>
                </button>
              )}
            </div>
          </div>
          <div className="col-6">
            <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Bordure</label>
            <input type="color" className="form-control form-control-sm form-control-color w-100"
              value={localValues.stroke || '#000000'}
              onChange={(e) => handleInputChange('stroke', e.target.value)} />
          </div>
        </div>
      )}
      
      {localValues.type === 'i-text' && (
        <div className="row g-2 mb-2">
          <div className="col-12">
            <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Couleur de Fond (Boîte)</label>
            <div className="d-flex gap-1 align-items-center">
              <input type="color" className="form-control form-control-sm form-control-color border"
                value={localValues.backgroundColor || '#ffffff'}
                onChange={(e) => handleInputChange('backgroundColor', e.target.value)} 
                style={{ width: '40px' }}
              />
              <button 
                className="btn btn-sm btn-outline-danger p-1" 
                onClick={() => handleInputChange('backgroundColor', '')}
                title="Rendre le fond transparent"
              >
                <i className="bi bi-x-circle"></i> Transparent
              </button>
            </div>
          </div>
        </div>
      )}
      {localValues.data?.type === 'arrow' && (
        <>
          <div className="mb-2">
            <label className="form-label small fw-bold mb-0 text-secondary" style={{ fontSize: '0.7rem' }}>Type de pointe</label>
            <select
              className="form-select form-select-sm shadow-none"
              value={localValues.data?.endMarker || 'arrow'}
              onChange={(e) => handleInputChange('endMarker', e.target.value)}
              style={{ fontSize: '0.8rem' }}
            >
              <option value="none">Aucune</option>
              <option value="arrow">Flèche</option>
              <option value="circle">Point rond</option>
            </select>
          </div>
          <InputField onChange={handleInputChange} label="Taille de la pointe" value={localValues.data?.markerSize || 18} prop="markerSize" min={1} />
        </>
      )}
      <InputField 
        onChange={handleInputChange} 
        label={
          localValues.type === 'line' 
            ? "Largeur du trait" 
            : localValues.data?.type === 'arrow' 
              ? "Épaisseur du trait" 
              : "Épaisseur bordure"
        } 
        value={localValues.strokeWidth} 
        prop="strokeWidth" 
        min={0} 
      />
      
      <hr className="my-3 opacity-10" />

      {/* LAYERING */}
      <h6 className="small fw-bold text-muted mb-2" style={{ fontSize: '0.7rem' }}>DISPOSITION</h6>
      <div className="d-flex gap-1 mb-2">
        <button className="btn btn-sm btn-outline-secondary flex-grow-1 p-1" onClick={() => onMoveLayer('front')} title="Mettre au premier plan" style={{ fontSize: '0.7rem' }}>
            <i className="bi bi-layer-forward"></i> <span style={{ fontSize: '0.65rem' }}>Avant</span>
        </button>
        <button className="btn btn-sm btn-outline-secondary flex-grow-1 p-1" onClick={() => onMoveLayer('forward')} title="Avancer" style={{ fontSize: '0.7rem' }}>
            <i className="bi bi-chevron-up"></i> <span style={{ fontSize: '0.65rem' }}>Monter</span>
        </button>
        <button className="btn btn-sm btn-outline-secondary flex-grow-1 p-1" onClick={() => onMoveLayer('backward')} title="Reculer" style={{ fontSize: '0.7rem' }}>
            <i className="bi bi-chevron-down"></i> <span style={{ fontSize: '0.65rem' }}>Descendre</span>
        </button>
        <button className="btn btn-sm btn-outline-secondary flex-grow-1 p-1" onClick={() => onMoveLayer('back')} title="Mettre au dernier plan" style={{ fontSize: '0.7rem' }}>
            <i className="bi bi-layer-backward"></i> <span style={{ fontSize: '0.65rem' }}>Arrière</span>
        </button>
      </div>

      <hr className="my-3 opacity-10" />

      {/* SHADOW */}
      <div className="form-check form-switch mb-2">
        <input className="form-check-input" type="checkbox" id="shadowSwitch"
          checked={localValues.shadow?.enabled}
          onChange={(e) => handleInputChange('shadowEnabled', e.target.checked)} />
        <label className="form-check-label small fw-bold" htmlFor="shadowSwitch" style={{ fontSize: '0.7rem' }}>Ombre portée</label>
      </div>

      {localValues.shadow?.enabled && (
        <div className="bg-light p-2 rounded border mb-2">
          <InputField onChange={handleInputChange} label="Flou (Blur)" value={localValues.shadow.blur} prop="shadowBlur" />
          <div className="row g-2">
            <div className="col-6"><InputField onChange={handleInputChange} label="X offset" value={localValues.shadow.offsetX} prop="shadowOffsetX" /></div>
            <div className="col-6"><InputField onChange={handleInputChange} label="Y offset" value={localValues.shadow.offsetY} prop="shadowOffsetY" /></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PropertyPanel;
