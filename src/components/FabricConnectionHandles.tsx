import React from 'react';

interface FabricConnectionHandlesProps {
    selectedObject: Record<string, any> | null;
    targetObject?: Record<string, any> | null;
    isEditable: boolean;
    onConnectStart: (id: string, e: React.MouseEvent) => void;
    onConnectEnd: (id: string) => void;
    isDrawingMode: boolean;
    onOpenProperties?: () => void;
    onDelete?: () => void;
    onUpdateLine?: (coords: { x1?: number, y1?: number, x2?: number, y2?: number }) => void;
    onSaveToHistory?: () => void;
}

const FabricConnectionHandles: React.FC<FabricConnectionHandlesProps> = ({
    selectedObject,
    targetObject,
    isEditable,
    onConnectStart,
    onConnectEnd,
    isDrawingMode,
    onOpenProperties,
    onDelete,
    onUpdateLine,
    onSaveToHistory
}) => {
    // Only show if editable and not drawing
    if (!isEditable || isDrawingMode) return null;

    const handleDragStart = (e: React.MouseEvent, extremity: 'start' | 'end') => {
        e.preventDefault();
        e.stopPropagation();

        if (onSaveToHistory) onSaveToHistory();

        // Capturer la position ABSOLUE de l'extrémité fixe UNE SEULE FOIS au début du glisser.
        // selectedObject.x1/y1/x2/y2 sont des coordonnées absolues du canvas
        // (calculées par FabricBoard.handleSelection via calcTransformMatrix).
        //
        // En conservant cette valeur constante tout au long du glisser, on garantit que
        // l'extrémité fixe ne bouge jamais — même si l'état interne de l'objet Fabric
        // est recalculé entre deux frames (ambiguïté coordonnées locales vs absolues).
        const fixedX = extremity === 'start'
            ? (selectedObject?.x2 as number ?? 0)
            : (selectedObject?.x1 as number ?? 0);
        const fixedY = extremity === 'start'
            ? (selectedObject?.y2 as number ?? 0)
            : (selectedObject?.y1 as number ?? 0);

        const container = document.getElementById('canvas-container');
        if (!container) return;

        const rect = container.getBoundingClientRect();

        const handleMouseMove = (moveEvent: MouseEvent) => {
            const x = Math.round(moveEvent.clientX - rect.left);
            const y = Math.round(moveEvent.clientY - rect.top);

            if (onUpdateLine) {
                if (extremity === 'start') {
                    // x1,y1 = position de la souris ; x2,y2 = extrémité fixe capturée
                    onUpdateLine({ x1: x, y1: y, x2: fixedX, y2: fixedY });
                } else {
                    // x1,y1 = extrémité fixe capturée ; x2,y2 = position de la souris
                    onUpdateLine({ x1: fixedX, y1: fixedY, x2: x, y2: y });
                }
            }
        };

        const handleMouseUp = () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    };


    // Determine which objects to show handles for
    const objectsToShow = [
        { obj: selectedObject, isTarget: false },
        // Don't show target handles if it's the same as selected
        { obj: (targetObject && targetObject.id !== selectedObject?.id) ? targetObject : null, isTarget: true }
    ].filter(item => 
        item.obj && 
        item.obj.id && 
        item.obj.oCoords && 
        (item.obj.count <= 1 || item.obj.type === 'activeSelection')
    );

    if (objectsToShow.length === 0) return null;

    const getMidpoints = (oCoords: any) => [
        // Top
        { x: (oCoords.tl.x + oCoords.tr.x) / 2, y: (oCoords.tl.y + oCoords.tr.y) / 2 },
        // Right
        { x: (oCoords.tr.x + oCoords.br.x) / 2, y: (oCoords.tr.y + oCoords.br.y) / 2 },
        // Bottom
        { x: (oCoords.bl.x + oCoords.br.x) / 2, y: (oCoords.bl.y + oCoords.br.y) / 2 },
        // Left
        { x: (oCoords.tl.x + oCoords.bl.x) / 2, y: (oCoords.tl.y + oCoords.bl.y) / 2 }
    ];

    const renderHandlesForObject = (item: { obj: any, isTarget: boolean }) => {
        const { obj, isTarget } = item;
        const isLine = obj.type === 'line';
        const midpoints = getMidpoints(obj.oCoords);

        return (
            <React.Fragment key={obj.id}>
                {/* Connection Points (only for shapes) */}
                {!isLine && midpoints.map((pt, i) => (
                    <div
                        key={`${obj.id}-pt-${i}`}
                        className="position-absolute translate-middle"
                        style={{
                            left: pt.x,
                            top: pt.y,
                            width: '20px',
                            height: '20px',
                            cursor: 'crosshair',
                            zIndex: 600,
                            pointerEvents: 'auto',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                        onMouseDown={(e) => {
                            e.stopPropagation();
                            onConnectStart(obj.id, e);
                        }}
                        onMouseUp={(e) => {
                            onConnectEnd(obj.id);
                        }}
                    >
                        <div className="bg-primary rounded-circle border border-white border-2 shadow flex-shrink-0" 
                             style={{ 
                                width: isTarget ? '16px' : '10px', 
                                height: isTarget ? '16px' : '10px',
                                transition: 'all 0.2s ease-in-out'
                             }}>
                        </div>
                    </div>
                ))}

                {/* Drag Handles & Trash Icon (only for selected lines) */}
                {isLine && !isTarget && (
                    <>
                        {/* Extrémité 1 Handle */}
                        <div
                            className="position-absolute translate-middle"
                            style={{
                                left: obj.x1,
                                top: obj.y1,
                                width: '24px',
                                height: '24px',
                                cursor: 'pointer',
                                zIndex: 603,
                                pointerEvents: 'auto',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                            onMouseDown={(e) => handleDragStart(e, 'start')}
                        >
                            <div className="bg-primary rounded-circle border border-white border-2 shadow"
                                 style={{ 
                                     width: '14px', 
                                     height: '14px',
                                     transition: 'transform 0.15s ease-in-out'
                                 }}
                                 onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.2)'}
                                 onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1.0)'}
                            >
                            </div>
                        </div>

                        {/* Extrémité 2 Handle */}
                        <div
                            className="position-absolute translate-middle"
                            style={{
                                left: obj.x2,
                                top: obj.y2,
                                width: '24px',
                                height: '24px',
                                cursor: 'pointer',
                                zIndex: 603,
                                pointerEvents: 'auto',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}
                            onMouseDown={(e) => handleDragStart(e, 'end')}
                        >
                            <div className="bg-primary rounded-circle border border-white border-2 shadow"
                                 style={{ 
                                     width: '14px', 
                                     height: '14px',
                                     transition: 'transform 0.15s ease-in-out'
                                 }}
                                 onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.2)'}
                                 onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1.0)'}
                            >
                            </div>
                        </div>

                        {/* Trash Icon */}
                        <div
                            className="position-absolute translate-middle"
                            style={{
                                left: (obj.x1 + obj.x2) / 2,
                                top: (obj.y1 + obj.y2) / 2,
                                pointerEvents: 'auto',
                                zIndex: 602
                            }}
                        >
                            <button
                                className="btn btn-sm btn-danger shadow-sm p-0 d-flex align-items-center justify-content-center"
                                style={{ width: '28px', height: '28px', borderRadius: '6px' }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (onDelete) onDelete();
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                title="Supprimer le trait"
                            >
                                <i className="bi bi-trash-fill" style={{ fontSize: '1rem' }}></i>
                            </button>
                        </div>
                    </>
                )}

                {/* 3-dots Menu (only for selected shapes) */}
                {!isLine && !isTarget && onOpenProperties && (
                    <div
                        className="position-absolute"
                        style={{
                            left: Math.max(...midpoints.map(p => p.x)) + 15,
                            top: Math.min(...midpoints.map(p => p.y)) - 5,
                            pointerEvents: 'auto',
                            zIndex: 601,
                            transform: 'translateY(-50%)'
                        }}
                    >
                        <button
                            className="btn btn-sm btn-light border shadow-sm p-0 px-1"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (onOpenProperties) onOpenProperties();
                            }}
                            onMouseDown={(e) => e.stopPropagation()}
                            title="Ouvrir les propriétés"
                        >
                            <i className="bi bi-three-dots-vertical"></i>
                        </button>
                    </div>
                )}
            </React.Fragment>
        );
    };

    return (
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2000 }}>
            {objectsToShow.map(item => renderHandlesForObject(item))}
        </div>
    );
};

export default FabricConnectionHandles;
