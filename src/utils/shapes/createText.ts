
const fabric = (window as any).fabric;

export const createText = (text: string, color: string, left: number, top: number, options?: any) => {
  return new fabric.IText(text, {
    left,
    top,
    fill: color,
    fontFamily: options?.fontFamily || 'Ubuntu',
    fontSize: options?.fontSize || 24,
    fontWeight: options?.fontWeight || 'normal',
    fontStyle: options?.fontStyle || 'normal',
    originX: 'center',
    originY: 'center',
    // Disable stroke for text to ensure clean rendering
    stroke: null,
    strokeWidth: 0,
    data: { type: 'text' }
  });
};
