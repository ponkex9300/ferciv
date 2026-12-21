import { describe, expect, it } from "vitest";
import { calculatePixelsPerMeter, createManualScale, estimateRealLength } from "./scale";

const calibration = {
  pointA: { x: 100, y: 100 },
  pointB: { x: 1100, y: 100 },
  referenceLengthMeters: 2,
  referenceLengthUncertaintyMeters: 0.005,
  referenceLabel: "Regla verificada",
  pointSelectionTolerancePixels: 2,
};

describe("scale calibration and estimates", () => {
  it("calculates the pixel-to-meter ratio", () => {
    expect(calculatePixelsPerMeter(1000, 2)).toBe(500);
  });

  it("creates a manual calibration with explicit reference uncertainty", () => {
    const scale = createManualScale(calibration);

    expect(scale.method).toBe("manual");
    expect(scale.pixelsPerMeter).toBe(500);
    expect(scale.referenceLengthUncertaintyMeters).toBe(0.005);
    expect(scale.referencePixelUncertainty).toBe(4);
  });

  it("estimates length with a conservative nonzero uncertainty bound", () => {
    const scale = createManualScale(calibration);
    const estimate = estimateRealLength({ x: 200, y: 200 }, { x: 300, y: 200 }, scale, 2);

    expect(estimate.pixelLength).toBe(100);
    expect(estimate.realLengthMeters).toBeCloseTo(0.2);
    expect(estimate.uncertaintyMeters).toBeGreaterThan(0);

    const minimumPossible =
      (96 * 1.995) / (scale.referencePixels + scale.referencePixelUncertainty);
    const maximumPossible =
      (104 * 2.005) / (scale.referencePixels - scale.referencePixelUncertainty);
    expect(estimate.realLengthMeters - estimate.uncertaintyMeters).toBeLessThanOrEqual(
      minimumPossible,
    );
    expect(estimate.realLengthMeters + estimate.uncertaintyMeters).toBeGreaterThanOrEqual(
      maximumPossible,
    );
  });

  it("rejects a reference span too small for the touch tolerance", () => {
    expect(() =>
      createManualScale({
        ...calibration,
        pointB: { x: 103, y: 100 },
        pointSelectionTolerancePixels: 2,
      }),
    ).toThrow(/demasiado cerca/);
  });
});
