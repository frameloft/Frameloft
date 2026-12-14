//! Dragging photos out of Frameloft as files: into Finder or Explorer, an email, or
//! Frameloft Digital Albums.
//!
//! The window only sends photo ids. The files come from the library database here, and
//! each one must still be a plain file inside a library folder, so the window can never
//! make Frameloft hand over anything else. A drop is always a copy: dropping on Finder
//! can't move an original out of the library.

use crate::state::AppState;
use crate::{commands, db, thumbs};
use anyhow::{anyhow, bail, Result};
use image::{DynamicImage, ImageFormat, Rgba, RgbaImage};
use std::io::Cursor;
use std::path::{Path, PathBuf};
use tauri::{Emitter, Manager};

/// The most files one drag carries. Dropping thousands at once helps no one.
pub const MAX_FILES: usize = 500;
/// Size of the picture under the pointer while dragging.
const ICON_EDGE: u32 = 96;

/// The files to drag for these photos, in the order given. Photos whose file is missing,
/// offline, a link, or no longer inside a library folder are left out.
pub fn files_for(state: &AppState, ids: &[i64]) -> Result<Vec<PathBuf>> {
    if ids.is_empty() {
        bail!("Select one or more photos first.");
    }
    if ids.len() > MAX_FILES {
        bail!("Drag at most {MAX_FILES} photos at a time.");
    }
    let photos = db::get_photos(&state.conn.lock(), ids)?;
    let files = usable(photos.iter().map(|p| PathBuf::from(&p.path)), |p| commands::in_library(state, p, true).is_ok());
    if files.is_empty() {
        bail!("These photos aren't available right now (is their drive connected?)");
    }
    Ok(files)
}

/// Keep plain files (not links or folders) that pass `allowed`.
fn usable(paths: impl Iterator<Item = PathBuf>, allowed: impl Fn(&Path) -> bool) -> Vec<PathBuf> {
    paths
        .filter(|p| std::fs::symlink_metadata(p).map(|m| m.file_type().is_file()).unwrap_or(false))
        .filter(|p| allowed(p))
        .collect()
}

/// A small picture of the first photo for under the pointer, or a plain tile if its
/// thumbnail isn't made yet. Always a valid PNG.
pub fn icon(state: &AppState, first: i64) -> Vec<u8> {
    let thumb = thumbs::thumb_path(&state.thumbs_dir, first);
    let img = image::open(&thumb).map(|i| i.thumbnail(ICON_EDGE, ICON_EDGE)).unwrap_or_else(|_| {
        DynamicImage::ImageRgba8(RgbaImage::from_pixel(ICON_EDGE, ICON_EDGE * 2 / 3, Rgba([79, 140, 255, 230])))
    });
    png(&img)
}

fn png(img: &DynamicImage) -> Vec<u8> {
    let mut out = Cursor::new(Vec::new());
    if img.write_to(&mut out, ImageFormat::Png).is_ok() {
        return out.into_inner();
    }
    // A 1×1 tile; encoding this can't fail, so the drag always has a picture.
    let mut out = Cursor::new(Vec::new());
    let _ = DynamicImage::ImageRgba8(RgbaImage::from_pixel(1, 1, Rgba([79, 140, 255, 255])))
        .write_to(&mut out, ImageFormat::Png);
    out.into_inner()
}

/// Start the system drag with these files. Runs on the interface thread, as the system
/// requires; the window hears `photo-drag-end` ("dropped", "cancelled" or "failed") when it ends.
pub fn start(state: &AppState, files: Vec<PathBuf>, icon: Vec<u8>) -> Result<()> {
    let app = state.app.clone();
    state.app.run_on_main_thread(move || {
        let ended = app.clone();
        let result = app.get_webview_window("main").ok_or_else(|| anyhow!("no window")).and_then(|window| {
            // On Linux the drag starts from the GTK window; elsewhere from the Tauri window.
            #[cfg(target_os = "linux")]
            let window = window.gtk_window()?;
            drag::start_drag(
                &window,
                drag::DragItem::Files(files),
                drag::Image::Raw(icon),
                move |res, _| {
                    let _ = ended.emit(
                        "photo-drag-end",
                        if matches!(res, drag::DragResult::Dropped) { "dropped" } else { "cancelled" },
                    );
                },
                drag::Options { skip_animatation_on_cancel_or_failure: false, mode: drag::DragMode::Copy },
            )
            .map_err(|e| anyhow!("Could not start dragging: {e}"))
        });
        if let Err(e) = result {
            log::warn!("{e}");
            let _ = app.emit("photo-drag-end", "failed");
        }
    })?;
    Ok(())
}

/// Drag these photos out of Frameloft as files. Called from the window's `dragstart`.
#[tauri::command]
pub async fn start_photo_drag(state: tauri::State<'_, std::sync::Arc<AppState>>, ids: Vec<i64>) -> Result<(), String> {
    let st = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let files = files_for(&st, &ids)?;
        let icon = icon(&st, ids[0]);
        start(&st, files, icon)
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn usable_keeps_plain_allowed_files_only() {
        let dir = tempfile::tempdir().unwrap();
        let a = dir.path().join("a.jpg");
        let b = dir.path().join("b.jpg");
        std::fs::write(&a, b"x").unwrap();
        std::fs::write(&b, b"x").unwrap();
        let sub = dir.path().join("folder");
        std::fs::create_dir(&sub).unwrap();
        let missing = dir.path().join("gone.jpg");
        let got = usable(vec![a.clone(), b.clone(), sub, missing].into_iter(), |p| p != b.as_path());
        assert_eq!(got, vec![a]);
    }

    #[cfg(unix)]
    #[test]
    fn usable_skips_links() {
        let dir = tempfile::tempdir().unwrap();
        let outside = dir.path().join("secret.txt");
        std::fs::write(&outside, b"x").unwrap();
        let link = dir.path().join("photo.jpg");
        std::os::unix::fs::symlink(&outside, &link).unwrap();
        assert!(usable(vec![link].into_iter(), |_| true).is_empty());
    }

    #[test]
    fn png_is_always_a_picture() {
        let img = DynamicImage::ImageRgba8(RgbaImage::from_pixel(4, 3, Rgba([1, 2, 3, 255])));
        let bytes = png(&img);
        assert!(bytes.starts_with(b"\x89PNG"));
        assert!(image::load_from_memory(&bytes).is_ok());
    }
}
