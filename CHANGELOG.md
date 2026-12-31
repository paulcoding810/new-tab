# Changelog

Notable changes to New Tab.

To release, add a section headed `## [x.y.z] - YYYY-MM-DD`, set the same version in `package.json`
and push the matching `vx.y.z` tag. The release workflow publishes that section as the release notes
and fails if it is missing.

## [1.1.0] - 2026-12-31

### Added

- A search box on the new tab, with Google, DuckDuckGo, Bing or Brave. Press / to type.
- Shortcuts to your most visited sites, which you can hide one by one.
- A Next wallpaper button, with Undo.
- Back up and restore your wallpapers and settings in one file.
- Add a wallpaper from a web page link, using the page's main image or video.
- A 12-hour clock and the date.
- Feels-like, high and low temperatures on the weather card.
- Choose whether wallpapers fill the screen or show the whole image.
- Clock and weather without boxes.
- Download wallpapers, open their source page and see how much space they use.
- A check that the weather API key works.
- Dark mode for the settings page.

### Changed

- A redesigned settings page with sections and a side menu.
- The new tab no longer asks for your location. Set it in settings instead.
- Firefox asks before your location is sent to OpenWeatherMap.
- Weather refreshes when you come back to the tab.
- Videos pause while the new tab is hidden.
- The new tab opens in the wallpaper's color, then fades the wallpaper in.
- Right-clicking an image already in your library applies it.
- The blur preview shows your wallpaper.

### Fixed

- Rotation could bring back a wallpaper you had just deleted.
- Wallpapers added by right-click didn't show in an open settings page.
- The settings page scrolled sideways.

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
