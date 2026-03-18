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
