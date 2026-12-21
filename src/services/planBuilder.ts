import { distanceBetweenPoints } from "../utils/geometry";
import type { Measurement, Plan, Point2D, Segment } from "../types";

export interface PlanBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface PlanViewport {
  width: number;
  height: number;
  scale: number;
  toViewPoint: (point: Point2D) => Point2D;
  fromViewPoint: (point: Point2D) => Point2D;
}

export interface SegmentDimensionGeometry {
  start: Point2D;
  end: Point2D;
  dimensionStart: Point2D;
  dimensionEnd: Point2D;
  labelPoint: Point2D;
  extensionStart: Point2D;
  extensionEnd: Point2D;
}

export function getPlanAnchor(plan: Plan): Point2D {
  return plan.walls.at(-1)?.end ?? { x: 0, y: 0 };
}

export function snapDirection(vector: Point2D): Point2D {
  if (!Number.isFinite(vector.x) || !Number.isFinite(vector.y)) {
    throw new RangeError("La dirección del segmento no es válida.");
  }
  if (Math.abs(vector.x) >= Math.abs(vector.y)) {
    return { x: Math.sign(vector.x) || 1, y: 0 };
  }
  return { x: 0, y: Math.sign(vector.y) || 1 };
}

export function appendMeasuredSegment(
  plan: Plan,
  measurement: Measurement,
  directionTarget: Point2D,
  segmentId: string,
): Plan {
  if (!Number.isFinite(measurement.realLengthMeters) || measurement.realLengthMeters <= 0) {
    throw new RangeError("La medida seleccionada debe ser mayor que cero.");
  }
  if (!Number.isFinite(measurement.uncertaintyMeters) || measurement.uncertaintyMeters < 0) {
    throw new RangeError("La incertidumbre de la medida no es válida.");
  }
  if (plan.walls.some((wall) => wall.measurementId === measurement.id)) {
    throw new Error("Esta medida ya forma parte del plano.");
  }

  const start = getPlanAnchor(plan);
  const direction = snapDirection({
    x: directionTarget.x - start.x,
    y: directionTarget.y - start.y,
  });
  const end = {
    x: start.x + direction.x * measurement.realLengthMeters,
    y: start.y + direction.y * measurement.realLengthMeters,
  };
  const segment: Segment = {
    id: segmentId,
    measurementId: measurement.id,
    start,
    end,
    lengthMeters: measurement.realLengthMeters,
    uncertaintyMeters: measurement.uncertaintyMeters,
    label: measurement.label,
  };

  return { ...plan, walls: [...plan.walls, segment] };
}

export function removePlanMeasurements(plan: Plan, measurementIds: ReadonlySet<string>): Plan {
  const keptSegments = plan.walls.filter((wall) => !measurementIds.has(wall.measurementId));
  if (keptSegments.length === plan.walls.length) return plan;

  let start: Point2D = { x: 0, y: 0 };
  const walls = keptSegments.map((wall) => {
    const direction = snapDirection({
      x: wall.end.x - wall.start.x,
      y: wall.end.y - wall.start.y,
    });
    const end = {
      x: start.x + direction.x * wall.lengthMeters,
      y: start.y + direction.y * wall.lengthMeters,
    };
    const rebuilt = { ...wall, start, end };
    start = end;
    return rebuilt;
  });

  return { ...plan, walls };
}

export function getPlanBounds(plan: Plan): PlanBounds {
  if (plan.walls.length === 0) {
    return { minX: -5, minY: -4, maxX: 5, maxY: 4 };
  }

  const points = plan.walls.flatMap((wall) => [wall.start, wall.end]);
  const rawMinX = Math.min(...points.map((point) => point.x));
  const rawMaxX = Math.max(...points.map((point) => point.x));
  const rawMinY = Math.min(...points.map((point) => point.y));
  const rawMaxY = Math.max(...points.map((point) => point.y));
  const padding = Math.max((Math.max(rawMaxX - rawMinX, rawMaxY - rawMinY) || 1) * 0.12, 0.5);

  return {
    minX: rawMinX - padding,
    minY: rawMinY - padding,
    maxX: rawMaxX + padding,
    maxY: rawMaxY + padding,
  };
}

export function createPlanViewport(
  plan: Plan,
  width = 1000,
  height = 650,
  padding = 55,
): PlanViewport {
  const bounds = getPlanBounds(plan);
  const scale = Math.min(
    (width - 2 * padding) / (bounds.maxX - bounds.minX),
    (height - 2 * padding) / (bounds.maxY - bounds.minY),
  );
  const offsetX = (width - (bounds.maxX - bounds.minX) * scale) / 2;
  const offsetY = (height - (bounds.maxY - bounds.minY) * scale) / 2;

  return {
    width,
    height,
    scale,
    toViewPoint(point) {
      return {
        x: offsetX + (point.x - bounds.minX) * scale,
        y: offsetY + (bounds.maxY - point.y) * scale,
      };
    },
    fromViewPoint(point) {
      return {
        x: bounds.minX + (point.x - offsetX) / scale,
        y: bounds.maxY - (point.y - offsetY) / scale,
      };
    },
  };
}

export function getSegmentDimensionGeometry(
  segment: Segment,
  viewport: PlanViewport,
  offsetPixels = 22,
): SegmentDimensionGeometry {
  const start = viewport.toViewPoint(segment.start);
  const end = viewport.toViewPoint(segment.end);
  const length = distanceBetweenPoints(start, end);
  const perpendicular =
    length > 0
      ? {
          x: (-(end.y - start.y) / length) * offsetPixels,
          y: ((end.x - start.x) / length) * offsetPixels,
        }
      : { x: 0, y: -offsetPixels };
  const dimensionStart = {
    x: start.x + perpendicular.x,
    y: start.y + perpendicular.y,
  };
  const dimensionEnd = {
    x: end.x + perpendicular.x,
    y: end.y + perpendicular.y,
  };

  return {
    start,
    end,
    dimensionStart,
    dimensionEnd,
    extensionStart: {
      x: start.x + perpendicular.x * 1.15,
      y: start.y + perpendicular.y * 1.15,
    },
    extensionEnd: {
      x: end.x + perpendicular.x * 1.15,
      y: end.y + perpendicular.y * 1.15,
    },
    labelPoint: {
      x: (dimensionStart.x + dimensionEnd.x) / 2,
      y: (dimensionStart.y + dimensionEnd.y) / 2,
    },
  };
}

export function getNiceScaleBarLength(maximumLengthMeters: number): number {
  if (!Number.isFinite(maximumLengthMeters) || maximumLengthMeters <= 0) {
    throw new RangeError("La longitud máxima de la escala debe ser positiva.");
  }
  const power = 10 ** Math.floor(Math.log10(maximumLengthMeters));
  for (const factor of [5, 2, 1]) {
    const candidate = factor * power;
    if (candidate <= maximumLengthMeters) return candidate;
  }
  return power / 10;
}
