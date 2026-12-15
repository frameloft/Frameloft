<script lang="ts">
  // Compare in the filmstrip: two selected photos side by side, three or more as tiles.
  import { SvelteSet } from "svelte/reactivity";
  import { Film, Play, ImageOff, CloudOff } from "@lucide/svelte";
  import Stars from "./Stars.svelte";
  import { app, openViewer, rate, rootOnline } from "../store.svelte";
  import { previewUrl, photoUrl, labelColor, isVideo, formatDuration, type PhotoLite } from "../api";
  import { showMenu } from "../menu.svelte";
  import { photoMenu } from "../actions";
  import { compareGrid } from "../compare";

  let { photos, more = 0 }: { photos: PhotoLite[]; more?: number } = $props();

  const GAP = 10;
  const CAPTION = 26;
  const PAD = 16;
  let w = $state(800);
  let h = $state(500);
  const grid = $derived(compareGrid(photos.length, w - 2 * PAD, h - 2 * PAD - (more ? 22 : 0), GAP, CAPTION));
  /** Up to four photos load the original; more than that use the sharp saved preview. */
  const full = $derived(photos.length <= 4);
  /** Originals that have finished loading, by address, so the preview can step aside. */
  const loaded = new SvelteSet<string>();

  // Clicking a photo makes it the one the info bar and panel describe, without
  // changing what's selected.
  function focus(p: PhotoLite) { app.focusId = p.id; }
</script>

<div class="cmp" bind:clientWidth={w} bind:clientHeight={h}>
  <div class="tiles" style:grid-template-columns={`repeat(${grid.cols}, minmax(0, 1fr))`} style:grid-template-rows={`repeat(${grid.rows}, minmax(0, 1fr))`} style:gap={`${GAP}px`}>
    {#each photos as p (p.id)}
      {@const online = rootOnline(p.root_id)}
      {@const src = full && online && !isVideo(p) ? photoUrl(p) : ""}
      <div
        class="cell"
        class:focus={app.focusId === p.id}
        role="button"
        tabindex="-1"
        aria-label={p.filename}
        onclick={(e) => { e.stopPropagation(); focus(p); }}
        ondblclick={(e) => { e.stopPropagation(); openViewer(p.id); }}
        oncontextmenu={(e) => { focus(p); showMenu(e, photoMenu(p)); }}
        onkeydown={() => {}}
      >
        <div class="pic">
          {#if p.thumb}
            <img class="ph" src={previewUrl(p)} alt={src ? "" : p.filename} draggable="false" class:hide={src && loaded.has(src)} />
          {:else if isVideo(p)}<Film size={28} />{:else}<ImageOff size={28} />{/if}
          {#if src}
            <img class="big" {src} alt={p.filename} draggable="false" class:show={loaded.has(src)} onload={() => loaded.add(src)} />
          {/if}
          {#if isVideo(p)}<span class="vid"><Play size={9} fill="currentColor" />{formatDuration(p.duration)}</span>{/if}
          {#if !online}<span class="off" title="Drive not connected, showing the saved preview"><CloudOff size={12} /></span>{/if}
        </div>
        <div class="cap" style:height={`${CAPTION}px`}>
          {#if labelColor(p.label)}<span class="lab" style:background={labelColor(p.label)}></span>{/if}
          <span class="fn" title={p.path}>{p.filename}</span>
          <span class="st" class:has={p.rating > 0}><Stars value={p.rating} size={11} onchange={(r) => rate([p.id], r)} /></span>
        </div>
      </div>
    {/each}
  </div>
  {#if more}<div class="more">and {more} more selected</div>{/if}
</div>

<style>
  .cmp { position: absolute; inset: 0; padding: 16px; box-sizing: border-box; display: flex; flex-direction: column; }
  .tiles { flex: 1; min-height: 0; display: grid; }
  .cell { display: flex; flex-direction: column; min-width: 0; min-height: 0; border-radius: 6px; outline: 2px solid transparent; outline-offset: 2px; cursor: default; }
  .cell.focus { outline-color: var(--accent); }
  .pic { flex: 1; min-height: 0; position: relative; display: flex; align-items: center; justify-content: center; color: var(--text-3); }
  .pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .ph.hide { visibility: hidden; }
  .big { opacity: 0; transition: opacity .12s; }
  .big.show { opacity: 1; }
  .vid { position: absolute; bottom: 6px; right: 6px; display: flex; align-items: center; gap: 3px; font-size: 10px; font-variant-numeric: tabular-nums; background: rgba(0,0,0,.6); color: #eee; padding: 1px 5px; border-radius: 3px; }
  .off { position: absolute; top: 6px; right: 6px; display: flex; background: rgba(0,0,0,.6); color: #ddd; padding: 3px; border-radius: 10px; }
  .cap { flex-shrink: 0; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 11.5px; color: var(--cmp-text, #ccc); min-width: 0; }
  .fn { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lab { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .st { opacity: 0; flex-shrink: 0; }
  .st.has, .cell:hover .st, .cell.focus .st { opacity: 1; }
  .more { flex-shrink: 0; height: 22px; display: flex; align-items: flex-end; justify-content: center; font-size: 11.5px; color: var(--cmp-text, #ccc); }
</style>
