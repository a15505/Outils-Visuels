
const fabric = (window as any).fabric;

export const createCircle = (color: string, left: number, top: number, radius: number = 50) => {
  return new fabric.Circle({
    left,
    top,
    fill: '#ffffff',
    radius,
    stroke: '#000000',
    strokeWidth: 2,
    strokeUniform: true
  });
};
