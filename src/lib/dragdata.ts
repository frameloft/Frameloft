// What is being dragged within Frameloft. No imports from the store, so it can be used
// anywhere and tested on its own.

/** Photo ids from drag data, checked rather than trusted. */
export function parseIds(data: string): number[] | null {
  try {
    const v: unknown = JSON.parse(data);
    if (!Array.isArray(v) || v.length === 0) return null;
    const ids = v.filter((x): x is number => Number.isSafeInteger(x));
    return ids.length === v.length ? ids : null;
  } catch {
    return null;
  }
}

/**
 * The ids of Frameloft photos being dragged, or null for anything else. An in-window
 * drag carries them as data. A system drag (photos dragged as files, see `browse.ts`)
 * carries only files, so its ids are the ones Frameloft remembered when it started it.
 */
export function draggedIds(dt: Pick<DataTransfer, "getData" | "types"> | null | undefined, nativeDrag: boolean, dragIds: number[]): number[] | null {
  if (!dt) return null;
  if (dt.types.includes("application/x-frameloft-photos")) return parseIds(dt.getData("application/x-frameloft-photos"));
  if (nativeDrag && dt.types.includes("Files") && dragIds.length) return dragIds.slice();
  return null;
}
