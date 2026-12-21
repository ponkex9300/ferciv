import { describe, expect, it } from "vitest";
import { distanceBetweenPoints } from "./geometry";

describe("distanceBetweenPoints", () => {
  it("calculates pixel distance for horizontal, vertical, and diagonal points", () => {
    expect(distanceBetweenPoints({ x: 2, y: 3 }, { x: 12, y: 3 })).toBe(10);
    expect(distanceBetweenPoints({ x: 2, y: 3 }, { x: 2, y: 15 })).toBe(12);
    expect(distanceBetweenPoints({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("returns zero when both points are the same", () => {
    expect(distanceBetweenPoints({ x: 7, y: 9 }, { x: 7, y: 9 })).toBe(0);
  });
});
