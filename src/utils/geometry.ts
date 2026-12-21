import type { Point2D } from "../types";

export function distanceBetweenPoints(pointA: Point2D, pointB: Point2D): number {
  return Math.hypot(pointB.x - pointA.x, pointB.y - pointA.y);
}
