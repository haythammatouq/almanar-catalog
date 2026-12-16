import { describe, expect, it } from "vitest";
import { clamp, frameAt, mixHex, progressIn } from "@/lib/motion-math";

describe("motion maths", () => {
  it("clamps", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-1, 0, 1)).toBe(0);
    expect(clamp(0.3, 0, 1)).toBe(0.3);
  });
  it("maps progress inside a range and clamps outside it", () => {
    expect(progressIn(0.5, 0.4, 0.6)).toBeCloseTo(0.5);
    expect(progressIn(0.1, 0.4, 0.6)).toBe(0);
    expect(progressIn(1, 0.4, 0.6)).toBe(1);
    expect(progressIn(0.5, 0.5, 0.5)).toBe(1);
  });
  it("picks an integer frame in [first, last]", () => {
    expect(frameAt(0, 133, 205)).toBe(133);
    expect(frameAt(1, 133, 205)).toBe(205);
    expect(frameAt(0.5, 133, 205)).toBe(169);
    expect(frameAt(-2, 133, 205)).toBe(133);
    expect(frameAt(9, 133, 205)).toBe(205);
  });
  it("mixes hex colours", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixHex("#B5523B", "#1F6F6B", 0)).toBe("#b5523b");
    expect(mixHex("#B5523B", "#1F6F6B", 1)).toBe("#1f6f6b");
    expect(mixHex("#000000", "#ffffff", 3)).toBe("#ffffff");
  });
});
