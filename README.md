[![Badge Commits]][Commit Rate]
[![Badge Issues]][Issues]
[![Badge License]][License]
[![Badge Mozilla]][Mozilla]
[![Badge Chrome]][Chrome]

---

<h1 align="center">
<sub>
<img src="public/img/logo-48.png" height="38" width="38">
</sub>
New Tab
</h1>

---

<p align="center">
<a href="https://addons.mozilla.org/addon/new-tab-paulcoding/"><img src="https://user-images.githubusercontent.com/585534/107280546-7b9b2a00-6a26-11eb-8f9f-f95932f4bfec.png" alt="Get New Tab for Firefox"></a>
<a href="https://chromewebstore.google.com/detail/new-tab/jiibpofabngjenalkdgpkhgifmoabnij"><img src="https://user-images.githubusercontent.com/585534/107280622-91a8ea80-6a26-11eb-8d07-77c548b28665.png" alt="Get New Tab for Chromium"></a>
</p>

---

NewTab Extension lets you personalize your browser’s new tab page by fetching and displaying high-quality images or videos from external sources.

---

## 🚀 Features

- Your own images and videos as wallpapers, added by upload, paste, link or right-click.
- A new wallpaper on every tab, hourly or daily, or one you pick. Next skips to another.
- Clock, date, search box, most visited sites and weather, each optional.
- Backup and restore of wallpapers and settings in one file.
- Blur, tint and fit options, and a settings page with dark mode.

Weather is off by default. When it's on, your location is sent to OpenWeatherMap with your own API
key. Firefox asks for consent first. The extension collects no other data.

![New tab](https://github.com/user-attachments/assets/8d6746e8-7332-4556-b4b4-2163af41151e)

![Settings](https://github.com/user-attachments/assets/a4e3ddd4-4bc3-49f8-a586-0e384c30875d)

## 💻 Development

### Hot Module Replacement (HMR)

Only apply for Chrome

```bash
# Start development server
pnpm dev
```

### Building

```bash
pnpm build # for Chrome extension
pnpm build:firefox # for Firefox add-on
```

### Testing

```bash
pnpm test                  # unit tests
pnpm probe                 # Chrome: real new tab and settings pages
pnpm probe:firefox         # Firefox Developer Edition
pnpm probe --width 500 --height 700 --empty
```

The probe builds the extension, opens the real new tab and settings pages with a seeded wallpaper
and weather, saves a screenshot to `qa/pages/` and exits 1 if a widget overlaps another or leaves
the window.

- Chrome needs Playwright's Chromium (`npx playwright install chromium`) or `CHROME_PATH`, because
  branded Chrome no longer loads unpacked extensions from the command line.
- Firefox needs Developer Edition or Nightly, or `FIREFOX_PATH`.

### Loading in Chrome

1. Enable Developer mode
2. Click "Load unpacked"
3. Select the `build/chrome` folder

### Loading in Firefox

1. Navigate to `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on"
3. Select the `build/firefox` folder

### Packing

To create a zip file for distribution, run:

```bash
pnpm zip # for chrome
pnpm zip:firefox # for firefox
```

### Reproducing a release build

Release builds are bundled and minified. To rebuild one from source, for example for an add-on
store review, check out the release tag and run:

```bash
pnpm install --frozen-lockfile
pnpm build           # Chrome, output in build/chrome
pnpm build:firefox   # Firefox, output in build/firefox
```

This matches what the release workflow runs, on Node.js 22 and pnpm 9.

---

## Credits

- [unsplash](https://unsplash.com/photos/a-cat-wearing-a-sunflower-costume-on-its-head-cQAoMJ2utDA) for the default background image
- [create-chrome-ext](https://github.com/guocaoyi/create-chrome-ext) for the boilerplate code and useful scripts to start a new project.

<!----------------------------------[ Badges ]--------------------------------->

[Mozilla]: https://addons.mozilla.org/addon/new-tab-paulcoding/
[Chrome]: https://chromewebstore.google.com/detail/new-tab/jiibpofabngjenalkdgpkhgifmoabnij
[License]: https://raw.githubusercontent.com/paulcoding810/new-tab/refs/heads/main/LICENSE
[Commit Rate]: https://github.com/paulcoding810/new-tab/commits/main
[Issues]: https://github.com/paulcoding810/new-tab/issues
[Badge Commits]: https://img.shields.io/github/commit-activity/m/paulcoding810/new-tab?label=Commits
[Badge Mozilla]: https://img.shields.io/amo/v/new-tab-paulcoding
[Badge Chrome]: https://img.shields.io/chrome-web-store/v/jiibpofabngjenalkdgpkhgifmoabnij
[Badge License]: https://img.shields.io/badge/License-MIT-yellow.svg
[Badge Issues]: https://img.shields.io/github/issues/paulcoding810/new-tab/issues
