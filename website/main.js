// Points the main Download button at the installer for the visitor's system and shows the
// latest version number. The page works without this script.
(function () {
  const ua = navigator.userAgent;
  const base = "https://github.com/frameloft/Frameloft/releases/latest/download/";
  let os = null;
  let file = null;
  let label = null;
  if (/Windows/i.test(ua)) {
    os = "windows"; file = "Frameloft-Windows-x64-setup.exe"; label = "Download for Windows";
  } else if (/Macintosh|Mac OS X/i.test(ua) && !/iPhone|iPad/i.test(ua)) {
    // Browsers report Intel even on Apple Silicon, so point Mac visitors at both choices.
    os = "mac"; label = "Download for Mac";
  } else if (/Linux/i.test(ua) && !/Android/i.test(ua)) {
    os = "linux"; file = "Frameloft-Linux-x86_64.AppImage"; label = "Download for Linux";
  }
  const btn = document.getElementById("hero-download");
  if (os && btn) {
    btn.textContent = label;
    if (file) btn.href = base + file;
    const card = document.querySelector('.dl[data-os="' + os + '"]');
    if (card) card.classList.add("mine");
  }

  const version = document.getElementById("version");
  if (!version || !window.fetch) return;
  fetch("https://api.github.com/repos/frameloft/Frameloft/releases/latest", {
    headers: { Accept: "application/vnd.github+json" },
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      const tag = data && typeof data.tag_name === "string" ? data.tag_name : "";
      if (/^v?\d+\.\d+\.\d+$/.test(tag)) version.textContent = "Latest version " + tag.replace(/^v/, "") + ".";
    })
    .catch(() => {});
})();
