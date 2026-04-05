
import { updateGroupMarkers } from './updateGroupMarkers';

const fabric = (window as any).fabric;

export const createArrow = (color: string, left: number, top: number, width: number = 100, rotation: number = 0) => {
  const strokeW = 30;
  
  const line = new fabric.Line([0, 0, width, 0], {
    stroke: color || '#000000',
    strokeWidth: strokeW,
    strokeUniform: true,
    strokeLineCap: 'round',
    originX: 'left',
    originY: 'center',
    name: 'line'
  });

  const group = new fabric.Group([line], {
    left,
    top,
    angle: rotation,
    originX: 'left',
    originY: 'center',
    hasControls: true,
    hasBorders: true,
    padding: 10,
    // @ts-ignore
    data: { type: 'arrow', endMarker: 'arrow', startMarker: 'none', strokeWidth: strokeW, strokeColor: color || '#000000', markerSize: 60 }
  });

  updateGroupMarkers(group, 'none', 'arrow', color || '#000000', 60);

  return group;
};
