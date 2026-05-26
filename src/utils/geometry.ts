import { GRID_SIZE } from '../constants';
import { Position } from '../types';

/**
 * Aligns a value to the nearest grid line.
 */
export const snapToGrid = (val: number): number => {
  return Math.round(val / GRID_SIZE) * GRID_SIZE;
};

/**
 * Calculates the distance between two points (Pythagorean theorem).
 */
export const getDistance = (p1: Position, p2: Position): number => {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
};

/**
 * Calculates the angle in degrees between two points.
 */
export const getAngle = (p1: Position, p2: Position): number => {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.atan2(dy, dx) * (180 / Math.PI);
};

/**
 * Calculates the bounding box (top-left x,y, width, height) based on a start and end drag point.
 * This is used for Rectangles, Circles, etc.
 */
export const getBoundingBox = (start: Position, current: Position) => {
  const x = Math.min(start.x, current.x);
  const y = Math.min(start.y, current.y);
  const width = Math.abs(current.x - start.x);
  const height = Math.abs(current.y - start.y);
  return { x, y, width, height };
};

/**
 * Calcul de l'intersection entre le centre d'un objet Fabric et une cible, pour accrocher aux bordures réelles (rectangle, cercle, triangle).
 */
export const getFabricBorderIntersection = (obj: any, pTarget: Position): Position => {
  const pCenter = obj.getCenterPoint();
  const type = obj.type || (obj.data && obj.data.type);

  if (type === 'group' && obj.getObjects) {
    const fabric = (window as any).fabric;
    if (fabric) {
      // Use the backmost child (index 0 in Fabric's z-order = background element).
      // We skip invisible marker helpers (arrowheads, etc.) and keep going up the
      // stack until we find a real drawable shape.
      const children: any[] = obj.getObjects();
      let bgChild: any = null;
      for (let i = 0; i < children.length; i++) {
        const childName = children[i].name || '';
        if (childName === 'startMarker' || childName === 'endMarker' || childName === 'arrowHead') continue;
        bgChild = children[i];
        break;
      }

      if (bgChild) {
        const fabric2 = (window as any).fabric;
        const matrix  = bgChild.calcTransformMatrix();

        // In Fabric.js, calcTransformMatrix() always places (0, 0) in local
        // space at the object's GEOMETRIC CENTRE, regardless of originX/originY.
        // The originX/originY properties affect only the TRANSLATION component
        // of the matrix (they shift "left"/"top" from origin-relative coords to
        // center-relative coords internally). We therefore always pass Point(0,0)
        // to obtain the child's center in canvas (world) coordinates.
        const childCenterAbs = fabric2.util.transformPoint(
          new fabric2.Point(0, 0),
          matrix
        );

        const childType    = bgChild.type || (bgChild.data && bgChild.data.type);
        const childStrokeW = bgChild.strokeWidth || 0;
        const w            = bgChild.width  || 0;
        const h            = bgChild.height || 0;

        // The matrix columns encode the composite (world-space) scale factors:
        //   col0 = [a, b] → scaleX magnitude = sqrt(a²+b²)
        //   col1 = [c, d] → scaleY magnitude = sqrt(c²+d²)
        const childScaleX = Math.sqrt(matrix[0] * matrix[0] + matrix[1] * matrix[1]);
        const childScaleY = Math.sqrt(matrix[2] * matrix[2] + matrix[3] * matrix[3]);
        const childAngle  = Math.atan2(matrix[1], matrix[0]) * (180 / Math.PI);

        const mockChild = {
          getCenterPoint : () => childCenterAbs,
          type           : childType,
          angle          : childAngle,
          strokeWidth    : childStrokeW,
          // Scaled dimensions = unscaled × world-space composite scale
          getScaledWidth : () => w * childScaleX,
          getScaledHeight: () => h * childScaleY
        };

        return getFabricBorderIntersection(mockChild, pTarget);
      }
    }
  }

  const strokeWidth = obj.strokeWidth || 0;
  const width = obj.getScaledWidth() + strokeWidth + 0.5;
  const height = obj.getScaledHeight() + strokeWidth + 0.5;

  let dx = pTarget.x - pCenter.x;
  let dy = pTarget.y - pCenter.y;

  if (dx === 0 && dy === 0) return pCenter;

  // Handle rotation by transforming target ray into local unrotated coordinates
  const angleRad = -(obj.angle || 0) * Math.PI / 180;
  const ldx = dx * Math.cos(angleRad) - dy * Math.sin(angleRad);
  const ldy = dx * Math.sin(angleRad) + dy * Math.cos(angleRad);

  let t = Infinity;

  if (type === 'circle') {
    // Ellipse intersection (generalized circle)
    // Formula: (x/a)^2 + (y/b)^2 = 1. We intersect with ray x = t*ldx, y = t*ldy.
    // (t*ldx/a)^2 + (t*ldy/b)^2 = 1  => t^2 * [(ldx/a)^2 + (ldy/b)^2] = 1
    const a = width / 2;
    const b = height / 2;
    const denom = (ldx / a) ** 2 + (ldy / b) ** 2;
    if (denom > 0) {
      t = Math.sqrt(1 / denom);
    } else {
      t = 0;
    }
  } else if (type === 'triangle') {
    // Triangle has 3 segments:
    // Top: (0, -h/2), Bottom-Right: (w/2, h/2), Bottom-Left: (-w/2, h/2)
    const v1 = { x: 0, y: -height / 2 };
    const v2 = { x: width / 2, y: height / 2 };
    const v3 = { x: -width / 2, y: height / 2 };

    // Helper to intersect ray (0,0)->(ldx,ldy) with segment A->B
    const getSegT = (A: Position, B: Position) => {
      const denom = ldx * (A.y - B.y) - ldy * (A.x - B.x);
      if (denom === 0) return Infinity; // Parallel
      const tRay = (A.x * (A.y - B.y) - A.y * (A.x - B.x)) / denom;
      const uSeg = (ldx * A.y - ldy * A.x) / denom;
      if (tRay > 0 && uSeg >= 0 && uSeg <= 1) return tRay;
      return Infinity;
    };

    const t1 = getSegT(v1, v2);
    const t2 = getSegT(v2, v3);
    const t3 = getSegT(v3, v1);

    const minT = Math.min(t1, t2, t3);
    if (minT !== Infinity) {
      t = minT;
    } else {
      // Fallback (shouldn't happen but safe)
      t = Math.min(Math.abs(ldx) > 0 ? (width / 2) / Math.abs(ldx) : Infinity, Math.abs(ldy) > 0 ? (height / 2) / Math.abs(ldy) : Infinity);
    }
  } else {
    // Rectangle / Image / Unknown
    const tx = Math.abs(ldx) > 0 ? (width / 2) / Math.abs(ldx) : Infinity;
    const ty = Math.abs(ldy) > 0 ? (height / 2) / Math.abs(ldy) : Infinity;
    t = Math.min(tx, ty);
  }

  // Convert local intersection back to global
  const localX = t * ldx;
  const localY = t * ldy;

  const reverseRad = (obj.angle || 0) * Math.PI / 180;
  const finalDx = localX * Math.cos(reverseRad) - localY * Math.sin(reverseRad);
  const finalDy = localX * Math.sin(reverseRad) + localY * Math.cos(reverseRad);

  return {
    x: pCenter.x + finalDx,
    y: pCenter.y + finalDy
  };
};
