import React, { useState } from 'react';
import { PaperType, Orientation, ViewMode, EditSubMode, FontFamily, Sheet, LogoSettings } from '../types';

interface ToolbarProps {
  projectTitle: string;
  onTitleChange: (title: string) => void;
  onAddCard: () => void;
  onSave: () => void;
  onOpen: (file: File) => void;
  onExportPdf: () => void;
  onExportPng: () => void;
  paperType: PaperType;
  onPaperChange: (type: PaperType) => void;
  orientation: Orientation;
  onOrientationChange: (orientation: Orientation) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  editSubMode: EditSubMode;
  onEditSubModeChange: (mode: EditSubMode) => void;
  globalFont: FontFamily;
  onFontChange: (font: FontFamily) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  
  // Sheet Props
  sheets: Sheet[];
  activeSheetId: string;
  onSwitchSheet: (id: string) => void;
  onAddSheet: () => void;
  onDeleteSheet: (id: string) => void;
  onRenameSheet: (id: string, name: string) => void;
  onDuplicateSheet: (id: string) => void;
  onMoveSheet: (id: string, direction: 'up' | 'down') => void;
  onExportSheet: (id: string) => void;
  onImportSheet: (file: File) => void;

  onPickLogo: () => void;
  onLogoUpload: (url: string) => void;
  onLogoLinkChange: (url: string) => void;
}

const Toolbar: React.FC<ToolbarProps> = ({ 
  projectTitle,
  onTitleChange,
  onAddCard, 
  onSave, 
  onOpen, 
  onExportPdf,
  onExportPng,
  paperType,
  onPaperChange,
  orientation,
  onOrientationChange,
  viewMode,
  onViewModeChange,
  editSubMode,
  onEditSubModeChange,
  globalFont,
  onFontChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  sheets,
  activeSheetId,
  onSwitchSheet,
  onAddSheet,
  onDeleteSheet,
  onRenameSheet,
  onDuplicateSheet,
  onMoveSheet,
  onExportSheet,
  onImportSheet,
  logoSettings,
  onToggleLogoVisibility,
  onLogoUpload,
  onLogoLinkChange
}) => {
  const [isEditingSheetName, setIsEditingSheetName] = useState(false);
  const activeSheet = sheets.find(s => s.id === activeSheetId);
  const activeSheetIndex = sheets.findIndex(s => s.id === activeSheetId);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onOpen(e.target.files[0]);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          onLogoUpload(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const fonts: FontFamily[] = ['Ubuntu', 'Viga', 'Arial', 'Times New Roman', 'Comic Sans MS', 'Century Gothic'];

  return (
    <>
    <header className="main-header glass-toolbar d-flex align-items-center justify-content-between px-3 shadow-sm" style={{ height: '60px' }}>
        <div className="d-flex align-items-center gap-3">
            <img src="./logo.png" alt="Logo" style={{ height: '35px' }} onError={(e) => e.currentTarget.style.display = 'none'} />
            
            <div className="d-flex align-items-center bg-light border rounded px-2" style={{ height: '36px', minWidth: '150px' }}>
                <i className="bi bi-pencil-square text-muted me-2 small"></i>
                <input 
                    type="text" 
                    className="border-0 bg-transparent p-0 fw-bold w-100" 
                    value={projectTitle}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Nom du projet"
                    style={{ outline: 'none', fontSize: '0.9rem' }}
                />
            </div>

            <div className="vr opacity-25"></div>

            {/* SHEET SELECTOR */}
            <div className="d-flex align-items-center gap-2 bg-white border rounded p-1 shadow-sm">
                <div className="dropdown">
                    <button className="btn btn-sm btn-light border-0 dropdown-toggle d-flex align-items-center fw-bold" type="button" data-bs-toggle="dropdown" aria-expanded="false" style={{minWidth: '120px'}}>
                        <i className="bi bi-file-earmark-text me-2 text-primary"></i>
                        <span className="text-truncate" style={{maxWidth: '100px'}}>{activeSheet?.name || 'Feuille'}</span>
                    </button>
                    <ul className="dropdown-menu shadow" style={{ minWidth: '260px' }}>
                        <li><h6 className="dropdown-header">Mes Feuilles</h6></li>
                        {sheets.map((sheet, idx) => (
                            <li key={sheet.id} className={`d-flex align-items-center px-2 py-1 ${sheet.id === activeSheetId ? 'bg-primary bg-opacity-10' : ''}`}>
                                <button 
                                    className={`dropdown-item rounded flex-grow-1 ${sheet.id === activeSheetId ? 'fw-bold text-primary' : ''}`} 
                                    onClick={() => onSwitchSheet(sheet.id)}
                                    style={{ fontSize: '0.85rem' }}
                                >
                                    <i className="bi bi-file-earmark-text me-2 opacity-50"></i>
                                    {sheet.name}
                                </button>
                                <div className="d-flex gap-1 ms-1">
                                    <button
                                        className="btn btn-xs btn-light border-0 p-0 px-1"
                                        title="Monter"
                                        disabled={idx === 0}
                                        onClick={(e) => { e.stopPropagation(); onMoveSheet(sheet.id, 'up'); }}
                                        style={{ fontSize: '0.75rem', lineHeight: 1 }}
                                    ><i className="bi bi-chevron-up"></i></button>
                                    <button
                                        className="btn btn-xs btn-light border-0 p-0 px-1"
                                        title="Descendre"
                                        disabled={idx === sheets.length - 1}
                                        onClick={(e) => { e.stopPropagation(); onMoveSheet(sheet.id, 'down'); }}
                                        style={{ fontSize: '0.75rem', lineHeight: 1 }}
                                    ><i className="bi bi-chevron-down"></i></button>
                                    <button
                                        className="btn btn-xs btn-light border-0 p-0 px-1 text-primary"
                                        title="Dupliquer"
                                        onClick={(e) => { e.stopPropagation(); onDuplicateSheet(sheet.id); }}
                                        style={{ fontSize: '0.75rem', lineHeight: 1 }}
                                    ><i className="bi bi-files"></i></button>
                                    <button
                                        className="btn btn-xs btn-light border-0 p-0 px-1 text-success"
                                        title="Exporter cette feuille"
                                        onClick={(e) => { e.stopPropagation(); onExportSheet(sheet.id); }}
                                        style={{ fontSize: '0.75rem', lineHeight: 1 }}
                                    ><i className="bi bi-download"></i></button>
                                </div>
                            </li>
                        ))}
                        <li><hr className="dropdown-divider" /></li>
                        <li><button className="dropdown-item text-primary" onClick={onAddSheet}><i className="bi bi-plus-lg me-2"></i>Nouvelle feuille</button></li>
                        <li>
                          <button
                            className="dropdown-item text-secondary"
                            onClick={() => document.getElementById('import-sheet-hidden')?.click()}
                          >
                            <i className="bi bi-upload me-2"></i>Importer une feuille
                          </button>
                        </li>
                    </ul>
                </div>
                
                {/* Actions for current sheet */}
                <div className="btn-group btn-group-sm">
                    {isEditingSheetName ? (
                        <div className="input-group input-group-sm" style={{width: '150px'}}>
                            <input 
                                type="text" 
                                className="form-control" 
                                autoFocus 
                                value={activeSheet?.name} 
                                onChange={(e) => onRenameSheet(activeSheetId, e.target.value)}
                                onBlur={() => setIsEditingSheetName(false)}
                                onKeyDown={(e) => e.key === 'Enter' && setIsEditingSheetName(false)}
                            />
                            <button className="btn btn-outline-secondary" onClick={() => setIsEditingSheetName(false)}><i className="bi bi-check"></i></button>
                        </div>
                    ) : (
                        <button className="btn btn-light text-muted border-0" onClick={() => setIsEditingSheetName(true)} title="Renommer la feuille"><i className="bi bi-pencil"></i></button>
                    )}
                    
                    {sheets.length > 1 && (
                        <button 
                            className="btn btn-light text-danger border-0" 
                            onClick={() => { if(confirm('Supprimer cette feuille ?')) onDeleteSheet(activeSheetId); }} 
                            title="Supprimer la feuille"
                        >
                            <i className="bi bi-trash"></i>
                        </button>
                    )}
                </div>
            </div>

            <div className="vr opacity-25"></div>

            <div className="btn-group">
                <button className="btn btn-sm btn-outline-secondary border-0" onClick={onUndo} disabled={!canUndo} title="Annuler">
                    <i className="bi bi-arrow-counterclockwise fs-5"></i>
                </button>
                <button className="btn btn-sm btn-outline-secondary border-0" onClick={onRedo} disabled={!canRedo} title="Rétablir">
                    <i className="bi bi-arrow-clockwise fs-5"></i>
                </button>
            </div>

            <div className="vr opacity-25"></div>

            <div className="btn-group btn-group-sm bg-light p-1 rounded-pill border">
                <button className={`btn btn-sm rounded-pill px-3 border-0 ${viewMode === 'edit' ? 'btn-primary shadow-sm' : 'text-muted'}`} onClick={() => onViewModeChange('edit')}>Édition</button>
                <button className={`btn btn-sm rounded-pill px-3 border-0 ${viewMode === 'visualize' ? 'btn-primary shadow-sm' : 'text-muted'}`} onClick={() => onViewModeChange('visualize')}>Visualiser</button>
            </div>

            {viewMode === 'edit' && (
                <div className="btn-group btn-group-sm ms-2 bg-light p-1 rounded-pill border">
                    <button className={`btn btn-sm rounded-pill px-3 border-0 ${editSubMode === 'cards' ? 'btn-dark shadow-sm' : 'text-muted'}`} onClick={() => onEditSubModeChange('cards')}>Cartes</button>
                    <button className={`btn btn-sm rounded-pill px-3 border-0 ${editSubMode === 'whiteboard' ? 'btn-dark shadow-sm' : 'text-muted'}`} onClick={() => onEditSubModeChange('whiteboard')}>Tableau blanc</button>
                </div>
            )}

            {viewMode === 'visualize' && (
                <button className="btn btn-sm btn-light border ms-2" onClick={toggleFullscreen} title="Plein écran">
                    <i className="bi bi-fullscreen me-1"></i> Plein écran
                </button>
            )}

            {viewMode === 'edit' && editSubMode === 'cards' && (
                <button className="btn btn-sm btn-light border ms-2" onClick={onAddCard} title="Ajouter une carte"><i className="bi bi-plus-circle me-1"></i> Carte</button>
            )}
        </div>

        <div className="d-flex align-items-center gap-2">
            <button className="btn btn-sm btn-light border" onClick={() => document.getElementById('open-file-hidden')?.click()} title="Ouvrir">
                <i className="bi bi-folder2-open"></i>
            </button>
            
            <button className="btn btn-sm btn-dark" onClick={onSave} title="Enregistrer">
                <i className="bi bi-save me-1"></i> Enregistrer
            </button>
            
            <div className="btn-group btn-group-sm">
                <button className="btn btn-sm btn-outline-primary border-dark-subtle" onClick={onExportPng} title="Exporter en Image (PNG)">
                    <i className="bi bi-file-image"></i>
                </button>
                <button className="btn btn-sm btn-outline-danger border-dark-subtle" onClick={onExportPdf} title="Exporter en PDF">
                    <i className="bi bi-file-pdf"></i>
                </button>
            </div>

            <input type="file" id="open-file-hidden" className="d-none" accept=".json" onChange={handleFileChange} />
            <input
              type="file"
              id="import-sheet-hidden"
              className="d-none"
              accept=".json"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  onImportSheet(e.target.files[0]);
                  e.target.value = '';
                }
              }}
            />

            <button 
                className="btn btn-sm btn-outline-secondary border-0 ms-1" 
                type="button" 
                data-bs-toggle="offcanvas" 
                data-bs-target="#settingsPanel" 
                aria-controls="settingsPanel"
                title="Configuration"
            >
                <i className="bi bi-three-dots-vertical fs-5"></i>
            </button>
        </div>
    </header>

    <div className="offcanvas offcanvas-end" tabIndex={-1} id="settingsPanel" aria-labelledby="settingsPanelLabel">
        <div className="offcanvas-header border-bottom bg-light">
            <h5 className="offcanvas-title fw-bold" id="settingsPanelLabel"><i className="bi bi-gear-fill me-2"></i>Configuration</h5>
            <button type="button" className="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
        </div>
        <div className="offcanvas-body">
            <div className="mb-4">
                <div className="alert alert-light border small text-muted">
                    <i className="bi bi-info-circle me-1"></i>
                    Ces paramètres s'appliquent à l'ensemble des feuilles du projet.
                </div>
                <h6 className="text-uppercase text-muted small fw-bold mb-3">Mise en page globale</h6>
                <div className="mb-3">
                    <label className="form-label small fw-bold text-secondary">Police globale</label>
                    <select className="form-select form-select-sm" value={globalFont} onChange={(e) => onFontChange(e.target.value as FontFamily)}>
                        {fonts.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                </div>
                <div className="mb-3">
                    <label className="form-label small fw-bold text-secondary">Format du papier</label>
                    <div className="d-flex gap-1 flex-wrap">
                        {Object.values(PaperType).map((t) => (
                            <button 
                                key={t} 
                                className={`btn btn-sm ${paperType === t ? 'btn-primary' : 'btn-outline-secondary'}`}
                                onClick={() => onPaperChange(t as PaperType)}
                            >
                                {t}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="mb-3">
                    <label className="form-label small fw-bold text-secondary">Orientation</label>
                    <div className="btn-group btn-group-sm w-100">
                        <button className={`btn ${orientation === 'portrait' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => onOrientationChange('portrait')}>
                            <i className="bi bi-file-earmark me-2"></i>Portrait
                        </button>
                        <button className={`btn ${orientation === 'landscape' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => onOrientationChange('landscape')}>
                            <i className="bi bi-file-earmark-landscape me-2"></i>Paysage
                        </button>
                    </div>
                </div>

                <hr className="my-4 text-muted" />

                <h6 className="text-uppercase text-muted small fw-bold mb-3">Logo / Filigrane</h6>
                <div className="mb-3">
                    <div className="form-check form-switch mb-2">
                        <input 
                            className="form-check-input" 
                            type="checkbox" 
                            id="switchShowLogo" 
                            checked={logoSettings.visible}
                            onChange={onToggleLogoVisibility}
                        />
                        <label className="form-check-label small fw-bold text-secondary" htmlFor="switchShowLogo">
                            Afficher le logo
                        </label>
                    </div>
                </div>
                <div className="mb-3">
                    <input type="file" id="logo-upload-input" className="d-none" accept="image/*" onChange={handleLogoFileChange} />
                    <button 
                        className="btn btn-sm btn-outline-primary w-100 d-flex align-items-center justify-content-center mb-3"
                        onClick={() => document.getElementById('logo-upload-input')?.click()}
                    >
                        <i className="bi bi-image me-2"></i> Choisir une autre image...
                    </button>
                    {logoSettings.visible && (
                        <div>
                            <label className="form-label small fw-bold text-secondary mb-1">URL du lien (image)</label>
                            <div className="input-group input-group-sm mb-3">
                                <input 
                                    type="text" 
                                    className={`form-control form-control-sm ${
                                        logoSettings.linkUrl && !/^https?:\/\//i.test(logoSettings.linkUrl) 
                                            ? 'is-invalid' : ''
                                    }`}
                                    value={logoSettings.linkUrl} 
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        // Bloquer les schémas dangereux dès la saisie
                                        if (/^(javascript|vbscript):/i.test(val)) return;
                                        onLogoLinkChange(val);
                                    }}
                                    placeholder="https://..."
                                />
                                {logoSettings.linkUrl && (
                                    <span className={`input-group-text ${/^https?:\/\//i.test(logoSettings.linkUrl) ? 'text-success' : 'text-danger'}`}>
                                        <i className={`bi ${/^https?:\/\//i.test(logoSettings.linkUrl) ? 'bi-shield-check' : 'bi-shield-exclamation'}`}></i>
                                    </span>
                                )}
                            </div>
                            {logoSettings.linkUrl && !/^https?:\/\//i.test(logoSettings.linkUrl) && (
                                <div className="text-danger small mb-2">
                                    <i className="bi bi-exclamation-triangle me-1"></i>
                                    L'URL doit commencer par <code>https://</code> ou <code>http://</code>
                                </div>
                            )}
                            {logoSettings.url && (
                                <div className="text-center border rounded p-2 bg-white">
                                    <img src={logoSettings.url} alt="Logo Preview" style={{ maxHeight: '40px', maxWidth: '100%', objectFit: 'contain' }} />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    </div>
    <style>{`
        .main-header { z-index: 2000; }
        .offcanvas { width: 320px !important; }
        .dropdown-item.active, .dropdown-item:active {
            background-color: #0d6efd;
            color: white;
        }
    `}</style>
    </>
  );
};

export default Toolbar;
