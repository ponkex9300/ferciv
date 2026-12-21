import { describe, expect, it } from "vitest";
import {
  appendMeasuredSegment,
  createPlanViewport,
  getNiceScaleBarLength,
  removePlanMeasurements,
  snapDirection,
} from "./planBuilder";
import type { Measurement, Plan } from "../types";

const emptyPlan: Plan = { walls: [], unit: "m" };

function measurement(id: string, length: number, label = id): Measurement {
  return {
    id,
    photoId: "photo",
    pointA: { x: 0, y: 0 },
    pointB: { x: 1, y: 0 },
    realLengthMeters: length,
    uncertaintyMeters: 0.01,
    label,
  };
}

describe("plan builder", () => {
  it("snaps a drag vector to its nearest horizontal or vertical axis", () => {
    expect(snapDirection({ x: 4, y: 2 })).toEqual({ x: 1, y: 0 });
    expect(snapDirection({ x: -1, y: 8 })).toEqual({ x: 0, y: 1 });
    expect(snapDirection({ x: -9, y: 1 })).toEqual({ x: -1, y: 0 });
  });

  it("appends measured walls at the prior endpoint with their measured lengths", () => {
    const first = appendMeasuredSegment(
      emptyPlan,
      measurement("m1", 3, "Pared A"),
      { x: 4, y: 1 },
      "s1",
    );
    const second = appendMeasuredSegment(
      first,
      measurement("m2", 2, "Pared B"),
      { x: 3, y: 8 },
      "s2",
    );

    expect(first.walls[0].end).toEqual({ x: 3, y: 0 });
    expect(second.walls[1].start).toEqual(first.walls[0].end);
    expect(second.walls[1].end).toEqual({ x: 3, y: 2 });
    expect(second.walls[1].uncertaintyMeters).toBe(0.01);
  });

  it("reconnects the remaining chain when a source measurement is removed", () => {
    const first = appendMeasuredSegment(emptyPlan, measurement("m1", 3), { x: 1, y: 0 }, "s1");
    const second = appendMeasuredSegment(first, measurement("m2", 2), { x: 3, y: 8 }, "s2");
    const third = appendMeasuredSegment(second, measurement("m3", 1), { x: 8, y: 2 }, "s3");
    const rebuilt = removePlanMeasurements(third, new Set(["m2"]));

    expect(rebuilt.walls).toHaveLength(2);
    expect(rebuilt.walls[1].start).toEqual(rebuilt.walls[0].end);
    expect(rebuilt.walls[1].lengthMeters).toBe(1);
  });

  it("maps plan coordinates into a view and back without changing them", () => {
    const plan = appendMeasuredSegment(emptyPlan, measurement("m1", 3), { x: 1, y: 0 }, "s1");
    const viewport = createPlanViewport(plan);
    const point = { x: 1.25, y: -0.75 };

    expect(viewport.fromViewPoint(viewport.toViewPoint(point)).x).toBeCloseTo(point.x);
    expect(viewport.fromViewPoint(viewport.toViewPoint(point)).y).toBeCloseTo(point.y);
  });

  it("chooses a readable 1-2-5 graphical scale length", () => {
    expect(getNiceScaleBarLength(8)).toBe(5);
    expect(getNiceScaleBarLength(0.8)).toBe(0.5);
  });
});
