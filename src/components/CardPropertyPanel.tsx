
import React from 'react';
import { CardData } from '../types';

interface CardPropertyPanelProps {
  card: CardData;
  onUpdate: (id: string, data: Partial<CardData>) => void;
  onClose: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

const CardPropertyPanel: React.FC<CardPropertyPanelProps> = ({ card, onUpdate, onClose, onDuplicate, onDelete }) => {
  return (
    <div className="position-absolute shadow-lg bg-white border rounded-3 p-3 overflow-hidden"
      style={{ top: '80px', right: '20px', width: '260px', zIndex: 1100, maxHeight: 'calc(100% - 100px)', display: 'flex', flexDirection: 'column' }}>
      
      <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
        <h6 className="fw-bold m-0 text-uppercase small"><i className="bi bi-three-dots-vertical me-2"></i>Propriétés Carte</h6>
        <button className="btn-close" style={{ fontSize: '0.7rem' }} onClick={onClose}></button>
      </div>

      <div style={{ overflowY: 'auto', flexGrow: 1, paddingRight: '5px' }}>
        {/* TITRE TOGGLE */}
        <div className="mb-3">
          <button className="btn btn-sm btn-outline-primary w-100" onClick={() => onUpdate(card.id, { hasTitle: !card.hasTitle })}>
            <i className={`bi bi-text-${card.hasTitle ? 'paragraph' : 'indent-left'} me-2`}></i>
            {card.hasTitle ? 'Masquer le titre' : 'Afficher le titre'}
          </button>
        </div>

        <hr className="my-2 opacity-10" />

        {/* TAILLE RAPIDE */}
        <h6 className="dropdown-header text-primary px-0 mb-2">Taille de l'image</h6>
        <div className="d-flex flex-column gap-1 mb-3">
          <button className={`btn btn-sm ${card.size === 'small' ? 'btn-primary' : 'btn-light border'}`} onClick={() => onUpdate(card.id, { size: 'small', customWidth: undefined, customHeight: undefined })}>3cm x 3cm</button>
          <button className={`btn btn-sm ${card.size === 'medium' ? 'btn-primary' : 'btn-light border'}`} onClick={() => onUpdate(card.id, { size: 'medium', customWidth: undefined, customHeight: undefined })}>5cm x 5cm</button>
          <button className={`btn btn-sm ${card.size === 'xl' ? 'btn-primary' : 'btn-light border'}`} onClick={() => onUpdate(card.id, { size: 'xl', customWidth: undefined, customHeight: undefined })}>10cm x 10cm</button>
        </div>

        {card.hasTitle && (
          <>
            <hr className="my-2 opacity-10" />
            <h6 className="dropdown-header text-primary px-0 mb-2">Style du Titre</h6>
            
            <div className="mb-2">
              <label className="form-label small mb-1">Taille de police ({card.titleFontSize || 14}px)</label>
              <input 
                type="range" className="form-range" min="8" max="48" step="1"
                value={card.titleFontSize || 14}
                onChange={(e) => onUpdate(card.id, { titleFontSize: parseInt(e.target.value) })}
              />
            </div>

            <div className="mb-2 d-flex align-items-center gap-2">
              <input 
                type="color" className="form-control form-control-sm form-control-color border-0 p-0" 
                value={card.titleColor || '#000000'} onChange={(e) => onUpdate(card.id, { titleColor: e.target.value })}
                style={{ width: '24px', height: '24px' }} 
              />
              <label className="form-label small mb-0">Couleur du texte</label>
            </div>

            <div className="mb-3">
              <div className="form-check form-switch d-flex justify-content-between align-items-center p-0">
                <label className="form-check-label small mb-0">Texte en gras</label>
                <input 
                  className="form-check-input ms-2 mt-0" type="checkbox"
                  checked={card.isTitleBold ?? true}
                  onChange={(e) => onUpdate(card.id, { isTitleBold: e.target.checked })}
                  style={{ float: 'none' }}
                />
              </div>
            </div>

            <hr className="my-2 opacity-10" />
            <h6 className="dropdown-header text-primary px-0 mb-2">Espace Titre</h6>
            <div className="mb-3">
              <input 
                type="range" className="form-range" min="0" max="40" step="2"
                value={card.titlePadding ?? 5}
                onChange={(e) => onUpdate(card.id, { titlePadding: parseInt(e.target.value) })}
              />
            </div>
          </>
        )}

        <hr className="my-2 opacity-10" />
        
        {/* ACTIONS */}
        <div className="d-flex flex-column gap-2 mt-3">
          <button className="btn btn-sm btn-light border" onClick={() => onDuplicate(card.id)}>
            <i className="bi bi-files me-2"></i>Dupliquer la carte
          </button>
          <button className="btn btn-sm btn-outline-danger" onClick={() => { if(window.confirm("Supprimer cette carte ?")) onDelete(card.id); }}>
            <i className="bi bi-trash3 me-2"></i>Supprimer la carte
          </button>
        </div>
      </div>
    </div>
  );
};

export default CardPropertyPanel;
