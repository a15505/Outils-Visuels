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
}

const FabricConnectionHandles: React.FC<FabricConnectionHandlesProps> = ({
    selectedObject,
    targetObject,
    isEditable,
    onConnectStart,
    onConnectEnd,
    isDrawingMode,
    onOpenProperties,
    onDelete
}) => {
    // Only show if editable and not drawing
    if (!isEditable || isDrawingMode) return null;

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
                            e.stopPropagation();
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

                {/* Trash Icon (only for selected lines) */}
                {isLine && !isTarget && (
                    <div
                        className="position-absolute translate-middle"
                        style={{
                            left: (midpoints[0].x + midpoints[2].x) / 2,
                            top: (midpoints[0].y + midpoints[2].y) / 2,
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
                            title="Supprimer le connecteur"
                        >
                            <i className="bi bi-trash-fill" style={{ fontSize: '1rem' }}></i>
                        </button>
                    </div>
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
