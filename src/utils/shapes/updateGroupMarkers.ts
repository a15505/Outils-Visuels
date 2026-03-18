
import { MarkerType } from '../../types';
import { createMarkerObject } from './markerUtils';

export const updateGroupMarkers = (
    group: any, 
    startType: MarkerType, 
    endType: MarkerType, 
    color: string, 
    size: number
) => {
    // 1. Save current rotation state to prevent bounding box distortion
    const savedAngle = group.angle;
    const savedLeft = group.left;
    const savedTop = group.top;

    // 2. Reset angle to 0 for accurate geometric calculations
    group.set({ angle: 0 });

    const objects = group.getObjects();
    const line = objects.find((o: any) => o.type === 'line' || o.name === 'line');
    
    if (!line) {
        group.set({ angle: savedAngle });
        return;
    }

    line.set({ strokeLineCap: 'butt', stroke: color });

    const startX = line.left;
    const endX = line.left + line.width;

    const toRemove: any[] = [];
    group.forEachObject((o: any) => {
        if (o.name === 'startMarker' || o.name === 'endMarker' || o.name === 'arrowHead') {
            toRemove.push(o);
        }
    });

    toRemove.forEach(o => group.remove(o));

    if (startType !== 'none') {
        const marker = createMarkerObject(startType, color, startX - size / 2, -90, size, 'startMarker');
        if (marker) group.add(marker);
    }

    if (endType !== 'none') {
        const marker = createMarkerObject(endType, color, endX + size / 2, 90, size, 'endMarker');
        if (marker) group.add(marker);
    }
    
    // 9. Recalculate Group Dimensions & Centering (Critical step)
    // This must happen while angle is 0
    group.addWithUpdate(); 

    // 10. Restore Rotation and Position
    group.set({ 
        angle: savedAngle,
        left: savedLeft,
        top: savedTop
    });
    
    group.setCoords(); // Refresh interaction handles
    group.dirty = true;
    
    if(group.canvas) group.canvas.requestRenderAll();
};
