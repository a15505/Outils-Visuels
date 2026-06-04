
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
    onOpenProperties: () => void;
    isSelected: boolean;
    isEditable: boolean;
    blockInteractions?: boolean;
    isTargeted?: boolean;
    zIndexBase: number;
    globalFont?: string;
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
    onOpenProperties,
    isSelected,
    isEditable,
    blockInteractions = false,
    isTargeted = false,
    zIndexBase,
    globalFont = 'inherit'
}) => {
    const nodeRef = useRef(null);
    // Ref du textarea (mode édition)
    const titleInputRef = useRef<HTMLTextAreaElement>(null);
    // Ref du div d'affichage (mode canvas / visualisation / PDF)
    const titleDisplayRef = useRef<HTMLDivElement>(null);
    const [isHovered, setIsHovered] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    // Hauteur réelle de la zone titre (texte + padding), mesurée depuis le DOM.
    const [realTitleHeight, setRealTitleHeight] = useState(0);

    const baseDims = CARD_DIMENSIONS[card.size];
    const width = card.customWidth || baseDims.width;
    let totalHeight = 0;

    if (card.customHeight) {
        totalHeight = card.customHeight;
    } else {
        const getRatioMultiplier = (ratio: AspectRatio) => {
            switch (ratio) {
                case '16:9': return 9 / 16;
                case '4:3': return 3 / 4;
                case '1:1': default: return 1;
            }
        };
        const ratioHeight = width * getRatioMultiplier(card.aspectRatio);
        const padding = card.titlePadding ?? 5;
        const fontSize = card.titleFontSize || 14;
        // Fallback 1 ligne tant que la mesure DOM n'est pas disponible.
        const measuredTitleHeight = realTitleHeight > 0 ? realTitleHeight : (fontSize * 1.2 + padding * 2);
        const titleAreaHeight = card.hasTitle ? measuredTitleHeight : 0;
        totalHeight = titleAreaHeight + ratioHeight;
    }

    useLayoutEffect(() => {
        if (!card.hasTitle) {
            setRealTitleHeight(0);
            return;
        }

        const padding = card.titlePadding ?? 5;

        if (isEditable && titleInputRef.current) {
            // Mode édition : auto-resize du textarea puis mesure de scrollHeight.
            titleInputRef.current.style.height = 'auto';
            const scrollHeight = titleInputRef.current.scrollHeight;
            titleInputRef.current.style.height = scrollHeight + 'px';
            setRealTitleHeight(scrollHeight + padding * 2);
        } else if (!isEditable && titleDisplayRef.current) {
            // Mode affichage/canvas/PDF : mesure de la div (rendu identique à html2canvas).
            setRealTitleHeight(titleDisplayRef.current.offsetHeight + padding * 2);
        }
    // isEditable inclus : le changement de mode provoque un re-mesure sur l'élément actif.
    // titleFontSize inclus : la police modifie le scrollHeight / offsetHeight.
    }, [card.title, card.hasTitle, width, card.titlePadding, card.titleFontSize, isEditable]);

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
                width: '48px',
                height: '48px',
                cursor: 'crosshair',
                zIndex: 100,
                opacity: (isHovered || isSelected) && isEditable ? 1 : 0,
                pointerEvents: 'auto',
                transition: 'opacity 0.2s',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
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
            <div className="bg-primary rounded-circle border border-white border-2 shadow-sm" style={{ width: '12px', height: '12px' }}></div>
        </div>
    );

    // Styles partagés entre <textarea> et <div> d'affichage du titre.
    // Maintenus identiques pour garantir un rendu pixel-perfect dans tous les modes.
    const titleTextStyle: React.CSSProperties = {
        fontSize: `${card.titleFontSize || 14}px`,
        color: card.titleColor || '#000000',
        fontWeight: (card.isTitleBold ?? true) ? 'bold' : 'normal',
        fontFamily: globalFont === 'inherit' ? 'inherit' : globalFont,
        textAlign: 'center',
        lineHeight: 1.2,
        width: '100%',
        margin: 0,
        padding: 0,
    };

    const borderWidth = card.borderWidth || 2;
    const borderColor = isTargeted ? '#198754' : '#333';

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
                data-card-id={card.id}
                className="card rounded-0"
                style={{
                    width: width,
                    height: totalHeight,
                    position: 'absolute',
                    zIndex: isSelected ? 1000 : zIndexBase,
                    backgroundColor: '#fff',
                    // borderWidth CONSTANT — ne change jamais avec la sélection.
                    // Un changement de borderWidth modifie la largeur intérieure et
                    // provoque un re-wrapping du texte, donc une variation de hauteur du titre.
                    borderWidth: `${borderWidth}px`,
                    borderStyle: 'solid',
                    borderColor: borderColor,
                    // outline pour l'indicateur de sélection : n'affecte pas le layout.
                    outline: isSelected && isEditable ? '2px solid #0d6efd' : 'none',
                    outlineOffset: '-1px',
                    boxShadow: isTargeted
                        ? '0 0 10px rgba(25, 135, 84, 0.5)'
                        : isSelected
                            ? '0 5px 15px rgba(0,0,0,0.2)'
                            : '0 2px 5px rgba(0,0,0,0.1)',
                    pointerEvents: blockInteractions ? 'none' : 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'visible'
                }}
                onClick={(e) => { e.stopPropagation(); if (isEditable) onSelect(); }}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                onContextMenu={(e) => {
                    if (isEditable) {
                        e.preventDefault();
                        onSelect();
                        onOpenProperties();
                    }
                }}
            >
                {renderHandle("top-50 start-100 translate-middle", { right: '-24px' })}
                {renderHandle("top-50 start-0 translate-middle", { left: '-24px' })}
                {renderHandle("top-0 start-50 translate-middle", { top: '-24px' })}
                {renderHandle("top-100 start-50 translate-middle", { bottom: '-24px' })}

                {/* Bouton de propriétés - Zone étendue */}
                {isEditable && (isSelected || isHovered) && (
                    <div className="position-absolute" style={{ right: '-40px', top: '0', width: '40px', height: '100%', zIndex: 1100 }}>
                        <button
                            className="btn btn-sm btn-light border shadow-sm p-0 px-1"
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onOpenProperties(); }}
                            onMouseDown={(e) => e.stopPropagation()}
                            title="Propriétés"
                        >
                            <i className="bi bi-three-dots-vertical"></i>
                        </button>
                    </div>
                )}

                {card.hasTitle && (
                    // padding vertical : espace égal haut + bas → centrage naturel.
                    // borderBottom CONSTANT pour ne pas modifier la largeur intérieure.
                    // La couleur change avec la sélection mais pas la largeur.
                    <div
                        className={`card-header-wrapper rounded-0 d-flex justify-content-center align-items-center bg-white ${isEditable ? 'drag-handle' : ''}`}
                        style={{
                            cursor: isEditable ? 'move' : 'default',
                            padding: `${card.titlePadding ?? 5}px 4px`,
                            borderBottom: `${borderWidth}px solid ${isSelected && isEditable ? '#0d6efd' : borderColor}`
                        }}
                    >
                        {isEditable ? (
                            // Mode édition : textarea interactif, mesure scrollHeight.
                            <textarea
                                ref={titleInputRef}
                                rows={1}
                                className="border-0 bg-transparent"
                                value={card.title}
                                onChange={(e) => onUpdate(card.id, { title: e.target.value })}
                                style={{
                                    ...titleTextStyle,
                                    boxShadow: 'none',
                                    resize: 'none',
                                    overflow: 'hidden',
                                    boxSizing: 'border-box',
                                    minHeight: '0',
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                            />
                        ) : (
                            // Mode canvas / visualisation / PDF :
                            // <div> rendu de façon identique par le navigateur ET par html2canvas.
                            // Un <textarea> readOnly peut être capturé de manière incohérente par
                            // html2canvas, causant un texte tronqué ou mal positionné dans le PDF.
                            <div
                                ref={titleDisplayRef}
                                style={{
                                    ...titleTextStyle,
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-word',
                                    overflowWrap: 'break-word',
                                    userSelect: 'none',
                                }}
                            >
                                {card.title}
                            </div>
                        )}
                    </div>
                )}

                <div
                    className={`card-body p-0 d-flex align-items-center justify-content-center bg-white overflow-hidden position-relative ${isEditable ? 'drag-handle' : ''}`}
                    style={{ cursor: isEditable ? 'move' : 'default', flex: 1 }}
                    onDoubleClick={() => isEditable && onImageClick(card.id)}
                >
                    {card.imageUrl
                        ? <img src={card.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />
                        : <div className="text-center text-muted opacity-50"><i className="bi bi-image fs-1"></i></div>
                    }
                </div>

                {isSelected && isEditable && (
                    <div
                        className="position-absolute bg-white border border-primary shadow-sm"
                        style={{ width: '16px', height: '16px', right: '-8px', bottom: '-8px', cursor: 'nwse-resize', zIndex: 1300, pointerEvents: 'auto' }}
                        onMouseDown={handleResizeStart}
                    ></div>
                )}
            </div>
        </Draggable>
    );
};

export default CardNode;
