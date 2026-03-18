import React from 'react';

interface FabricConnectionHandlesProps {
    selectedObject: Record<string, any> | null;
    isEditable: boolean;
    onConnectStart: (id: string, e: React.MouseEvent) => void;
    onConnectEnd: (id: string) => void;
    isDrawingMode: boolean;
}

const FabricConnectionHandles: React.FC<FabricConnectionHandlesProps> = ({
    selectedObject,
    isEditable,
    onConnectStart,
    onConnectEnd,
    isDrawingMode
}) => {
    // Only show handles if there is an active single shape with coordinates, and not in drawing mode
    if (!isEditable || isDrawingMode || !selectedObject || selectedObject.count > 1 || !selectedObject.id || !selectedObject.oCoords) {
        return null;
    }

    const oCoords = selectedObject.oCoords;
    
    // Determine the 4 midpoints of the bounding box edges from oCoords (tl, tr, bl, br)
    const points = [
        // Top midpoint
        { x: (oCoords.tl.x + oCoords.tr.x) / 2, y: (oCoords.tl.y + oCoords.tr.y) / 2 },
        // Right midpoint
        { x: (oCoords.tr.x + oCoords.br.x) / 2, y: (oCoords.tr.y + oCoords.br.y) / 2 },
        // Bottom midpoint
        { x: (oCoords.bl.x + oCoords.br.x) / 2, y: (oCoords.bl.y + oCoords.br.y) / 2 },
        // Left midpoint
        { x: (oCoords.tl.x + oCoords.bl.x) / 2, y: (oCoords.tl.y + oCoords.bl.y) / 2 }
    ];

    const renderHandle = (point: {x: number, y: number}, index: number) => (
        <div
            key={index}
            className="position-absolute translate-middle"
            style={{ 
                left: point.x, 
                top: point.y,
                width: '18px', 
                height: '18px', 
                cursor: 'crosshair',
                zIndex: 600,
                pointerEvents: 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}
            onMouseDown={(e) => {
                e.stopPropagation(); 
                onConnectStart(selectedObject.id as string, e);
            }}
            onMouseUp={(e) => {
                 e.stopPropagation();
                 onConnectEnd(selectedObject.id as string);
            }}
        >
            <div className="bg-primary rounded-circle border border-white border-2 shadow flex-shrink-0" style={{ width: '10px', height: '10px' }}></div>
        </div>
    );

    return (
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 600 }}>
            {points.map((pt, i) => renderHandle(pt, i))}
        </div>
    );
};

export default FabricConnectionHandles;
