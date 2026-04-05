
const fabric = (window as any).fabric;

export const createTriangle = (color: string, left: number, top: number, width: number = 100, height: number = 100) => {
  return new fabric.Triangle({
    left,
    top,
    fill: '#ffffff',
    width,
    height,
    stroke: '#000000',
    strokeWidth: 2,
    strokeUniform: true
  });
};
