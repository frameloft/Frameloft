//! Keeping metadata writes from getting stuck, and saying plainly why one failed.
//!
//! ExifTool never edits a file in place: it writes a full new copy beside it, named
//! `<file>_exiftool_tmp`, and renames that over the original once it is complete. If the
//! save is cut off part way (Frameloft stops ExifTool when it takes too long, which happens
//! on slow network or cloud drives), the half-written copy stays behind, and ExifTool
//! then refuses every later save of that file ("Temporary file already exists").

use anyhow::{bail, Result};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

/// A temporary copy older than this can't belong to a save still running: ExifTool is
/// stopped well before (see `write_timeout`), and other programs take seconds.
pub const STALE_AFTER: Duration = Duration::from_secs(20 * 60);

/// The longest a single save may take, however big the file.
const MAX_WRITE: Duration = Duration::from_secs(15 * 60);

/// Where ExifTool puts its new copy of `file` while saving.
pub fn temp_twin(file: &Path) -> PathBuf {
    let mut name = file.as_os_str().to_os_string();
    name.push("_exiftool_tmp");
    PathBuf::from(name)
}

/// Time allowed to save a file of `size` bytes: ExifTool reads and writes the whole file,
/// and a cloud drive may first have to download it, so allow for about 100 KB a second.
pub fn write_timeout(base: Duration, size: u64) -> Duration {
    (base + Duration::from_secs(size / 100_000)).min(MAX_WRITE)
}

/// Remove a copy left behind by an earlier save that was cut off, so this save can go ahead.
///
/// It is only removed when the photo itself is still there (the copy is never the only one)
/// and the copy is older than `stale_after` (so a save in progress in another program is
/// left alone).
pub fn clear_stale_temp(file: &Path, tmp: &Path, stale_after: Duration) -> Result<()> {
    let Ok(meta) = std::fs::symlink_metadata(tmp) else { return Ok(()) };
    let name = tmp.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    if !meta.is_file() || !file.is_file() {
        bail!("a save was interrupted earlier and left “{name}” beside the photo. Frameloft has left it alone; check the folder");
    }
    let age = meta.modified().ok().and_then(|m| SystemTime::now().duration_since(m).ok()).unwrap_or_default();
    if age < stale_after {
        bail!("another save of this file is still in progress (“{name}” is being written). Try again in a few minutes");
    }
    std::fs::remove_file(tmp)?;
    log::info!("removed {} left by an earlier save that did not finish", tmp.display());
    Ok(())
}

/// After a save was stopped part way: remove the half-written copy, if it is the one this
/// save made (written since `started`) and the photo itself is still there.
pub fn remove_own_temp(file: &Path, tmp: &Path, started: SystemTime) {
    let Ok(meta) = std::fs::symlink_metadata(tmp) else { return };
    let ours = meta.modified().is_ok_and(|m| m + Duration::from_secs(2) >= started);
    if meta.is_file() && ours && file.is_file() {
        match std::fs::remove_file(tmp) {
            Ok(()) => log::info!("removed {} after an unfinished save", tmp.display()),
            Err(e) => log::warn!("could not remove {}: {e}", tmp.display()),
        }
    }
}

/// A short, plain reason for a failed save, from ExifTool's errors (`stderr`) and its
/// summary (`stdout`).
pub fn explain_failure(stderr: &str, stdout: &str) -> String {
    let errors: Vec<String> = stderr
        .lines()
        .filter_map(|l| l.trim().strip_prefix("Error:"))
        .map(|l| {
            // ExifTool ends each message with " - <file name>"; the window already names it.
            let l = l.trim();
            l.rsplit_once(" - ").map(|(m, _)| m.trim()).unwrap_or(l).to_string()
        })
        .collect();
    let all = errors.join("; ");
    let low = all.to_lowercase();
    if low.contains("temporary file already exists") {
        return "an earlier save that did not finish left a temporary copy beside the photo".into();
    }
    if low.contains("permission denied")
        || low.contains("read-only")
        || low.contains("error creating temporary file")
        || low.contains("error renaming")
        || low.contains("operation not permitted")
    {
        return format!(
            "Frameloft isn't allowed to change this file or its folder (it may be locked, read-only, \
             or in a folder another app manages). ExifTool said: {all}"
        );
    }
    if !all.is_empty() {
        return format!("ExifTool could not save it: {all}");
    }
    format!("ExifTool could not save it ({})", stdout.split_whitespace().collect::<Vec<_>>().join(" "))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn photo(dir: &Path) -> (PathBuf, PathBuf) {
        let f = dir.join("photo.jpg");
        std::fs::write(&f, b"original").unwrap();
        let t = temp_twin(&f);
        (f, t)
    }

    fn age(p: &Path, by: Duration) {
        let f = std::fs::File::options().write(true).open(p).unwrap();
        f.set_modified(SystemTime::now() - by).unwrap();
    }

    #[test]
    fn temp_twin_is_exiftools_name() {
        let d = tempfile::tempdir().unwrap();
        let (_, t) = photo(d.path());
        assert_eq!(t.file_name().unwrap(), "photo.jpg_exiftool_tmp");
    }

    #[test]
    fn stale_leftover_is_removed_and_the_photo_kept() {
        let d = tempfile::tempdir().unwrap();
        let (f, t) = photo(d.path());
        std::fs::write(&t, b"half a cop").unwrap();
        age(&t, Duration::from_secs(3600));
        clear_stale_temp(&f, &t, STALE_AFTER).unwrap();
        assert!(!t.exists());
        assert_eq!(std::fs::read(&f).unwrap(), b"original");
    }

    #[test]
    fn a_save_in_progress_is_left_alone() {
        let d = tempfile::tempdir().unwrap();
        let (f, t) = photo(d.path());
        std::fs::write(&t, b"being written").unwrap();
        let e = clear_stale_temp(&f, &t, STALE_AFTER).unwrap_err().to_string();
        assert!(e.contains("still in progress"), "{e}");
        assert!(t.exists() && f.exists());
    }

    #[test]
    fn the_copy_is_kept_when_the_photo_is_missing() {
        let d = tempfile::tempdir().unwrap();
        let f = d.path().join("gone.jpg");
        let t = temp_twin(&f);
        std::fs::write(&t, b"maybe the only copy").unwrap();
        age(&t, Duration::from_secs(3600));
        assert!(clear_stale_temp(&f, &t, STALE_AFTER).is_err());
        assert_eq!(std::fs::read(&t).unwrap(), b"maybe the only copy");
    }

    #[test]
    fn nothing_to_clear_is_fine() {
        let d = tempfile::tempdir().unwrap();
        let (f, t) = photo(d.path());
        clear_stale_temp(&f, &t, STALE_AFTER).unwrap();
        assert!(f.exists());
    }

    #[test]
    fn only_this_saves_copy_is_removed_after_a_timeout() {
        let d = tempfile::tempdir().unwrap();
        let (f, t) = photo(d.path());
        let started = SystemTime::now();
        std::fs::write(&t, b"partial").unwrap();
        remove_own_temp(&f, &t, started);
        assert!(!t.exists() && f.exists());
        // An older copy (not made by this save) is not this function's to remove.
        std::fs::write(&t, b"older").unwrap();
        age(&t, Duration::from_secs(600));
        remove_own_temp(&f, &t, SystemTime::now());
        assert!(t.exists());
    }

    #[test]
    fn big_files_on_slow_drives_get_more_time() {
        let base = Duration::from_secs(60);
        assert_eq!(write_timeout(base, 0), base);
        assert_eq!(write_timeout(base, 16_000_000), Duration::from_secs(220));
        assert_eq!(write_timeout(base, 10_000_000_000), MAX_WRITE);
    }

    #[test]
    fn failures_are_explained() {
        let out = "    0 image files updated\n    1 files weren't updated due to errors\n";
        let e = explain_failure("Error: Temporary file already exists - /p/photo.jpg_exiftool_tmp\n", out);
        assert!(e.contains("earlier save"), "{e}");
        let e = explain_failure("Error: Error creating temporary file - /p/a.jpg\n", out);
        assert!(e.contains("isn't allowed") && !e.contains("/p/a.jpg"), "{e}");
        let e = explain_failure(
            "Warning: something minor\nError: Not a valid JPG (looks more like a PNG) - /p/a.jpg\n",
            out,
        );
        assert_eq!(e, "ExifTool could not save it: Not a valid JPG (looks more like a PNG)");
        let e = explain_failure("", out);
        assert!(e.contains("0 image files updated 1 files weren't updated"), "{e}");
    }
}
