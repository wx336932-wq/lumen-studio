# Lumen Studio: Visual HTML Editor

A browser-based visual editor for designing layouts and exporting clean HTML and CSS. It's plain HTML, CSS and vanilla JavaScript, with no backend, no build step and no accounts. It runs from `index.html` or from GitHub Pages.

## Run it

- **Locally:** open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari). If a browser limits `file://` features, serve the folder instead, for example `python3 -m http.server`, and open `http://localhost:8000`.
- **GitHub Pages:** push these files to a repository's root, then open **Settings → Pages → Deploy from a branch → `main` / root**. Every path is relative, so it works under `https://<user>.github.io/<repo>/`.

## Files

| File | Purpose |
|---|---|
| `index.html` | App shell, SVG icon sprite, panels and dialogs |
| `styles.css` | UI design system: dark and light themes, responsive layout |
| `script.js` | All editor logic (model, rendering, interactions, panels, code mode, export, persistence) |

## Features

**Canvas:** pan and zoom workspace with an artboard; grid and snap-to-grid; select, Shift/Ctrl multi-select and marquee; drag to move; 8 resize handles that also work on rotated layers; rotation handle (Shift snaps to 15°); Shift keeps the ratio and Alt resizes from the centre; align to the artboard or the selection; distribute; z-order; inline text editing (double-click); pinch-zoom and long-press menus on touch.

**Tools:** select, hand, frame, text, image, shape (triangle, diamond, pentagon, hexagon, star, arrow), rectangle, circle, line (drag to set its angle), button, upload and asset library. The Insert tab adds headings, paragraphs, containers and custom HTML blocks. Tools and insert items can be clicked or dragged onto the canvas.

**Layers:** a tree with nested groups, rename (double-click), drag-and-drop reordering (drop on the middle of a group to move a layer into it), visibility, lock, duplicate, delete, group and ungroup. Selection stays in sync with the canvas.

**Properties:** X, Y, W, H, rotation and aspect-ratio lock; fill, gradient, opacity, border, radius, shadow and blur; full typography (family, size, weight, line height, letter spacing, alignment, colour, decoration, content); image fit, crop focus and zoom, alt text, replace, natural ratio; button links; custom HTML source. Drag any field label to scrub its value.

**Assets:** upload PNG, JPG, SVG or WebP (button, drag-drop or paste), add by URL, drag onto the canvas, replace the selected image, delete one asset or remove all unused ones, and download them. Assets are stored in IndexedDB.

**Code mode:** HTML, CSS and Live preview tabs with syntax highlighting (CodeMirror 5 from cdnjs). Format, copy, download and **Apply**: edited HTML and CSS are rendered off-screen, measured, and turned back into editable layers. Switching back to Design applies pending edits automatically.

**Export and projects:** self-contained HTML (CSS and images embedded), `index.html` + `styles.css`, CSS only, project JSON export and import, asset download, autosave to IndexedDB (with localStorage as a fallback), restore after refresh, rename, reset, example project, light and dark themes, fullscreen and preview at fit, desktop, tablet and mobile widths.

## Keyboard shortcuts

`V` select · `H` hand · `F` frame · `T` text · `I` image · `U` shape · `R` rectangle · `O` circle · `L` line · `B` button
`Ctrl/Cmd + C / V / X / D` copy, paste, cut, duplicate · `Ctrl/Cmd + Z` undo · `Ctrl/Cmd + Shift + Z` or `Ctrl + Y` redo
`Delete / Backspace` delete · arrows nudge 1 px, with Shift 10 px · `Ctrl/Cmd + A` select all
`Ctrl/Cmd + G` group · `Ctrl/Cmd + Shift + G` ungroup · `]` / `[` forward / backward · `Ctrl/Cmd + ] / [` front / back
`Ctrl/Cmd + Shift + L / H` lock / hide · `Enter` edit text or enter a group · `Esc` exit, deselect or cancel
`Space + drag` pan · `Ctrl/Cmd + scroll` zoom · `Ctrl/Cmd + 0` 100% · `Shift + 1` fit · `Shift + 2` zoom to selection
`Ctrl/Cmd + '` grid · `Ctrl/Cmd + Enter` preview · `Ctrl/Cmd + S` save now · `?` all shortcuts

## Exported HTML

The export is a fixed-size artboard (`<main class="artboard">`) with absolutely positioned children. Each layer gets a readable class based on its name, and groups become nested `<div>`s. `data-el`, `data-type` and `data-name` attributes let the editor re-import the code without losing anything. A tiny inline script scales the artboard down on narrow screens. Fonts load from Google Fonts.

## Known limitations

- Layouts are absolutely positioned at the artboard size. They are not fluid, responsive flex or grid layouts. On small screens the export scales down.
- Groups can't be rotated as a whole. Rotate their children instead.
- Code → canvas works best with code shaped like the editor's own output. Unknown elements are kept as Custom HTML layers. Pseudo-classes, media queries and animations stay in exported CSS only when you export straight from Code mode, and are not shown as editable properties.
- Image crop is non-destructive (fit, focus point and zoom). Pixels are never cut.
- Fonts and syntax highlighting come from CDNs. Offline, the editor falls back to system fonts and a plain code editor, and everything else keeps working.
- Uploaded images live in this browser's storage. Export a project JSON to move work between browsers or devices.
- Scripts inside Custom HTML don't run in the editor. They run in Preview and in exported files.

## Canvas engine (Phase 2)

- Smart guides: edges and centres snap to the artboard and to other layers, with pink alignment lines and live distance labels. Hold **Alt** while dragging to move freely. Toggle in Settings → Smart guides or the Artboard panel.
- Group rotation: two or more layers (or a group) rotate together around their shared centre; **Shift** snaps to 15°.
- Zoom 10%–400%, anchored at the cursor. A mouse wheel zooms, a trackpad scrolls (pinch or Ctrl/Cmd + scroll zooms). Change it in Settings → Scroll wheel.
- Pan with Space + drag, the Hand tool (H), the middle mouse button, or trackpad scroll.
- Ctrl/Cmd + 0 resets to 100%, Shift + 1 fits the artboard, Shift + 2 fits the selection, with smooth transitions.
- Artboard fill can be set to none (transparent, shown as a checkerboard and exported as `transparent`).
## Element engine (Phase 3)

- **Text:** heading, paragraph and text layers with on-canvas editing (double-click, Escape to finish, multiline). Font library of 25 families (Google Fonts load on first use), weight 100–900, italic, case (upper / lower / capitalise), alignment, vertical alignment, line height, letter spacing, decoration, wrap on/off, and a semantic HTML tag (h1–h6, p, span…).
- **Shapes:** rectangle, rounded rectangle, circle / ellipse, line (solid, dashed, dotted) and polygon shapes (triangle, diamond, pentagon, hexagon, octagon, star, arrow, parallelogram, cross) drawn as SVG with real fill, gradient, stroke and stroke style.
- **Images:** upload (PNG, JPG, SVG, WebP, GIF), asset library, image URL, replace in place, fit (cover / contain / stretch), crop focus, zoom, 9-point alignment, and a placeholder if a source fails to load.
- **Buttons:** export as a link (URL, new tab), a button or a submit button. Side padding, hover fill and text colour (shown in Preview and export).
- **Containers & frames:** drag a layer onto one to put it inside; children move with their parent, can be clipped, and export nested.
- **Inspector:** context-aware sections, "Mixed" for differing values in a multi-selection, shadow on/off with spread, border style, and a colour popover with palette, recent colours, RGB and an eyedropper (Chromium).
- **Presets:** Insert tab → text, shape and button presets (they only set starting values).
