const fabric = (window as any).fabric;

// Custom overriding to draw an actual box for IText with padding
if (fabric && fabric.IText && !fabric.IText.prototype._customBoxDrawn) {
  fabric.IText.prototype._customBoxDrawn = true;
  const originalDrawObject = fabric.IText.prototype.drawObject;
  fabric.IText.prototype.drawObject = function(ctx: any) {
    if (this.strokeWidth > 0 || this.backgroundColor) {
      ctx.save();
      const p = this.textPadding || 0;
      
      const w = this.width + p * 2;
      const h = this.height + p * 2;
      const x = -this.width / 2 - p;
      const y = -this.height / 2 - p;
      
      ctx.beginPath();
      if (this.rx || this.ry) {
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, this.rx || 0);
        else ctx.rect(x, y, w, h);
      } else {
        ctx.rect(x, y, w, h);
      }
      
      if (this.backgroundColor) {
        ctx.fillStyle = this.backgroundColor;
        ctx.fill();
      }
      if (this.stroke && this.strokeWidth > 0) {
        ctx.lineWidth = this.strokeWidth;
        ctx.strokeStyle = this.stroke;
        ctx.stroke();
      }
      ctx.restore();
    }
    
    // Temporarily disable the normal background rendering so we don't draw it twice
    const tempBg = this.backgroundColor;
    const tempStrokeWidth = this.strokeWidth;
    this.backgroundColor = '';
    // Also disable the inline text stroke, because our stroke belongs to the box now!
    this.strokeWidth = 0; 
    
    originalDrawObject.call(this, ctx);
    
    this.backgroundColor = tempBg;
    this.strokeWidth = tempStrokeWidth;
  };
}

export const createText = (text: string, color: string, left: number, top: number, options?: any) => {
  return new fabric.IText(text, {
    left,
    top,
    fill: color,
    fontFamily: options?.fontFamily || 'Ubuntu',
    fontSize: options?.fontSize || 24,
    fontWeight: options?.fontWeight || 'normal',
    fontStyle: options?.fontStyle || 'normal',
    textAlign: 'center',
    originX: 'center',
    originY: 'center',
    rx: 5,
    ry: 5,
    stroke: '#000000',
    strokeWidth: 0,
    backgroundColor: '',
    textPadding: 0,
    objectCaching: false,
    data: { type: 'text' }
  });
};
