
import { MarkerType } from '../../types';

const fabric = (window as any).fabric;

export const createMarkerObject = (type: MarkerType, color: string, left: number, angleOffset: number, size: number, name: string) => {
    // Shared options for perfect alignment
    // originX/Y: center ensures the 'left' and 'top' coordinates refer to the center of the marker
    const commonOptions = {
        fill: color,
        left: left,
        top: 0, // Always center vertically on the line (which is at y=0 in the group)
        originX: 'center',
        originY: 'center',
        name: name,
        strokeWidth: 0 // Remove stroke to avoid alignment issues
    };

    if (type === 'arrow') {
        return new fabric.Triangle({
            ...commonOptions,
            width: size, 
            height: size, 
            angle: angleOffset,
            centeredRotation: true
        } as any);
    } else if (type === 'circle') {
        return new fabric.Circle({
            ...commonOptions,
            // Radius is half the size. 
            // Important: Fabric Circle logic with originX: center works perfectly with radius.
            radius: size / 2,
        } as any);
    }
    return null;
};
