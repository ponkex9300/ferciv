import { distanceBetweenPoints } from "../utils/geometry";
import type { Point2D, ScaleReference } from "../types";

export interface ManualScaleInput {
  pointA: Point2D;
  pointB: Point2D;
  referenceLengthMeters: number;
  referenceLengthUncertaintyMeters: number;
  referenceLabel: string;
  pointSelectionTolerancePixels: number;
}

export interface MeasurementEstimate {
  pixelLength: number;
  realLengthMeters: number;
  uncertaintyMeters: number;
}

function assertPositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} debe ser un número mayor que cero.`);
  }
}

export function calculatePixelsPerMeter(
  referencePixels: number,
  referenceLengthMeters: number,
): number {
  assertPositive(referencePixels, "La longitud de referencia en píxeles");
  assertPositive(referenceLengthMeters, "La longitud real de referencia");
  return referencePixels / referenceLengthMeters;
}

export function createManualScale(input: ManualScaleInput): ScaleReference {
  const referencePixels = distanceBetweenPoints(input.pointA, input.pointB);
  const pixelsPerMeter = calculatePixelsPerMeter(referencePixels, input.referenceLengthMeters);
  assertPositive(input.pointSelectionTolerancePixels, "La tolerancia de selección");
  if (
    !Number.isFinite(input.referenceLengthUncertaintyMeters) ||
    input.referenceLengthUncertaintyMeters < 0 ||
    input.referenceLengthUncertaintyMeters >= input.referenceLengthMeters
  ) {
    throw new RangeError(
      "La incertidumbre de la referencia debe ser no negativa y menor que su longitud.",
    );
  }

  const referencePixelUncertainty = 2 * input.pointSelectionTolerancePixels;
  if (referencePixelUncertainty >= referencePixels) {
    throw new RangeError(
      "Los puntos de referencia están demasiado cerca para una calibración fiable.",
    );
  }

  const referenceLabel = input.referenceLabel.trim();
  if (!referenceLabel) {
    throw new Error("Describe el objeto usado como referencia.");
  }

  return {
    method: "manual",
    pixelsPerMeter,
    referenceLabel,
    referenceLengthMeters: input.referenceLengthMeters,
    referenceLengthUncertaintyMeters: input.referenceLengthUncertaintyMeters,
    referencePixels,
    referencePixelUncertainty,
  };
}

export function estimateRealLength(
  pointA: Point2D,
  pointB: Point2D,
  scale: ScaleReference,
  pointSelectionTolerancePixels: number,
): MeasurementEstimate {
  const pixelLength = distanceBetweenPoints(pointA, pointB);
  assertPositive(pixelLength, "La distancia entre los puntos");
  assertPositive(scale.pixelsPerMeter, "La escala de la fotografía");
  assertPositive(pointSelectionTolerancePixels, "La tolerancia de selección");
  assertPositive(scale.referencePixels, "La longitud de referencia en píxeles");
  assertPositive(scale.referenceLengthMeters, "La longitud real de referencia");
  if (
    !Number.isFinite(scale.referenceLengthUncertaintyMeters) ||
    scale.referenceLengthUncertaintyMeters < 0 ||
    scale.referenceLengthUncertaintyMeters >= scale.referenceLengthMeters ||
    !Number.isFinite(scale.referencePixelUncertainty) ||
    scale.referencePixelUncertainty < 0 ||
    scale.referencePixelUncertainty >= scale.referencePixels
  ) {
    throw new RangeError("La incertidumbre de calibración no es válida.");
  }

  const realLengthMeters = pixelLength / scale.pixelsPerMeter;
  const distancePixelUncertainty = 2 * pointSelectionTolerancePixels;
  const minimumMeasuredPixels = Math.max(0, pixelLength - distancePixelUncertainty);
  const maximumMeasuredPixels = pixelLength + distancePixelUncertainty;
  const minimumReferencePixels = scale.referencePixels - scale.referencePixelUncertainty;
  const maximumReferencePixels = scale.referencePixels + scale.referencePixelUncertainty;
  const minimumReferenceLength =
    scale.referenceLengthMeters - scale.referenceLengthUncertaintyMeters;
  const maximumReferenceLength =
    scale.referenceLengthMeters + scale.referenceLengthUncertaintyMeters;

  const minimumRealLength =
    (minimumMeasuredPixels * minimumReferenceLength) / maximumReferencePixels;
  const maximumRealLength =
    (maximumMeasuredPixels * maximumReferenceLength) / minimumReferencePixels;

  return {
    pixelLength,
    realLengthMeters,
    uncertaintyMeters: Math.max(
      realLengthMeters - minimumRealLength,
      maximumRealLength - realLengthMeters,
    ),
  };
}
