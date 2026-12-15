import { describe, expect, it } from "vitest";
import { COMPARE_MAX, compareGrid, comparePhotos } from "../compare";

const list = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));

describe("comparePhotos", () => {
  it("needs at least two selected photos", () => {
    expect(comparePhotos(list(5), () => false).shown).toEqual([]);
    expect(comparePhotos(list(5), (id) => id === 3).shown).toEqual([]);
  });

  it("keeps the order of the list, not the order of selecting", () => {
    const sel = new Set([4, 2]);
    expect(comparePhotos(list(5), (id) => sel.has(id)).shown.map((p) => p.id)).toEqual([2, 4]);
  });

  it("counts what doesn't fit instead of drawing it", () => {
    const r = comparePhotos(list(COMPARE_MAX + 5), () => true);
    expect(r.shown).toHaveLength(COMPARE_MAX);
    expect(r.more).toBe(5);
  });
});

describe("compareGrid", () => {
  it("puts two photos side by side, even in a tall area", () => {
    expect(compareGrid(2, 1200, 700)).toEqual({ cols: 2, rows: 1 });
    expect(compareGrid(2, 400, 900)).toEqual({ cols: 2, rows: 1 });
  });

  it("tiles more photos to fill a wide area", () => {
    expect(compareGrid(3, 1500, 600)).toEqual({ cols: 3, rows: 1 });
    expect(compareGrid(4, 1200, 800)).toEqual({ cols: 2, rows: 2 });
    expect(compareGrid(6, 1200, 700)).toEqual({ cols: 3, rows: 2 });
    expect(compareGrid(9, 1200, 800)).toEqual({ cols: 3, rows: 3 });
  });

  it("leaves room for each photo's name line", () => {
    // Five photos in a short, wide area: three across beats three rows of captions.
    expect(compareGrid(5, 800, 550, 10, 26)).toEqual({ cols: 3, rows: 2 });
  });

  it("never leaves a whole row empty", () => {
    for (let n = 3; n <= COMPARE_MAX; n++) {
      for (const [w, h] of [[1400, 600], [800, 800], [500, 900]]) {
        const { cols, rows } = compareGrid(n, w, h);
        expect(cols * rows).toBeGreaterThanOrEqual(n);
        expect(cols * (rows - 1)).toBeLessThan(n);
      }
    }
  });
});
