// Keyboard and drag behaviour shared by the grid, list and filmstrip views.
import { app, toast, errorToast, selection, clickSelect, openViewer, rate, setLabel, trashPhotos, renameSelected, selectedIds, withStacks, groupPhotos, ungroupPhotos, toggleStack, rotatePhotos, togglePanel } from "./store.svelte";
import { LABELS, dragApi, type PhotoLite } from "./api";
import { copyPhotos } from "./actions";
import { listen } from "@tauri-apps/api/event";

/**
 * Handle the browsing shortcuts. `step` maps arrow keys to how far they move the focus
 * (e.g. a whole row in the grid). `reveal` scrolls the focused photo into view.
 */
export function browseKeys(e: KeyboardEvent, step: Record<string, number>, reveal: (index: number) => void) {
  if (app.viewerIndex >= 0 || app.dialog || app.renameIds || app.collectionEdit || app.dupes || app.showSettings || (e.target as HTMLElement)?.closest("input, textarea, select")) return;
  const n = app.photos.length;
  if (!n) return;
  const meta = e.metaKey || e.ctrlKey;
  let idx = app.photos.findIndex((p) => p.id === app.focusId);
  const ids = selectedIds();
  if (meta && e.key.toLowerCase() === "a") {
    e.preventDefault();
    for (const p of app.photos) selection.add(p.id);
    return;
  }
  if (e.key === "Escape") { selection.clear(); return; }
  if (meta && !e.shiftKey && e.key.toLowerCase() === "c" && ids.length && !window.getSelection()?.toString()) {
    e.preventDefault();
    copyPhotos(ids);
    return;
  }
  const k = e.key.toLowerCase();
  if (meta && k === "g" && ids.length) { e.preventDefault(); if (e.shiftKey) ungroupPhotos(ids); else groupPhotos(ids); return; }
  if (meta && (e.key === "]" || e.key === "[") && ids.length) { e.preventDefault(); rotatePhotos(ids, e.key === "]" ? "right" : "left"); return; }
  if (!meta && !e.altKey && k === "s") {
    const p = app.photos.find((x) => x.id === app.focusId);
    if (p?.stack_id != null) { e.preventDefault(); toggleStack(p.stack_id); }
    return;
  }
  if (!meta && !e.altKey && k === "i") { e.preventDefault(); togglePanel("info"); return; }
  if (e.key === "F2" && ids.length) { e.preventDefault(); renameSelected(ids); return; }
  if ((e.key === "Delete" || (e.key === "Backspace" && meta)) && ids.length) { e.preventDefault(); trashPhotos(ids); return; }
  if ((e.key === " " || e.key === "Enter") && app.focusId !== null) { e.preventDefault(); openViewer(app.focusId); return; }
  if (!meta && /^[0-5]$/.test(e.key) && ids.length) { rate(ids, Number(e.key)); return; }
  if (!meta && /^[6-9]$/.test(e.key) && ids.length) {
    const l = LABELS[Number(e.key) - 6].name;
    const allHave = app.photos.filter((p) => selection.has(p.id)).every((p) => p.label === l);
    setLabel(ids, allHave ? "" : l);
    return;
  }
  const moves: Record<string, number> = { ...step, Home: -n, End: n };
  if (e.key in moves) {
    e.preventDefault();
    if (idx < 0) idx = 0;
    else idx = Math.max(0, Math.min(n - 1, idx + moves[e.key]));
    clickSelect(app.photos[idx].id, e);
    reveal(idx);
  }
}

/** Set when the system drag couldn't start on this computer; later drags stay in the window. */
let nativeDragBroken = false;
/** Listening for the end of system drags (started on the first drag). */
let endListener: Promise<unknown> | null = null;

/**
 * Start dragging the selection (or this photo). The photos are dragged as files by the
 * system, so they can be dropped on Finder or Explorer, an email or Frameloft Digital
 * Albums, and still on Frameloft's own folders, tabs and photo area (`draggedIds`).
 */
export function photoDragStart(e: DragEvent, p: PhotoLite) {
  if (!selection.has(p.id)) clickSelect(p.id, e as unknown as MouseEvent);
  const ids = withStacks(selectedIds());
  app.dragIds = ids;
  app.dragPhotos = app.photos.filter((x) => selection.has(x.id));
  if (!nativeDragBroken && ids.length <= MAX_FILE_DRAG) {
    e.preventDefault();
    app.nativeDrag = true;
    endListener ??= listen<string>("photo-drag-end", (ev) => nativeDragEnded(ev.payload));
    endListener.then(() => dragApi.start(ids)).catch((err) => {
      photoDragEnd();
      errorToast(err);
    });
    return;
  }
  e.dataTransfer?.setData("application/x-frameloft-photos", JSON.stringify(ids));
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "copyMove";
    const ghost = document.createElement("div");
    ghost.textContent = ids.length === 1 ? p.filename : `${ids.length} photos`;
    ghost.style.cssText = "position:fixed;top:-100px;padding:4px 10px;border-radius:12px;background:#4f8cff;color:white;font:12px system-ui";
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 10, 10);
    setTimeout(() => ghost.remove(), 0);
  }
}

export function photoDragEnd() {
  app.dragIds = [];
  app.dragPhotos = [];
  app.nativeDrag = false;
}

/** The most photos one system drag carries (the same limit as `dragout.rs`). */
export const MAX_FILE_DRAG = 500;

/**
 * The system drag has ended. A drop on Frameloft's own window is handled first (its
 * `drop` event arrives before this), so the ids are cleared a moment later.
 */
export function nativeDragEnded(how: string) {
  if (how === "failed") {
    nativeDragBroken = true;
    toast("Dragging photos out of Frameloft isn't available on this computer. Drag them within Frameloft, or use Share.", "info");
  }
  setTimeout(photoDragEnd, 300);
}


/** Dragged photos that are no longer in the current list (the drag started in another tab). */
export function dragGhosts(): PhotoLite[] {
  if (!app.dragPhotos.length) return [];
  const here = new Set(app.photos.map((p) => p.id));
  return app.dragPhotos.filter((p) => !here.has(p.id));
}

/** True while photos from Frameloft are being dragged. */
export function isPhotoDrag(e: DragEvent) {
  const types = e.dataTransfer?.types;
  return !!types && (types.includes("application/x-frameloft-photos") || (app.nativeDrag && types.includes("Files")));
}

/** Can the photos being dragged be dropped onto the photo area of this tab? */
export function canDropHere(e: DragEvent) {
  if (!isPhotoDrag(e) || app.scope.kind !== "folder") return false;
  const dest = app.scope.path;
  return app.dragIds.some((id) => !app.photos.some((p) => p.id === id && p.folder === dest));
}

// Clear drag state however the drag ends.
if (typeof window !== "undefined") {
  window.addEventListener("drop", () => setTimeout(photoDragEnd, 0));
  window.addEventListener("dragend", photoDragEnd);
  // Files dropped where nothing takes them must not open in the window.
  const refuseFiles = (e: DragEvent) => {
    if (e.defaultPrevented || !e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "none";
  };
  window.addEventListener("dragover", refuseFiles);
  window.addEventListener("drop", refuseFiles);
}
