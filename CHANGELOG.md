# Changelog

New versions are listed here automatically from the commit messages (see
[CONTRIBUTING.md](CONTRIBUTING.md)). Versions before 2.0.0 are described on the
[Releases page](https://github.com/Light-Alley/Lumio/releases).

## [2.3.0](https://github.com/frameloft/Frameloft/compare/v2.2.0...v2.3.0) (2026-12-15)


### Features

* compare selected photos side by side in the filmstrip ([c78e6be](https://github.com/frameloft/Frameloft/commit/c78e6be4535dbb607d6768d461dbf52e2383ecef))
* compare selected photos side by side in the filmstrip ([8d52e78](https://github.com/frameloft/Frameloft/commit/8d52e783ddf8515480eabef79d4d5705a245164c))

## [2.2.0](https://github.com/frameloft/Frameloft/compare/v2.1.2...v2.2.0) (2026-12-14)


### Features

* drag photos out of Frameloft as files (copy only) ([#47](https://github.com/frameloft/Frameloft/issues/47)) ([5e3a06a](https://github.com/frameloft/Frameloft/commit/5e3a06a93eb4cbe5b7a6836f6c8c101417ac7a79))

## [2.1.2](https://github.com/frameloft/Frameloft/compare/v2.1.1...v2.1.2) (2026-12-01)


### Bug Fixes

* let metadata edits save again after an interrupted save ([e175cd7](https://github.com/frameloft/Frameloft/commit/e175cd782d6b776c80b6615b09a458454adbf825))

## [2.1.1](https://github.com/frameloft/Frameloft/compare/v2.1.0...v2.1.1) (2026-11-28)


### Bug Fixes

* give Mac builds an ad-hoc signature so downloads aren't called damaged ([cc12a88](https://github.com/frameloft/Frameloft/commit/cc12a88129930c82a1282ae3199182019c6d7c59))

## [2.1.0](https://github.com/frameloft/Frameloft/compare/v2.0.0...v2.1.0) (2026-11-27)


### Features

* rename Lumio to Frameloft ([82c3ef8](https://github.com/frameloft/Frameloft/commit/82c3ef8c29f6839bfaeb655a7d86d2577597b656))


### Bug Fixes

* **deps:** update cookie to 0.18.3 (RUSTSEC-2026-0594) ([9efc9f0](https://github.com/frameloft/Frameloft/commit/9efc9f0cfe10acff39e7612c95e18de1082997bd))

## [2.0.0](https://github.com/Light-Alley/Lumio/compare/v1.0.1...v2.0.0) (2026-11-22)

A safety and reliability release, following a full review of Lumio's code.

### What's new

- **Safer with your files.** Lumio never follows links out of your library folders, never deletes the original when a folder move fails, and never replaces another file while renaming. Permanent deletion (on drives without a Trash) now picks photos strictly by the exact photo, never by name.
- **Your keys stay in the keychain.** API keys and the SmugMug sign-in are kept only in your system's keychain. Keys an older version saved in the catalogue are moved there and removed. If the keychain isn't available, Lumio says so instead of saving them elsewhere.
- **Location stays private when you ask.** Web exports and "smaller copies" for sharing now remove place names (city, region, country) as well as GPS coordinates, for videos too.
- **"Open with" is stricter.** Only apps your system lists for the file, or an app you pick yourself, can be used.
- **Fixes:** release links in the update window, watching libraries inside hidden folders, deleting folders with a dot in their name, sideways photos when copying to the clipboard, double-turned RAW previews, star ratings in the filmstrip, geotagging stacks from the map, and more.
- **Faster:** quicker scans of large and network folders, a much faster look-alike search, and smoother maps and selections in big libraries.

### Changed

- The AI assistant only connects to a custom server over https (or plain http on this computer).
- Installers are listed with checksums (SHA256SUMS.txt) and build provenance, and the README links straight to the latest download for each system.
