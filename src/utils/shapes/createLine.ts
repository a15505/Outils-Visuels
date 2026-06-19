const fabric = (window as any).fabric;

export const createLine = (color: string, left: number, top: number, width: number = 100) => {
  return new fabric.Line([0, 0, width, 0], {
    left,
    top,
    stroke: color || '#000000',
    strokeWidth: 2,
    strokeUniform: true,
    strokeLineCap: 'round',
    originX: 'left',
    originY: 'center',
    // @ts-ignore
    data: { type: 'line' },
    hasControls: true,
    hasBorders: true,
    padding: 10,
    lockScalingY: true
  });
  
  line.setControlsVisibility({
    mt: false,
    mb: false,
  });
  
  return line;
};
