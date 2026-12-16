import { describe, expect, it } from "vitest";
import { hexToRgb, luminance, palette, paletteColors, searchPalette } from "@/content/palette";

describe("palette", () => {
  it("has 12 families of 10 colours", () => {
    expect(palette).toHaveLength(12);
    for (const f of palette) expect(f.colors).toHaveLength(10);
    expect(paletteColors).toHaveLength(120);
  });

  it("uses valid, unique codes, ids and names", () => {
    const hexes = paletteColors.map((c) => c.hex.toUpperCase());
    for (const h of hexes) expect(h).toMatch(/^#[0-9A-F]{6}$/);
    expect(new Set(hexes).size).toBe(hexes.length);
    expect(new Set(paletteColors.map((c) => c.id)).size).toBe(120);
    expect(new Set(paletteColors.map((c) => c.name.ar)).size).toBe(120);
    expect(new Set(paletteColors.map((c) => c.name.en)).size).toBe(120);
  });

  it("orders each family from light to dark", () => {
    for (const f of palette) {
      const first = luminance(f.colors[0].hex), last = luminance(f.colors[9].hex);
      expect(first).toBeGreaterThan(last);
    }
  });

  it("converts hex to rgb", () => {
    expect(hexToRgb("#B5523B")).toBe("181, 82, 59");
    expect(hexToRgb("#000000")).toBe("0, 0, 0");
  });

  it("searches Arabic (hamza-insensitive), English, family and code", () => {
    expect(searchPalette("تيراكوتا").map((c) => c.hex)).toContain("#B5523B");
    expect(searchPalette("ازرق").length).toBeGreaterThan(3);        // matches أزرق
    expect(searchPalette("terra").map((c) => c.hex)).toContain("#B5523B");
    expect(searchPalette("#b5523b")).toHaveLength(1);
    expect(searchPalette("b552")).toHaveLength(1);
    expect(searchPalette("Teal & aqua")).toHaveLength(10);
    expect(searchPalette("")).toHaveLength(120);
    expect(searchPalette("zzzz")).toHaveLength(0);
  });
});
