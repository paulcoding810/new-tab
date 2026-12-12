# Changelog

Notable changes to New Tab.

To release, add a section headed `## [x.y.z] - YYYY-MM-DD`, set the same version in `package.json`
and push the matching `vx.y.z` tag. The release workflow publishes that section as the release notes
and fails if it is missing.

## [1.0.7] - 2026-12-13

### Added

- Change the wallpaper on every new tab, hourly or daily.
- Undo after deleting wallpapers.
- Set the weather location by city, or detect it again.
- A settings button on the new tab, and a message when no wallpaper is selected.
- A setting to match the clock and weather colors to the wallpaper.
- Tips on adding wallpapers by right-click, paste and video.

### Fixed

- Uploading the same file twice added a duplicate.
- Weather errors vanished after a few seconds instead of staying on the card.
- An open settings page undid changes made in another tab.

## [1.0.6] - 2026-10-21

### Changed

- Clock and weather cards take on the wallpaper's main color.
- Settings changes show up in open new tabs straight away.
- The settings page and new tab load faster and use less memory.

## [0.0.0] - 2025-02-11

- First version, generated with [create-chrome-ext](https://github.com/guocaoyi/create-chrome-ext).
