
const fabric = (window as any).fabric;

export const createRectangle = (color: string, left: number, top: number, width: number = 100, height: number = 100) => {
  return new fabric.Rect({
    left,
    top,
    fill: '#ffffff',
    width,
    height,
    rx: 5, // rounded corners
    ry: 5,
    stroke: '#000000',
    strokeWidth: 2,
    strokeUniform: true,
    shadow: new fabric.Shadow({ color: 'rgba(0,0,0,0.2)', blur: 5, offsetX: 2, offsetY: 2 })
  });
};
