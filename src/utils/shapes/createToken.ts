
const fabric = (window as any).fabric;

export const createToken = (color: string, left: number, top: number) => {
  // 1. Background Circle
  const circle = new fabric.Circle({
    radius: 25,
    fill: '#ffffff',
    stroke: '#000000',
    strokeWidth: 2,
    strokeUniform: true,
    originX: 'center',
    originY: 'center',
    shadow: new fabric.Shadow({ color: 'rgba(0,0,0,0.3)', blur: 3, offsetX: 1, offsetY: 1 }),
    // @ts-ignore
    name: 'tokenBase'
  } as any);

  // 2. Avatar Icon (using generic text icon for simplicity/performance)
  const icon = new fabric.Text('👤', {
    fontFamily: 'Arial',
    fontSize: 24,
    fill: '#ffffff',
    originX: 'center',
    originY: 'center',
    top: -2 
  });

  // 3. Name Label
  const text = new fabric.IText('Joueur', {
    fontFamily: 'Helvetica, Arial, sans-serif',
    fontSize: 14,
    fill: '#333333',
    originX: 'center',
    originY: 'top',
    top: 30, // Positioned below the circle
    fontWeight: 'bold',
    // @ts-ignore
    name: 'tokenLabel' // IMPORTANT: Identifier for updating text
  } as any);

  // Group them
  const group = new fabric.Group([circle, icon, text], {
    left,
    top,
    hasControls: true,
    hasBorders: true,
    subTargetCheck: true,
    // @ts-ignore
    data: { type: 'token' } // Helper tag
  } as any);

  return group;
};
