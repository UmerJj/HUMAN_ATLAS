# Somatlas

**Take the body apart, one structure at a time.**

Somatlas is an interactive 3D human anatomy atlas that runs entirely in the browser. It renders a full adult reference body with 2,234 selectable pieces, grouped into 15 body systems and 3,432 named anatomical structures. You can rotate it, peel back layers, search for any structure by name and read what it does.

## About the project

Anatomy is hard to learn from flat diagrams because structures overlap in depth. Somatlas lets you see how they fit together in three dimensions: hide the skin to look inside, show only the circulation, isolate a single bone, or use the "take apart" slider to spread the body into an inventory of every piece.

It's meant for students, teachers and anyone curious about the human body. It is a learning tool, not a medical, diagnostic or surgical reference.

### Features

- **Rotate, zoom, click** any structure to read about it
- **15 body systems** (skeleton, muscles, heart, arteries, veins, nervous system, sense organs, respiratory, digestive, urinary, lymphatic, endocrine, reproductive, connective tissue, skin), each with its own colour and description
- **One-click presets**: Everything, Skeleton, Organs, Circulation, Brain & nerves, Muscles
- **Search** every named structure (press `/`)
- **Isolate** a structure to study it on its own; selections glow through the body
- **Take apart** slider, from the assembled body to a laid-out inventory of every piece
- **Shareable links**: the selection is kept in the address (e.g. `#FMA7088` = heart), so you can bookmark it or send it to someone
- **Works on phones** as well as desktops

### How it's built

No build step, no frameworks, no API keys. It's plain HTML + JavaScript, with [Three.js](https://threejs.org) loaded from a CDN. The anatomy geometry is stored as a JSON manifest plus 15 gzip-compressed binary chunks (~33 MB in total), which the browser streams in and assembles on load.

## Run it

You need [Node.js](https://nodejs.org) (any recent version) or Python.

```sh
npm start              # then open http://localhost:3000
# or
python3 -m http.server 3000
```

Opening `index.html` by double-clicking won't work, because browsers block loading the model files from `file://`. Use one of the commands above.

## Desktop app (Windows)

Somatlas also runs as an installable Windows app that works offline and updates itself.

```sh
npm install              # once
npm run app              # run it as a desktop window while developing
npm run dist             # build the installer: dist/Somatlas-Setup-<version>.exe
npm run dist:portable    # or a single portable .exe (no install, no auto-update)
```

Copy `Somatlas-Setup-<version>.exe` to any Windows PC and run it. It asks where to install and adds Start-menu and desktop shortcuts. Uninstall it from *Settings → Apps*.

### Publishing an update

Installed copies check this repository's **GitHub Releases** at startup and every 4 hours. When a newer version is there, they download it in the background, verify its SHA-512 checksum and offer to restart. If the user picks *Later*, it installs when they close the app.

To ship an update:

1. Make your changes and raise `"version"` in `package.json` (e.g. 1.0.0 → 1.0.1). Installed copies only update to a **higher** version.
2. Set a GitHub token for this session (a fine-grained token with *Contents: read and write* on this repository):
   ```powershell
   $env:GH_TOKEN = "<your token>"
   ```
3. Run `npm run release`. This builds the installer and uploads it, with `latest.yml` and the `.blockmap`, to a draft GitHub release.
4. Open the repository's *Releases* page and click **Publish release**. Installed copies pick it up from then on.

Without a token, run `npm run dist` and upload `Somatlas-Setup-<version>.exe`, `Somatlas-Setup-<version>.exe.blockmap` and `latest.yml` from `dist/` to a new release tagged `v<version>` by hand.

The desktop wrapper lives in `electron/`. Three.js is bundled into the app, so no internet connection is needed except for updates. The installer isn't code-signed, so Windows SmartScreen may warn the first time (choose *More info → Run anyway*).

## Make it yours

Almost everything personal lives in **`config.js`**:

| What | Where |
|---|---|
| Atlas name and tagline | `ATLAS_NAME`, `ATLAS_TAGLINE` |
| System colours and descriptions | `SYSTEMS` |
| Systems shown at start | `DEFAULT_VISIBLE` |
| Preset buttons | `PRESETS` |
| Quick picks in search | `FEATURED` |
| Your own notes on any structure | `NOTES` (key = name as shown in search, lower case) |

Colours and fonts for the interface are at the top of `index.html` (`--accent`, `--bg`, …).

## Files

```
index.html   page layout and styles
app.js       3D scene, loading, picking, explode layout, search, panels
config.js    your settings and notes
models/      anatomy geometry (atlas.json + 15 gzip-compressed .bin chunks, ~33 MB)
```

## Deploy

It's a static site. Drag the folder onto Netlify Drop, or push it to GitHub and import it in Vercel (Framework: "Other", no build command, output directory `.`). GitHub Pages works too.

## Credits & licence

Anatomy data: **BodyParts3D**, © The Database Center for Life Science, licensed **CC BY 4.0**. Keep this attribution if you redistribute the data (see `ATTRIBUTION.md`). The browser-ready geometry was prepared by the open-source [human-atlas](https://github.com/ashemag/human-atlas) project (MIT).

This is a learning tool, not a medical, diagnostic or surgical reference.
