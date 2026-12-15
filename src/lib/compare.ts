// Compare view in the filmstrip: two selected photos side by side, more as tiles.

/** At most this many photos are tiled at once; the rest are counted, not drawn. */
export const COMPARE_MAX = 16;

/** The photos to compare: the selected ones in list order, when there are two or more. */
export function comparePhotos<T extends { id: number }>(photos: readonly T[], isSelected: (id: number) => boolean, max = COMPARE_MAX): { shown: T[]; more: number } {
  const picked = photos.filter((p) => isSelected(p.id));
  if (picked.length < 2) return { shown: [], more: 0 };
  return { shown: picked.slice(0, max), more: Math.max(0, picked.length - max) };
}

/**
 * Columns and rows for `n` tiles in a `width` × `height` area, chosen so each photo
 * (assumed `aspect` wide to 1 high) is shown as large as it can be. Two photos always
 * sit side by side. Each tile loses `caption` pixels of height to its name line.
 */
export function compareGrid(n: number, width: number, height: number, gap = 8, caption = 0, aspect = 1.5): { cols: number; rows: number } {
  if (n <= 1) return { cols: 1, rows: 1 };
  if (n === 2) return { cols: 2, rows: 1 };
  let best = { cols: n, rows: 1 };
  let bestArea = -1;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    // Skip layouts that leave a whole row or column empty.
    if ((cols - 1) * rows >= n) continue;
    const cellW = (width - gap * (cols - 1)) / cols;
    const cellH = (height - gap * (rows - 1)) / rows - caption;
    const w = Math.max(0, Math.min(cellW, cellH * aspect));
    const area = w * (w / aspect);
    if (area > bestArea) {
      bestArea = area;
      best = { cols, rows };
    }
  }
  return best;
}
