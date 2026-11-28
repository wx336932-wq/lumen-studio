/* =========================================================
   Lumen Studio — Visual HTML Editor
   Vanilla JS, no build step. Runs from index.html or GitHub Pages.
   Sections:
     1. Utilities           6. Overlay & selection handles
     2. Model & defaults    7. Pointer interactions
     3. History & storage   8. Layers / assets / inspector panels
     4. Assets              9. Code mode, export & import
     5. Canvas rendering   10. Actions, menus, keyboard, boot
   ========================================================= */
(() => {
'use strict';

/* ---------------- 1. Utilities ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => 'e' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round = (v, p = 2) => { const m = Math.pow(10, p); return Math.round(v * m) / m; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = v => round(v, 2) + 'px';
const deg2rad = d => d * Math.PI / 180;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl';
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const icon = (name, cls = '') => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
const slug = s => (String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'el').replace(/^(\d)/, 'el-$1');

function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return { r: 0, g: 0, b: 0 };
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
const rgba = (hex, a) => { const { r, g, b } = hexToRgb(hex); return `rgba(${r}, ${g}, ${b}, ${round(a, 3)})`; };
const toHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
function parseColor(str) {
  if (!str) return null;
  str = String(str).trim();
  if (str === 'transparent') return { hex: '#000000', a: 0 };
  if (str[0] === '#') { const { r, g, b } = hexToRgb(str); return { hex: toHex(r, g, b), a: 1 }; }
  const m = str.match(/[\d.]+%?/g);
  if (!m || m.length < 3) return null;
  const a = m.length > 3 ? (m[3].endsWith('%') ? parseFloat(m[3]) / 100 : parseFloat(m[3])) : 1;
  return { hex: toHex(+m[0], +m[1], +m[2]), a };
}
/* normalise any CSS colour to #rrggbb for <input type=color> */
function colorInputValue(c) { const p = parseColor(c); return p ? p.hex : '#000000'; }

function downloadBlob(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function dataURLtoBlob(dataURL) {
  const [head, body] = dataURL.split(',');
  const mime = (head.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  if (/;base64/.test(head)) {
    const bin = atob(body); const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}
const readAsDataURL = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
const loadImageSize = src => new Promise(res => {
  const img = new Image();
  img.onload = () => res({ w: img.naturalWidth || 300, h: img.naturalHeight || 200, ok: true });
  img.onerror = () => res({ w: 300, h: 200, ok: false });
  img.src = src;
});

/* ---------------- 2. Model & defaults ---------------- */
const FONTS = {
  'Inter': "'Inter', system-ui, sans-serif",
  'Space Grotesk': "'Space Grotesk', system-ui, sans-serif",
  'DM Sans': "'DM Sans', system-ui, sans-serif",
  'Playfair Display': "'Playfair Display', Georgia, serif",
  'DM Serif Display': "'DM Serif Display', Georgia, serif",
  'JetBrains Mono': "'JetBrains Mono', ui-monospace, monospace",
  'Georgia': "Georgia, 'Times New Roman', serif",
  'Poppins': "'Poppins', system-ui, sans-serif",
  'Montserrat': "'Montserrat', system-ui, sans-serif",
  'Roboto': "'Roboto', system-ui, sans-serif",
  'Open Sans': "'Open Sans', system-ui, sans-serif",
  'Lato': "'Lato', system-ui, sans-serif",
  'Manrope': "'Manrope', system-ui, sans-serif",
  'Work Sans': "'Work Sans', system-ui, sans-serif",
  'Nunito': "'Nunito', system-ui, sans-serif",
  'Raleway': "'Raleway', system-ui, sans-serif",
  'Oswald': "'Oswald', 'Arial Narrow', sans-serif",
  'Bebas Neue': "'Bebas Neue', Impact, sans-serif",
  'Merriweather': "'Merriweather', Georgia, serif",
  'Lora': "'Lora', Georgia, serif",
  'Fraunces': "'Fraunces', Georgia, serif",
  'IBM Plex Mono': "'IBM Plex Mono', ui-monospace, monospace",
  'System UI': "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'Arial': "Arial, Helvetica, sans-serif",
  'Times New Roman': "'Times New Roman', Times, serif",
  'Courier New': "'Courier New', Courier, monospace",
};
const GOOGLE_FONTS = { 'Inter': 'Inter:wght@300;400;500;600;700;800', 'Space Grotesk': 'Space+Grotesk:wght@400;500;700', 'DM Sans': 'DM+Sans:wght@400;500;700', 'Playfair Display': 'Playfair+Display:wght@400;600;700;800', 'DM Serif Display': 'DM+Serif+Display', 'JetBrains Mono': 'JetBrains+Mono:wght@400;500;700',
  'Poppins': 'Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400', 'Montserrat': 'Montserrat:ital,wght@0,300..900;1,400', 'Roboto': 'Roboto:ital,wght@0,300;0,400;0,500;0,700;0,900;1,400',
  'Open Sans': 'Open+Sans:ital,wght@0,300..800;1,400', 'Lato': 'Lato:ital,wght@0,300;0,400;0,700;0,900;1,400', 'Manrope': 'Manrope:wght@300..800', 'Work Sans': 'Work+Sans:ital,wght@0,300..900;1,400',
  'Nunito': 'Nunito:ital,wght@0,300..900;1,400', 'Raleway': 'Raleway:ital,wght@0,300..900;1,400', 'Oswald': 'Oswald:wght@300..700', 'Bebas Neue': 'Bebas+Neue',
  'Merriweather': 'Merriweather:ital,wght@0,300;0,400;0,700;0,900;1,400', 'Lora': 'Lora:ital,wght@0,400..700;1,400', 'Fraunces': 'Fraunces:ital,wght@0,300..900;1,400', 'IBM Plex Mono': 'IBM+Plex+Mono:ital,wght@0,400;0,500;0,700;1,400' };
/* the editor preloads the six original families; others load on first use, one stylesheet each */
const PRELOADED = new Set(['Inter', 'Space Grotesk', 'DM Sans', 'Playfair Display', 'DM Serif Display', 'JetBrains Mono']);
const loadedFonts = new Set();
function ensureFont(f) {
  if (!GOOGLE_FONTS[f] || PRELOADED.has(f) || loadedFonts.has(f)) return;
  loadedFonts.add(f);
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?family=${GOOGLE_FONTS[f]}&display=swap`;
  document.head.appendChild(l);
}
const fontStack = f => FONTS[f] || `'${String(f).replace(/'/g, '')}', system-ui, sans-serif`;

const SHAPES = {
  triangle: 'polygon(50% 0%, 100% 100%, 0% 100%)',
  diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  pentagon: 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)',
  hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
  star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
  arrow: 'polygon(0% 30%, 60% 30%, 60% 0%, 100% 50%, 60% 100%, 60% 70%, 0% 70%)',
  octagon: 'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
  parallelogram: 'polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)',
  cross: 'polygon(35% 0%, 65% 0%, 65% 35%, 100% 35%, 100% 65%, 65% 65%, 65% 100%, 35% 100%, 35% 65%, 0% 65%, 0% 35%, 35% 35%)',
};
const shapePoints = k => (SHAPES[k] || SHAPES.triangle).replace(/^polygon\(|\)$/g, '').split(',').map(p => p.trim().split(/\s+/).map(v => parseFloat(v)).join(',')).join(' ');
/* element kinds that can hold children: groups, containers and frames */
const isBox = e => !!e && (e.type === 'container' || e.type === 'frame');
const canHold = e => !!e && (e.type === 'group' || isBox(e));
const TEXTY = new Set(['text', 'heading', 'paragraph', 'button']);
const TYPE_ICON = { text: 'type', heading: 'heading', paragraph: 'paragraph', button: 'button', rect: 'square', circle: 'circle', line: 'line', shape: 'shapes', image: 'image', container: 'box', frame: 'frame', html: 'html', group: 'group' };

const baseStyle = () => ({
  fill: '', gradOn: false, grad2: '#8b7cff', gradAngle: 135, opacity: 100,
  borderColor: '#d4d4d8', borderWidth: 0, radius: 0,
  shadowX: 0, shadowY: 8, shadowBlur: 24, shadowColor: '#000000', shadowAlpha: 0, blur: 0,
  fontFamily: 'Inter', fontSize: 16, fontWeight: 400, lineHeight: 1.4, letterSpacing: 0, align: 'left', color: '#111114', decoration: 'none',
  fontStyle: 'normal', textTransform: 'none', vAlign: 'top', wrap: true,
  borderStyle: 'solid', shadowSpread: 0,
  padX: 16, hoverOn: false, hoverFill: '#2b2b33', hoverColor: '#ffffff',
  fit: 'cover', posX: 50, posY: 50, zoom: 100, shape: 'triangle',
});
const TYPES = {
  text:      { label: 'Text',        w: 240, h: 32,  text: 'Double-click to edit', style: { fontSize: 20 } },
  heading:   { label: 'Heading',     w: 520, h: 70,  text: 'A bold headline', style: { fontSize: 56, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5 } },
  paragraph: { label: 'Paragraph',   w: 380, h: 78,  text: 'Write something thoughtful here. Paragraphs wrap inside their box and keep their line height.', style: { fontSize: 16, lineHeight: 1.6, color: '#4b4b55' } },
  button:    { label: 'Button',      w: 160, h: 48,  text: 'Get started', style: { fill: '#111114', color: '#ffffff', radius: 10, fontWeight: 600, align: 'center', fontSize: 15 } },
  rect:      { label: 'Rectangle',   w: 200, h: 140, style: { fill: '#d9d4ff' } },
  circle:    { label: 'Circle',      w: 140, h: 140, style: { fill: '#ffd3c4' } },
  line:      { label: 'Line',        w: 240, h: 2,   style: { fill: '#111114' } },
  shape:     { label: 'Shape',       w: 150, h: 140, style: { fill: '#9fe6c6' } },
  image:     { label: 'Image',       w: 320, h: 220, style: { radius: 12 } },
  container: { label: 'Container',   w: 360, h: 220, style: { fill: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', radius: 16 } },
  frame:     { label: 'Frame',       w: 420, h: 300, style: { fill: '#ffffff', shadowAlpha: 10, shadowY: 12, shadowBlur: 36 } },
  html:      { label: 'Custom HTML', w: 280, h: 120, html: '<div style="height:100%;display:grid;place-items:center;border:1px dashed #b4b4bd;border-radius:12px;font:500 14px Inter,sans-serif;color:#55555f">Custom <b>&nbsp;HTML&nbsp;</b> block</div>' },
  group:     { label: 'Group',       w: 0,   h: 0 },
};

const DEFAULT_PROJECT = () => ({
  app: 'lumen-studio', version: 1, name: 'Untitled project',
  artboard: { w: 1200, h: 800, bg: '#ffffff' }, canvasBg: '',
  grid: { show: false, snap: false, size: 8, objects: true },
  elements: [],
});

const S = {
  project: DEFAULT_PROJECT(), assets: [],
  sel: [], entered: null, hover: null,
  tool: 'select', shapeKind: 'triangle',
  zoom: 1, panX: 0, panY: 0,
  history: [], hIndex: -1, lastMergeKey: null, lastMergeTime: 0,
  clipboard: null, pasteCount: 0,
  collapsed: new Set(), editingId: null, spaceDown: false,
  mode: 'design', theme: 'dark', leftTab: 'layers',
  op: null, nodes: new Map(), assetURLs: new Map(), assetsDirty: false,
};

const els = () => S.project.elements;
const byId = id => els().find(e => e.id === id);
const childrenOf = pid => els().filter(e => e.parent === pid);
function descendants(id, out = []) { for (const c of childrenOf(id)) { out.push(c); if (c.type === 'group') descendants(c.id, out); } return out; }
function ancestors(el) { const out = []; let p = el && el.parent ? byId(el.parent) : null; while (p) { out.push(p); p = p.parent ? byId(p.parent) : null; } return out; }
const isDescendantOf = (el, ancId) => ancestors(el).some(a => a.id === ancId);
const effVisible = el => el.visible && ancestors(el).every(a => a.visible);
const effLocked = el => el.locked || ancestors(el).some(a => a.locked);
function drawOrder() { const out = []; const walk = pid => { for (const e of els()) if (e.parent === pid) { out.push(e); if (canHold(e)) walk(e.id); } }; walk(null); return out; }
const selEls = () => S.sel.map(byId).filter(Boolean);

function nextName(label) {
  const re = new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' (\\d+)$');
  let n = 0; for (const e of els()) { const m = e.name.match(re); if (m) n = Math.max(n, +m[1]); }
  return `${label} ${n + 1}`;
}
function makeEl(type, props = {}) {
  const d = TYPES[type] || TYPES.rect;
  const el = {
    id: uid(), type, name: nextName(d.label), x: 0, y: 0, w: d.w, h: d.h, rot: 0,
    visible: true, locked: false, parent: null, lockRatio: false,
    text: d.text || '', html: d.html || '', src: '', alt: '', href: '',
    tag: '', target: '', btnKind: 'link', clip: type === 'frame', meta: {},
    style: Object.assign(baseStyle(), d.style || {}),
  };
  if (type === 'shape') el.style.shape = S.shapeKind;
  if (props.style) { Object.assign(el.style, props.style); delete props.style; }
  return Object.assign(el, props);
}
/* make an older / imported element structurally complete */
function sanitizeEl(e) {
  const d = makeEl(TYPES[e.type] ? e.type : 'rect');
  const out = Object.assign(d, e);
  out.style = Object.assign(baseStyle(), e.style || {});
  ['x', 'y', 'w', 'h', 'rot'].forEach(k => { out[k] = Number(out[k]) || 0; });
  if (out.type !== 'group') { out.w = Math.max(1, out.w); out.h = Math.max(1, out.h); }
  return out;
}
function sanitizeProject(p) {
  const base = DEFAULT_PROJECT();
  const out = Object.assign(base, p || {});
  out.artboard = Object.assign(DEFAULT_PROJECT().artboard, (p && p.artboard) || {});
  out.grid = Object.assign(DEFAULT_PROJECT().grid, (p && p.grid) || {});
  out.elements = Array.isArray(p && p.elements) ? p.elements.map(sanitizeEl) : [];
  const ids = new Set(out.elements.map(e => e.id));
  out.elements.forEach(e => { if (e.parent && !ids.has(e.parent)) e.parent = null; });
  return out;
}

/* axis-aligned bounding box (respects rotation) */
function aabb(el) {
  if (!el.rot || el.type === 'group') return { x: el.x, y: el.y, w: el.w, h: el.h };
  const cx = el.x + el.w / 2, cy = el.y + el.h / 2, r = deg2rad(el.rot), c = Math.cos(r), s = Math.sin(r);
  const pts = [[-el.w / 2, -el.h / 2], [el.w / 2, -el.h / 2], [el.w / 2, el.h / 2], [-el.w / 2, el.h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
function unionBox(list) {
  if (!list.length) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const e of list) { const b = aabb(e); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
/* recompute every group's box from its children (deepest first); drop empty groups */
function normalizeGroups() {
  const groups = els().filter(e => e.type === 'group').sort((a, b) => ancestors(b).length - ancestors(a).length);
  for (const g of groups) {
    const kids = childrenOf(g.id);
    if (!kids.length) { S.project.elements = els().filter(e => e !== g); continue; }
    const b = unionBox(kids);
    Object.assign(g, { x: round(b.x), y: round(b.y), w: round(b.w), h: round(b.h), rot: 0 });
  }
  S.sel = S.sel.filter(id => byId(id));
  if (S.entered && !byId(S.entered)) S.entered = null;
}
function moveBy(el, dx, dy) {
  el.x = round(el.x + dx); el.y = round(el.y + dy);
  if (canHold(el)) descendants(el.id).forEach(d => { d.x = round(d.x + dx); d.y = round(d.y + dy); });
}

/* ---------------- 3. History & storage ---------------- */
function commit(mergeKey) {
  normalizeGroups();
  const snap = JSON.stringify(S.project);
  if (S.history[S.hIndex] === snap) { updateHistoryButtons(); return; }
  const now = Date.now();
  if (mergeKey && S.lastMergeKey === mergeKey && now - S.lastMergeTime < 800 && S.hIndex > 0) {
    S.history[S.hIndex] = snap;
  } else {
    S.history = S.history.slice(0, S.hIndex + 1);
    S.history.push(snap);
    if (S.history.length > 150) S.history.shift();
    S.hIndex = S.history.length - 1;
  }
  S.lastMergeKey = mergeKey || null; S.lastMergeTime = now;
  updateHistoryButtons();
  scheduleSave();
  if (S.mode === 'code') markCodeStale();
}
function resetHistory() { normalizeGroups(); S.history = [JSON.stringify(S.project)]; S.hIndex = 0; updateHistoryButtons(); }
function restoreSnap(i) {
  S.hIndex = i; S.project = JSON.parse(S.history[i]);
  S.sel = S.sel.filter(id => byId(id)); if (S.entered && !byId(S.entered)) S.entered = null;
  stopEditing(false); renderAll(); scheduleSave(); updateHistoryButtons();
}
function undo() { if (S.hIndex > 0) { restoreSnap(S.hIndex - 1); toast('Undo'); } }
function redo() { if (S.hIndex < S.history.length - 1) { restoreSnap(S.hIndex + 1); toast('Redo'); } }
function updateHistoryButtons() {
  $('#btnUndo').disabled = S.hIndex <= 0;
  $('#btnRedo').disabled = S.hIndex >= S.history.length - 1;
}

/* IndexedDB key/value store with localStorage fallback */
const Store = {
  db: null, ok: false,
  open() {
    return new Promise(res => {
      try {
        const req = indexedDB.open('lumen-studio', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => { this.db = req.result; this.ok = true; res(true); };
        req.onerror = () => res(false);
        req.onblocked = () => res(false);
      } catch (e) { res(false); }
    });
  },
  get(key) {
    if (!this.ok) { try { return Promise.resolve(JSON.parse(localStorage.getItem('lumen:' + key))); } catch (e) { return Promise.resolve(null); } }
    return new Promise(res => {
      try { const r = this.db.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => res(r.result == null ? null : r.result); r.onerror = () => res(null); }
      catch (e) { res(null); }
    });
  },
  set(key, val) {
    if (!this.ok) { try { localStorage.setItem('lumen:' + key, JSON.stringify(val)); return Promise.resolve(true); } catch (e) { return Promise.reject(e); } }
    return new Promise((res, rej) => {
      try { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(val, key); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); }
      catch (e) { rej(e); }
    });
  },
};
let saveTimer = null;
function setSaveStatus(state, label) {
  const el = $('#saveStatus'); el.classList.toggle('saving', state === 'saving'); el.classList.toggle('error', state === 'error');
  $('.label', el).textContent = label; el.title = label;
}
function scheduleSave() {
  setSaveStatus('saving', 'Saving…');
  clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500);
}
async function saveNow() {
  clearTimeout(saveTimer);
  try {
    await Store.set('project', S.project);
    if (S.assetsDirty) { await Store.set('assets', S.assets); S.assetsDirty = false; }
    const t = new Date();
    setSaveStatus('ok', 'Saved ' + t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  } catch (e) {
    setSaveStatus('error', 'Not saved — storage full');
  }
}
const prefs = {
  get(k, d) { try { const v = localStorage.getItem('lumen-pref:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('lumen-pref:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};

/* ---------------- 4. Assets ---------------- */
/* element.src is either "asset:<id>" (library) or a plain URL */
const assetById = id => S.assets.find(a => a.id === id);
function assetObjectURL(a) {
  if (!a) return '';
  if (!a.data.startsWith('data:')) return a.data;
  if (!S.assetURLs.has(a.id)) { try { S.assetURLs.set(a.id, URL.createObjectURL(dataURLtoBlob(a.data))); } catch (e) { return a.data; } }
  return S.assetURLs.get(a.id);
}
/* mode: 'view' (fast object URLs) or 'export' (self-contained data URLs) */
function resolveSrc(src, mode = 'view') {
  if (!src) return '';
  if (src.startsWith('asset:')) { const a = assetById(src.slice(6)); if (!a) return ''; return mode === 'export' ? a.data : assetObjectURL(a); }
  return src;
}
function srcFromURL(url) {
  for (const [id, u] of S.assetURLs) if (u === url) return 'asset:' + id;
  const a = S.assets.find(x => x.data === url); if (a) return 'asset:' + a.id;
  return url;
}
const ACCEPT = /^image\/(png|jpe?g|svg\+xml|webp)$/i;
async function addAssetFiles(files) {
  const added = [];
  for (const f of files) {
    const okType = ACCEPT.test(f.type) || /\.(png|jpe?g|svg|webp)$/i.test(f.name);
    if (!okType) { toast(`${f.name}: only PNG, JPG, SVG and WebP are supported`); continue; }
    if (f.size > 15 * 1024 * 1024) { toast(`${f.name} is larger than 15 MB`); continue; }
    const data = await readAsDataURL(f);
    const size = await loadImageSize(data);
    if (!size.ok) { toast(`Couldn't read ${f.name}`); continue; }
    const a = { id: uid(), name: f.name, mime: f.type || 'image/*', data, w: size.w, h: size.h, bytes: f.size };
    S.assets.unshift(a); added.push(a);
  }
  if (added.length) { S.assetsDirty = true; scheduleSave(); renderAssets(); toast(`${added.length} image${added.length > 1 ? 's' : ''} added to assets`); }
  return added;
}
async function addAssetURL(url) {
  url = url.trim(); if (!url) return null;
  if (!/^(https?:|data:image\/)/i.test(url)) { toast('Use an http(s) image URL'); return null; }
  const size = await loadImageSize(url);
  if (!size.ok) { toast("Couldn't load that image URL"); return null; }
  const name = decodeURIComponent(url.split('/').pop().split('?')[0] || 'image').slice(0, 60) || 'image';
  const a = { id: uid(), name, mime: 'url', data: url, w: size.w, h: size.h, bytes: 0, remote: true };
  S.assets.unshift(a); S.assetsDirty = true; scheduleSave(); renderAssets();
  return a;
}
const assetUsed = id => els().some(e => e.src === 'asset:' + id);
function deleteAsset(id, force) {
  const used = assetUsed(id);
  const go = () => {
    S.assets = S.assets.filter(a => a.id !== id);
    if (S.assetURLs.has(id)) { URL.revokeObjectURL(S.assetURLs.get(id)); S.assetURLs.delete(id); }
    if (used) { els().forEach(e => { if (e.src === 'asset:' + id) e.src = ''; }); commit(); renderAll(); }
    S.assetsDirty = true; scheduleSave(); renderAssets();
  };
  if (used && !force) {
    modal({ title: 'Delete asset in use?', body: '<p>This image is used on the canvas. Those image layers will show an empty placeholder.</p>', actions: [{ label: 'Cancel' }, { label: 'Delete', danger: true, onClick: go }] });
  } else go();
}
function removeUnusedAssets() {
  const unused = S.assets.filter(a => !assetUsed(a.id));
  if (!unused.length) { toast('Every asset is in use'); return; }
  unused.forEach(a => deleteAsset(a.id, true));
  toast(`Removed ${unused.length} unused asset${unused.length > 1 ? 's' : ''}`);
}

/* ---------------- 5. Canvas rendering ---------------- */
/* CSS properties for an element; shared by the canvas and by the exporter */
function styleProps(el, ox = 0, oy = 0) {
  const s = el.style, p = {};
  p.position = 'absolute'; p.left = px(el.x - ox); p.top = px(el.y - oy); p.width = px(el.w); p.height = px(el.h);
  if (el.type === 'group') return p;
  if (el.rot) p.transform = `rotate(${round(el.rot, 2)}deg)`;
  if (s.opacity < 100) p.opacity = round(s.opacity / 100, 2);
  const shadow = s.shadowAlpha > 0 ? `${s.shadowX}px ${s.shadowY}px ${s.shadowBlur}px${s.shadowSpread ? ` ${s.shadowSpread}px` : ''} ${rgba(s.shadowColor, s.shadowAlpha / 100)}` : '';
  if (el.type === 'shape') {
    // shapes draw as inline SVG (fill, stroke, gradient); shadow follows the outline via drop-shadow
    const f = [];
    if (s.shadowAlpha > 0) f.push(`drop-shadow(${s.shadowX}px ${s.shadowY}px ${round(s.shadowBlur / 2, 2)}px ${rgba(s.shadowColor, s.shadowAlpha / 100)})`);
    if (s.blur > 0) f.push(`blur(${s.blur}px)`);
    if (f.length) p.filter = f.join(' ');
    return p;
  }
  if (s.gradOn) p.background = `linear-gradient(${s.gradAngle}deg, ${s.fill || 'transparent'}, ${s.grad2})`;
  else if (s.fill) p['background-color'] = s.fill;
  if (el.type === 'line' && s.borderStyle && s.borderStyle !== 'solid') { delete p.background; delete p['background-color']; p['border-top'] = `${round(el.h, 2)}px ${s.borderStyle} ${s.fill || 'currentColor'}`; }
  if (s.borderWidth > 0 && el.type !== 'line') p.border = `${s.borderWidth}px ${s.borderStyle || 'solid'} ${s.borderColor}`;
  if (el.type === 'circle') p['border-radius'] = '50%';
  else if (s.radius > 0 && el.type !== 'line' && el.type !== 'shape') p['border-radius'] = px(s.radius);
  else if (el.type === 'line' && (!s.borderStyle || s.borderStyle === 'solid')) p['border-radius'] = px(Math.min(el.h, el.w) / 2);
  if (shadow) p['box-shadow'] = shadow;
  if (s.blur > 0) p.filter = `blur(${s.blur}px)`;
  if (el.type === 'image' || el.type === 'html' || (isBox(el) && el.clip)) p.overflow = 'hidden';
  if (TEXTY.has(el.type)) {
    p['font-family'] = fontStack(s.fontFamily);
    p['font-size'] = px(s.fontSize);
    p['font-weight'] = s.fontWeight;
    p['line-height'] = s.lineHeight;
    if (s.letterSpacing) p['letter-spacing'] = px(s.letterSpacing);
    p.color = s.color;
    p['text-align'] = s.align;
    if (s.fontStyle === 'italic') p['font-style'] = 'italic';
    if (s.textTransform && s.textTransform !== 'none') p['text-transform'] = s.textTransform;
    if (el.type === 'button') {
      p.display = 'flex'; p['align-items'] = 'center';
      p['justify-content'] = { left: 'flex-start', right: 'flex-end', justify: 'center', center: 'center' }[s.align] || 'center';
      p.padding = `0 ${s.padX != null ? s.padX : 16}px`; p['text-decoration'] = s.decoration; p.cursor = 'pointer';
      if (s.wrap === false) p['white-space'] = 'nowrap';
    } else {
      if (s.decoration !== 'none') p['text-decoration'] = s.decoration;
      p['white-space'] = s.wrap === false ? 'pre' : 'pre-wrap'; p['overflow-wrap'] = 'break-word';
      if (s.vAlign === 'middle' || s.vAlign === 'bottom') { p.display = 'flex'; p['flex-direction'] = 'column'; p['justify-content'] = s.vAlign === 'middle' ? 'center' : 'flex-end'; }
    }
  }
  return p;
}
function imgProps(s) {
  const p = { display: 'block', width: '100%', height: '100%', 'object-fit': s.fit };
  if (s.fit !== 'fill') p['object-position'] = `${s.posX}% ${s.posY}%`;
  if (s.zoom !== 100) { p.transform = `scale(${round(s.zoom / 100, 3)})`; p['transform-origin'] = `${s.posX}% ${s.posY}%`; }
  return p;
}
const cssText = p => Object.entries(p).map(([k, v]) => `${k}: ${v};`).join(' ');

/* inline SVG for polygon shapes: real fill, stroke and gradient that follow the outline */
function shapeSVG(el) {
  const s = el.style, gid = 'lg-' + el.id;
  let defs = '', fill = s.fill || 'none';
  if (s.gradOn) {
    const a = deg2rad(s.gradAngle), dx = Math.sin(a), dy = -Math.cos(a);
    defs = `<defs><linearGradient id="${gid}" x1="${round(0.5 - dx / 2, 3)}" y1="${round(0.5 - dy / 2, 3)}" x2="${round(0.5 + dx / 2, 3)}" y2="${round(0.5 + dy / 2, 3)}"><stop offset="0" stop-color="${esc(s.fill || 'transparent')}"/><stop offset="1" stop-color="${esc(s.grad2)}"/></linearGradient></defs>`;
    fill = `url(#${gid})`;
  }
  const bw = s.borderWidth || 0;
  const dash = bw && s.borderStyle === 'dashed' ? ` stroke-dasharray="${bw * 3} ${bw * 2}"` : bw && s.borderStyle === 'dotted' ? ` stroke-dasharray="${bw} ${bw * 1.5}" stroke-linecap="round"` : '';
  const stroke = bw ? ` stroke="${esc(s.borderColor)}" stroke-width="${bw}" stroke-linejoin="round" vector-effect="non-scaling-stroke"${dash}` : '';
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style="display:block;overflow:visible;width:100%;height:100%;fill:none;stroke:none">${defs}<polygon points="${shapePoints(s.shape)}" fill="${esc(fill)}"${stroke}/></svg>`;
}
/* where an element's DOM node lives: inside its nearest container/frame, else on the artboard */
function hostOf(el) {
  let p = el.parent ? byId(el.parent) : null;
  while (p && p.type === 'group') p = p.parent ? byId(p.parent) : null;
  return p && isBox(p) ? p : null;
}
const hostOffset = h => h ? { x: h.x + (h.style.borderWidth || 0), y: h.y + (h.style.borderWidth || 0) } : { x: 0, y: 0 };
function buildNode(el) {
  const n = document.createElement('div');
  n.className = 'el'; n.dataset.id = el.id;
  const c = document.createElement('div'); c.className = 'el-content'; n.appendChild(c);
  return n;
}
function updateNode(el, z) {
  if (el.type === 'group') return;
  let n = S.nodes.get(el.id);
  if (!n) { n = buildNode(el); S.nodes.set(el.id, n); }
  const host = hostOf(el);
  let hostNode = $('#artboard');
  if (host) { if (!S.nodes.get(host.id)) updateNode(host); hostNode = S.nodes.get(host.id) || hostNode; }
  if (n.parentNode !== hostNode) hostNode.appendChild(n);
  const off = hostOffset(host);
  n.className = 'el' + (TEXTY.has(el.type) && el.type !== 'button' ? ' is-text' : '') + (el.type === 'button' ? ' is-button' : '') + (el.type === 'html' ? ' is-html' : '') + (S.editingId === el.id ? ' editing' : '');
  const p = styleProps(el, off.x, off.y);
  if (el.type === 'button') { delete p.display; delete p['align-items']; delete p['justify-content']; delete p.padding; }
  let css = cssText(p);
  if (z != null) n.dataset.z = z;
  css += ` z-index: ${n.dataset.z || 1};`;
  if (!effVisible(el)) css += ' display: none;';
  n.style.cssText = css;
  const c = n.firstChild;
  if (el.type === 'button') c.style.cssText = `display:flex;align-items:center;justify-content:${{ left: 'flex-start', right: 'flex-end' }[el.style.align] || 'center'};padding:0 ${el.style.padX != null ? el.style.padX : 16}px;${el.style.wrap === false ? 'white-space:nowrap;' : ''}`;
  else if (TEXTY.has(el.type)) c.style.cssText = (el.style.vAlign === 'middle' || el.style.vAlign === 'bottom' ? 'height:auto;' : '') + (el.style.wrap === false ? 'white-space:pre;' : '');
  else c.style.cssText = '';
  if (S.editingId === el.id) return;
  const key = el.type + '|' + (TEXTY.has(el.type) ? el.text : el.type === 'html' ? el.html : el.type === 'image' ? el.src + JSON.stringify(imgProps(el.style)) + el.alt : el.type === 'shape' ? shapeSVG(el) : '');
  if (c.dataset.key === key) return;
  c.dataset.key = key;
  if (TEXTY.has(el.type)) c.textContent = el.text;
  else if (el.type === 'html') c.innerHTML = el.html;
  else if (el.type === 'image') {
    const src = resolveSrc(el.src);
    if (src) {
      c.innerHTML = `<img alt="${esc(el.alt)}" src="${esc(src)}" style="${cssText(imgProps(el.style))}" draggable="false">`;
      // a source that fails to load shows a placeholder instead of a broken icon
      c.firstChild.addEventListener('error', () => { if (c.dataset.key === key) c.innerHTML = '<div class="el-placeholder">Image couldn’t load · Replace in properties</div>'; }, { once: true });
    }
    else c.innerHTML = '<div class="el-placeholder">No image · Replace in properties</div>';
  } else if (el.type === 'shape') c.innerHTML = shapeSVG(el);
  else c.textContent = '';
}
function renderCanvas() {
  const ab = $('#artboard'), A = S.project.artboard;
  ab.style.width = px(A.w); ab.style.height = px(A.h); ab.style.backgroundColor = A.bg || 'transparent';
  ab.classList.toggle('transparent', !A.bg);
  if (S.project.grid.show) {
    const g = Math.max(2, S.project.grid.size);
    ab.style.backgroundImage = 'linear-gradient(rgba(120,120,140,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(120,120,140,.18) 1px, transparent 1px)';
    ab.style.backgroundSize = `${g}px ${g}px`;
  } else { ab.style.backgroundImage = ''; ab.style.backgroundSize = ''; }
  $('#viewport').style.backgroundColor = S.project.canvasBg || '';
  const order = drawOrder(); const alive = new Set();
  order.forEach((el, i) => { alive.add(el.id); updateNode(el, i + 1); });
  for (const [id, n] of S.nodes) if (!alive.has(id) || byId(id).type === 'group') { n.remove(); S.nodes.delete(id); }
  $('#emptyHint').hidden = els().length > 0 || S.mode !== 'design';
}
function applyView() {
  $('#stage').style.transform = `translate(${round(S.panX, 2)}px, ${round(S.panY, 2)}px) scale(${S.zoom})`;
  $('#zoomLabel').textContent = Math.round(S.zoom * 100) + '%';
  renderOverlay();
}
function renderAll() {
  renderCanvas(); applyView(); renderLayers(); renderInspector(); updateHud(); renderAssets();
  $('#projectName').textContent = S.project.name;
}

/* ---------------- viewport math ---------------- */
const vpRect = () => $('#viewport').getBoundingClientRect();
function toArt(clientX, clientY) { const r = vpRect(); return { x: (clientX - r.left - S.panX) / S.zoom, y: (clientY - r.top - S.panY) / S.zoom }; }
const ZOOM_MIN = 0.1, ZOOM_MAX = 4;
let viewAnim = 0;
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* smoothly move the view to a target zoom/pan (buttons, fit, reset); wheel and pinch stay instant */
function animateView(z, px2, py2) {
  cancelAnimationFrame(viewAnim);
  if (reduceMotion()) { S.zoom = z; S.panX = px2; S.panY = py2; applyView(); return; }
  const z0 = S.zoom, x0 = S.panX, y0 = S.panY, t0 = performance.now(), D = 180;
  const step = t => {
    const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
    // interpolate zoom geometrically so the anchor point stays steady
    S.zoom = z0 * Math.pow(z / z0, e); S.panX = x0 + (px2 - x0) * e; S.panY = y0 + (py2 - y0) * e;
    if (k >= 1) { S.zoom = z; S.panX = px2; S.panY = py2; }
    applyView(); if (k < 1) viewAnim = requestAnimationFrame(step);
  };
  viewAnim = requestAnimationFrame(step);
}
function zoomAt(z, sx, sy, animate) {
  z = clamp(z, ZOOM_MIN, ZOOM_MAX);
  if (animate) { const ax = (sx - S.panX) / S.zoom, ay = (sy - S.panY) / S.zoom; animateView(z, sx - ax * z, sy - ay * z); return; }
  cancelAnimationFrame(viewAnim);
  const ax = (sx - S.panX) / S.zoom, ay = (sy - S.panY) / S.zoom;
  S.zoom = z; S.panX = sx - ax * z; S.panY = sy - ay * z; applyView();
}
function zoomCenter(z, animate = true) { const r = vpRect(); zoomAt(z, r.width / 2, r.height / 2, animate); }
const ZOOM_STEPS = [0.1, 0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4];
function zoomStep(dir) { const z = S.zoom; const next = dir > 0 ? ZOOM_STEPS.find(s => s > z + 0.001) : [...ZOOM_STEPS].reverse().find(s => s < z - 0.001); zoomCenter(next || z); }
function fitView(box, maxZ = 1, animate = false) {
  const r = vpRect(); if (!r.width || !r.height) return;
  const A = S.project.artboard; box = box || { x: 0, y: 0, w: A.w, h: A.h };
  const pad = r.width < 600 ? 24 : 64;
  const z = clamp(Math.min((r.width - pad * 2) / Math.max(1, box.w), (r.height - pad * 2) / Math.max(1, box.h)), ZOOM_MIN, Math.min(maxZ, ZOOM_MAX));
  const px2 = (r.width - box.w * z) / 2 - box.x * z, py2 = (r.height - box.h * z) / 2 - box.y * z;
  if (animate) { animateView(z, px2, py2); return; }
  cancelAnimationFrame(viewAnim); S.zoom = z; S.panX = px2; S.panY = py2; applyView();
}
function fitSelection(animate = true) { const b = unionBox(selEls()); if (b) fitView({ x: b.x - 20, y: b.y - 20, w: b.w + 40, h: b.h + 40 }, 4, animate); }

/* ---------------- 6. Overlay & selection handles ---------------- */
const HANDLES = [['nw', -1, -1], ['n', 0, -1], ['ne', 1, -1], ['e', 1, 0], ['se', 1, 1], ['s', 0, 1], ['sw', -1, 1], ['w', -1, 0]];
const CURSORS = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize'];
function handleCursor(hx, hy, rot) {
  const base = Math.atan2(hy, hx) * 180 / Math.PI + rot; // angle of handle direction
  const idx = Math.round((((base + 90) % 180) + 180) % 180 / 45) % 4;
  return CURSORS[idx];
}
function boxHTML(b, rot, cls, withHandles, label) {
  const z = S.zoom, x = S.panX + b.x * z, y = S.panY + b.y * z, w = b.w * z, h = b.h * z;
  let inner = '';
  if (withHandles) {
    const small = w < 24 || h < 24;
    for (const [k, hx, hy] of HANDLES) {
      if (small && hx !== 0 && hy !== 0 && false) continue;
      if ((w < 16 && hx === 0) || (h < 16 && hy === 0)) continue;
      inner += `<div class="handle" data-h="${k}" style="left:${(hx + 1) / 2 * 100}%;top:${(hy + 1) / 2 * 100}%;cursor:${handleCursor(hx, hy, rot)}"></div>`;
    }
    if (withHandles === 'rot') inner += '<div class="rot-stem"></div><div class="handle rot" data-h="rot" style="left:50%;top:-22px"></div>';
  }
  if (label) inner += `<div class="size-tag" style="transform:translateX(-50%) rotate(${-rot}deg)">${label}</div>`;
  return `<div class="ov-box ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${rot ? `transform:rotate(${rot}deg);` : ''}">${inner}</div>`;
}
function renderOverlay() {
  const ov = $('#overlay'); if (!ov) return;
  let html = '';
  const A = S.project.artboard;
  html += `<div class="ab-label" style="left:${S.panX}px;top:${S.panY - 20}px">${esc(S.project.name)} · ${A.w} × ${A.h}</div>`;
  if (S.entered) { const g = byId(S.entered); if (g) html += boxHTML(g, 0, 'group-box multi', false); }
  if (S.hover && !S.sel.includes(S.hover) && !S.op) { const h = byId(S.hover); if (h && effVisible(h)) html += boxHTML(h, h.rot, 'hover', false); }
  const sel = selEls().filter(effVisible);
  if (S.editingId) { const e = byId(S.editingId); if (e) html += boxHTML(e, e.rot, '', false); }
  else if (sel.length === 1) {
    const e = sel[0]; const locked = effLocked(e);
    const showLabel = S.op && (S.op.type === 'resize' || S.op.type === 'create') ? `${Math.round(e.w)} × ${Math.round(e.h)}` : S.op && S.op.type === 'rotate' ? `${Math.round(e.rot)}°` : '';
    html += boxHTML(e, e.rot, (locked ? 'locked ' : '') + (e.type === 'group' ? 'group-box' : ''), locked ? false : (rotBlocked(sel) ? true : 'rot'), S.op && S.op.type === 'rotate' && S.op.mode === 'multi' ? `${Math.round(S.op.delta || 0)}°` : showLabel);
  } else if (sel.length > 1) {
    sel.forEach(e => { html += boxHTML(e, e.rot, 'multi', false); });
    const b = unionBox(sel);
    const lbl = S.op && S.op.type === 'resize' ? `${Math.round(b.w)} × ${Math.round(b.h)}` : S.op && S.op.type === 'rotate' ? `${Math.round(S.op.delta || 0)}°` : '';
    html += boxHTML(b, 0, '', sel.some(effLocked) ? false : (rotBlocked(sel) ? true : 'rot'), lbl);
  }
  if (S.op && S.op.guides) html += guidesHTML(S.op.guides);
  if (S.op && S.op.type === 'create' && S.op.ghost) html += boxHTML(S.op.ghost, 0, 'draw-ghost', false, `${Math.round(S.op.ghost.w)} × ${Math.round(S.op.ghost.h)}`);
  ov.innerHTML = html;
}
/* a container or frame that holds layers keeps its children upright, so it isn't rotated on the canvas */
const rotBlocked = sel => sel.some(e => isBox(e) && childrenOf(e.id).length);
function updateHud() {
  $('#hudGrid').setAttribute('aria-pressed', String(!!S.project.grid.show));
  $('#hudSnap').setAttribute('aria-pressed', String(!!S.project.grid.snap));
  const sel = selEls();
  let info = `Artboard ${S.project.artboard.w} × ${S.project.artboard.h}`;
  if (sel.length === 1) info = `${sel[0].name} · ${Math.round(sel[0].x)}, ${Math.round(sel[0].y)} · ${Math.round(sel[0].w)} × ${Math.round(sel[0].h)}`;
  else if (sel.length > 1) info = `${sel.length} layers selected`;
  $('#hudInfo').textContent = info;
}

/* ---------------- selection ---------------- */
function setSelection(ids, opts = {}) {
  S.sel = Array.from(new Set(ids)).filter(id => byId(id));
  if (!opts.keepEntered) {
    // keep "entered" group consistent with selection
    if (S.sel.length) { const p = byId(S.sel[0]).parent; S.entered = p || null; }
  }
  renderOverlay(); renderLayers(); renderInspector(); updateHud();
}
/* the element the user means when clicking a leaf: climb to the group level currently entered */
function selectableFor(el) {
  if (!el) return null;
  if (S.entered && !isDescendantOf(el, S.entered) && el.id !== S.entered) S.entered = null;
  let cur = el;
  // climb through groups only: children of containers/frames are picked directly
  while (cur.parent && cur.parent !== S.entered && byId(cur.parent).type === 'group') cur = byId(cur.parent);
  return cur;
}
function elFromTarget(t) { const n = t && t.closest && t.closest('.el'); return n ? byId(n.dataset.id) : null; }

/* ---------------- smart guides & object snapping ---------------- */
/* snap candidates: artboard edges/centre plus every visible sibling not being moved */
function snapSources(excludeIds) {
  const A = S.project.artboard, list = [{ x: 0, y: 0, w: A.w, h: A.h, ab: true }];
  const ex = new Set(excludeIds);
  const ent = S.entered && byId(S.entered); if (ent && isBox(ent)) list.push(aabb(ent));
  for (const el of childrenOf(S.entered)) {
    if (ex.has(el.id) || !effVisible(el)) continue;
    list.push(aabb(el));
  }
  return list;
}
const linesOf = b => ({ x: [b.x, b.x + b.w / 2, b.x + b.w], y: [b.y, b.y + b.h / 2, b.y + b.h] });
/* find the smallest correction (within threshold) that aligns any of `mine` to any target line */
function bestSnap(mine, targets, thr) {
  let best = null;
  for (const m of mine) for (const t of targets) { const d = t - m; if (Math.abs(d) <= thr && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, v: t }; }
  return best;
}
/* returns the snapped delta for a moving box plus guides to draw */
function snapMove(box, dx, dy, sources, opts = {}) {
  const thr = 6 / S.zoom, G = S.project.grid;
  let nx = box.x + dx, ny = box.y + dy;
  const guides = { v: [], h: [], dist: [] };
  let sx = null, sy = null;
  if (G.objects !== false && !opts.noObjects) {
    const tx = [], ty = [];
    sources.forEach(s => { const L = linesOf(s); tx.push(...L.x); ty.push(...L.y); });
    const L = linesOf({ x: nx, y: ny, w: box.w, h: box.h });
    if (!opts.lockX) sx = bestSnap(L.x, tx, thr);
    if (!opts.lockY) sy = bestSnap(L.y, ty, thr);
    if (sx) nx += sx.d; if (sy) ny += sy.d;
  }
  if (G.snap) { if (!sx && !opts.lockX) nx = snapV(nx); if (!sy && !opts.lockY) ny = snapV(ny); }
  const me = { x: nx, y: ny, w: box.w, h: box.h };
  if (sx || sy) {
    const ML = linesOf(me);
    sources.forEach(s => {
      const SL = linesOf(s);
      if (sx) for (const v of SL.x) if (Math.abs(v - sx.v) < 0.01 && ML.x.some(m => Math.abs(m - v) < 0.01)) guides.v.push({ x: v, y1: Math.min(s.y, me.y), y2: Math.max(s.y + s.h, me.y + me.h) });
      if (sy) for (const v of SL.y) if (Math.abs(v - sy.v) < 0.01 && ML.y.some(m => Math.abs(m - v) < 0.01)) guides.h.push({ y: v, x1: Math.min(s.x, me.x), x2: Math.max(s.x + s.w, me.x + me.w) });
    });
  }
  guides.dist = gapsAround(me, sources.filter(s => !s.ab));
  return { dx: nx - box.x, dy: ny - box.y, guides };
}
/* distance to the nearest neighbour on each side (only for neighbours that overlap on the other axis) */
function gapsAround(me, others) {
  const out = []; const best = {};
  for (const o of others) {
    const ovY = o.y < me.y + me.h && o.y + o.h > me.y, ovX = o.x < me.x + me.w && o.x + o.w > me.x;
    if (ovY) {
      if (o.x + o.w <= me.x) { const g = me.x - (o.x + o.w); if (!best.l || g < best.l.g) best.l = { g, o }; }
      if (o.x >= me.x + me.w) { const g = o.x - (me.x + me.w); if (!best.r || g < best.r.g) best.r = { g, o }; }
    }
    if (ovX) {
      if (o.y + o.h <= me.y) { const g = me.y - (o.y + o.h); if (!best.t || g < best.t.g) best.t = { g, o }; }
      if (o.y >= me.y + me.h) { const g = o.y - (me.y + me.h); if (!best.b || g < best.b.g) best.b = { g, o }; }
    }
  }
  const midY = (o) => (Math.max(me.y, o.y) + Math.min(me.y + me.h, o.y + o.h)) / 2;
  const midX = (o) => (Math.max(me.x, o.x) + Math.min(me.x + me.w, o.x + o.w)) / 2;
  if (best.l) out.push({ ax: 'h', a: best.l.o.x + best.l.o.w, b: me.x, at: midY(best.l.o), g: best.l.g });
  if (best.r) out.push({ ax: 'h', a: me.x + me.w, b: best.r.o.x, at: midY(best.r.o), g: best.r.g });
  if (best.t) out.push({ ax: 'v', a: best.t.o.y + best.t.o.h, b: me.y, at: midX(best.t.o), g: best.t.g });
  if (best.b) out.push({ ax: 'v', a: me.y + me.h, b: best.b.o.y, at: midX(best.b.o), g: best.b.g });
  return out.filter(d => d.g > 0.5 && d.g < 2000);
}
function guidesHTML(g) {
  const z = S.zoom, X = v => S.panX + v * z, Y = v => S.panY + v * z;
  let h = '';
  g.v.forEach(l => { h += `<div class="guide gv" style="left:${X(l.x)}px;top:${Y(l.y1)}px;height:${(l.y2 - l.y1) * z}px"></div>`; });
  g.h.forEach(l => { h += `<div class="guide gh" style="top:${Y(l.y)}px;left:${X(l.x1)}px;width:${(l.x2 - l.x1) * z}px"></div>`; });
  (g.dist || []).forEach(d => {
    if (d.ax === 'h') h += `<div class="dist dh" style="left:${X(d.a)}px;top:${Y(d.at)}px;width:${(d.b - d.a) * z}px"><span>${Math.round(d.g)}</span></div>`;
    else h += `<div class="dist dv" style="top:${Y(d.a)}px;left:${X(d.at)}px;height:${(d.b - d.a) * z}px"><span>${Math.round(d.g)}</span></div>`;
  });
  return h;
}

/* ---------------- 7. Pointer interactions ---------------- */
const CREATE_TOOLS = new Set(['text', 'image', 'shape', 'rect', 'circle', 'line', 'button', 'frame']);
const snapV = v => S.project.grid.snap ? Math.round(v / S.project.grid.size) * S.project.grid.size : v;

function setTool(t) {
  S.tool = t;
  $$('.tool[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
  const vp = $('#viewport');
  vp.classList.toggle('tool-hand', t === 'hand');
  vp.classList.toggle('tool-create', CREATE_TOOLS.has(t));
  if (t !== 'shape') $('#shapeFlyout').hidden = true;
}
function addElement(type, opts = {}) {
  const el = makeEl(type, opts.props || {});
  const A = S.project.artboard;
  let cx = opts.cx, cy = opts.cy;
  if (cx == null) { const r = vpRect(); const c = toArt(r.left + r.width / 2, r.top + r.height / 2); cx = clamp(c.x, el.w / 2, Math.max(el.w / 2, A.w - el.w / 2)); cy = clamp(c.y, el.h / 2, Math.max(el.h / 2, A.h - el.h / 2)); }
  if (opts.box) Object.assign(el, opts.box);
  else {
    // keep click-placed layers on the artboard
    cx = clamp(cx, Math.min(el.w / 2, A.w / 2), Math.max(A.w / 2, A.w - el.w / 2)); cy = clamp(cy, Math.min(el.h / 2, A.h / 2), Math.max(A.h / 2, A.h - el.h / 2));
    el.x = round(snapV(cx - el.w / 2)); el.y = round(snapV(cy - el.h / 2));
  }
  el.parent = null;
  S.project.elements.push(el);
  autoParent(el);
  commit(); renderCanvas(); setSelection([el.id]);
  return el;
}
/* drop a layer into the topmost container/frame under its centre, or back out to the artboard */
function containerAt(cx, cy, exclude) {
  const order = drawOrder();
  for (let i = order.length - 1; i >= 0; i--) {
    const c = order[i];
    if (!isBox(c) || exclude(c) || !effVisible(c) || effLocked(c) || c.rot) continue;
    if (cx >= c.x && cx <= c.x + c.w && cy >= c.y && cy <= c.y + c.h) return c;
  }
  return null;
}
function autoParent(el) {
  if (!el || effLocked(el)) return false;
  const cur = el.parent ? byId(el.parent) : null;
  if (cur && cur.type === 'group') return false; // group membership is managed by Group / Ungroup
  const b = aabb(el), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const target = containerAt(cx, cy, c => c.id === el.id || isDescendantOf(c, el.id));
  const nid = target ? target.id : null;
  if (nid === (el.parent || null)) return false;
  el.parent = nid;
  const arr = S.project.elements; const i = arr.indexOf(el);
  const moving = [el, ...descendants(el.id)];
  // keep the moved branch on top of its new siblings
  S.project.elements = arr.filter(e => !moving.includes(e)).concat(moving);
  return true;
}
async function placeImageAsset(a, cx, cy, box) {
  const A = S.project.artboard;
  const max = Math.min(480, A.w * 0.6, A.h * 0.6);
  const k = Math.min(1, max / Math.max(a.w, a.h));
  const w = round(a.w * k), h = round(a.h * k);
  return addElement('image', { cx, cy, box, props: { src: 'asset:' + a.id, alt: a.name.replace(/\.[a-z0-9]+$/i, ''), w, h, lockRatio: true, name: nextName('Image') } });
}

/* start text editing directly on the canvas */
function startEditing(id) {
  const el = byId(id); if (!el || !TEXTY.has(el.type) || effLocked(el)) return;
  stopEditing(true);
  S.editingId = id; setSelection([id], { keepEntered: true });
  updateNode(el);
  const n = S.nodes.get(id); const c = n.firstChild;
  c.textContent = el.text;
  try { c.contentEditable = 'plaintext-only'; } catch (e) { c.contentEditable = 'true'; }
  if (c.contentEditable !== 'plaintext-only') c.contentEditable = 'true';
  c.focus();
  const range = document.createRange(); range.selectNodeContents(c);
  const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
  renderOverlay();
}
function stopEditing(save = true) {
  const id = S.editingId; if (!id) return;
  S.editingId = null;
  const el = byId(id); const n = S.nodes.get(id);
  if (n) { const c = n.firstChild; c.contentEditable = 'false'; c.removeAttribute('contenteditable');
    if (el && save) {
      const txt = c.innerText.replace(/\n$/, '');
      el.text = txt;
      // grow the box if text overflows
      if (el.type !== 'button' && c.scrollHeight > el.h + 1) el.h = Math.ceil(c.scrollHeight);
    }
    c.dataset.key = '';
  }
  window.getSelection().removeAllRanges();
  if (el) { updateNode(el); if (save) commit(); }
  renderOverlay(); renderInspector(); renderLayers();
}

function initPointer() {
  const vp = $('#viewport');
  const touches = new Map();
  let longPress = null;

  vp.addEventListener('pointerdown', e => {
    if (S.mode !== 'design') return;
    if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { // pinch: cancel any current op
      clearTimeout(longPress);
      if (S.op && S.op.type !== 'pinch') cancelOp();
      const [a, b] = [...touches.values()];
      const r = vpRect();
      S.op = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: S.zoom, mid0: { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top }, pan0: { x: S.panX, y: S.panY } };
      return;
    }
    if (S.editingId) { const n = S.nodes.get(S.editingId); if (n && n.contains(e.target)) return; stopEditing(true); }
    hideMenus();
    if (e.button === 2) return; // context menu handled separately
    vp.focus({ preventScroll: true });
    const sx = e.clientX, sy = e.clientY;
    const start = toArt(sx, sy);

    // pan
    if (e.button === 1 || S.spaceDown || S.tool === 'hand') {
      e.preventDefault();
      S.op = { type: 'pan', sx, sy, px: S.panX, py: S.panY }; vp.classList.add('panning');
      vp.setPointerCapture(e.pointerId); return;
    }
    // handles
    const h = e.target.closest && e.target.closest('.handle');
    if (h) { e.preventDefault(); startTransformOp(h.dataset.h, start, e); vp.setPointerCapture(e.pointerId); return; }

    // creation tools
    if (CREATE_TOOLS.has(S.tool)) {
      e.preventDefault();
      S.op = { type: 'create', tool: S.tool, start: { x: snapV(start.x), y: snapV(start.y) }, ghost: null, sx, sy };
      vp.setPointerCapture(e.pointerId); return;
    }

    const leaf = elFromTarget(e.target);
    let target = leaf ? selectableFor(leaf) : null;
    if (target && effLocked(target)) target = null;
    // with several layers selected, a plain press inside their shared box drags them rather than picking what's underneath
    if (S.sel.length > 1 && !(e.shiftKey || e.metaKey || e.ctrlKey) && (!target || !S.sel.includes(target.id))) {
      const ub = unionBox(selEls());
      if (ub && start.x >= ub.x && start.x <= ub.x + ub.w && start.y >= ub.y && start.y <= ub.y + ub.h) target = selEls()[0];
    }
    if (target) {
      const additive = e.shiftKey || e.metaKey || e.ctrlKey;
      if (additive) {
        const ids = S.sel.includes(target.id) ? S.sel.filter(i => i !== target.id) : [...S.sel, target.id];
        setSelection(ids, { keepEntered: true });
        if (!S.sel.includes(target.id)) return;
      } else if (!S.sel.includes(target.id)) setSelection([target.id], { keepEntered: true });
      const movers = selEls().filter(x => !effLocked(x));
      const orig = new Map();
      movers.forEach(m => { orig.set(m.id, { x: m.x, y: m.y }); if (canHold(m)) descendants(m.id).forEach(d => orig.set(d.id, { x: d.x, y: d.y })); });
      S.op = { type: 'move', start, sx, sy, orig, movers, box: unionBox(movers), moved: false, sources: null };
      if (e.pointerType === 'touch') longPress = setTimeout(() => { if (S.op && !S.op.moved) { S.op = null; S.ctxTarget = target.id; openContextMenu(sx, sy); } }, 550);
      vp.setPointerCapture(e.pointerId);
      return;
    }
    // empty space: marquee
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    if (!additive) { S.entered = null; if (S.sel.length) setSelection([]); }
    S.op = { type: 'marquee', start, sx, sy, base: additive ? [...S.sel] : [] };
    if (e.pointerType === 'touch') longPress = setTimeout(() => { if (S.op && S.op.type === 'marquee' && !S.op.movedFar) { S.op = null; $('#marquee').hidden = true; openContextMenu(sx, sy); } }, 550);
    vp.setPointerCapture(e.pointerId);
  });

  vp.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  vp.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
  vp.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const op = S.op;
    if (!op) { // hover highlight
      if (S.tool === 'select' && !S.editingId && e.pointerType === 'mouse') {
        const leaf = elFromTarget(e.target); const t = leaf ? selectableFor(leaf) : null;
        const id = t ? t.id : null;
        if (id !== S.hover) { S.hover = id; renderOverlay(); }
      }
      return;
    }
    if (op.type === 'pinch') {
      if (touches.size < 2) return;
      const [a, b] = [...touches.values()]; const r = vpRect();
      const d = Math.hypot(a.x - b.x, a.y - b.y); const mid = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
      const z = clamp(op.z0 * d / op.d0, ZOOM_MIN, ZOOM_MAX);
      const ax = (op.mid0.x - op.pan0.x) / op.z0, ay = (op.mid0.y - op.pan0.y) / op.z0;
      S.zoom = z; S.panX = mid.x - ax * z; S.panY = mid.y - ay * z; applyView(); return;
    }
    const dxS = e.clientX - op.sx, dyS = e.clientY - op.sy;
    if (Math.hypot(dxS, dyS) > 4) { clearTimeout(longPress); op.movedFar = true; }
    const p = toArt(e.clientX, e.clientY);
    if (op.type === 'pan') { S.panX = op.px + dxS; S.panY = op.py + dyS; applyView(); return; }
    if (op.type === 'move') {
      if (!op.moved && Math.hypot(dxS, dyS) < 3) return;
      op.moved = true;
      if (!op.movers.length) return;
      if (!op.moved) document.getSelection().removeAllRanges();
      let dx = p.x - op.start.x, dy = p.y - op.start.y;
      let lockX = false, lockY = false;
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) { dy = 0; lockY = true; } else { dx = 0; lockX = true; } }
      if (op.box) {
        if (!op.sources) op.sources = snapSources([...op.orig.keys()]);
        // hold Alt while dragging to move without smart-guide snapping
        const r = snapMove(op.box, dx, dy, op.sources, { lockX, lockY, noObjects: e.altKey });
        dx = r.dx; dy = r.dy; op.guides = r.guides;
      }
      for (const [id, o] of op.orig) { const el = byId(id); el.x = round(o.x + dx); el.y = round(o.y + dy); }
      normalizeGroups(); op.orig.forEach((_, id) => updateNode(byId(id)));
      renderOverlay(); refreshInspectorValues(); updateHud(); return;
    }
    if (op.type === 'resize') { doResize(op, p, e); return; }
    if (op.type === 'rotate' && op.mode === 'multi') {
      const c = op.center;
      let delta = Math.atan2(p.y - c.y, p.x - c.x) * 180 / Math.PI - op.a0;
      delta = ((delta + 540) % 360) - 180;
      if (e.shiftKey) delta = Math.round(delta / 15) * 15;
      op.delta = delta;
      const r = deg2rad(delta), cs = Math.cos(r), sn = Math.sin(r);
      for (const [id, o] of op.leaves) {
        const l = byId(id); const vx = o.cx - c.x, vy = o.cy - c.y;
        const ncx = c.x + vx * cs - vy * sn, ncy = c.y + vx * sn + vy * cs;
        l.x = round(ncx - o.w / 2); l.y = round(ncy - o.h / 2);
        let rr = o.rot + delta; rr = ((rr % 360) + 540) % 360 - 180; l.rot = round(rr, 1); updateNode(l);
      }
      normalizeGroups(); renderOverlay(); refreshInspectorValues(); updateHud(); return;
    }
    if (op.type === 'rotate') {
      const el = op.el; const c = op.center;
      let ang = Math.atan2(p.y - c.y, p.x - c.x) * 180 / Math.PI + 90;
      if (e.shiftKey) ang = Math.round(ang / 15) * 15;
      ang = ((ang % 360) + 360) % 360; if (ang > 180) ang -= 360;
      el.rot = round(ang, 1); updateNode(el); renderOverlay(); refreshInspectorValues(); return;
    }
    if (op.type === 'marquee') {
      const x1 = Math.min(op.start.x, p.x), y1 = Math.min(op.start.y, p.y), x2 = Math.max(op.start.x, p.x), y2 = Math.max(op.start.y, p.y);
      const m = $('#marquee'); const r = vpRect();
      const a = { x: S.panX + x1 * S.zoom, y: S.panY + y1 * S.zoom };
      Object.assign(m.style, { left: a.x + 'px', top: a.y + 'px', width: (x2 - x1) * S.zoom + 'px', height: (y2 - y1) * S.zoom + 'px' }); m.hidden = false;
      const hits = childrenOf(S.entered).filter(el => { if (!effVisible(el) || effLocked(el)) return false; const b = aabb(el); return b.x < x2 && b.x + b.w > x1 && b.y < y2 && b.y + b.h > y1; }).map(el => el.id);
      const ids = Array.from(new Set([...op.base, ...hits]));
      if (ids.join() !== S.sel.join()) { S.sel = ids; renderOverlay(); renderLayers(); updateHud(); }
      return;
    }
    if (op.type === 'create') {
      let x2 = snapV(p.x), y2 = snapV(p.y);
      let w = x2 - op.start.x, h = y2 - op.start.y;
      if (e.shiftKey || op.tool === 'circle' && e.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
      if (op.tool === 'line' && !e.shiftKey) { /* line: drag defines its length along the angle */ }
      op.ghost = { x: Math.min(op.start.x, op.start.x + w), y: Math.min(op.start.y, op.start.y + h), w: Math.abs(w), h: Math.abs(h) };
      op.endPt = { x: op.start.x + w, y: op.start.y + h };
      renderOverlay();
    }
  });

  const finish = e => {
    if (e.pointerType === 'touch') touches.delete(e.pointerId);
    clearTimeout(longPress);
    const op = S.op; if (!op) return;
    if (op.type === 'pinch') { if (touches.size < 2) S.op = null; return; }
    S.op = null;
    vp.classList.remove('panning');
    if (op.type === 'move') {
      if (op.moved) {
        const roots = op.movers.filter(m => !op.movers.some(o => o !== m && isDescendantOf(m, o.id)));
        const changed = roots.map(autoParent).filter(Boolean).length;
        commit(); if (changed) { renderCanvas(); const p = roots[0].parent ? byId(roots[0].parent) : null; toast(p ? `Moved into ${p.name}` : 'Moved onto the artboard'); setSelection(S.sel, {}); }
        renderInspector(); renderLayers();
      }
    }
    else if (op.type === 'resize' || op.type === 'rotate') { commit(); renderAll(); }
    else if (op.type === 'marquee') { $('#marquee').hidden = true; setSelection(S.sel, { keepEntered: true }); }
    else if (op.type === 'create') finishCreate(op);
    renderOverlay();
  };
  vp.addEventListener('pointerup', finish);
  vp.addEventListener('pointercancel', e => { touches.delete(e.pointerId); if (S.op && S.op.type !== 'pinch') cancelOp(); else S.op = null; $('#marquee').hidden = true; vp.classList.remove('panning'); });
  vp.addEventListener('pointerleave', () => { if (S.hover && !S.op) { S.hover = null; renderOverlay(); } });

  vp.addEventListener('dblclick', e => {
    if (S.mode !== 'design' || S.tool !== 'select') return;
    // pointer capture retargets dblclick to the viewport, so hit-test by position
    const hit = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.closest && n.closest('.el') && $('#artboard').contains(n));
    const leaf = elFromTarget(hit || e.target); if (!leaf) return;
    const t = selectableFor(leaf);
    if (t.type === 'group') { // enter group, select the next level down
      S.entered = t.id; const inner = selectableFor(leaf);
      setSelection([inner.id], { keepEntered: true });
      if (TEXTY.has(inner.type) && inner === leaf) startEditing(inner.id);
      return;
    }
    if (TEXTY.has(t.type)) startEditing(t.id);
    else if (t.type === 'image') { setSelection([t.id], { keepEntered: true }); pickImage('replace'); }
  });

  vp.addEventListener('contextmenu', e => {
    e.preventDefault(); if (S.mode !== 'design') return;
    const leaf = elFromTarget(e.target);
    S.ctxTarget = null;
    if (leaf) { const t = selectableFor(leaf); S.ctxTarget = t.id; if (!S.sel.includes(t.id)) setSelection([t.id], { keepEntered: true }); }
    else if (S.sel.length) setSelection([]);
    openContextMenu(e.clientX, e.clientY);
  });

  vp.addEventListener('wheel', e => {
    if (S.mode !== 'design') return;
    e.preventDefault();
    const r = vpRect();
    const mouseWheel = S.wheelMode === 'zoom' || (S.wheelMode !== 'pan' && !e.shiftKey && e.deltaX === 0 && (e.deltaMode === 1 || (Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY))));
    if (e.ctrlKey || e.metaKey || mouseWheel) { const f = Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025) * (e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 50 ? 4 : 1)); zoomAt(S.zoom * f, e.clientX - r.left, e.clientY - r.top); }
    else { const k = e.deltaMode ? 20 : 1; S.panX -= (e.shiftKey ? e.deltaY : e.deltaX) * k; S.panY -= (e.shiftKey ? 0 : e.deltaY) * k; applyView(); }
  }, { passive: false });

  // drag & drop from tools, insert list, asset library and the OS
  vp.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; vp.classList.add('drop-over'); });
  vp.addEventListener('dragleave', () => vp.classList.remove('drop-over'));
  vp.addEventListener('drop', async e => {
    e.preventDefault(); vp.classList.remove('drop-over');
    const p = toArt(e.clientX, e.clientY);
    const assetId = e.dataTransfer.getData('application/x-lumen-asset');
    const type = e.dataTransfer.getData('application/x-lumen-type');
    const preset = e.dataTransfer.getData('application/x-lumen-preset');
    if (preset) { addPreset(preset, p); return; }
    if (assetId) { const a = assetById(assetId); if (a) placeImageAsset(a, p.x, p.y); return; }
    if (type) { if (type === 'image') { S.pendingPoint = p; pickImage('place'); } else addElement(type, { cx: p.x, cy: p.y }); setTool('select'); return; }
    if (e.dataTransfer.files && e.dataTransfer.files.length) {
      const added = await addAssetFiles([...e.dataTransfer.files]);
      added.forEach((a, i) => placeImageAsset(a, p.x + i * 24, p.y + i * 24));
    }
  });
}
function cancelOp() {
  const op = S.op; S.op = null; if (!op) return;
  if (op.type === 'move' && op.orig) { for (const [id, o] of op.orig) { const el = byId(id); if (el) { el.x = o.x; el.y = o.y; } } normalizeGroups(); renderCanvas(); }
  if ((op.type === 'resize' || op.type === 'rotate') && op.snapshot) { S.project = JSON.parse(op.snapshot); renderCanvas(); }
  $('#marquee').hidden = true; renderOverlay();
}

function startTransformOp(h, start, e) {
  const sel = selEls().filter(x => !effLocked(x));
  if (!sel.length) return;
  const snapshot = JSON.stringify(S.project);
  if (h === 'rot' && rotBlocked(sel)) { toast('Containers that hold layers can’t be rotated'); return; }
  if (h === 'rot' && (sel.length > 1 || sel[0].type === 'group')) {
    // rotate several layers (or a group's contents) around their shared centre
    const b = unionBox(sel); const center = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const leaves = new Map();
    sel.forEach(s => { const list = s.type === 'group' ? descendants(s.id).filter(d => d.type !== 'group') : [s]; list.forEach(l => leaves.set(l.id, { cx: l.x + l.w / 2, cy: l.y + l.h / 2, w: l.w, h: l.h, rot: l.rot || 0 })); });
    S.op = { type: 'rotate', mode: 'multi', center, leaves, a0: Math.atan2(start.y - center.y, start.x - center.x) * 180 / Math.PI, delta: 0, sx: e.clientX, sy: e.clientY, snapshot };
    return;
  }
  if (h === 'rot') {
    const el = sel[0];
    S.op = { type: 'rotate', el, center: { x: el.x + el.w / 2, y: el.y + el.h / 2 }, sx: e.clientX, sy: e.clientY, snapshot };
    return;
  }
  const [, hx, hy] = HANDLES.find(x => x[0] === h);
  if (sel.length === 1 && sel[0].type !== 'group') {
    const el = sel[0];
    S.op = { type: 'resize', mode: 'single', el, hx, hy, start, o: { x: el.x, y: el.y, w: el.w, h: el.h, rot: el.rot }, sx: e.clientX, sy: e.clientY, snapshot };
  } else {
    const box = unionBox(sel);
    const leaves = new Map();
    sel.forEach(s => { const list = s.type === 'group' ? descendants(s.id).filter(d => d.type !== 'group') : isBox(s) ? [s, ...descendants(s.id).filter(d => d.type !== 'group')] : [s]; list.forEach(l => leaves.set(l.id, { x: l.x, y: l.y, w: l.w, h: l.h, fs: l.style.fontSize })); });
    S.op = { type: 'resize', mode: 'box', hx, hy, start, box, leaves, sx: e.clientX, sy: e.clientY, snapshot };
  }
}
function doResize(op, p, e) {
  const dx = p.x - op.start.x, dy = p.y - op.start.y;
  if (op.mode === 'single') {
    const el = op.el, o = op.o, r = deg2rad(o.rot), c = Math.cos(r), s = Math.sin(r);
    const lx = dx * c + dy * s, ly = -dx * s + dy * c; // pointer delta in element space
    let w = o.w + op.hx * lx, h = o.h + op.hy * ly;
    const keep = e.shiftKey || el.lockRatio || el.type === 'image' && el.lockRatio !== false && e.shiftKey;
    if ((e.shiftKey || el.lockRatio) && op.hx && op.hy) { const k = Math.max(w / o.w, h / o.h); w = o.w * k; h = o.h * k; }
    else if ((e.shiftKey || el.lockRatio) && op.hx) h = w * o.h / o.w;
    else if ((e.shiftKey || el.lockRatio) && op.hy) w = h * o.w / o.h;
    if (!o.rot && S.project.grid.snap) {
      if (op.hx) { const edge = op.hx > 0 ? snapV(o.x + w) : snapV(o.x + o.w - w); w = op.hx > 0 ? edge - o.x : o.x + o.w - edge; }
      if (op.hy) { const edge = op.hy > 0 ? snapV(o.y + h) : snapV(o.y + o.h - h); h = op.hy > 0 ? edge - o.y : o.y + o.h - edge; }
    }
    op.guides = null;
    if (!o.rot && S.project.grid.objects !== false && !(e.shiftKey || el.lockRatio)) {
      if (!op.sources) op.sources = snapSources([el.id, ...ancestors(el).map(a => a.id)]);
      const thr = 6 / S.zoom, tx = [], ty = [];
      op.sources.forEach(s => { const L = linesOf(s); tx.push(...L.x); ty.push(...L.y); });
      const gd = { v: [], h: [], dist: [] };
      if (op.hx) { const edge = op.hx > 0 ? o.x + w : o.x + o.w - w; const b = bestSnap([edge], tx, thr); if (b) { w += op.hx > 0 ? b.d : -b.d; gd.v.push({ x: b.v, y1: Math.min(o.y, 0), y2: Math.max(o.y + h, ...op.sources.map(s => s.y + s.h)) }); } }
      if (op.hy) { const edge = op.hy > 0 ? o.y + h : o.y + o.h - h; const b = bestSnap([edge], ty, thr); if (b) { h += op.hy > 0 ? b.d : -b.d; gd.h.push({ y: b.v, x1: Math.min(o.x, 0), x2: Math.max(o.x + w, ...op.sources.map(s => s.x + s.w)) }); } }
      if (gd.v.length || gd.h.length) op.guides = gd;
    }
    const minH = el.type === 'line' ? 1 : 4;
    w = Math.max(4, w); h = Math.max(minH, h);
    if (e.altKey) { // resize from centre
      el.w = round(op.hx ? o.w + (w - o.w) * 2 : w); el.h = round(op.hy ? o.h + (h - o.h) * 2 : h);
      if (!op.hx) el.w = round(w); if (!op.hy) el.h = round(h);
      el.x = round(o.x + o.w / 2 - el.w / 2); el.y = round(o.y + o.h / 2 - el.h / 2);
    } else {
      const cxl = op.hx ? op.hx * (w - o.w) / 2 : 0, cyl = op.hy ? op.hy * (h - o.h) / 2 : 0;
      const ccx = o.x + o.w / 2 + cxl * c - cyl * s, ccy = o.y + o.h / 2 + cxl * s + cyl * c;
      el.w = round(w); el.h = round(h); el.x = round(ccx - w / 2); el.y = round(ccy - h / 2);
    }
    updateNode(el); normalizeGroups();
  } else {
    const b = op.box;
    let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
    if (op.hx < 0) x1 = Math.min(x2 - 4, snapV(b.x + dx)); if (op.hx > 0) x2 = Math.max(x1 + 4, snapV(b.x + b.w + dx));
    if (op.hy < 0) y1 = Math.min(y2 - 4, snapV(b.y + dy)); if (op.hy > 0) y2 = Math.max(y1 + 4, snapV(b.y + b.h + dy));
    let sx = (x2 - x1) / b.w, sy = (y2 - y1) / b.h;
    if (e.shiftKey) { const k = op.hx && op.hy ? Math.max(sx, sy) : op.hx ? sx : sy; sx = sy = k; if (op.hx < 0) x1 = x2 - b.w * k; else x2 = x1 + b.w * k; if (op.hy < 0) y1 = y2 - b.h * k; else y2 = y1 + b.h * k; }
    for (const [id, o] of op.leaves) { const l = byId(id); l.x = round(x1 + (o.x - b.x) * sx); l.y = round(y1 + (o.y - b.y) * sy); l.w = round(Math.max(1, o.w * sx)); l.h = round(Math.max(1, o.h * sy)); updateNode(l); }
    normalizeGroups();
  }
  renderOverlay(); refreshInspectorValues(); updateHud();
}
function finishCreate(op) {
  const tool = op.tool;
  let type = tool;
  const g = op.ghost;
  if (tool === 'image') { S.pendingPoint = g && g.w > 8 ? { box: g } : { x: op.start.x, y: op.start.y }; pickImage('place'); setTool('select'); return; }
  let el;
  if (g && (g.w > 6 || g.h > 6)) {
    if (tool === 'line') {
      const x1 = op.start.x, y1 = op.start.y, x2 = op.endPt.x, y2 = op.endPt.y;
      const len = Math.max(4, Math.hypot(x2 - x1, y2 - y1)); const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2; const th = 2;
      el = addElement('line', { box: { x: round(cx - len / 2), y: round(cy - th / 2), w: round(len), h: th, rot: round(ang, 1) } });
    } else {
      el = addElement(type, { box: { x: round(g.x), y: round(g.y), w: round(Math.max(8, g.w)), h: round(Math.max(type === 'text' ? 24 : 8, g.h)) } });
    }
  } else {
    el = addElement(type, { cx: op.start.x, cy: op.start.y });
  }
  setTool('select');
  if (el && (type === 'text' || type === 'button')) startEditing(el.id);
}

/* ---------------- 8a. Layers panel ---------------- */
function renderLayers() {
  const tree = $('#layerTree'); if (!tree) return;
  if (tree.querySelector('.l-name-input')) return; // don't clobber an active rename
  let html = '';
  const selSet = new Set(S.sel);
  const rows = (pid, depth, parentSel) => {
    const kids = childrenOf(pid).slice().reverse();
    for (const e of kids) {
      const isSel = selSet.has(e.id);
      const isGroup = e.type === 'group' || (isBox(e) && childrenOf(e.id).length > 0);
      const open = !S.collapsed.has(e.id);
      html += `<div class="layer-row${isSel ? ' sel' : ''}${!isSel && parentSel ? ' child-of-sel' : ''}${!e.visible ? ' is-hidden' : ''}${e.locked ? ' is-locked' : ''}" role="treeitem" aria-selected="${isSel}" ${isGroup ? `aria-expanded="${open}"` : ''} aria-level="${depth + 1}" tabindex="-1" draggable="true" data-id="${e.id}" style="--d:${depth}">
        ${isGroup ? `<button class="caret" data-lact="toggle" aria-label="${open ? 'Collapse' : 'Expand'} group">${icon(open ? 'chevron-down' : 'chevron-right')}</button>` : '<span class="caret-sp"></span>'}
        ${icon(TYPE_ICON[e.type] || 'square', 'l-icon')}
        <span class="l-name" title="${esc(e.name)}">${esc(e.name)}</span>
        <button class="l-btn${e.locked ? ' pinned' : ''}" data-lact="lock" aria-label="${e.locked ? 'Unlock' : 'Lock'} ${esc(e.name)}" data-tip="${e.locked ? 'Unlock' : 'Lock'}">${icon(e.locked ? 'lock' : 'unlock')}</button>
        <button class="l-btn${!e.visible ? ' pinned' : ''}" data-lact="vis" aria-label="${e.visible ? 'Hide' : 'Show'} ${esc(e.name)}" data-tip="${e.visible ? 'Hide' : 'Show'}">${icon(e.visible ? 'eye' : 'eye-off')}</button>
      </div>`;
      if (isGroup && open) rows(e.id, depth + 1, parentSel || isSel);
    }
  };
  rows(null, 0, false);
  tree.innerHTML = html || `<div class="tree-empty">No layers yet.<br>Choose a tool and draw on the artboard,<br>or use the Insert tab.</div>`;
}
function startRename(row) {
  const id = row.dataset.id; const el = byId(id); if (!el) return;
  const span = $('.l-name', row);
  const inp = document.createElement('input'); inp.className = 'l-name-input'; inp.value = el.name; inp.setAttribute('aria-label', 'Layer name');
  span.replaceWith(inp); inp.focus(); inp.select(); row.draggable = false;
  let done = false;
  const finish = ok => { if (done) return; done = true; const v = inp.value.trim(); if (ok && v && v !== el.name) { el.name = v.slice(0, 80); commit(); } inp.remove(); renderLayers(); renderInspector(); };
  inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') finish(false); });
  inp.addEventListener('blur', () => finish(true));
}
function moveLayer(id, targetId, pos) {
  const el = byId(id), tgt = byId(targetId);
  if (!el || !tgt || id === targetId || isDescendantOf(tgt, id)) return false;
  const arr = S.project.elements;
  arr.splice(arr.indexOf(el), 1);
  if (pos === 'inside') { el.parent = tgt.id; arr.push(el); S.collapsed.delete(tgt.id); }
  else { el.parent = tgt.parent; const ti = arr.indexOf(tgt); arr.splice(pos === 'above' ? ti + 1 : ti, 0, el); }
  return true;
}
function initLayers() {
  const tree = $('#layerTree');
  let dragIds = null;
  tree.addEventListener('click', e => {
    const row = e.target.closest('.layer-row'); if (!row) return;
    const id = row.dataset.id; const el = byId(id);
    const act = e.target.closest('[data-lact]');
    if (act) {
      e.stopPropagation();
      if (act.dataset.lact === 'toggle') { S.collapsed.has(id) ? S.collapsed.delete(id) : S.collapsed.add(id); renderLayers(); return; }
      if (act.dataset.lact === 'vis') { el.visible = !el.visible; commit(); renderCanvas(); renderLayers(); renderOverlay(); return; }
      if (act.dataset.lact === 'lock') { el.locked = !el.locked; commit(); renderLayers(); renderOverlay(); renderInspector(); return; }
    }
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const ids = S.sel.includes(id) ? S.sel.filter(i => i !== id) : [...S.sel, id];
      setSelection(ids);
    } else setSelection([id]);
    row.focus?.();
  });
  tree.addEventListener('dblclick', e => { const row = e.target.closest('.layer-row'); if (row && !e.target.closest('[data-lact]')) startRename(row); });
  tree.addEventListener('contextmenu', e => {
    const row = e.target.closest('.layer-row'); if (!row) return; e.preventDefault();
    if (!S.sel.includes(row.dataset.id)) setSelection([row.dataset.id]);
    openContextMenu(e.clientX, e.clientY);
  });
  tree.addEventListener('mouseover', e => { const row = e.target.closest('.layer-row'); const id = row ? row.dataset.id : null; if (id !== S.hover) { S.hover = id; renderOverlay(); } });
  tree.addEventListener('mouseleave', () => { S.hover = null; renderOverlay(); });
  tree.addEventListener('keydown', e => {
    const rows = $$('.layer-row', tree); if (!rows.length) return;
    const cur = rows.findIndex(r => r.dataset.id === S.sel[S.sel.length - 1]);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      const n = clamp(cur + (e.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1);
      setSelection([rows[n].dataset.id]); const r = $(`.layer-row[data-id="${rows[n].dataset.id}"]`, tree); r && r.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); e.stopPropagation(); startRename(rows[cur]); }
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && cur >= 0) {
      const id = rows[cur].dataset.id; if (byId(id).type === 'group') { e.preventDefault(); e.stopPropagation(); e.key === 'ArrowRight' ? S.collapsed.delete(id) : S.collapsed.add(id); renderLayers(); }
    }
  });
  // drag & drop reordering
  tree.addEventListener('dragstart', e => {
    const row = e.target.closest('.layer-row'); if (!row) return;
    const id = row.dataset.id;
    dragIds = S.sel.includes(id) ? [...S.sel] : [id];
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id);
    requestAnimationFrame(() => dragIds.forEach(d => { const r = $(`.layer-row[data-id="${d}"]`, tree); r && r.classList.add('dragging'); }));
  });
  const clearMarks = () => $$('.drop-above,.drop-below,.drop-inside', tree).forEach(r => r.classList.remove('drop-above', 'drop-below', 'drop-inside'));
  const posFor = (row, e) => {
    const r = row.getBoundingClientRect(); const t = (e.clientY - r.top) / r.height;
    const isGroup = byId(row.dataset.id).type === 'group';
    if (isGroup && t > .28 && t < .72) return 'inside';
    return t < .5 ? 'above' : 'below';
  };
  tree.addEventListener('dragover', e => {
    if (!dragIds) return; const row = e.target.closest('.layer-row'); e.preventDefault(); clearMarks();
    if (!row || dragIds.includes(row.dataset.id)) return;
    row.classList.add('drop-' + posFor(row, e));
  });
  tree.addEventListener('dragleave', e => { if (!tree.contains(e.relatedTarget)) clearMarks(); });
  tree.addEventListener('drop', e => {
    e.preventDefault(); clearMarks(); if (!dragIds) return;
    const row = e.target.closest('.layer-row');
    if (row && !dragIds.includes(row.dataset.id)) {
      const pos = posFor(row, e);
      // keep relative order of dragged layers: insert from bottom-most to top-most
      const order = drawOrder().map(x => x.id);
      const ids = dragIds.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
      let changed = false;
      if (pos === 'above') ids.slice().reverse().forEach(id => { changed = moveLayer(id, row.dataset.id, 'above') || changed; });
      else ids.forEach(id => { changed = moveLayer(id, row.dataset.id, pos) || changed; });
      if (changed) { commit(); renderCanvas(); setSelection(dragIds.filter(id => byId(id))); }
    }
    dragIds = null; renderLayers();
  });
  tree.addEventListener('dragend', () => { dragIds = null; clearMarks(); renderLayers(); });
}

/* ---------------- 8b. Asset library ---------------- */
function renderAssets() {
  const grid = $('#assetGrid'); if (!grid) return;
  $('#assetCount').textContent = `${S.assets.length} asset${S.assets.length === 1 ? '' : 's'}`;
  if (!S.assets.length) { grid.innerHTML = '<div class="asset-empty">Uploaded images appear here.</div>'; return; }
  grid.innerHTML = S.assets.map(a => `<div class="asset" draggable="true" data-asset="${a.id}" tabindex="0" role="button" aria-label="Add ${esc(a.name)} to canvas" title="${esc(a.name)} · ${a.w}×${a.h}">
      <img src="${esc(assetObjectURL(a))}" alt="">
      ${assetUsed(a.id) ? '<span class="a-used">In use</span>' : ''}
      <span class="a-meta">${esc(a.name)}</span>
      <button class="a-del" data-del="${a.id}" aria-label="Delete ${esc(a.name)}">${icon('x')}</button>
    </div>`).join('');
}
function initAssets() {
  const grid = $('#assetGrid');
  grid.addEventListener('click', e => {
    const del = e.target.closest('[data-del]'); if (del) { e.stopPropagation(); deleteAsset(del.dataset.del); return; }
    const t = e.target.closest('[data-asset]'); if (!t) return;
    const a = assetById(t.dataset.asset); if (!a) return;
    const sel = selEls();
    if (sel.length === 1 && sel[0].type === 'image' && e.altKey) { replaceImage(sel[0], a); return; }
    placeImageAsset(a); closeDrawers();
  });
  grid.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const t = e.target.closest('[data-asset]'); if (t) { e.preventDefault(); t.click(); } } });
  grid.addEventListener('dragstart', e => { const t = e.target.closest('[data-asset]'); if (!t) return; e.dataTransfer.setData('application/x-lumen-asset', t.dataset.asset); e.dataTransfer.effectAllowed = 'copy'; });
  const dz = $('#dropzone');
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files.length) addAssetFiles([...e.dataTransfer.files]); });
  $('#urlForm').addEventListener('submit', async e => { e.preventDefault(); const inp = $('#urlInput'); const a = await addAssetURL(inp.value); if (a) { inp.value = ''; toast('Image added to assets'); } });
}
function replaceImage(el, a) { el.src = 'asset:' + a.id; if (!el.alt) el.alt = a.name.replace(/\.[a-z0-9]+$/i, ''); commit(); updateNode(el); renderInspector(); renderAssets(); toast('Image replaced'); }
function pickImage(mode) { S.pickMode = mode; const f = $('#fileImage'); f.value = ''; f.click(); }

/* ---------------- 8c. Inspector ---------------- */
/* bindings whose values differ across a multi-selection: shown as "Mixed" instead of the first layer's value */
let MIXED = new Set();
const num = (bind, label, val, opts = {}) => `<div class="field">${opts.top ? `<span class="lbl">${opts.top}</span>` : ''}<div class="num"><span class="scrub" data-scrub="${bind}" data-step="${opts.step || 1}" title="Drag to adjust">${label}</span><input type="number" inputmode="decimal" data-bind="${bind}" value="${MIXED.has(bind) ? '' : val}" ${MIXED.has(bind) ? 'placeholder="Mixed"' : ''} ${opts.min != null ? `min="${opts.min}"` : ''} ${opts.max != null ? `max="${opts.max}"` : ''} step="${opts.step || 1}" aria-label="${opts.aria || label}">${opts.unit ? `<span class="unit">${opts.unit}</span>` : ''}</div></div>`;
const color = (bind, val, opts = {}) => `<div class="field">${opts.top ? `<span class="lbl">${opts.top}</span>` : ''}<div class="color${!val || MIXED.has(bind) ? ' is-none' : ''}"><input type="color" data-bind="${bind}" value="${colorInputValue(val || '#ffffff')}" aria-label="${opts.aria || bind} colour"><input type="text" data-bind="${bind}" data-kind="hex" value="${MIXED.has(bind) ? 'Mixed' : val ? esc(val) : 'None'}" aria-label="${opts.aria || bind} hex" spellcheck="false"><button class="pal-btn" type="button" data-pal="${bind}" data-tip="Palette, recent & eyedropper" aria-label="Colour palette">${icon('palette')}</button>${opts.none ? `<button class="none-btn" data-clear="${bind}" data-tip="${val ? 'Remove fill' : 'Add fill'}" aria-label="Toggle none">${icon(val ? 'minus' : 'plus')}</button>` : ''}</div></div>`;
const sw = (bind, label, on) => `<label class="toggle-row"><span>${label}</span><span class="switch"><input type="checkbox" data-bind="${bind}" ${on ? 'checked' : ''}><span></span></span></label>`;
const segs = (bind, cur, items) => `<div class="segs" role="radiogroup">${items.map(([v, lab, tip]) => `<button type="button" role="radio" aria-checked="${String(cur) === String(v)}" class="${String(cur) === String(v) ? 'active' : ''}" data-seg="${bind}" data-val="${v}" ${tip ? `data-tip="${tip}" aria-label="${tip}"` : ''}>${lab}</button>`).join('')}</div>`;
const range = (bind, val, min, max, unit = '') => `<div class="range"><input type="range" data-bind="${bind}" min="${min}" max="${max}" value="${val}" aria-label="${bind}"><div class="num"><input type="number" data-bind="${bind}" min="${min}" max="${max}" value="${val}" aria-label="${bind} value"><span class="unit">${unit}</span></div></div>`;
const sec = (title, body, sub = '') => `<section class="sec"><div class="sec-h"><h3>${title}</h3>${sub}</div>${body}</section>`;
const alignButtons = (multi) => `<div class="btn-row">
  ${[['left', 'al-left', 'Align left'], ['hcenter', 'al-hcenter', 'Align centre'], ['right', 'al-right', 'Align right'], ['top', 'al-top', 'Align top'], ['vcenter', 'al-vcenter', 'Align middle'], ['bottom', 'al-bottom', 'Align bottom']].map(([k, ic, t]) => `<button class="icon-btn" data-align="${k}" data-tip="${t}${multi ? '' : ' (to artboard)'}" aria-label="${t}">${icon(ic)}</button>`).join('')}
  ${multi ? `<button class="icon-btn" data-distribute="h" data-tip="Distribute horizontally" aria-label="Distribute horizontally">${icon('dist-h')}</button><button class="icon-btn" data-distribute="v" data-tip="Distribute vertically" aria-label="Distribute vertically">${icon('dist-v')}</button>` : ''}
</div>`;
const orderButtons = () => `<div class="btn-row">
  <button class="icon-btn" data-action="toFront" data-tip="Bring to front" data-kbd="Ctrl ]" aria-label="Bring to front">${icon('front')}</button>
  <button class="icon-btn" data-action="forward" data-tip="Bring forward" data-kbd="]" aria-label="Bring forward">${icon('arrow-up')}</button>
  <button class="icon-btn" data-action="backward" data-tip="Send backward" data-kbd="[" aria-label="Send backward">${icon('arrow-down')}</button>
  <button class="icon-btn" data-action="toBack" data-tip="Send to back" data-kbd="Ctrl [" aria-label="Send to back">${icon('back')}</button>
  <span class="grow"></span>
  <button class="icon-btn" data-action="duplicate" data-tip="Duplicate" data-kbd="Ctrl D" aria-label="Duplicate">${icon('copy')}</button>
  <button class="icon-btn danger" data-action="delete" data-tip="Delete" data-kbd="Del" aria-label="Delete">${icon('trash')}</button>
</div>`;

function appearanceHTML(el) {
  const s = el.style; const t = el.type;
  let h = '';
  h += `<div class="row">${color('style.fill', s.fill, { top: t === 'line' ? 'Stroke' : TEXTY.has(t) && t !== 'button' ? 'Background' : 'Fill', none: t !== 'line' })}${num('style.opacity', 'O', s.opacity, { top: 'Opacity', min: 0, max: 100, unit: '%', aria: 'Opacity' })}</div>`;
  if (t !== 'line') {
    h += sw('style.gradOn', 'Gradient background', s.gradOn);
    if (s.gradOn) h += `<div class="row">${color('style.grad2', s.grad2, { top: 'End colour' })}${num('style.gradAngle', '∠', s.gradAngle, { top: 'Angle', unit: '°', aria: 'Gradient angle' })}</div>`;
    h += `<div class="row">${num('style.borderWidth', 'B', s.borderWidth, { top: t === 'shape' ? 'Stroke' : 'Border', min: 0, unit: 'px', aria: 'Border width' })}${color('style.borderColor', s.borderColor, { top: t === 'shape' ? 'Stroke colour' : 'Border colour' })}</div>`;
    h += `<div class="row one"><div class="field"><span class="lbl">${t === 'shape' ? 'Stroke' : 'Border'} style</span>${segs('style.borderStyle', s.borderStyle, [['solid', 'Solid', 'Solid'], ['dashed', 'Dashed', 'Dashed'], ['dotted', 'Dotted', 'Dotted']])}</div></div>`;
    if (t !== 'circle' && t !== 'shape') h += `<div class="row">${num('style.radius', 'R', s.radius, { top: 'Corner radius', min: 0, unit: 'px', aria: 'Corner radius' })}${num('style.blur', 'Bl', s.blur, { top: 'Layer blur', min: 0, unit: 'px', aria: 'Blur' })}</div>`;
    else h += `<div class="row">${num('style.blur', 'Bl', s.blur, { top: 'Layer blur', min: 0, unit: 'px', aria: 'Blur' })}<div></div></div>`;
  } else {
    h += `<div class="row">${num('h', 'W', el.h, { top: 'Thickness', min: 1, unit: 'px', aria: 'Line thickness' })}${num('style.blur', 'Bl', s.blur, { top: 'Blur', min: 0, unit: 'px', aria: 'Blur' })}</div>`;
    h += `<div class="row one"><div class="field"><span class="lbl">Line style</span>${segs('style.borderStyle', s.borderStyle, [['solid', 'Solid', 'Solid'], ['dashed', 'Dashed', 'Dashed'], ['dotted', 'Dotted', 'Dotted']])}</div></div>`;
  }
  return sec('Appearance', h);
}
function shadowHTML(el) {
  const s = el.style;
  let h = sw('shadowOn', 'Drop shadow', s.shadowAlpha > 0);
  h += `<div class="row r3">${num('style.shadowX', 'X', s.shadowX, { top: 'Offset X', aria: 'Shadow X' })}${num('style.shadowY', 'Y', s.shadowY, { top: 'Offset Y', aria: 'Shadow Y' })}${num('style.shadowBlur', 'B', s.shadowBlur, { top: 'Blur', min: 0, aria: 'Shadow blur' })}</div>`;
  if (el.type !== 'shape') h += `<div class="row">${num('style.shadowSpread', 'S', s.shadowSpread, { top: 'Spread', unit: 'px', aria: 'Shadow spread' })}<div></div></div>`;
  h += `<div class="row">${color('style.shadowColor', s.shadowColor, { top: 'Colour' })}${num('style.shadowAlpha', 'A', s.shadowAlpha, { top: 'Strength', min: 0, max: 100, unit: '%', aria: 'Shadow strength' })}</div>`;
  return sec('Shadow', h, `<span class="sub">${s.shadowAlpha > 0 ? 'On' : 'Off'}</span>`);
}
function typographyHTML(el) {
  const s = el.style;
  const fonts = Object.keys(FONTS); if (!fonts.includes(s.fontFamily)) fonts.push(s.fontFamily);
  const groupsF = { 'Sans serif': [], 'Serif': [], 'Display & mono': [] };
  fonts.forEach(f => { const st = fontStack(f); (/monospace|Impact|Narrow/.test(st) || f === 'Bebas Neue' || f === 'DM Serif Display' ? groupsF['Display & mono'] : /serif$/.test(st) && !/sans-serif$/.test(st) ? groupsF['Serif'] : groupsF['Sans serif']).push(f); });
  let h = `<div class="row one"><select data-bind="style.fontFamily" aria-label="Font family">${Object.entries(groupsF).map(([g, list]) => `<optgroup label="${g}">${list.map(f => `<option ${f === s.fontFamily ? 'selected' : ''}>${esc(f)}</option>`).join('')}</optgroup>`).join('')}</select></div>`;
  h += `<div class="row"><select data-bind="style.fontWeight" aria-label="Font weight">${[[100, 'Thin'], [200, 'Extra light'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold'], [900, 'Black']].map(([v, l]) => `<option value="${v}" ${+s.fontWeight === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${num('style.fontSize', 'Sz', s.fontSize, { min: 1, unit: 'px', aria: 'Font size' })}</div>`;
  h += `<div class="row"><div class="field"><span class="lbl">Style</span>${segs('style.fontStyle', s.fontStyle, [['normal', 'Aa', 'Normal'], ['italic', '<i>Aa</i>', 'Italic']])}</div><div class="field"><span class="lbl">Case</span>${segs('style.textTransform', s.textTransform, [['none', '—', 'As typed'], ['uppercase', 'AA', 'Uppercase'], ['lowercase', 'aa', 'Lowercase'], ['capitalize', 'Aa', 'Capitalise']])}</div></div>`;
  h += `<div class="row">${num('style.lineHeight', 'LH', s.lineHeight, { step: 0.05, min: 0.5, top: 'Line height', aria: 'Line height' })}${num('style.letterSpacing', 'LS', s.letterSpacing, { step: 0.1, unit: 'px', top: 'Letter spacing', aria: 'Letter spacing' })}</div>`;
  h += `<div class="row">${color('style.color', s.color, { top: 'Text colour' })}<div class="field"><span class="lbl">Decoration</span>${segs('style.decoration', s.decoration, [['none', 'Aa', 'None'], ['underline', icon('underline'), 'Underline'], ['line-through', icon('strike'), 'Strikethrough']])}</div></div>`;
  h += `<div class="row one"><div class="field"><span class="lbl">Alignment</span>${segs('style.align', s.align, [['left', icon('ta-left'), 'Left'], ['center', icon('ta-center'), 'Centre'], ['right', icon('ta-right'), 'Right'], ['justify', icon('ta-justify'), 'Justify']])}</div></div>`;
  if (el.type !== 'button') h += `<div class="row one"><div class="field"><span class="lbl">Vertical</span>${segs('style.vAlign', s.vAlign, [['top', 'Top', 'Align to top'], ['middle', 'Middle', 'Centre vertically'], ['bottom', 'Bottom', 'Align to bottom']])}</div></div>`;
  h += sw('style.wrap', 'Wrap text', s.wrap !== false);
  h += `<div class="row one"><div class="field"><span class="lbl">Content</span><textarea class="ta" data-bind="text" rows="3" aria-label="Text content">${esc(el.text)}</textarea></div></div>`;
  if (el.type !== 'button') {
    const tags = el.type === 'heading' ? ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] : el.type === 'paragraph' ? ['p', 'blockquote', 'div'] : ['div', 'p', 'span', 'h2', 'h3', 'h4', 'small', 'label'];
    const cur = el.tag || TAGS[el.type];
    h += `<div class="row one"><div class="field"><span class="lbl">HTML tag</span><select data-bind="tag" aria-label="HTML tag">${tags.map(t => `<option ${t === cur ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>`;
  }
  return sec('Typography', h);
}
function buttonHTML(el) {
  const s = el.style, kind = el.btnKind || 'link';
  let h = `<div class="row one"><div class="field"><span class="lbl">Exports as</span>${segs('btnKind', kind, [['link', 'Link', 'Exports as a link (a)'], ['button', 'Button', 'Exports as a button element'], ['submit', 'Submit', 'Exports as a submit button']])}</div></div>`;
  if (kind === 'link') {
    h += `<div class="row one"><div class="field"><span class="lbl">Link URL</span><input type="text" data-bind="href" value="${esc(el.href)}" placeholder="https://… or #section" aria-label="Button link"></div></div>`;
    h += sw('newTab', 'Open in a new tab', el.target === '_blank');
  }
  h += `<div class="row">${num('style.padX', 'P', s.padX != null ? s.padX : 16, { top: 'Side padding', min: 0, unit: 'px', aria: 'Horizontal padding' })}<div></div></div>`;
  h += sw('style.hoverOn', 'Hover state', s.hoverOn);
  if (s.hoverOn) h += `<div class="row">${color('style.hoverFill', s.hoverFill, { top: 'Hover fill' })}${color('style.hoverColor', s.hoverColor, { top: 'Hover text' })}</div><p class="ins-note">Shown in Preview and in exported HTML.</p>`;
  return sec('Button', h);
}
function containerHTML(el) {
  const n = childrenOf(el.id).length;
  let h = sw('clip', 'Clip content', !!el.clip);
  h += `<p class="ins-note" style="margin-top:6px">${n ? `${n} layer${n > 1 ? 's' : ''} inside. ` : ''}Drag a layer onto this ${el.type} to put it inside; drag it out to release it. Children move with their ${el.type}.</p>`;
  return sec(el.type === 'frame' ? 'Frame' : 'Container', h);
}
function imageHTML(el) {
  const s = el.style; const src = resolveSrc(el.src);
  const opts = S.assets.map(a => `<option value="${a.id}" ${el.src === 'asset:' + a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
  let h = `<div class="img-thumb">${src ? `<img src="${esc(src)}" alt="">` : '<span class="ins-note">No image</span>'}</div>`;
  h += `<div class="row"><button class="btn btn-ghost sm full-btn" data-action="replaceImage">${icon('replace')}Replace…</button><button class="btn btn-ghost sm full-btn" data-action="naturalSize" data-tip="Reset to the image's own aspect ratio">${icon('ratio')}Natural</button></div>`;
  if (S.assets.length) h += `<div class="row one"><select data-bind="assetPick" aria-label="Use asset"><option value="">Use asset from library…</option>${opts}</select></div>`;
  h += `<div class="row one"><div class="field"><span class="lbl">Image URL</span><input type="text" data-bind="srcURL" value="${el.src.startsWith('asset:') ? '' : esc(el.src)}" placeholder="https://…" aria-label="Image URL"></div></div>`;
  h += `<div class="row one"><div class="field"><span class="lbl">Fit</span>${segs('style.fit', s.fit, [['cover', 'Cover', 'Fill frame and crop'], ['contain', 'Contain', 'Show whole image'], ['fill', 'Stretch', 'Stretch to frame']])}</div></div>`;
  if (s.fit !== 'fill') h += `<div class="row one"><div class="field"><span class="lbl">Image alignment</span><div class="align9">${[[0, 0], [50, 0], [100, 0], [0, 50], [50, 50], [100, 50], [0, 100], [50, 100], [100, 100]].map(([x, y]) => `<button type="button" class="${+s.posX === x && +s.posY === y ? 'on' : ''}" data-imgpos="${x},${y}" aria-label="Align image ${y === 0 ? 'top' : y === 50 ? 'middle' : 'bottom'} ${x === 0 ? 'left' : x === 50 ? 'centre' : 'right'}"></button>`).join('')}</div></div></div>`;
  if (s.fit !== 'fill') h += `<div class="row r3">${num('style.posX', 'X', s.posX, { top: 'Crop X', min: 0, max: 100, unit: '%', aria: 'Crop focus X' })}${num('style.posY', 'Y', s.posY, { top: 'Crop Y', min: 0, max: 100, unit: '%', aria: 'Crop focus Y' })}${num('style.zoom', 'Z', s.zoom, { top: 'Zoom', min: 10, max: 500, unit: '%', aria: 'Crop zoom' })}</div>`;
  h += `<div class="row one"><div class="field"><span class="lbl">Alt text</span><input type="text" data-bind="alt" value="${esc(el.alt)}" placeholder="Describe the image" aria-label="Alt text"></div></div>`;
  return sec('Image', h);
}
function renderInspector() {
  const body = $('#inspectorBody'); if (!body) return;
  const active = document.activeElement;
  if (active && body.contains(active) && (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && active.type === 'text')) && S.inspectorLock) return;
  const sel = selEls();
  let h = '';
  if (!sel.length) {
    const A = S.project.artboard, G = S.project.grid;
    h += sec('Artboard', `
      <div class="row">${num('ab.w', 'W', A.w, { min: 50, max: 10000, aria: 'Artboard width' })}${num('ab.h', 'H', A.h, { min: 50, max: 20000, aria: 'Artboard height' })}</div>
      <div class="preset-row">
        <button class="chip" data-preset="1440x900">${icon('desktop')}1440</button><button class="chip" data-preset="1200x800">1200</button>
        <button class="chip" data-preset="820x1180">${icon('tablet')}820</button><button class="chip" data-preset="390x844">${icon('mobile')}390</button>
        <button class="chip" data-preset="1080x1080">Square</button>
      </div>
      <div class="row" style="margin-top:10px">${color('ab.bg', A.bg, { top: 'Artboard fill', none: true, aria: 'Artboard fill' })}${color('canvasBg', S.project.canvasBg, { top: 'Workspace', none: true, aria: 'Workspace background' })}</div>`);
    h += sec('Grid', `${sw('grid.show', 'Show grid', G.show)}${sw('grid.snap', 'Snap to grid', G.snap)}${sw('grid.objects', 'Snap to objects & guides', G.objects !== false)}<div class="row">${num('grid.size', 'G', G.size, { min: 2, max: 200, unit: 'px', aria: 'Grid size' })}<div></div></div>`);
    h += sec('Shortcuts', `<div class="kbd-list">
      <span>Select / hand</span><span><kbd>V</kbd> <kbd>H</kbd></span><span>Text · rect · circle</span><span><kbd>T</kbd> <kbd>R</kbd> <kbd>O</kbd></span>
      <span>Pan</span><span><kbd>Space</kbd> + drag</span><span>Zoom</span><span><kbd>${MOD}</kbd> + scroll</span>
      <span>Group</span><span><kbd>${MOD} G</kbd></span><span>All shortcuts</span><span><kbd>?</kbd></span></div>`);
  } else if (sel.length > 1) {
    h += `<section class="sec"><div class="ins-head"><span class="type-ico">${icon('layers')}</span><strong>${sel.length} layers</strong></div></section>`;
    h += sec('Align & distribute', alignButtons(true));
    h += sec('Arrange', orderButtons() + `<div class="row" style="margin-top:8px"><button class="btn btn-ghost sm full-btn" data-action="group">${icon('group')}Group</button><button class="btn btn-ghost sm full-btn" data-action="lockToggle">${icon('lock')}Lock</button></div>`);
    const first = sel.find(e => e.type !== 'group');
    const others = sel.filter(e => e.type !== 'group');
    MIXED = new Set(first ? Object.keys(first.style).filter(k => others.some(o => JSON.stringify(o.style[k]) !== JSON.stringify(first.style[k]))).map(k => 'style.' + k) : []);
    if (first) { h += appearanceHTML(first).replace('<h3>Appearance</h3>', '<h3>Appearance</h3><span class="sub">applies to all</span>'); }
  } else {
    const el = sel[0]; const locked = effLocked(el);
    h += `<section class="sec"><div class="ins-head"><span class="type-ico">${icon(TYPE_ICON[el.type])}</span><input class="name" type="text" data-bind="name" value="${esc(el.name)}" aria-label="Layer name">
      <button class="icon-btn sm ${el.locked ? 'on' : ''}" data-action="lockToggle" data-tip="${el.locked ? 'Unlock' : 'Lock'}" aria-label="${el.locked ? 'Unlock' : 'Lock'}">${icon(el.locked ? 'lock' : 'unlock')}</button>
      <button class="icon-btn sm ${!el.visible ? 'on' : ''}" data-action="hideToggle" data-tip="${el.visible ? 'Hide' : 'Show'}" aria-label="${el.visible ? 'Hide' : 'Show'}">${icon(el.visible ? 'eye' : 'eye-off')}</button></div>
      ${locked ? '<p class="ins-note" style="margin-top:8px">This layer is locked. Unlock it to edit on the canvas.</p>' : ''}</section>`;
    h += sec('Align', alignButtons(false));
    const isGroup = el.type === 'group';
    h += sec('Transform', `
      <div class="row">${num('x', 'X', round(el.x, 1))}${num('y', 'Y', round(el.y, 1))}</div>
      <div class="row ratio">${num('w', 'W', round(el.w, 1), { min: 1 })}<button class="ratio-btn ${el.lockRatio ? 'on' : ''}" data-action="ratioToggle" data-tip="Lock aspect ratio" aria-label="Lock aspect ratio" aria-pressed="${!!el.lockRatio}">${icon(el.lockRatio ? 'link' : 'ratio')}</button>${num('h', 'H', round(el.h, 1), { min: 1 })}</div>
      ${isGroup || rotBlocked([el]) ? `<p class="ins-note">${isGroup ? 'Groups scale their children. Double-click a group on the canvas to edit inside it.' : 'Containers holding layers stay upright, so their children line up exactly.'}</p>` : false ? '<p class="ins-note">Groups scale their children. Double-click a group on the canvas to edit inside it.</p>' : `<div class="row">${num('rot', '↻', round(el.rot, 1), { unit: '°', aria: 'Rotation' })}<div class="btn-row"><button class="icon-btn" data-action="rotLeft" data-tip="Rotate −90°" aria-label="Rotate left">${icon('undo')}</button><button class="icon-btn" data-action="rotRight" data-tip="Rotate +90°" aria-label="Rotate right">${icon('redo')}</button></div></div>`}`);
    if (!isGroup) {
      if (TEXTY.has(el.type)) h += typographyHTML(el);
      if (el.type === 'button') h += buttonHTML(el);
      if (isBox(el)) h += containerHTML(el);
      if (el.type === 'image') h += imageHTML(el);
      if (el.type === 'shape') h += sec('Shape', segs('style.shape', el.style.shape, Object.keys(SHAPES).map(k => [k, icon(k === 'arrow' ? 'arrow-shape' : k), k[0].toUpperCase() + k.slice(1)])));
      if (el.type === 'html') h += sec('Custom HTML', `<textarea class="ta code" rows="7" data-bind="html" aria-label="Custom HTML" spellcheck="false">${esc(el.html)}</textarea><p class="ins-note" style="margin-top:6px">Rendered as-is inside its box. Scripts are not run in the editor.</p>`);
      h += appearanceHTML(el);
      if (el.type !== 'line') h += shadowHTML(el);
    }
    h += sec('Arrange', orderButtons() + (isGroup ? `<div class="row one" style="margin-top:8px"><button class="btn btn-ghost sm full-btn" data-action="ungroup">${icon('ungroup')}Ungroup</button></div>` : ''));
  }
  MIXED = new Set();
  body.innerHTML = h;
  if (locked()) $$('input,select,textarea', body).forEach(i => { if (i.dataset.bind !== 'name') i.disabled = true; });
  function locked() { return sel.length === 1 && effLocked(sel[0]); }
}
/* refresh numeric/transform values without rebuilding (live sync while dragging) */
function refreshInspectorValues() {
  const sel = selEls(); if (sel.length !== 1) return;
  const el = sel[0];
  $$('#inspectorBody input[data-bind]').forEach(inp => {
    if (inp === document.activeElement) return;
    const k = inp.dataset.bind;
    if (['x', 'y', 'w', 'h', 'rot'].includes(k)) inp.value = round(el[k], 1);
  });
}
function getBind(el, key) { if (key.startsWith('style.')) return el.style[key.slice(6)]; return el[key]; }
function setTransform(el, key, v) {
  if (key === 'x' || key === 'y') { const d = v - el[key]; moveBy(el, key === 'x' ? d : 0, key === 'y' ? d : 0); return; }
  if (key === 'rot') { if (el.type !== 'group') el.rot = ((v % 360) + 540) % 360 - 180; return; }
  if (key === 'w' || key === 'h') {
    v = Math.max(1, v);
    let nw = key === 'w' ? v : el.w, nh = key === 'h' ? v : el.h;
    if (el.lockRatio) { if (key === 'w') nh = el.h * v / el.w; else nw = el.w * v / el.h; }
    if (el.type === 'group') {
      const sx = nw / el.w, sy = nh / el.h;
      descendants(el.id).filter(d => d.type !== 'group').forEach(d => { d.x = round(el.x + (d.x - el.x) * sx); d.y = round(el.y + (d.y - el.y) * sy); d.w = round(d.w * sx); d.h = round(d.h * sy); });
    } else { el.w = round(nw); el.h = round(nh); }
  }
}
function applyBind(key, raw, kind) {
  const sel = selEls();
  const P = S.project;
  // document-level bindings
  if (key.startsWith('ab.') || key === 'canvasBg' || key.startsWith('grid.')) {
    if (key === 'ab.w') P.artboard.w = clamp(Math.round(+raw || 0), 50, 10000);
    else if (key === 'ab.h') P.artboard.h = clamp(Math.round(+raw || 0), 50, 20000);
    else if (key === 'ab.bg') P.artboard.bg = raw;
    else if (key === 'canvasBg') P.canvasBg = raw;
    else if (key === 'grid.show') P.grid.show = !!raw;
    else if (key === 'grid.snap') P.grid.snap = !!raw;
    else if (key === 'grid.objects') P.grid.objects = !!raw;
    else if (key === 'grid.size') P.grid.size = clamp(Math.round(+raw || 8), 2, 200);
    renderCanvas(); renderOverlay(); updateHud(); return;
  }
  if (!sel.length) return;
  const targets = sel.length === 1 ? sel : sel.filter(e => e.type !== 'group');
  for (const el of targets) {
    if (effLocked(el) && key !== 'name') continue;
    if (['x', 'y', 'w', 'h', 'rot'].includes(key)) { const v = parseFloat(raw); if (!isFinite(v)) continue; setTransform(el, key, v); normalizeGroups(); }
    else if (key === 'srcURL') { el.src = String(raw).trim(); }
    else if (key === 'shadowOn') { el.style.shadowAlpha = raw ? (el.style.shadowAlpha || 25) : 0; }
    else if (key === 'newTab') { el.target = raw ? '_blank' : ''; }
    else if (key === 'clip') { el.clip = !!raw; }
    else if (key === 'assetPick') { if (raw) el.src = 'asset:' + raw; }
    else if (key.startsWith('style.')) {
      const k = key.slice(6); const cur = el.style[k];
      let v = raw;
      if (typeof cur === 'number') { v = parseFloat(raw); if (!isFinite(v)) continue; if (['opacity', 'shadowAlpha', 'posX', 'posY'].includes(k)) v = clamp(v, 0, 100); if (['borderWidth', 'radius', 'blur', 'shadowBlur', 'fontSize'].includes(k)) v = Math.max(k === 'fontSize' ? 1 : 0, v); }
      else if (typeof cur === 'boolean') v = !!raw;
      el.style[k] = v;
      if (k === 'fontFamily') ensureFont(v);
    } else el[key] = raw;
    if (el.type === 'group') descendants(el.id).forEach(d => updateNode(d)); else { updateNode(el); if (isBox(el)) descendants(el.id).forEach(d => updateNode(d)); }
  }
  renderOverlay(); updateHud();
}
function initInspector() {
  const body = $('#inspectorBody');
  const read = t => t.type === 'checkbox' ? t.checked : t.value;
  body.addEventListener('input', e => {
    const t = e.target; const key = t.dataset.bind; if (!key) return;
    if (t.dataset.kind === 'hex') { let v = t.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return; applyBind(key, v); const c = t.parentElement.querySelector('input[type=color]'); c.value = colorInputValue(v); t.parentElement.classList.remove('is-none'); return; }
    if (t.type === 'color') { const tx = t.parentElement.querySelector('input[data-kind=hex]'); tx.value = t.value.toUpperCase(); t.parentElement.classList.remove('is-none'); }
    if (t.type === 'range') { const n = t.parentElement.querySelector('input[type=number]'); if (n) n.value = t.value; }
    S.inspectorLock = true;
    applyBind(key, read(t));
    if (key === 'name') renderLayers();
  });
  body.addEventListener('change', e => {
    const t = e.target; const key = t.dataset.bind; if (!key) return;
    S.inspectorLock = false;
    if (t.type === 'checkbox' || t.tagName === 'SELECT') applyBind(key, read(t));
    if (t.type === 'color' || t.dataset.kind === 'hex') rememberColor(t.type === 'color' ? t.value : t.value.trim());
    commit('field:' + key);
    if (t.type === 'checkbox' || t.tagName === 'SELECT' || key === 'srcURL' || key.startsWith('ab.')) { renderInspector(); renderAssets(); if (key.startsWith('ab.')) renderOverlay(); }
    renderLayers();
  });
  body.addEventListener('focusout', () => { S.inspectorLock = false; });
  body.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.target.blur(); }
    if (e.key === 'Escape') e.target.blur();
  });
  body.addEventListener('click', e => {
    const seg = e.target.closest('[data-seg]');
    if (seg) { applyBind(seg.dataset.seg, seg.dataset.val); commit(); renderInspector(); return; }
    const clr = e.target.closest('[data-clear]');
    if (clr) { const key = clr.dataset.clear; const sel = selEls(); const cur = key === 'canvasBg' ? S.project.canvasBg : key === 'ab.bg' ? S.project.artboard.bg : sel[0] && getBind(sel[0], key); applyBind(key, cur ? '' : (key === 'canvasBg' ? '#1a1b20' : key === 'ab.bg' ? '#ffffff' : '#d9d4ff')); commit(); renderInspector(); return; }
    const ip = e.target.closest('[data-imgpos]'); if (ip) { const [x, y] = ip.dataset.imgpos.split(',').map(Number); applyBind('style.posX', x); applyBind('style.posY', y); commit(); renderInspector(); return; }
    const pal = e.target.closest('[data-pal]'); if (pal) { openColorPop(pal.dataset.pal, pal); return; }
    const al = e.target.closest('[data-align]'); if (al) { alignSel(al.dataset.align); return; }
    const di = e.target.closest('[data-distribute]'); if (di) { distributeSel(di.dataset.distribute); return; }
    const pr = e.target.closest('[data-preset]'); if (pr) { const [w, h] = pr.dataset.preset.split('x').map(Number); Object.assign(S.project.artboard, { w, h }); commit(); renderAll(); fitView(); return; }
  });
  // scrub labels: drag horizontally to change a value
  body.addEventListener('pointerdown', e => {
    const sc = e.target.closest('[data-scrub]'); if (!sc) return;
    const inp = sc.parentElement.querySelector('input'); if (inp.disabled) return;
    e.preventDefault(); sc.setPointerCapture(e.pointerId);
    const start = e.clientX, v0 = parseFloat(inp.value) || 0, step = parseFloat(sc.dataset.step) || 1;
    const move = ev => { const v = round(v0 + Math.round((ev.clientX - start) / 2) * step * (ev.shiftKey ? 10 : 1), 2); inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
    const up = () => { sc.removeEventListener('pointermove', move); sc.removeEventListener('pointerup', up); inp.dispatchEvent(new Event('change', { bubbles: true })); };
    sc.addEventListener('pointermove', move); sc.addEventListener('pointerup', up);
  });
}

/* ---------------- arrange helpers ---------------- */
function alignSel(mode) {
  const sel = selEls().filter(e => !effLocked(e)); if (!sel.length) return;
  const ref = sel.length === 1 ? { x: 0, y: 0, w: S.project.artboard.w, h: S.project.artboard.h } : unionBox(sel);
  for (const el of sel) {
    const b = aabb(el); let dx = 0, dy = 0;
    if (mode === 'left') dx = ref.x - b.x; if (mode === 'right') dx = ref.x + ref.w - (b.x + b.w); if (mode === 'hcenter') dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
    if (mode === 'top') dy = ref.y - b.y; if (mode === 'bottom') dy = ref.y + ref.h - (b.y + b.h); if (mode === 'vcenter') dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
    moveBy(el, dx, dy);
  }
  commit(); renderCanvas(); renderOverlay(); renderInspector(); updateHud();
}
function distributeSel(axis) {
  const sel = selEls().filter(e => !effLocked(e));
  if (sel.length < 3) { toast('Select at least 3 layers to distribute'); return; }
  const k = axis === 'h' ? 'x' : 'y', d = axis === 'h' ? 'w' : 'h';
  const items = sel.map(el => ({ el, b: aabb(el) })).sort((a, b) => a.b[k] - b.b[k]);
  const first = items[0].b, last = items[items.length - 1].b;
  const span = last[k] + last[d] - first[k]; const total = items.reduce((s, i) => s + i.b[d], 0);
  const gap = (span - total) / (items.length - 1);
  let cur = first[k];
  for (const it of items) { const delta = cur - it.b[k]; moveBy(it.el, k === 'x' ? delta : 0, k === 'y' ? delta : 0); cur += it.b[d] + gap; }
  commit(); renderCanvas(); renderOverlay(); renderInspector();
}

/* ---------------- 8d. Colour popover: palette, recents, RGB, eyedropper ---------------- */
const PALETTE = ['#111114', '#3f3f46', '#a1a1aa', '#e4e4e7', '#ffffff', '#6d5efc', '#8b7cff', '#d9d4ff', '#2563eb', '#0ea5e9', '#14b8a6', '#22c55e', '#eab308', '#f97316', '#ef4444', '#ec4899'];
S.recentColors = prefs.get('recentColors', []);
function rememberColor(c) {
  const p = parseColor(c); if (!p || p.a === 0) return;
  const hex = p.hex.toUpperCase();
  S.recentColors = [hex, ...S.recentColors.filter(x => x !== hex)].slice(0, 8); prefs.set('recentColors', S.recentColors);
}
function currentBindValue(bind) {
  if (bind === 'ab.bg') return S.project.artboard.bg; if (bind === 'canvasBg') return S.project.canvasBg;
  const el = selEls()[0]; return el ? getBind(el, bind) : '';
}
function setColorFromPop(bind, hex) {
  applyBind(bind, hex); rememberColor(hex); commit('color:' + bind); renderInspector(); renderLayers();
  const pop = $('#colorPop'); if (!pop.hidden) openColorPop(bind, pop._anchor, true);
}
function openColorPop(bind, anchor, keep) {
  let pop = $('#colorPop');
  if (!pop) {
    pop = document.createElement('div'); pop.id = 'colorPop'; pop.className = 'menu color-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Colour palette');
    document.body.appendChild(pop);
    pop.addEventListener('click', async e => {
      const sw = e.target.closest('[data-sw]'); if (sw) { setColorFromPop(pop._bind, sw.dataset.sw); return; }
      if (e.target.closest('[data-eyedrop]')) {
        try { const r = await new window.EyeDropper().open(); if (r && r.sRGBHex) setColorFromPop(pop._bind, colorInputValue(r.sRGBHex).toUpperCase()); } catch (err) { /* cancelled */ }
        return;
      }
      if (e.target.closest('[data-popclose]')) pop.hidden = true;
    });
    pop.addEventListener('change', e => {
      if (!e.target.dataset.rgb) return;
      const v = $$('[data-rgb]', pop).map(i => clamp(Math.round(+i.value || 0), 0, 255));
      setColorFromPop(pop._bind, toHex(v[0], v[1], v[2]).toUpperCase());
    });
    pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); pop.hidden = true; } });
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('[data-pal]')) pop.hidden = true; });
  }
  if (!keep && !pop.hidden && pop._bind === bind) { pop.hidden = true; return; }
  pop._bind = bind; pop._anchor = anchor;
  const cur = colorInputValue(currentBindValue(bind) || '#ffffff'); const { r, g, b } = hexToRgb(cur);
  const swatch = c => `<button type="button" class="sw${cur.toUpperCase() === c.toUpperCase() ? ' on' : ''}" data-sw="${c}" style="background:${c}" aria-label="${c}" title="${c}"></button>`;
  pop.innerHTML = `<div class="cp-h">Palette</div><div class="cp-grid">${PALETTE.map(swatch).join('')}</div>
    ${S.recentColors.length ? `<div class="cp-h">Recent</div><div class="cp-grid">${S.recentColors.map(swatch).join('')}</div>` : ''}
    <div class="cp-h">RGB</div><div class="cp-rgb">${[['R', r], ['G', g], ['B', b]].map(([l, v]) => `<label><span>${l}</span><input type="number" min="0" max="255" value="${v}" data-rgb="${l}" aria-label="${l}"></label>`).join('')}</div>
    ${window.EyeDropper ? `<button type="button" class="btn btn-ghost sm full-btn cp-eye" data-eyedrop>${icon('pipette')}Pick from screen</button>` : ''}`;
  pop.hidden = false;
  const a = anchor.getBoundingClientRect(), pr = pop.getBoundingClientRect();
  pop.style.left = clamp(a.right - pr.width, 6, window.innerWidth - pr.width - 6) + 'px';
  pop.style.top = (a.bottom + 6 + pr.height > window.innerHeight ? Math.max(6, a.top - pr.height - 6) : a.bottom + 6) + 'px';
}

/* ---------------- 9. Code generation, code mode, export & import ---------------- */
const TAGS = { heading: 'h1', paragraph: 'p', text: 'div', button: 'a', frame: 'section', container: 'div', group: 'div', html: 'div', image: 'div', rect: 'div', circle: 'div', line: 'div', shape: 'div' };
function classNames() {
  const used = new Map(), out = new Map();
  for (const el of drawOrder()) { let base = slug(el.name); let name = base, i = 2; while (used.has(name)) name = `${base}-${i++}`; used.set(name, 1); out.set(el.id, name); }
  return out;
}
/* srcMode: 'view' = short object URLs for the code editor, 'export' = self-contained data URLs */
function generate(srcMode = 'export') {
  const P = S.project, cls = classNames();
  const css = [];
  css.push(`/* ${P.name} — generated by Lumen Studio */`);
  css.push(`*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }`);
  css.push(`html, body { min-height: 100%; }`);
  css.push(`body {\n  background: ${P.canvasBg || '#e9eaee'};\n  display: flex;\n  justify-content: center;\n  align-items: flex-start;\n  padding: 40px 16px;\n  font-family: ${fontStack('Inter')};\n  -webkit-font-smoothing: antialiased;\n}`);
  css.push(`.artboard {\n  position: relative;\n  width: ${P.artboard.w}px;\n  height: ${P.artboard.h}px;\n  background: ${P.artboard.bg || 'transparent'};\n  overflow: hidden;\n  flex: none;\n  transform-origin: top center;\n}`);
  css.push(`.artboard img { display: block; max-width: none; }`);
  if (els().some(e => e.type === 'button')) css.push(`:where(.artboard) button { font: inherit; color: inherit; background: none; border: 0; text-align: inherit; cursor: pointer; }`);
  const lines = [];
  const walk = (pid, ox, oy, depth) => {
    for (const el of childrenOf(pid)) {
      const c = cls.get(el.id); const pad = '  '.repeat(depth);
      const p = styleProps(el, ox, oy);
      if (!el.visible) p.visibility = 'hidden';
      css.push(`.${c} {\n${Object.entries(p).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`);
      const kind = el.btnKind || 'link';
      const tag = el.type === 'button' ? (kind === 'link' ? 'a' : 'button') : (el.tag && TEXTY.has(el.type) ? el.tag : TAGS[el.type] || 'div');
      const attrs = [`class="${c}"`, `data-el="${el.id}"`, `data-type="${el.type}"`, `data-name="${esc(el.name)}"`];
      if (el.locked) attrs.push('data-locked="true"');
      if (el.lockRatio) attrs.push('data-ratio="true"');
      if (el.type === 'shape') attrs.push(`data-shape="${el.style.shape}"`);
      if (el.type === 'button') {
        if (kind === 'link') { attrs.push(`href="${esc(el.href || '#')}"`); if (el.target === '_blank') attrs.push('target="_blank" rel="noopener"'); }
        else attrs.push(`type="${kind === 'submit' ? 'submit' : 'button'}"`);
        if (el.style.hoverOn) {
          attrs.push(`data-hover-fill="${esc(el.style.hoverFill)}" data-hover-color="${esc(el.style.hoverColor)}"`);
          css.push(`.${c} { transition: background-color .18s ease, color .18s ease; }\n.${c}:hover, .${c}:focus-visible {\n  background: ${el.style.hoverFill};\n  color: ${el.style.hoverColor};\n}`);
        }
      }
      if (isBox(el) && el.clip) attrs.push('data-clip="true"');
      if (el.type === 'line') attrs.push('role="separator"');
      if (el.type === 'group' || (isBox(el) && childrenOf(el.id).length)) {
        // children are positioned inside their parent's padding box (inside any border)
        const bw = isBox(el) ? (el.style.borderWidth || 0) : 0;
        lines.push(`${pad}<${tag} ${attrs.join(' ')}>`);
        walk(el.id, el.x + bw, el.y + bw, depth + 1);
        lines.push(`${pad}</${tag}>`);
      } else if (el.type === 'shape') {
        lines.push(`${pad}<${tag} ${attrs.join(' ')}>${shapeSVG(el).replace('<svg ', '<svg aria-hidden="true" ')}</${tag}>`);
      } else if (TEXTY.has(el.type)) {
        lines.push(`${pad}<${tag} ${attrs.join(' ')}>${esc(el.text).replace(/\n/g, '&#10;')}</${tag}>`);
      } else if (el.type === 'image') {
        const src = resolveSrc(el.src, srcMode);
        css.push(`.${c} img {\n${Object.entries(imgProps(el.style)).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`);
        lines.push(`${pad}<${tag} ${attrs.join(' ')}>${src ? `<img src="${esc(src)}" alt="${esc(el.alt)}">` : ''}</${tag}>`);
      } else if (el.type === 'html') {
        lines.push(`${pad}<${tag} ${attrs.join(' ')}>${el.html}</${tag}>`);
      } else lines.push(`${pad}<${tag} ${attrs.join(' ')}></${tag}>`);
    }
  };
  walk(null, 0, 0, 1);
  const html = `<main class="artboard" aria-label="${esc(P.name)}">\n${lines.join('\n')}\n</main>`;
  return { html, css: css.join('\n\n') + '\n' };
}
const FIT_SCRIPT = `<script>
  /* scale the fixed-size artboard down to fit small screens */
  (function () {
    var a = document.querySelector('.artboard'); if (!a) return;
    function fit() {
      var s = Math.min(1, (window.innerWidth - 32) / a.offsetWidth);
      a.style.transform = s < 1 ? 'scale(' + s + ')' : '';
      a.style.marginBottom = s < 1 ? (a.offsetHeight * (s - 1)) + 'px' : '';
    }
    window.addEventListener('resize', fit); fit();
  })();
</script>`;
function usedFontsLink() {
  const fams = new Set(els().filter(e => TEXTY.has(e.type)).map(e => e.style.fontFamily)); fams.add('Inter');
  const q = [...fams].map(f => GOOGLE_FONTS[f]).filter(Boolean).map(f => 'family=' + f).join('&');
  return q ? `<link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${q}&display=swap">` : '';
}
function fullDocument(html, css, { inlineCSS = true } = {}) {
  const indented = html.split('\n').map(l => '  ' + l).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(S.project.name)}</title>
  ${usedFontsLink()}
  ${inlineCSS ? `<style>\n${css.split('\n').map(l => '    ' + l).join('\n').replace(/\s+$/, '')}\n  </style>` : '<link rel="stylesheet" href="styles.css">'}
</head>
<body>
${indented}
  ${FIT_SCRIPT}
</body>
</html>
`;
}
/* blob: URLs used inside the code editor -> data URLs for standalone output */
function inlineAssetURLs(str) { let out = str; for (const [id, u] of S.assetURLs) { const a = assetById(id); if (a) out = out.split(u).join(a.data); } return out; }
const fileBase = () => slug(S.project.name) || 'design';

/* ---------- simple formatters ---------- */
function formatHTML(src) {
  const tokens = src.replace(/>\s+</g, '><').trim().split(/(<[^>]+>)/).filter(t => t.trim() !== '');
  const voids = /^<(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)\b/i;
  const out = []; let ind = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (/^<\//.test(t)) { ind = Math.max(0, ind - 1); out.push('  '.repeat(ind) + t); }
    else if (/^<[a-z]/i.test(t) && !voids.test(t) && !/\/>$/.test(t)) {
      const n1 = tokens[i + 1], n2 = tokens[i + 2];
      if (n1 && /^<\//.test(n1)) { out.push('  '.repeat(ind) + t + n1); i += 1; continue; }
      if (n1 && !n1.startsWith('<') && n2 && /^<\//.test(n2)) { out.push('  '.repeat(ind) + t + n1 + n2); i += 2; continue; }
      if (n1 && /^<img/i.test(n1) && n2 && /^<\//.test(n2)) { out.push('  '.repeat(ind) + t + n1 + n2); i += 2; continue; }
      out.push('  '.repeat(ind) + t); ind++;
    } else out.push('  '.repeat(ind) + t.trim());
  }
  return out.join('\n');
}
function formatCSS(src) {
  const comments = []; src = src.replace(/\/\*[\s\S]*?\*\//g, m => { comments.push(m); return `__C${comments.length - 1}__;`; });
  const strings = []; src = src.replace(/url\([^)]*\)|"[^"]*"|'[^']*'/g, m => { strings.push(m); return `__S${strings.length - 1}__`; });
  let out = '', ind = 0;
  const parts = src.replace(/\s+/g, ' ').split(/([{};])/);
  let buf = '';
  for (const p of parts) {
    if (p === '{') { out += '  '.repeat(ind) + buf.trim() + ' {\n'; ind++; buf = ''; }
    else if (p === ';') { if (buf.trim()) out += '  '.repeat(ind) + buf.trim().replace(/\s*:\s*/, ': ') + ';\n'; buf = ''; }
    else if (p === '}') { if (buf.trim()) out += '  '.repeat(ind) + buf.trim().replace(/\s*:\s*/, ': ') + ';\n'; ind = Math.max(0, ind - 1); out += '  '.repeat(ind) + '}\n\n'; buf = ''; }
    else buf += p;
  }
  if (buf.trim()) out += buf.trim() + '\n';
  out = out.replace(/__C(\d+)__;\n?/g, (m, i) => comments[i] + '\n').replace(/__S(\d+)__/g, (m, i) => strings[i]);
  // restore colons inside selectors like a:hover that got spaced
  return out.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/* ---------- code editors (CodeMirror when available, textarea fallback) ---------- */
const Code = { html: null, css: null, tab: 'html', dirty: false, stale: false };
function makeEditor(textarea, mode) {
  if (window.CodeMirror) {
    const cm = window.CodeMirror.fromTextArea(textarea, { mode, lineNumbers: true, lineWrapping: true, tabSize: 2, indentUnit: 2, styleActiveLine: true, viewportMargin: 50 });
    return { get: () => cm.getValue(), set: v => { cm.setValue(v); cm.clearHistory(); }, onChange: fn => cm.on('change', (c, ch) => { if (ch.origin !== 'setValue') fn(); }), refresh: () => setTimeout(() => cm.refresh(), 0), focus: () => cm.focus() };
  }
  textarea.classList.add('code-fallback');
  textarea.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); const s = textarea.selectionStart, en = textarea.selectionEnd; textarea.value = textarea.value.slice(0, s) + '  ' + textarea.value.slice(en); textarea.selectionStart = textarea.selectionEnd = s + 2; textarea.dispatchEvent(new Event('input')); }
  });
  return { get: () => textarea.value, set: v => { textarea.value = v; }, onChange: fn => textarea.addEventListener('input', fn), refresh() {}, focus: () => textarea.focus() };
}
function initCode() {
  Code.html = makeEditor($('#codeHTML'), 'htmlmixed');
  Code.css = makeEditor($('#codeCSS'), 'css');
  const onEdit = () => { Code.dirty = true; setCodeStatus('Edited — Apply to update the canvas', 'dirty'); updateLivePreview(); };
  Code.html.onChange(onEdit); Code.css.onChange(onEdit);
  $$('[data-ctab]').forEach(b => b.addEventListener('click', () => setCodeTab(b.dataset.ctab)));
  if (!window.CodeMirror) setCodeStatus('Code highlighting unavailable offline — plain editor active', 'dirty');
}
const updateLivePreview = debounce(() => {
  if (S.mode !== 'code') return;
  $('#livePreview').srcdoc = fullDocument(inlineAssetURLs(Code.html.get()), inlineAssetURLs(Code.css.get()));
}, 300);
function setCodeStatus(t, cls = '') { const s = $('#codeStatus'); s.textContent = t; s.className = 'code-status ' + cls; }
function setCodeTab(tab) {
  Code.tab = tab;
  $$('[data-ctab]').forEach(b => { const on = b.dataset.ctab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  $$('[data-cpane]').forEach(p => { p.hidden = p.dataset.cpane !== tab; });
  if (tab === 'preview') updateLivePreview(); else Code[tab].refresh();
}
function loadCodeFromDesign() {
  const g = generate('view');
  Code.html.set(g.html); Code.css.set(g.css); Code.dirty = false; Code.stale = false;
  setCodeStatus('In sync with canvas'); updateLivePreview(); Code.html.refresh(); Code.css.refresh();
}
function markCodeStale() { if (!Code.dirty) loadCodeFromDesign(); }
function setMode(mode) {
  if (mode === S.mode) return;
  if (mode === 'design' && Code.dirty) { if (!applyCode(true)) return; }
  stopEditing(true);
  S.mode = mode;
  $('#codeView').hidden = mode !== 'code';
  $('#modeDesign').classList.toggle('active', mode === 'design'); $('#modeDesign').setAttribute('aria-selected', mode === 'design');
  $('#modeCode').classList.toggle('active', mode === 'code'); $('#modeCode').setAttribute('aria-selected', mode === 'code');
  $('#hud').hidden = mode !== 'design';
  if (mode === 'code') { loadCodeFromDesign(); setCodeTab(Code.tab); }
  renderCanvas(); renderOverlay();
}

/* ---------- parse HTML + CSS back into layers ---------- */
function applyCode(silent) {
  try {
    const parsed = parseDesign(Code.html.get(), Code.css.get());
    S.project.elements = parsed.elements;
    if (parsed.artboard) Object.assign(S.project.artboard, parsed.artboard);
    S.sel = []; S.entered = null;
    normalizeGroups(); commit(); renderAll();
    Code.dirty = false; setCodeStatus(`Applied · ${parsed.elements.length} layers`);
    if (!silent) toast('Canvas rebuilt from code'); else toast('Code changes applied to the canvas');
    return true;
  } catch (err) {
    setCodeStatus('Could not apply: ' + err.message, 'err');
    modal({ title: "Code couldn't be applied", body: `<p>${esc(err.message)}</p><p>Keep a single root element with class <code>artboard</code>.</p>`, actions: [{ label: 'Keep editing', primary: true }, { label: 'Discard code edits', onClick: () => { Code.dirty = false; setMode('design'); } }] });
    return false;
  }
}
function parseDesign(html, css) {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-30000px;top:0;opacity:0;pointer-events:none;contain:layout;';
  document.body.appendChild(host);
  try {
    const root = host.attachShadow({ mode: 'open' });
    const clean = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    root.innerHTML = `<style>${css}</style>${clean}`;
    const ab = root.querySelector('.artboard');
    if (!ab) throw new Error('No element with class "artboard" was found in the HTML.');
    const abCs = getComputedStyle(ab);
    const artboard = { w: Math.round(ab.offsetWidth) || S.project.artboard.w, h: Math.round(ab.offsetHeight) || S.project.artboard.h };
    const abBg = parseColor(abCs.backgroundColor); if (abBg && abBg.a > 0) artboard.bg = abBg.hex; else if (abBg) artboard.bg = '';
    const out = [];
    const num = v => parseFloat(v) || 0;
    const walk = (parentNode, parentId, ox, oy, parentHidden) => {
      for (const n of parentNode.children) {
        if (n.tagName === 'STYLE' || n.tagName === 'SCRIPT') continue;
        const cs = getComputedStyle(n);
        const type = TYPES[n.dataset.type] ? n.dataset.type : 'html';
        const x = ox + n.offsetLeft, y = oy + n.offsetTop;
        const el = makeEl(type);
        el.id = n.dataset.el && !out.some(o => o.id === n.dataset.el) ? n.dataset.el : uid();
        el.name = n.dataset.name || (type === 'html' ? 'HTML ' + n.tagName.toLowerCase() : el.name);
        el.parent = parentId; el.x = round(x); el.y = round(y); el.w = round(n.offsetWidth) || 1; el.h = round(n.offsetHeight) || 1;
        const hiddenNow = cs.visibility === 'hidden' || cs.display === 'none';
        el.visible = cs.display === 'none' ? false : parentHidden ? true : !hiddenNow; el.locked = n.dataset.locked === 'true'; el.lockRatio = n.dataset.ratio === 'true';
        out.push(el);
        if (type === 'group') { walk(n, el.id, x, y, hiddenNow); continue; }
        const tg = n.tagName.toLowerCase();
        if (TEXTY.has(type) && type !== 'button' && tg !== TAGS[type]) el.tag = tg;
        if (type === 'html' && !n.dataset.type) { el.html = n.outerHTML; continue; }
        const m = cs.transform && cs.transform !== 'none' ? cs.transform.match(/matrix\(([^)]+)\)/) : null;
        if (m) { const [a, b] = m[1].split(',').map(parseFloat); el.rot = round(Math.atan2(b, a) * 180 / Math.PI, 1); }
        const s = el.style;
        s.opacity = Math.round(num(cs.opacity) * 100);
        const bg = parseColor(cs.backgroundColor); s.fill = bg && bg.a > 0 ? (bg.a < 1 ? cs.backgroundColor : bg.hex) : '';
        const gm = cs.backgroundImage && cs.backgroundImage.match(/linear-gradient\((?:(-?[\d.]+)deg,\s*)?(rgba?\([^)]*\)|transparent)[^,]*,\s*(rgba?\([^)]*\))/);
        s.gradOn = !!gm;
        if (gm) { s.gradAngle = gm[1] != null ? +gm[1] : 180; const c1 = parseColor(gm[2]); s.fill = c1 && c1.a > 0 ? c1.hex : ''; s.grad2 = parseColor(gm[3]).hex; }
        const bw = cs.borderTopStyle !== 'none' ? num(cs.borderTopWidth) : 0;
        s.borderWidth = round(bw, 1); if (bw) s.borderColor = parseColor(cs.borderTopColor).hex;
        s.borderStyle = ['dashed', 'dotted'].includes(cs.borderTopStyle) ? cs.borderTopStyle : 'solid';
        if (type === 'line' && s.borderStyle !== 'solid') { s.fill = parseColor(cs.borderTopColor).hex; s.borderWidth = 0; }
        if (type !== 'circle' && type !== 'line') s.radius = round(num(cs.borderTopLeftRadius), 1);
        const sh = cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow.match(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px(?:\s+(-?[\d.]+)px)?/) : null;
        if (sh) { const c = parseColor(sh[1]); s.shadowColor = c.hex; s.shadowAlpha = Math.round(c.a * 100); s.shadowX = +sh[2]; s.shadowY = +sh[3]; s.shadowBlur = +sh[4]; s.shadowSpread = sh[5] ? +sh[5] : 0; } else s.shadowAlpha = 0;
        const bl = cs.filter && cs.filter.match(/(?:^|\s)blur\(([\d.]+)px\)/); s.blur = bl ? +bl[1] : 0;
        const ds = cs.filter && cs.filter.match(/drop-shadow\((rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px\)/);
        if (ds && type === 'shape') { const c = parseColor(ds[1]); s.shadowColor = c.hex; s.shadowAlpha = Math.round(c.a * 100); s.shadowX = +ds[2]; s.shadowY = +ds[3]; s.shadowBlur = round(+ds[4] * 2, 2); }
        if (TEXTY.has(type)) {
          el.text = (n.innerText != null && n.innerText !== '' ? n.innerText : n.textContent).replace(/\n$/, '');
          s.fontFamily = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim() || 'Inter';
          s.fontSize = round(num(cs.fontSize), 1); s.fontWeight = parseInt(cs.fontWeight, 10) || 400;
          s.lineHeight = cs.lineHeight === 'normal' ? 1.2 : round(num(cs.lineHeight) / (s.fontSize || 16), 2);
          s.letterSpacing = cs.letterSpacing === 'normal' ? 0 : round(num(cs.letterSpacing), 2);
          s.color = parseColor(cs.color).hex;
          s.fontStyle = cs.fontStyle === 'italic' ? 'italic' : 'normal';
          s.textTransform = ['uppercase', 'lowercase', 'capitalize'].includes(cs.textTransform) ? cs.textTransform : 'none';
          s.wrap = !/^(pre|nowrap)$/.test(cs.whiteSpace);
          if (type !== 'button') s.vAlign = cs.display === 'flex' && cs.flexDirection === 'column' ? (cs.justifyContent === 'center' ? 'middle' : /end/.test(cs.justifyContent) ? 'bottom' : 'top') : 'top';
          const dec = (cs.textDecorationLine || cs.textDecoration || '').split(' ')[0]; s.decoration = ['underline', 'line-through'].includes(dec) ? dec : 'none';
          if (type === 'button') {
            s.align = { 'flex-start': 'left', start: 'left', 'flex-end': 'right', end: 'right' }[cs.justifyContent] || 'center';
            el.btnKind = tg === 'button' ? (n.getAttribute('type') === 'submit' ? 'submit' : 'button') : 'link';
            el.href = n.getAttribute('href') && n.getAttribute('href') !== '#' ? n.getAttribute('href') : '';
            el.target = n.getAttribute('target') === '_blank' ? '_blank' : '';
            s.padX = round(num(cs.paddingLeft), 1);
            s.hoverOn = !!n.dataset.hoverFill; if (s.hoverOn) { s.hoverFill = n.dataset.hoverFill; s.hoverColor = n.dataset.hoverColor || s.hoverColor; }
          }
          else { const ta = cs.textAlign; s.align = ta === 'start' ? 'left' : ta === 'end' ? 'right' : ['left', 'center', 'right', 'justify'].includes(ta) ? ta : 'left'; }
        } else if (type === 'image') {
          const img = n.querySelector('img');
          if (img) {
            el.src = srcFromURL(img.getAttribute('src') || ''); el.alt = img.getAttribute('alt') || '';
            const ic = getComputedStyle(img); s.fit = ['cover', 'contain', 'fill'].includes(ic.objectFit) ? ic.objectFit : 'cover';
            const op = (ic.objectPosition || '50% 50%').split(' '); s.posX = clamp(Math.round(num(op[0])), 0, 100); s.posY = clamp(Math.round(num(op[1] || op[0])), 0, 100);
            const im = ic.transform && ic.transform.match(/matrix\(([^)]+)\)/); s.zoom = im ? Math.round(parseFloat(im[1]) * 100) : 100;
          } else el.src = '';
        } else if (type === 'shape') {
          s.shape = SHAPES[n.dataset.shape] ? n.dataset.shape : 'triangle';
          const poly = n.querySelector('polygon');
          if (poly) {
            const f = poly.getAttribute('fill') || '';
            const stops = n.querySelectorAll('linearGradient stop');
            if (/^url\(/.test(f) && stops.length >= 2) {
              s.gradOn = true; const c1 = stops[0].getAttribute('stop-color'); s.fill = c1 === 'transparent' ? '' : c1; s.grad2 = stops[1].getAttribute('stop-color');
              const lg = n.querySelector('linearGradient'); const dx = +lg.getAttribute('x2') - +lg.getAttribute('x1'), dy = +lg.getAttribute('y2') - +lg.getAttribute('y1');
              s.gradAngle = Math.round(((Math.atan2(dx, -dy) * 180 / Math.PI) + 360) % 360);
            } else { s.gradOn = false; s.fill = f === 'none' ? '' : f; }
            s.borderWidth = +poly.getAttribute('stroke-width') || 0;
            if (s.borderWidth) s.borderColor = poly.getAttribute('stroke') || s.borderColor;
            const da = poly.getAttribute('stroke-dasharray'); s.borderStyle = !da ? 'solid' : poly.getAttribute('stroke-linecap') === 'round' ? 'dotted' : 'dashed';
          }
        } else if (isBox(el)) {
          el.clip = cs.overflow === 'hidden' || n.dataset.clip === 'true';
          if (n.children.length) walk(n, el.id, x + num(cs.borderLeftWidth), y + num(cs.borderTopWidth), hiddenNow);
        } else if (type === 'html') {
          el.html = n.innerHTML;
        }
      }
    };
    walk(ab, null, 0, 0, false);
    return { elements: out, artboard };
  } finally { host.remove(); }
}

/* ---------- export / import ---------- */
function exportHTMLSelfContained() { const g = generate('export'); downloadBlob(fileBase() + '.html', fullDocument(g.html, g.css), 'text/html'); toast('Exported self-contained HTML'); }
function currentCode() {
  if (S.mode === 'code') return { html: inlineAssetURLs(Code.html.get()), css: inlineAssetURLs(Code.css.get()) };
  return generate('export');
}
function downloadHTMLPair() { const g = currentCode(); downloadBlob('index.html', fullDocument(g.html, g.css, { inlineCSS: false }), 'text/html'); setTimeout(() => downloadBlob('styles.css', g.css, 'text/css'), 300); toast('Downloaded index.html + styles.css'); }
function downloadCSS() { downloadBlob('styles.css', currentCode().css, 'text/css'); toast('Downloaded styles.css'); }
function exportJSON() {
  const data = { app: 'lumen-studio', version: 1, exportedAt: new Date().toISOString(), project: S.project, assets: S.assets };
  downloadBlob(fileBase() + '.lumen.json', JSON.stringify(data, null, 2), 'application/json'); toast('Project file exported');
}
async function importJSONFile(file) {
  try {
    const data = JSON.parse(await file.text());
    const project = data.project || data;
    if (!project || !Array.isArray(project.elements)) throw new Error('This file is not a Lumen Studio project.');
    S.project = sanitizeProject(project);
    if (Array.isArray(data.assets)) { const ids = new Set(S.assets.map(a => a.id)); data.assets.forEach(a => { if (a && a.id && a.data && !ids.has(a.id)) S.assets.push(a); }); S.assetsDirty = true; }
    S.sel = []; S.entered = null; resetHistory(); renderAll(); fitView(); scheduleSave();
    if (S.mode === 'code') loadCodeFromDesign();
    toast(`Imported “${S.project.name}”`);
  } catch (e) {
    modal({ title: 'Import failed', body: `<p>${esc(e.message || 'The file could not be read.')}</p>`, actions: [{ label: 'OK', primary: true }] });
  }
}
function downloadAssets() {
  const local = S.assets.filter(a => a.data.startsWith('data:'));
  if (!local.length) { toast(S.assets.length ? 'Only linked URL images — nothing to download' : 'No uploaded assets yet'); return; }
  local.forEach((a, i) => setTimeout(() => downloadBlob(a.name || `asset-${i + 1}`, dataURLtoBlob(a.data)), i * 350));
  toast(`Downloading ${local.length} asset${local.length > 1 ? 's' : ''}`);
}
function openPreview() {
  stopEditing(true);
  const g = currentCode();
  $('#previewFrame').srcdoc = fullDocument(g.html, g.css);
  $('#previewTitle').textContent = S.project.name;
  $('#preview').hidden = false; setPreviewWidth('fit');
  $('[data-action="closePreview"]').focus();
}
function setPreviewWidth(w) {
  $$('[data-pw]').forEach(b => b.classList.toggle('active', b.dataset.pw === w));
  const st = $('.preview-stage'), fr = $('#previewFrame');
  if (w === 'fit') { st.classList.remove('framed'); fr.style.width = '100%'; fr.style.height = '100%'; }
  else { st.classList.add('framed'); fr.style.width = Math.min(+w, window.innerWidth - 40) + 'px'; fr.style.height = 'calc(100% - 0px)'; }
}

/* ---------------- 10. Actions, menus, keyboard, boot ---------------- */
function cloneTree(roots) {
  const items = [];
  roots.forEach(r => { items.push(JSON.parse(JSON.stringify(r))); if (canHold(r)) descendants(r.id).forEach(d => items.push(JSON.parse(JSON.stringify(d)))); });
  return { roots: roots.map(r => r.id), items };
}
function pasteTree(clip, offset) {
  const map = new Map(); clip.items.forEach(it => map.set(it.id, uid()));
  const newRoots = [];
  const parentTarget = S.entered && byId(S.entered) ? S.entered : null;
  clip.items.forEach(it => {
    const n = sanitizeEl(JSON.parse(JSON.stringify(it)));
    n.id = map.get(it.id);
    if (clip.roots.includes(it.id)) { n.parent = parentTarget; newRoots.push(n.id); }
    else n.parent = map.get(it.parent) || null;
    n.x = round(n.x + offset); n.y = round(n.y + offset);
    S.project.elements.push(n);
  });
  // pasted images may reference assets that no longer exist
  S.project.elements.forEach(e => { if (e.src && e.src.startsWith('asset:') && !assetById(e.src.slice(6))) e.src = ''; });
  return newRoots;
}
/* top-level selection units (drop children whose ancestor is also selected) */
const selRoots = () => selEls().filter(e => !ancestors(e).some(a => S.sel.includes(a.id)));
function copySel() {
  const roots = selRoots(); if (!roots.length) return false;
  S.clipboard = cloneTree(roots); S.pasteCount = 0;
  try { localStorage.setItem('lumen:clipboard', JSON.stringify(S.clipboard)); } catch (e) { /* ignore */ }
  toast(`Copied ${roots.length} layer${roots.length > 1 ? 's' : ''}`); return true;
}
function paste() {
  let clip = S.clipboard;
  if (!clip) { try { clip = JSON.parse(localStorage.getItem('lumen:clipboard')); } catch (e) { clip = null; } }
  if (!clip || !clip.items || !clip.items.length) { toast('Clipboard is empty'); return; }
  S.pasteCount++;
  const ids = pasteTree(clip, 16 * S.pasteCount);
  commit(); renderCanvas(); setSelection(ids, { keepEntered: true });
}
function duplicateSel() {
  const roots = selRoots(); if (!roots.length) return;
  const ids = pasteTree(cloneTree(roots), 16);
  // place duplicates directly above their originals' parent context
  ids.forEach((id, i) => { const n = byId(id); n.parent = roots[i].parent; });
  commit(); renderCanvas(); setSelection(ids, { keepEntered: true });
}
function deleteSel() {
  const roots = selRoots().filter(e => !effLocked(e)); if (!roots.length) { if (S.sel.length) toast('Locked layers can’t be deleted'); return; }
  const kill = new Set(); roots.forEach(r => { kill.add(r.id); if (canHold(r)) descendants(r.id).forEach(d => kill.add(d.id)); });
  S.project.elements = els().filter(e => !kill.has(e.id));
  S.sel = []; normalizeGroups(); commit(); renderAll();
}
const PRESETS = {
  title:      ['heading', { text: 'Big, bold title', w: 640, h: 84, style: { fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 } }],
  heading:    ['heading', { text: 'Section heading', w: 480, h: 48, tag: 'h2', style: { fontSize: 36, fontWeight: 700, lineHeight: 1.15, letterSpacing: -0.8 } }],
  subtitle:   ['text', { text: 'A short supporting subtitle', w: 420, h: 34, tag: 'p', style: { fontSize: 22, fontWeight: 500, lineHeight: 1.4, color: '#55555f' } }],
  body:       ['paragraph', {}],
  caption:    ['text', { text: 'Caption', w: 200, h: 18, tag: 'small', style: { fontSize: 12, fontWeight: 600, letterSpacing: 1.2, textTransform: 'uppercase', color: '#71717a' } }],
  square:     ['rect', { w: 160, h: 160 }],
  card:       ['container', { w: 320, h: 220, style: { fill: '#ffffff', radius: 20, borderWidth: 0, shadowAlpha: 12, shadowY: 12, shadowBlur: 32 } }],
  circle:     ['circle', {}],
  ellipse:    ['circle', { w: 220, h: 130, style: { fill: '#9fe6c6' } }],
  divider:    ['line', { w: 320, h: 1, style: { fill: '#d4d4d8' } }],
  outline:    ['rect', { w: 200, h: 140, style: { fill: '', borderWidth: 2, borderColor: '#111114', radius: 8 } }],
  btnPrimary: ['button', { text: 'Get started', style: { fill: '#6d5efc', color: '#ffffff', radius: 12, hoverOn: true, hoverFill: '#5a4be6', hoverColor: '#ffffff' } }],
  btnSecondary: ['button', { text: 'Learn more', style: { fill: '#ececf1', color: '#111114', radius: 12, hoverOn: true, hoverFill: '#dedee6', hoverColor: '#111114' } }],
  btnOutline: ['button', { text: 'Contact us', style: { fill: '', color: '#111114', borderWidth: 1.5, borderColor: '#111114', radius: 12, hoverOn: true, hoverFill: '#111114', hoverColor: '#ffffff' } }],
  btnMinimal: ['button', { text: 'Read the story →', w: 170, style: { fill: '', color: '#111114', radius: 0, padX: 0, align: 'left', decoration: 'underline' } }],
};
const PRESET_NAMES = { title: 'Title', heading: 'Heading', subtitle: 'Subtitle', body: 'Body', caption: 'Caption', square: 'Square', card: 'Card', circle: 'Circle', ellipse: 'Ellipse', divider: 'Divider', outline: 'Outline', btnPrimary: 'Primary button', btnSecondary: 'Secondary button', btnOutline: 'Outline button', btnMinimal: 'Text button' };
function addPreset(key, at) {
  const p = PRESETS[key]; if (!p) return;
  const [type, props] = p; const base = TYPES[type];
  const style = Object.assign({}, base.style || {}, props.style || {});
  const el = addElement(type, { cx: at && at.x, cy: at && at.y, props: Object.assign({}, props, { name: nextName(PRESET_NAMES[key] || base.label), style: Object.assign(baseStyle(), style) }) });
  setTool('select');
  return el;
}
function selectAll() { const ids = childrenOf(S.entered).filter(e => !effLocked(e) && effVisible(e)).map(e => e.id); setSelection(ids, { keepEntered: true }); }
function groupSel() {
  const roots = selRoots().filter(e => !effLocked(e)); if (!roots.length) return;
  const arr = S.project.elements;
  const commonParent = roots.every(r => r.parent === roots[0].parent) ? roots[0].parent : null;
  const g = makeEl('group'); g.parent = commonParent; g.name = nextName('Group');
  const top = Math.max(...roots.map(r => arr.indexOf(r)));
  arr.splice(top + 1, 0, g);
  roots.forEach(r => { r.parent = g.id; });
  normalizeGroups(); commit(); renderAll(); setSelection([g.id]);
}
function ungroupSel() {
  const groups = selEls().filter(e => e.type === 'group' && !effLocked(e)); if (!groups.length) return;
  const freed = [];
  const arr = S.project.elements;
  groups.forEach(g => {
    const kids = childrenOf(g.id);
    kids.forEach(k => { arr.splice(arr.indexOf(k), 1); k.parent = g.parent; });
    const gi = arr.indexOf(g); arr.splice(gi, 1, ...kids);
    kids.forEach(k => freed.push(k.id));
  });
  normalizeGroups(); commit(); renderAll(); setSelection(freed);
}
function reorder(dir) {
  const arr = S.project.elements;
  let roots = selRoots(); if (!roots.length) return;
  const sibsOf = el => arr.filter(e => e.parent === el.parent);
  if (dir === 'front' || dir === 'back') {
    roots = roots.slice().sort((a, b) => arr.indexOf(a) - arr.indexOf(b));
    roots.forEach(r => arr.splice(arr.indexOf(r), 1));
    if (dir === 'front') arr.push(...roots); else arr.unshift(...roots);
  } else {
    const order = roots.slice().sort((a, b) => (dir === 'up' ? -1 : 1) * (arr.indexOf(a) - arr.indexOf(b)));
    for (const el of order) {
      const sibs = sibsOf(el); const i = sibs.indexOf(el); const other = sibs[dir === 'up' ? i + 1 : i - 1];
      if (!other || roots.includes(other)) continue;
      const ai = arr.indexOf(el), bi = arr.indexOf(other); arr[ai] = other; arr[bi] = el;
    }
  }
  commit(); renderCanvas(); renderLayers(); renderOverlay();
}
function nudge(dx, dy) {
  const sel = selRoots().filter(e => !effLocked(e)); if (!sel.length) return;
  sel.forEach(e => moveBy(e, dx, dy)); normalizeGroups();
  sel.forEach(e => { updateNode(e); if (e.type === 'group') descendants(e.id).forEach(updateNode); });
  commit('nudge'); renderOverlay(); refreshInspectorValues(); updateHud();
}

/* ---------- UI helpers: toast, modal, tooltip, menus ---------- */
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2200); }
let modalReturn = null;
function modal({ title, body, actions }) {
  modalReturn = document.activeElement;
  $('#modalTitle').textContent = title; $('#modalBody').innerHTML = body || '';
  const box = $('#modalActions'); box.innerHTML = '';
  (actions || [{ label: 'OK', primary: true }]).forEach(a => {
    const b = document.createElement('button'); b.className = 'btn ' + (a.danger ? 'btn-danger' : a.primary ? 'btn-primary' : 'btn-ghost'); b.textContent = a.label;
    b.addEventListener('click', () => { closeModal(); a.onClick && a.onClick(); });
    box.appendChild(b);
  });
  $('#modalWrap').hidden = false;
  const btns = $$('button', box); (btns.find(b => b.classList.contains('btn-primary') || b.classList.contains('btn-danger')) || btns[0]).focus();
}
function closeModal() { $('#modalWrap').hidden = true; if (modalReturn && modalReturn.focus) modalReturn.focus(); }

function initTooltips() {
  const tip = $('#tooltip'); let timer = null, cur = null;
  const hide = () => { clearTimeout(timer); tip.hidden = true; cur = null; };
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const t = e.target.closest('[data-tip]');
    if (t === cur) return; hide(); if (!t) return; cur = t;
    timer = setTimeout(() => {
      if (!document.body.contains(t)) return;
      const k = t.dataset.kbd ? `<kbd>${esc(t.dataset.kbd.replace(/Ctrl/g, MOD))}</kbd>` : '';
      tip.innerHTML = `<span>${esc(t.dataset.tip)}</span>${k}`; tip.hidden = false;
      const r = t.getBoundingClientRect(), tr = tip.getBoundingClientRect();
      let x = r.left + r.width / 2 - tr.width / 2, y = r.bottom + 8;
      if (t.closest('.toolrail') && window.innerWidth > 820) { x = r.right + 10; y = r.top + r.height / 2 - tr.height / 2; }
      if (y + tr.height > window.innerHeight - 4) y = r.top - tr.height - 8;
      tip.style.left = clamp(x, 6, window.innerWidth - tr.width - 6) + 'px'; tip.style.top = y + 'px';
    }, 380);
  });
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('keydown', hide, true);
  window.addEventListener('blur', hide);
}

function menuHTML(items) {
  return items.map(it => {
    if (it === '-') return '<div class="menu-sep" role="separator"></div>';
    if (it.head) return `<div class="menu-head">${esc(it.head)}</div>`;
    return `<button class="menu-item${it.danger ? ' danger' : ''}" role="menuitem" data-action="${it.action}" ${it.disabled ? 'disabled' : ''}>
      ${it.check !== undefined ? `<span class="check">${it.check ? icon('check') : ''}</span>` : icon(it.icon || 'more')}
      <span class="mi-label">${esc(it.label)}</span>${it.kbd ? `<span class="mi-kbd">${esc(it.kbd.replace(/Ctrl/g, MOD))}</span>` : ''}</button>`;
  }).join('');
}
function showMenu(menu, items, x, y, anchor) {
  hideMenus();
  menu.innerHTML = menuHTML(items); menu.hidden = false;
  const r = menu.getBoundingClientRect();
  if (anchor) { const a = anchor.getBoundingClientRect(); x = a.right - r.width; y = a.bottom + 6; if (x < 6) x = a.left; }
  menu.style.left = clamp(x, 6, window.innerWidth - r.width - 6) + 'px';
  menu.style.top = clamp(y, 6, window.innerHeight - r.height - 6) + 'px';
  const first = $('.menu-item:not(:disabled)', menu); if (first && !anchor) first.focus({ preventScroll: true }); else if (first) first.focus({ preventScroll: true });
}
function hideMenus() { $('#ctxMenu').hidden = true; $('#dropMenu').hidden = true; $('#shapeFlyout').hidden = true; }
function openContextMenu(x, y) {
  const sel = selEls(); const has = sel.length > 0; const one = sel.length === 1 ? sel[0] : null;
  const anyLocked = sel.some(e => e.locked); const anyHidden = sel.some(e => !e.visible);
  const items = has ? [
    { label: 'Select', icon: 'cursor', action: 'selectOnly', disabled: !S.ctxTarget || (S.sel.length === 1 && S.sel[0] === S.ctxTarget) },
    { label: one && TEXTY.has(one.type) ? 'Edit text' : one && one.type === 'image' ? 'Replace image…' : one && one.type === 'group' ? 'Edit inside group' : 'Edit properties', icon: 'pen', action: 'edit', kbd: 'Enter', disabled: !one },
    { label: 'Duplicate', icon: 'copy', action: 'duplicate', kbd: 'Ctrl D' },
    { label: 'Copy', icon: 'copy', action: 'copy', kbd: 'Ctrl C' },
    { label: 'Paste', icon: 'paste', action: 'paste', kbd: 'Ctrl V' },
    '-',
    { label: 'Group', icon: 'group', action: 'group', kbd: 'Ctrl G' },
    { label: 'Ungroup', icon: 'ungroup', action: 'ungroup', kbd: 'Ctrl Shift G', disabled: !sel.some(e => e.type === 'group') },
    '-',
    { label: 'Bring to front', icon: 'front', action: 'toFront', kbd: 'Ctrl ]' },
    { label: 'Send to back', icon: 'back', action: 'toBack', kbd: 'Ctrl [' },
    '-',
    { label: anyLocked ? 'Unlock' : 'Lock', icon: anyLocked ? 'unlock' : 'lock', action: 'lockToggle', kbd: 'Ctrl Shift L' },
    { label: anyHidden ? 'Show' : 'Hide', icon: anyHidden ? 'eye' : 'eye-off', action: 'hideToggle', kbd: 'Ctrl Shift H' },
    '-',
    { label: 'Delete', icon: 'trash', action: 'delete', kbd: 'Del', danger: true },
  ] : [
    { label: 'Paste', icon: 'paste', action: 'paste', kbd: 'Ctrl V' },
    { label: 'Select all', icon: 'cursor', action: 'selectAll', kbd: 'Ctrl A', disabled: !els().length },
    '-',
    { label: 'Reset zoom to 100%', icon: 'zoom-in', action: 'zoom100', kbd: 'Ctrl 0' },
    { label: 'Fit artboard', icon: 'fit', action: 'fit', kbd: 'Shift 1' },
    { label: S.project.grid.show ? 'Hide grid' : 'Show grid', icon: 'grid', action: 'toggleGrid', kbd: "Ctrl '" },
    { label: 'Artboard settings', icon: 'settings', action: 'artboardSettings' },
  ];
  showMenu($('#ctxMenu'), items, x, y);
}
function initMenus() {
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.menu') && !e.target.closest('[data-action$="Menu"]') && !e.target.closest('#shapeFlyout') && !e.target.closest('#shapeTool')) hideMenus();
  });
  [$('#ctxMenu'), $('#dropMenu')].forEach(m => m.addEventListener('keydown', e => {
    const items = $$('.menu-item:not(:disabled)', m); const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); hideMenus(); }
    if (e.key === 'Tab') hideMenus();
  }));
}

/* ---------- drawers ---------- */
function closeDrawers() { $('#app').classList.remove('show-left', 'show-right'); $('#scrim').hidden = true; }
function toggleDrawer(side) {
  const app = $('#app'); const cls = 'show-' + side; const on = !app.classList.contains(cls);
  closeDrawers(); if (on) { app.classList.add(cls); $('#scrim').hidden = false; }
}
function openLeftTab(tab) {
  S.leftTab = tab;
  $$('[data-ltab]').forEach(b => { const on = b.dataset.ltab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
  $$('[data-lview]').forEach(v => { v.hidden = v.dataset.lview !== tab; });
  $('#app').classList.remove('left-collapsed');
  if (window.innerWidth <= 820) { $('#app').classList.add('show-left'); $('#scrim').hidden = false; }
}

/* ---------- project ---------- */
S.wheelMode = prefs.get('wheel', 'auto');
function setTheme(t) { S.theme = t; document.documentElement.dataset.theme = t; prefs.set('theme', t); }
function newBlankProject() { S.project = DEFAULT_PROJECT(); S.sel = []; S.entered = null; resetHistory(); renderAll(); fitView(); scheduleSave(); }
function loadExample() { const { project, assets } = buildExample(); const ids = new Set(S.assets.map(a => a.id)); assets.forEach(a => { if (!ids.has(a.id)) S.assets.push(a); }); S.assetsDirty = true; S.project = project; S.sel = []; S.entered = null; resetHistory(); renderAll(); fitView(); scheduleSave(); if (S.mode === 'code') loadCodeFromDesign(); }
function startRenameProject() {
  const btn = $('#projectName'), inp = $('#projectNameInput');
  inp.value = S.project.name; btn.hidden = true; inp.hidden = false; inp.focus(); inp.select();
  let done = false;
  const finish = ok => { if (done) return; done = true; const v = inp.value.trim(); if (ok && v) { S.project.name = v.slice(0, 80); commit(); } inp.hidden = true; btn.hidden = false; btn.textContent = S.project.name; renderOverlay(); };
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); };
  inp.onblur = () => finish(true);
}
function shortcutsModal() {
  const rows = [['Select · Hand', 'V · H'], ['Frame · Text · Image', 'F · T · I'], ['Shape · Rectangle · Circle', 'U · R · O'], ['Line · Button', 'L · B'], ['Pan', 'Space + drag'], ['Zoom', `${MOD} + scroll / ${MOD} + −`], ['Zoom to 100% · Fit', `${MOD} 0 · Shift 1`], ['Zoom to selection', 'Shift 2'],
    ['Undo · Redo', `${MOD} Z · ${MOD} Shift Z`], ['Copy · Paste · Cut', `${MOD} C · V · X`], ['Duplicate', `${MOD} D`], ['Select all', `${MOD} A`], ['Delete', 'Delete / Backspace'], ['Move 1px · 10px', 'Arrows · Shift + arrows'],
    ['Group · Ungroup', `${MOD} G · ${MOD} Shift G`], ['Forward · Backward', '] · ['], ['To front · To back', `${MOD} ] · ${MOD} [`], ['Lock · Hide', `${MOD} Shift L · ${MOD} Shift H`], ['Edit text / enter group', 'Enter · double-click'], ['Exit group · deselect', 'Esc'], ['Toggle grid', `${MOD} '`], ['Preview', `${MOD} Enter`], ['Save now', `${MOD} S`],
    ['Resize keeping ratio · from centre', 'Shift · Alt while dragging'], ['Rotate in 15° steps', 'Shift while rotating']];
  modal({ title: 'Keyboard shortcuts', body: `<div class="kbd-list">${rows.map(([a, b]) => `<span>${a}</span><span><kbd>${esc(b)}</kbd></span>`).join('')}</div>`, actions: [{ label: 'Done', primary: true }] });
}
function toggleFullscreen() {
  const d = document;
  if (!d.fullscreenElement) { (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen || (() => Promise.reject())).call(d.documentElement).catch && d.documentElement.requestFullscreen().catch(() => toast('Fullscreen is not available here')); }
  else (d.exitFullscreen || d.webkitExitFullscreen).call(d);
}

const ACTIONS = {
  undo, redo,
  modeDesign: () => setMode('design'), modeCode: () => setMode('code'),
  zoomIn: () => zoomStep(1), zoomOut: () => zoomStep(-1), fit: () => fitView(null, 1, true), zoom100: () => zoomCenter(1), zoomSel: () => fitSelection(true),
  selectOnly: () => { if (byId(S.ctxTarget)) setSelection([S.ctxTarget], { keepEntered: true }); },
  toggleObjectSnap: () => { S.project.grid.objects = S.project.grid.objects === false; commit(); renderInspector(); toast(S.project.grid.objects ? 'Smart guides on' : 'Smart guides off'); },
  wheelMode: () => { S.wheelMode = { auto: 'zoom', zoom: 'pan', pan: 'auto' }[S.wheelMode || 'auto']; prefs.set('wheel', S.wheelMode); toast({ auto: 'Scroll wheel: auto (mouse zooms, trackpad pans)', zoom: 'Scroll wheel: always zoom', pan: 'Scroll wheel: always pan (Ctrl to zoom)' }[S.wheelMode]); },
  zoomMenu: (el) => showMenu($('#dropMenu'), [
    { label: 'Zoom in', icon: 'zoom-in', action: 'zoomIn', kbd: 'Ctrl +' }, { label: 'Zoom out', icon: 'zoom-out', action: 'zoomOut', kbd: 'Ctrl −' },
    '-', { label: 'Zoom to 100%', icon: 'zoom-in', action: 'zoom100', kbd: 'Ctrl 0' }, { label: 'Fit artboard', icon: 'fit', action: 'fit', kbd: 'Shift 1' }, { label: 'Zoom to selection', icon: 'fit', action: 'zoomSel', kbd: 'Shift 2', disabled: !S.sel.length },
  ], 0, 0, el),
  preview: openPreview, closePreview: () => { $('#preview').hidden = true; $('#previewFrame').srcdoc = ''; },
  exportMenu: (el) => showMenu($('#dropMenu'), [
    { head: 'Export' },
    { label: 'Self-contained HTML', icon: 'file', action: 'exportHTML' },
    { label: 'index.html + styles.css', icon: 'code', action: 'downloadHTML' },
    { label: 'CSS only', icon: 'download', action: 'downloadCSS' },
    { label: 'Uploaded assets', icon: 'image', action: 'downloadAssets', disabled: !S.assets.length },
    '-', { head: 'Project' },
    { label: 'Export project (.json)', icon: 'download', action: 'exportJSON' },
    { label: 'Import project (.json)…', icon: 'folder', action: 'importJSON' },
    { label: 'Save now', icon: 'check', action: 'saveNow', kbd: 'Ctrl S' },
  ], 0, 0, el),
  settingsMenu: (el) => showMenu($('#dropMenu'), [
    { label: S.theme === 'dark' ? 'Light theme' : 'Dark theme', icon: S.theme === 'dark' ? 'sun' : 'moon', action: 'theme' },
    { label: 'Show grid', check: !!S.project.grid.show, action: 'toggleGrid', kbd: "Ctrl '" },
    { label: 'Snap to grid', check: !!S.project.grid.snap, action: 'toggleSnap' },
    { label: 'Smart guides', check: S.project.grid.objects !== false, action: 'toggleObjectSnap' },
    { label: 'Scroll wheel: ' + ({ auto: 'auto', zoom: 'zoom', pan: 'pan' }[S.wheelMode || 'auto']), icon: 'zoom-in', action: 'wheelMode' },
    { label: 'Toggle fullscreen', icon: 'maximize', action: 'fullscreen', disabled: !document.fullscreenEnabled },
    { label: 'Keyboard shortcuts', icon: 'keyboard', action: 'shortcuts', kbd: '?' },
    '-',
    { label: 'Rename project', icon: 'pen', action: 'renameProject' },
    { label: 'Load example project', icon: 'sparkle', action: 'loadExampleConfirm' },
    { label: 'Reset workspace…', icon: 'trash', action: 'resetWorkspace', danger: true },
  ], 0, 0, el),
  toggleLeftDrawer: () => toggleDrawer('left'), toggleRightDrawer: () => toggleDrawer('right'), closeDrawers,
  toggleLeftPanel: () => { if (window.innerWidth <= 820) toggleDrawer('left'); else $('#app').classList.toggle('left-collapsed'); setTimeout(renderOverlay, 0); },
  upload: () => pickImage('library'), openAssets: () => openLeftTab('assets'),
  group: groupSel, ungroup: ungroupSel, duplicate: duplicateSel, delete: deleteSel,
  forward: () => reorder('up'), backward: () => reorder('down'), toFront: () => reorder('front'), toBack: () => reorder('back'),
  copy: copySel, paste, cut: () => { if (copySel()) deleteSel(); }, selectAll,
  removeUnused: removeUnusedAssets,
  addHeading: () => addElement('heading'),
  loadExample, loadExampleConfirm: () => modal({ title: 'Load the example project?', body: '<p>This replaces the current canvas. Export your project first if you want to keep it.</p>', actions: [{ label: 'Cancel' }, { label: 'Load example', primary: true, onClick: loadExample }] }),
  resetWorkspace: () => modal({ title: 'Reset workspace?', body: '<p>All layers on the canvas are removed and history is cleared. Your asset library is kept.</p>', actions: [{ label: 'Cancel' }, { label: 'Reset', danger: true, onClick: () => { newBlankProject(); toast('Workspace reset'); } }] }),
  toggleGrid: () => { S.project.grid.show = !S.project.grid.show; commit(); renderCanvas(); updateHud(); renderInspector(); },
  toggleSnap: () => { S.project.grid.snap = !S.project.grid.snap; commit(); updateHud(); renderInspector(); toast(S.project.grid.snap ? `Snap to ${S.project.grid.size}px grid on` : 'Snap off'); },
  codeFormat: () => { const ed = Code.tab === 'css' ? Code.css : Code.html; if (Code.tab === 'preview') { toast('Switch to HTML or CSS to format'); return; } ed.set(Code.tab === 'css' ? formatCSS(ed.get()) : formatHTML(ed.get())); Code.dirty = true; setCodeStatus('Formatted — Apply to update the canvas', 'dirty'); updateLivePreview(); },
  codeCopy: async () => { const txt = Code.tab === 'css' ? inlineAssetURLs(Code.css.get()) : Code.tab === 'html' ? inlineAssetURLs(Code.html.get()) : fullDocument(inlineAssetURLs(Code.html.get()), inlineAssetURLs(Code.css.get())); try { await navigator.clipboard.writeText(txt); toast('Copied to clipboard'); } catch (e) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Copied to clipboard'); } },
  downloadHTML: downloadHTMLPair, downloadCSS, exportHTML: exportHTMLSelfContained, exportJSON, importJSON: () => { const f = $('#fileJson'); f.value = ''; f.click(); }, downloadAssets,
  codeRegenerate: () => { loadCodeFromDesign(); toast('Code regenerated from canvas'); },
  codeApply: () => applyCode(false),
  saveNow: () => { saveNow(); toast('Project saved in this browser'); },
  lockToggle: () => { const sel = selEls(); if (!sel.length) return; const v = !sel.some(e => e.locked); sel.forEach(e => { e.locked = v; }); commit(); renderLayers(); renderOverlay(); renderInspector(); },
  hideToggle: () => { const sel = selEls(); if (!sel.length) return; const v = sel.some(e => !e.visible); sel.forEach(e => { e.visible = v; }); commit(); renderCanvas(); renderLayers(); renderOverlay(); renderInspector(); },
  ratioToggle: () => { const e = selEls()[0]; if (!e) return; e.lockRatio = !e.lockRatio; commit(); renderInspector(); },
  rotLeft: () => { const e = selEls()[0]; if (!e || e.type === 'group') return; setTransform(e, 'rot', e.rot - 90); commit(); updateNode(e); renderOverlay(); renderInspector(); },
  rotRight: () => { const e = selEls()[0]; if (!e || e.type === 'group') return; setTransform(e, 'rot', e.rot + 90); commit(); updateNode(e); renderOverlay(); renderInspector(); },
  replaceImage: () => pickImage('replace'),
  naturalSize: async () => { const e = selEls()[0]; if (!e || e.type !== 'image') return; const src = resolveSrc(e.src); if (!src) return; const s = await loadImageSize(src); if (!s.ok) return; e.h = round(e.w * s.h / s.w); e.lockRatio = true; commit(); updateNode(e); renderOverlay(); renderInspector(); },
  edit: () => { const e = selEls()[0]; if (!e) return; if (TEXTY.has(e.type)) startEditing(e.id); else if (e.type === 'image') pickImage('replace'); else if (e.type === 'group') { S.entered = e.id; const k = childrenOf(e.id); if (k.length) setSelection([k[k.length - 1].id], { keepEntered: true }); } else { if (window.innerWidth <= 1180) toggleDrawer('right'); const f = $('#inspectorBody input:not([disabled])'); f && f.focus(); } },
  theme: () => setTheme(S.theme === 'dark' ? 'light' : 'dark'), fullscreen: toggleFullscreen, shortcuts: shortcutsModal, renameProject: startRenameProject,
  artboardSettings: () => { setSelection([]); if (window.innerWidth <= 1180) toggleDrawer('right'); },
};
function runAction(name, el) { const fn = ACTIONS[name]; if (!fn) return; if (!/Menu$/.test(name)) hideMenus(); fn(el); }

/* ---------- keyboard ---------- */
function initKeyboard() {
  window.addEventListener('keydown', e => {
    const t = e.target;
    const typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.closest && t.closest('.CodeMirror'));
    const mod = e.ctrlKey || e.metaKey; const k = e.key;
    if (mod && k.toLowerCase() === 's') { e.preventDefault(); ACTIONS.saveNow(); return; }
    if (!$('#modalWrap').hidden) { if (k === 'Escape') closeModal(); return; }
    if (!$('#preview').hidden) { if (k === 'Escape') ACTIONS.closePreview(); return; }
    if (S.editingId) { if (k === 'Escape' || (k === 'Enter' && mod)) { e.preventDefault(); stopEditing(true); } return; }
    if (typing) return;
    if (k === 'Escape') {
      if (!$('#ctxMenu').hidden || !$('#dropMenu').hidden || !$('#shapeFlyout').hidden) { hideMenus(); return; }
      if (S.op) { cancelOp(); return; }
      if ($('#app').classList.contains('show-left') || $('#app').classList.contains('show-right')) { closeDrawers(); return; }
      if (S.tool !== 'select') { setTool('select'); return; }
      if (S.entered) { const g = S.entered; S.entered = byId(g) ? byId(g).parent : null; setSelection([g], { keepEntered: true }); return; }
      setSelection([]); return;
    }
    if (mod && k === 'Enter') { e.preventDefault(); openPreview(); return; }
    if (S.mode === 'code') { return; }
    if (k === ' ' && !S.spaceDown) { e.preventDefault(); S.spaceDown = true; $('#viewport').classList.add('panning-ready'); return; }
    const lk = k.toLowerCase();
    if (mod) {
      if (lk === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((lk === 'z' && e.shiftKey) || lk === 'y') { e.preventDefault(); redo(); }
      else if (lk === 'c') { if (S.sel.length) { e.preventDefault(); copySel(); } }
      else if (lk === 'x') { if (S.sel.length) { e.preventDefault(); ACTIONS.cut(); } }
      else if (lk === 'v') { e.preventDefault(); paste(); }
      else if (lk === 'd') { e.preventDefault(); duplicateSel(); }
      else if (lk === 'a') { e.preventDefault(); selectAll(); }
      else if (lk === 'g') { e.preventDefault(); e.shiftKey ? ungroupSel() : groupSel(); }
      else if (lk === 'l' && e.shiftKey) { e.preventDefault(); ACTIONS.lockToggle(); }
      else if (lk === 'h' && e.shiftKey) { e.preventDefault(); ACTIONS.hideToggle(); }
      else if (k === '=' || k === '+') { e.preventDefault(); zoomStep(1); }
      else if (k === '-' || k === '_') { e.preventDefault(); zoomStep(-1); }
      else if (k === '0' || e.code === 'Digit0') { e.preventDefault(); zoomCenter(1); }
      else if (k === ']') { e.preventDefault(); reorder('front'); }
      else if (k === '[') { e.preventDefault(); reorder('back'); }
      else if (k === "'") { e.preventDefault(); ACTIONS.toggleGrid(); }
      return;
    }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); deleteSel(); return; }
    if (k.startsWith('Arrow')) { if (!S.sel.length) return; e.preventDefault(); const st = e.shiftKey ? 10 : 1; nudge(k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0, k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0); return; }
    if (k === 'Enter') { const e1 = selEls()[0]; if (e1) { e.preventDefault(); ACTIONS.edit(); } return; }
    if (e.shiftKey && (k === '!' || e.code === 'Digit1')) { fitView(null, 1, true); return; }
    if (e.shiftKey && (k === '@' || e.code === 'Digit2')) { fitSelection(true); return; }
    if (e.shiftKey && (k === ')' || e.code === 'Digit0')) { zoomCenter(1); return; }
    if (k === '?') { shortcutsModal(); return; }
    if (k === ']') { reorder('up'); return; }
    if (k === '[') { reorder('down'); return; }
    const toolKeys = { v: 'select', h: 'hand', t: 'text', i: 'image', u: 'shape', r: 'rect', o: 'circle', l: 'line', b: 'button', f: 'frame' };
    if (toolKeys[lk] && !e.altKey) { setTool(toolKeys[lk]); return; }
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') { S.spaceDown = false; $('#viewport').classList.remove('panning-ready'); } });
  window.addEventListener('blur', () => { S.spaceDown = false; $('#viewport').classList.remove('panning-ready'); });
}

/* ---------- example project ---------- */
function exampleArt() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="832" height="1040" viewBox="0 0 832 1040">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2350"/><stop offset=".55" stop-color="#6b4fd8"/><stop offset="1" stop-color="#f0a37a"/></linearGradient>
  <radialGradient id="s" cx=".3" cy=".25" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <rect width="832" height="1040" fill="url(#g)"/><circle cx="560" cy="330" r="230" fill="#ffd1b8" opacity=".9"/><circle cx="560" cy="330" r="230" fill="url(#s)"/>
  <path d="M0 760 C 180 660 330 860 520 760 S 760 640 832 700 V1040 H0z" fill="#1c1838" opacity=".85"/>
  <path d="M0 860 C 200 790 360 940 560 860 S 760 780 832 820 V1040 H0z" fill="#0f0d22"/>
  <g fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"><circle cx="210" cy="250" r="70"/><circle cx="210" cy="250" r="110"/></g></svg>`;
  return 'data:image/svg+xml;base64,' + btoa(svg);
}
function buildExample() {
  const asset = { id: 'aexample1', name: 'hero-art.svg', mime: 'image/svg+xml', data: exampleArt(), w: 832, h: 1040, bytes: 1800 };
  const P = DEFAULT_PROJECT(); P.name = 'Northwind Studio'; P.artboard = { w: 1200, h: 800, bg: '#f7f5f0' };
  const list = [];
  const mk = (type, props, style) => { const e = sanitizeEl(Object.assign({ id: uid(), type, name: TYPES[type].label, visible: true, locked: false, parent: null, rot: 0 }, props)); Object.assign(e.style, TYPES[type].style || {}, style || {}); list.push(e); return e; };
  const ink = '#151412', muted = '#5c5850';
  mk('text', { name: 'Logo', x: 64, y: 38, w: 200, h: 32, text: 'Northwind' }, { fontFamily: 'DM Serif Display', fontSize: 26, fontWeight: 400, color: ink, lineHeight: 1.2 });
  mk('text', { name: 'Nav links', x: 560, y: 44, w: 400, h: 24, text: 'Work       Studio       Journal       Contact' }, { fontSize: 15, fontWeight: 500, color: muted, align: 'right' });
  mk('button', { name: 'Nav CTA', x: 1000, y: 32, w: 136, h: 44, text: "Let's talk", href: '#contact' }, { fill: ink, color: '#ffffff', radius: 22, fontSize: 14, fontWeight: 600 });
  mk('line', { name: 'Divider', x: 64, y: 104, w: 1072, h: 1 }, { fill: '#e3dfd6' });
  mk('heading', { name: 'Hero heading', x: 64, y: 160, w: 600, h: 188, text: 'Design that feels\ninevitable.' }, { fontFamily: 'DM Serif Display', fontSize: 84, fontWeight: 400, lineHeight: 1.05, letterSpacing: -2, color: ink });
  mk('paragraph', { name: 'Hero copy', x: 64, y: 372, w: 470, h: 88, text: 'We craft brands, products and spaces for teams who care about the details, from first sketch to shipped pixels.' }, { fontSize: 18, lineHeight: 1.6, color: muted });
  mk('button', { name: 'Primary button', x: 64, y: 492, w: 196, h: 56, text: 'Start a project' }, { fill: ink, color: '#ffffff', radius: 12, fontSize: 16 });
  mk('button', { name: 'Secondary button', x: 276, y: 492, w: 184, h: 56, text: 'View our work →' }, { fill: '', color: ink, radius: 12, borderWidth: 2, borderColor: ink, fontSize: 16 });
  const stats = mk('group', { name: 'Stats', x: 0, y: 0, w: 1, h: 1 });
  [['120+', 'Launches shipped'], ['14', 'Design awards'], ['9 yrs', 'Of independent work']].forEach(([n, l], i) => {
    mk('text', { name: `Stat ${i + 1} value`, x: 64 + i * 170, y: 618, w: 150, h: 48, text: n, parent: stats.id }, { fontFamily: 'DM Serif Display', fontSize: 40, color: ink, lineHeight: 1.2 });
    mk('text', { name: `Stat ${i + 1} label`, x: 64 + i * 170, y: 670, w: 150, h: 22, text: l, parent: stats.id }, { fontSize: 13.5, color: muted, fontWeight: 500 });
  });
  mk('image', { name: 'Hero image', x: 720, y: 150, w: 416, h: 520, src: 'asset:' + asset.id, alt: 'Abstract dusk landscape artwork', lockRatio: true }, { radius: 24, fit: 'cover' });
  mk('circle', { name: 'Accent circle', x: 1062, y: 606, w: 110, h: 110 }, { fill: '#ff6b4a', shadowAlpha: 18, shadowY: 14, shadowBlur: 30, shadowColor: '#ff6b4a' });
  mk('shape', { name: 'Star', x: 668, y: 118, w: 84, h: 84, rot: 12 }, { fill: '#f5c84c', shape: 'star' });
  const badge = mk('group', { name: 'Badge', x: 0, y: 0, w: 1, h: 1 });
  mk('container', { name: 'Badge card', x: 690, y: 616, w: 250, h: 72, parent: badge.id }, { fill: '#ffffff', borderWidth: 0, radius: 16, shadowAlpha: 14, shadowY: 12, shadowBlur: 32, shadowColor: '#1c1838' });
  mk('circle', { name: 'Badge dot', x: 710, y: 638, w: 28, h: 28, parent: badge.id }, { fill: '#6b4fd8' });
  mk('text', { name: 'Badge title', x: 752, y: 632, w: 176, h: 20, text: 'Site of the Day', parent: badge.id }, { fontSize: 14, fontWeight: 700, color: ink, lineHeight: 1.4 });
  mk('text', { name: 'Badge meta', x: 752, y: 652, w: 176, h: 18, text: 'Featured · November 2026', parent: badge.id }, { fontSize: 12, color: muted, lineHeight: 1.4 });
  P.elements = list.filter(e => TYPES[e.type]);
  return { project: P, assets: [asset] };
}

/* ---------- wiring & boot ---------- */
function initUI() {
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-action]'); if (!a || a.disabled) return;
    if (a.closest('#inspectorBody') && !a.dataset.action) return;
    e.preventDefault(); runAction(a.dataset.action, a);
  });
  // tools
  $$('.tool[data-tool]').forEach(b => {
    b.addEventListener('click', () => {
      const t = b.dataset.tool;
      if (t === 'shape') {
        const fly = $('#shapeFlyout');
        if (S.tool === 'shape' && !fly.hidden) { fly.hidden = true; return; }
        setTool('shape'); hideMenus(); fly.hidden = false;
        const r = b.getBoundingClientRect(), fr = fly.getBoundingClientRect();
        if (window.innerWidth <= 820) { fly.style.left = clamp(r.left + r.width / 2 - fr.width / 2, 6, window.innerWidth - fr.width - 6) + 'px'; fly.style.top = (r.top - fr.height - 8) + 'px'; }
        else { fly.style.left = (r.right + 8) + 'px'; fly.style.top = clamp(r.top - 4, 6, window.innerHeight - fr.height - 6) + 'px'; }
        $$('#shapeFlyout [data-shape]').forEach(x => x.classList.toggle('active', x.dataset.shape === S.shapeKind));
        return;
      }
      setTool(t);
    });
    b.addEventListener('dragstart', e => { if (!b.dataset.tool || b.dataset.tool === 'select' || b.dataset.tool === 'hand') { e.preventDefault(); return; } e.dataTransfer.setData('application/x-lumen-type', b.dataset.tool); e.dataTransfer.effectAllowed = 'copy'; });
  });
  $('#shapeFlyout').addEventListener('click', e => { const b = e.target.closest('[data-shape]'); if (!b) return; S.shapeKind = b.dataset.shape; $('#shapeFlyout').hidden = true; setTool('shape'); const sel = selEls(); if (sel.length === 1 && sel[0].type === 'shape') { sel[0].style.shape = S.shapeKind; commit(); updateNode(sel[0]); renderInspector(); } toast(`${b.dataset.tip}: drag on the canvas`); });
  // insert panel
  const ig = $('#insertGrid');
  ig.addEventListener('click', e => { const b = e.target.closest('[data-insert]'); if (!b) return; const t = b.dataset.insert; if (t === 'image') { S.pendingPoint = null; pickImage('place'); } else addElement(t); closeDrawers(); });
  // element presets: set starting properties only; everything stays editable afterwards
  const lv = ig.closest('[data-lview]');
  lv.addEventListener('click', e => { const b = e.target.closest('[data-ipreset]'); if (!b) return; addPreset(b.dataset.ipreset); closeDrawers(); });
  lv.addEventListener('dragstart', e => { const b = e.target.closest('[data-ipreset]'); if (!b) return; e.dataTransfer.setData('application/x-lumen-preset', b.dataset.ipreset); e.dataTransfer.effectAllowed = 'copy'; });
  ig.addEventListener('dragstart', e => { const b = e.target.closest('[data-insert]'); if (!b) return; e.dataTransfer.setData('application/x-lumen-type', b.dataset.insert); e.dataTransfer.effectAllowed = 'copy'; });
  // left tabs
  $$('[data-ltab]').forEach(b => b.addEventListener('click', () => openLeftTab(b.dataset.ltab)));
  $('#scrim').addEventListener('click', closeDrawers);
  $('#projectName').addEventListener('click', startRenameProject);
  // preview widths
  $$('[data-pw]').forEach(b => b.addEventListener('click', () => setPreviewWidth(b.dataset.pw)));
  // file inputs
  $('#fileImage').addEventListener('change', async e => {
    const files = [...e.target.files]; if (!files.length) return;
    const added = await addAssetFiles(files);
    if (!added.length) return;
    if (S.pickMode === 'replace') { const el = selEls()[0]; if (el && el.type === 'image') replaceImage(el, added[0]); }
    else if (S.pickMode === 'place') {
      const p = S.pendingPoint; S.pendingPoint = null;
      added.forEach((a, i) => { if (p && p.box && i === 0) { const k = Math.min(p.box.w / a.w, p.box.h / a.h); placeImageAsset(a, null, null, { x: round(p.box.x), y: round(p.box.y), w: round(a.w * k), h: round(a.h * k) }); } else placeImageAsset(a, p && p.x != null ? p.x + i * 24 : undefined, p && p.y != null ? p.y + i * 24 : undefined); });
    } else openLeftTab('assets');
  });
  $('#fileJson').addEventListener('change', e => { const f = e.target.files[0]; if (f) importJSONFile(f); });
  // paste images from the system clipboard
  window.addEventListener('paste', async e => {
    if (S.mode !== 'design' || S.editingId) return;
    const t = e.target; if (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
    const files = [...(e.clipboardData ? e.clipboardData.files : [])].filter(f => ACCEPT.test(f.type));
    if (files.length) { e.preventDefault(); const added = await addAssetFiles(files); added.forEach(a => placeImageAsset(a)); }
  });
  $('#modalWrap').addEventListener('pointerdown', e => { if (e.target.id === 'modalWrap') closeModal(); });
  window.addEventListener('resize', debounce(() => { renderOverlay(); if (window.innerWidth > 820) $('#app').classList.remove('show-left'); if (window.innerWidth > 1180) $('#app').classList.remove('show-right'); if (!$('#scrim').hidden && !$('#app').className.match(/show-/)) $('#scrim').hidden = true; }, 120));
  document.addEventListener('fullscreenchange', () => setTimeout(() => { renderOverlay(); }, 50));
  window.addEventListener('beforeunload', () => { if (saveTimer) saveNow(); });
}

async function boot() {
  setTheme(prefs.get('theme', window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  initUI(); initPointer(); initLayers(); initAssets(); initInspector(); initMenus(); initKeyboard(); initTooltips(); initCode();
  await Store.open();
  const [proj, assets] = await Promise.all([Store.get('project'), Store.get('assets')]);
  if (Array.isArray(assets)) S.assets = assets.filter(a => a && a.id && a.data);
  if (proj && Array.isArray(proj.elements)) { S.project = sanitizeProject(proj); }
  else { const ex = buildExample(); S.project = ex.project; ex.assets.forEach(a => { if (!assetById(a.id)) S.assets.push(a); }); S.assetsDirty = true; }
  resetHistory(); renderAll();
  requestAnimationFrame(() => { fitView(); setSaveStatus('ok', Store.ok ? 'Saved' : 'Saved (local)'); if (!proj) saveNow(); });
  document.fonts && document.fonts.ready.then(() => { S.nodes.forEach(n => { n.firstChild.dataset.key = ''; }); renderCanvas(); });
}
window.LumenStudio = { state: S, actions: ACTIONS, generate, parseDesign,
  /* scripting / testing hooks */
  api: { toArt, vpRect, byId, selEls, unionBox, setSelection, selectAll, addElement, addPreset, newBlankProject, renderAll, renderCanvas, applyBind, zoomAt, fitView, generate, parseDesign, commit, undo, redo, duplicateSel, copySel, paste, deleteSel, startEditing, stopEditing, childrenOf, shapeSVG, renderInspector } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
