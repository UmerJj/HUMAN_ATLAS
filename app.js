import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ATLAS_NAME, ATLAS_TAGLINE, SYSTEMS, DEFAULT_VISIBLE, PRESETS, FEATURED, NOTES } from './config.js';

{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const fmt = n => n.toLocaleString('en-US');
const SYS = new Map(SYSTEMS.map((s, i) => [s.id, { ...s, index: i }]));
const BODY_Y = 0.85;

document.title = ATLAS_NAME;
$('#atlasName').textContent = ATLAS_NAME;
$('#tagline').textContent = ATLAS_TAGLINE;

// ── State ─────────────────────────────────────────────
const state = {
  visible: new Set(DEFAULT_VISIBLE), selected: new Set(), concept: null,
  isolate: false, explode: 0, view: 'three-quarter', rotate: false,
  systemsOpen: false, ready: false,
};
let atlas, parts = [], partIdx = new Map(), conceptById = new Map(), conceptsOfPart = new Map();

// ── Renderer & scene ─────────────────────────────────
const host = $('#stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch { fail('Your browser could not start 3D graphics. Try a browser with WebGL turned on.'); throw new Error('WebGL unavailable'); }
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.005, 120);
camera.position.set(1.6, 1.1, 3.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, BODY_Y, 0);
controls.enableDamping = true; controls.dampingFactor = 0.09;
controls.minDistance = 0.06; controls.maxDistance = 40; controls.maxPolarAngle = Math.PI * 0.97;
controls.autoRotateSpeed = 0.8;
let dirty = true;
controls.addEventListener('change', () => { dirty = true; });
controls.addEventListener('start', () => { tween = null; if (state.rotate) setRotate(false); });

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x1a1d20, 0.7));
const key = new THREE.DirectionalLight(0xfff3e6, 2.4); key.position.set(-2.2, 4, 3); scene.add(key);
const rim = new THREE.DirectionalLight(0x9fe8ff, 2.2); rim.position.set(2.5, 2.2, -3); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffffff, 0.5); fill.position.set(2, 0.5, 3); scene.add(fill);

// Plinth: a soft lit disc with a fine ring, like a museum spotlight.
const plinth = new THREE.Group();
{
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,.16)'); grd.addColorStop(.55, 'rgba(255,255,255,.06)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = -0.01; plinth.add(glow);
  for (const [r, o] of [[0.62, 0.55], [0.66, 0.18]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.003, 160), new THREE.MeshBasicMaterial({ color: 0x72f0d0, transparent: true, opacity: o * 0.5, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -0.008; plinth.add(ring);
  }
}
scene.add(plinth);

// X-ray glow: selected structures shine through anything in front of them.
const xray = new THREE.Group(); xray.renderOrder = 999; scene.add(xray);
const xrayMat = new THREE.MeshBasicMaterial({ color: 0x72f0d0, transparent: true, opacity: 0.32, depthTest: false, depthWrite: false });
function rebuildXray() {
  xray.clear();
  [...state.selected].slice(0, 600).forEach(id => { const i = partIdx.get(id), m = pickers[i]; if (!m) return; const g = new THREE.Mesh(m.geometry, xrayMat); g.userData.i = i; g.renderOrder = 999; xray.add(g); });
}

// Per-part state lives in textures read by the vertex shader:
// partTex  = xyz offset + visibility; flagTex = selected / hovered.
let partTex, flagTex, partData, flagData, texWidth = 1;
const uDim = { value: 0 };
const materials = new Map();
function makeMaterial(sys) {
  const skin = sys.id === 'integumentary';
  const m = new THREE.MeshStandardMaterial({ color: sys.color, roughness: 0.5, metalness: 0.04, side: THREE.DoubleSide, transparent: skin, opacity: skin ? 0.13 : 1, depthWrite: !skin });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { partState: { value: partTex }, flagState: { value: flagTex }, stateWidth: { value: texWidth }, focusDim: uDim });
    sh.vertexShader = 'attribute float partIndex;\nuniform sampler2D partState;\nuniform sampler2D flagState;\nuniform float stateWidth;\nvarying float vVis;\nvarying float vSel;\nvarying float vHov;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 sUv = vec2((partIndex + .5) / stateWidth, .5);\nvec4 st = texture2D(partState, sUv);\nvec4 fl = texture2D(flagState, sUv);\ntransformed += st.xyz; vVis = st.w; vSel = fl.r; vHov = fl.g;');
    sh.fragmentShader = 'uniform float focusDim;\nvarying float vVis;\nvarying float vSel;\nvarying float vHov;\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vVis < .5) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dimK = focusDim * (1. - vSel);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3,.5,.2))) * .55, dimK * .8);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.45,.94,.82), vSel * .62 + vHov * .3);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.05,.2,.16) * vSel + vec3(.04,.1,.09) * vHov;');
  };
  m.customProgramCacheKey = () => 'atlas-part';
  return m;
}

// ── Loading ──────────────────────────────────────────
const pickers = [], centers = [], boxes = [], geoms = [];
let received = [], totalGz = 1;
function progress() {
  const got = received.reduce((a, b) => a + b, 0), pct = Math.min(100, Math.round(got / totalGz * 100));
  $('#lBar').style.width = pct + '%';
  $('#lText').textContent = `${pct}% · ${(got / 1048576).toFixed(1)} of ${(totalGz / 1048576).toFixed(1)} MB · ${fmt(parts.length)} pieces`;
}
async function fetchChunk(ci) {
  const c = atlas.chunks[ci];
  const res = await fetch(c.url);
  if (!res.ok) throw new Error('A piece of the anatomy could not be downloaded.');
  const reader = res.body.getReader(), bufs = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; bufs.push(value); n += value.length; received[ci] = Math.min(n, c.gzipBytes); progress(); }
  let bytes = new Uint8Array(n), o = 0; for (const b of bufs) { bytes.set(b, o); o += b.length; }
  if (c.url.endsWith('.txt')) { // base64 text variant, for hosts that only serve text files
    const bin = atob(new TextDecoder().decode(bytes)); bytes = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if (bytes.byteLength !== c.bytes) throw new Error('A piece of the anatomy arrived incomplete. Please reload.');
  received[ci] = c.gzipBytes; progress();
  return bytes.buffer;
}
function buildChunk(ci, buffer) {
  const groups = new Map();
  parts.forEach((p, i) => {
    if (p.chunk !== ci) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buffer, p.positions, p.vertexCount * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(buffer, p.normals, p.vertexCount * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(buffer, p.indices, p.indexCount), 1));
    g.boundingBox = boxes[i].clone(); g.computeBoundingSphere();
    const pick = new THREE.Mesh(g); pick.matrixAutoUpdate = false; pickers[i] = pick;
    const pg = g.clone(); pg.setAttribute('partIndex', new THREE.BufferAttribute(new Float32Array(p.vertexCount).fill(i), 1));
    (groups.get(p.system) ?? groups.set(p.system, []).get(p.system)).push(pg);
  });
  groups.forEach((list, sys) => {
    const merged = mergeGeometries(list, false); list.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(merged, materials.get(sys)); mesh.frustumCulled = false;
    if (sys === 'integumentary') mesh.renderOrder = 2;
    scene.add(mesh); geoms.push(merged);
  });
  needsLayout = true; dirty = true;
}

async function load() {
  try {
    const res = await fetch('models/atlas.json');
    if (!res.ok) throw new Error('The anatomy catalogue could not be loaded.');
    atlas = await res.json();
  } catch (e) { return fail(e.message || 'The anatomy catalogue could not be loaded.'); }
  parts = atlas.parts;
  parts.forEach((p, i) => {
    partIdx.set(p.id, i);
    boxes[i] = new THREE.Box3(new THREE.Vector3(...p.bounds[0]), new THREE.Vector3(...p.bounds[1]));
    centers[i] = boxes[i].getCenter(new THREE.Vector3());
  });
  atlas.concepts.forEach(c => {
    conceptById.set(c.id, c);
    for (const e of c.elements) (conceptsOfPart.get(e) ?? conceptsOfPart.set(e, []).get(e)).push(c);
  });
  texWidth = THREE.MathUtils.ceilPowerOfTwo(parts.length);
  partData = new Float32Array(texWidth * 4); flagData = new Uint8Array(texWidth * 4);
  partTex = new THREE.DataTexture(partData, texWidth, 1, THREE.RGBAFormat, THREE.FloatType); partTex.needsUpdate = true;
  flagTex = new THREE.DataTexture(flagData, texWidth, 1); flagTex.needsUpdate = true;
  SYSTEMS.forEach(s => materials.set(s.id, makeMaterial(s)));
  $('#meta').textContent = `${fmt(parts.length)} pieces · ${fmt(atlas.concepts.length)} named structures`;
  $('#aParts').textContent = fmt(parts.length); $('#aConcepts').textContent = fmt(atlas.concepts.length);
  totalGz = atlas.chunks.reduce((a, c) => a + c.gzipBytes, 0); received = atlas.chunks.map(() => 0);
  renderSystems(); renderResults(); progress();
  try {
    let next = 0;
    await Promise.all([0, 1, 2, 3].map(async () => { while (next < atlas.chunks.length) { const ci = next++; buildChunk(ci, await fetchChunk(ci)); } }));
  } catch (e) { return fail(e.message || 'The anatomy could not be loaded.'); }
  state.ready = true;
  $('#loading').hidden = true;
  fromHash();
}
function fail(msg) {
  const l = $('#loading'); l.hidden = false; l.classList.add('err');
  l.innerHTML = `<strong>Something went wrong</strong><span>${esc(msg)}</span><div style="margin-top:14px"><button class="pill" onclick="location.reload()">Reload</button></div>`;
}

// ── Layout: assembled → fanned by system → flat inventory ──
const offsets = [], grid = [];
let refit = false, gridW = 1, gridH = 1, needsLayout = true, amount = 0, layoutKey = '';
function isShown(i) { const p = parts[i]; return state.isolate ? state.selected.has(p.id) : state.visible.has(p.system) || state.selected.has(p.id); }
function buildGrid() {
  const shown = parts.map((p, i) => i).filter(isShown);
  const key = shown.join(',') + '|' + camera.aspect.toFixed(2);
  if (key === layoutKey) return; layoutKey = key; refit = true;
  const cards = shown.map(i => { const b = parts[i].bounds; return { i, s: SYS.get(parts[i].system)?.index ?? 99, w: Math.max(0.03, b[1][0] - b[0][0]) + 0.035, h: Math.max(0.03, b[1][1] - b[0][1]) + 0.035 }; });
  const area = cards.reduce((a, c) => a + c.w * c.h, 0), aspect = Math.min(1.8, Math.max(0.55, freeAspect()));
  const target = Math.max(0.35, ...cards.map(c => c.w), Math.sqrt(area * aspect) * 1.15);
  cards.sort((a, b) => a.s - b.s || b.h - a.h);
  let x = 0, y = 0, row = 0, used = 0, sys = -1;
  for (const c of cards) {
    if (x > 0 && (x + c.w > target || (c.s !== sys && x > target * 0.55))) { x = 0; y += row; row = 0; }
    sys = c.s; grid[c.i] = [x + c.w / 2, -y - c.h / 2]; x += c.w; used = Math.max(used, x); row = Math.max(row, c.h);
  }
  gridW = used; gridH = y + row;
  for (const c of cards) { grid[c.i][0] -= used / 2; grid[c.i][1] += gridH / 2; }
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function applyLayout() {
  if (amount > 0.4) buildGrid();
  const a1 = ease(Math.min(1, amount / 0.45)), a2 = ease(Math.max(0, (amount - 0.45) / 0.55));
  const sel = state.selected;
  parts.forEach((p, i) => {
    const c = centers[i], s = SYS.get(p.system), ang = (s.index / SYSTEMS.length) * Math.PI * 2;
    let dx = (Math.sin(ang) * 0.5 + c.x * 0.5) * a1, dy = (c.y - BODY_Y) * 0.22 * a1, dz = (Math.cos(ang) * 0.5 + c.z * 0.5) * a1;
    if (a2 > 0 && grid[i]) { dx += (grid[i][0] - c.x - dx) * a2; dy += (grid[i][1] + BODY_Y - c.y - dy) * a2; dz += (-c.z - dz) * a2; }
    const vis = isShown(i) ? 1 : 0;
    partData[i * 4] = dx; partData[i * 4 + 1] = dy; partData[i * 4 + 2] = dz; partData[i * 4 + 3] = vis;
    flagData[i * 4] = sel.has(p.id) ? 255 : 0;
    const m = pickers[i]; if (m) { m.position.set(dx, dy, dz); m.updateMatrix(); m.matrixWorld.copy(m.matrix); }
    offsets[i] = [dx, dy, dz];
  });
  uDim.value = sel.size && !state.isolate && amount < 0.45 ? 1 : 0;
  if (state.isolate) for (let i = 0; i < parts.length; i++) flagData[i * 4] = 0;
  xray.visible = !state.isolate && amount < 0.45;
  xray.children.forEach(g => g.position.set(...offsets[g.userData.i]));
  partTex.needsUpdate = flagTex.needsUpdate = true;
  plinth.visible = amount < 0.3 && !state.isolate;
  dirty = true;
}

// ── Camera framing (centres the subject in the space panels leave free) ──
function freeRect() {
  const W = host.clientWidth, H = host.clientHeight, mobile = W <= 820;
  let l = 0, r = W, t = mobile ? 70 : 90, b = H - (mobile ? 76 : 96);
  if (!mobile) {
    if (!$('#systems').hidden) l = 300;
    if (!$('#details').hidden) r = W - 376;
  } else {
    for (const id of ['#details', '#systems']) { const el = $(id); if (!el.hidden && el.offsetParent !== null) b = Math.min(b, el.getBoundingClientRect().top - 8); }
  }
  return { W, H, l, r, t, b: Math.max(t + 120, b) };
}
function freeAspect() { const f = freeRect(); return (f.r - f.l) / (f.b - f.t); }
function applyViewOffset() {
  const f = freeRect();
  camera.setViewOffset(f.W, f.H, f.W / 2 - (f.l + f.r) / 2, f.H / 2 - (f.t + f.b) / 2, f.W, f.H);
  dirty = true;
}
const DIRS = { 'three-quarter': [0.48, 0.1, 1], front: [0, 0.03, 1], side: [1, 0.03, 0], back: [0, 0.03, -1] };
function distanceFor(w, h) {
  const f = freeRect(), half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(h * f.H / (f.b - f.t), (w * f.W / (f.r - f.l)) / camera.aspect) / (2 * half);
}
let tween = null;
function goTo(target, pos, animate) {
  if (!animate) { tween = null; controls.target.copy(target); camera.position.copy(pos); controls.update(); dirty = true; return; }
  tween = { t: 0, ft: controls.target.clone(), fp: camera.position.clone(), tt: target, tp: pos };
}
function fit(animate = false) {
  applyViewOffset();
  if (state.isolate && state.selected.size) {
    const box = new THREE.Box3();
    state.selected.forEach(id => { const i = partIdx.get(id); box.union(boxes[i].clone().translate(new THREE.Vector3(...(offsets[i] || [0, 0, 0])))); });
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const d = Math.max(0.08, distanceFor(Math.max(s.x, s.z), Math.max(s.y, s.z * 0.6)) * 1.35);
    const dir = camera.position.clone().sub(controls.target).normalize();
    controls.maxDistance = Math.max(40, d * 3);
    return goTo(c, c.clone().addScaledVector(dir, d), animate);
  }
  const ext = Math.max(0, (amount - 0.3) / 0.7);
  const dBody = distanceFor(0.95, 1.95), dGrid = distanceFor(gridW * 1.06, gridH * 1.06);
  const d = THREE.MathUtils.lerp(dBody, Math.max(0.3, dGrid), ease(ext));
  const v = amount > 0.8 ? 'front' : state.view, dir = new THREE.Vector3(...DIRS[v]).normalize();
  const t = new THREE.Vector3(0, ext > 0.05 ? BODY_Y : 0.86, 0);
  goTo(t, t.clone().addScaledVector(dir, d), animate);
}
function onResize() {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, w < 820 ? 1.6 : 2));
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  layoutKey = ''; needsLayout = true; fit(false);
}
const ro = new ResizeObserver(onResize); ro.observe(host);

// ── Picking & hover ───────────────────────────────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), wbox = new THREE.Box3(), hit = new THREE.Vector3();
function pick(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const solid = parts.some((p, i) => p.system !== 'integumentary' && partData[i * 4 + 3] > 0.5);
  let best = Infinity, found = -1;
  for (let i = 0; i < parts.length; i++) {
    const m = pickers[i];
    if (!m || partData[i * 4 + 3] < 0.5 || (solid && parts[i].system === 'integumentary')) continue;
    wbox.copy(boxes[i]).translate(m.position);
    if (!ray.ray.intersectBox(wbox, hit) || hit.distanceTo(ray.ray.origin) > best) continue;
    const h = ray.intersectObject(m, false)[0];
    if (h && h.distance < best) { best = h.distance; found = i; }
  }
  return found;
}
let down = null, hovered = -1, hoverTimer = 0;
const tip = $('#tip');
function setHover(i, x, y) {
  if (i !== hovered) {
    if (hovered >= 0) flagData[hovered * 4 + 1] = 0;
    if (i >= 0) flagData[i * 4 + 1] = 255;
    hovered = i; flagTex.needsUpdate = true; dirty = true;
  }
  if (i < 0) { tip.hidden = true; renderer.domElement.style.cursor = ''; return; }
  const p = parts[i]; renderer.domElement.style.cursor = 'pointer';
  tip.innerHTML = `<i style="background:${SYS.get(p.system).color}"></i>${esc(cap(p.name))}`;
  tip.style.left = Math.min(x, host.clientWidth - tip.offsetWidth - 30) + 'px'; tip.style.top = y + 'px'; tip.hidden = false;
}
const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, id: e.pointerId, multi: !!down }; setHover(-1); });
cv.addEventListener('pointermove', e => {
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > (e.pointerType === 'touch' ? 12 : 5)) down.moved = true;
  if (e.buttons || e.pointerType !== 'mouse' || !state.ready) return;
  const now = performance.now(); if (now - hoverTimer < 70) return; hoverTimer = now;
  setHover(pick(e.clientX, e.clientY), e.clientX, e.clientY);
});
cv.addEventListener('pointerleave', () => setHover(-1));
cv.addEventListener('pointercancel', () => { down = null; });
cv.addEventListener('pointerup', e => {
  const d = down; down = null;
  if (!d || d.moved || d.multi || !state.ready) return;
  const i = pick(e.clientX, e.clientY);
  if (i >= 0) choosePart(parts[i].id, true);
});

// ── Selection ─────────────────────────────────────────
function select(concept, ids, fly) {
  state.concept = concept; state.selected = new Set(ids); state.isolate = false;
  needsLayout = true; rebuildXray(); renderDetails(); closeSearch();
  if (state.systemsOpen && innerWidth <= 820) toggleSystems(false);
  try { history.replaceState(null, '', '#' + concept.id); } catch {}
  applyViewOffset();
  if (fly && amount < 0.3) flyToSelection();
}
function flyToSelection() {
  const box = new THREE.Box3();
  state.selected.forEach(id => box.union(boxes[partIdx.get(id)]));
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()), dir = camera.position.clone().sub(controls.target).normalize();
  const dist = THREE.MathUtils.clamp(distanceFor(box.getSize(new THREE.Vector3()).length(), box.getSize(new THREE.Vector3()).y) * 2.2, 0.5, camera.position.distanceTo(controls.target));
  goTo(c, c.clone().addScaledVector(dir, dist), true);
}
function chooseConcept(c, fly = true) { select(c, c.elements.filter(id => partIdx.has(id)), fly); }
function choosePart(id, fromScene = false) {
  const p = parts[partIdx.get(id)];
  const exact = (conceptsOfPart.get(id) || []).find(c => c.elements.length === 1);
  select({ id: exact?.id || p.conceptId, name: p.name, elements: [id] }, [id], !fromScene);
}
function clearSelection() {
  state.selected = new Set(); state.concept = null; state.isolate = false; needsLayout = true; xray.clear();
  $('#details').hidden = true; setIsolateBtn();
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  applyViewOffset(); fit(true);
}
function fromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return;
  const c = conceptById.get(id); if (c) return chooseConcept(c);
  if (partIdx.has(id)) choosePart(id);
}
window.addEventListener('hashchange', () => { if (state.ready && location.hash.slice(1) !== state.concept?.id) fromHash(); });

function renderDetails() {
  const c = state.concept; if (!c) return;
  const ids = [...state.selected], first = parts[partIdx.get(ids[0])];
  const counts = {}; ids.forEach(id => { const s = parts[partIdx.get(id)].system; counts[s] = (counts[s] || 0) + 1; });
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const mainSys = SYS.get((ranked.find(([k]) => k !== 'arterial' && k !== 'venous' && k !== 'integumentary') || ranked[0])[0]);
  $('#dDot').style.background = mainSys.color; $('#dSys').textContent = mainSys.name;
  $('#dTitle').textContent = cap(c.name);
  const note = NOTES[c.name.toLowerCase()];
  const tris = ids.reduce((a, id) => a + parts[partIdx.get(id)].indexCount / 3, 0);
  let html = note ? `<p>${esc(note)}</p>` : `<p>${esc(mainSys.about)}</p><span class="tag">System overview</span>`;
  html += `<div class="stats"><div>Pieces<b>${fmt(ids.length)}</b></div><div>Triangles<b>${fmt(Math.round(tris))}</b></div><div>Reference<b title="${esc(c.id)}">${esc(c.id)}</b></div></div>`;
  if (ids.length > 1) {
    html += `<h3>Made of</h3><div class="links">` + ids.slice(0, 40).map(id => { const p = parts[partIdx.get(id)]; return `<button data-part="${esc(id)}"><i class="dot" style="background:${SYS.get(p.system).color}"></i><span>${esc(cap(p.name))}</span></button>`; }).join('') + `</div>`;
    if (ids.length > 40) html += `<p class="more">and ${fmt(ids.length - 40)} more pieces</p>`;
  } else {
    const parents = (conceptsOfPart.get(ids[0]) || []).filter(x => x.elements.length > 1).sort((a, b) => a.elements.length - b.elements.length).slice(0, 6);
    if (parents.length) html += `<h3>Part of</h3><div class="links">` + parents.map(x => `<button data-concept="${esc(x.id)}"><span>${esc(cap(x.name))}</span><small>${fmt(x.elements.length)} pieces</small></button>`).join('') + `</div>`;
  }
  html += `<a class="src" href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noreferrer">Source: BodyParts3D ↗</a>`;
  $('#dBody').innerHTML = html; $('#dBody').scrollTop = 0;
  $('#details').hidden = false; setIsolateBtn();
}
$('#dBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.part) choosePart(b.dataset.part);
  else if (b.dataset.concept) chooseConcept(conceptById.get(b.dataset.concept));
});
function setIsolateBtn() {
  const b = $('#isolate'); b.setAttribute('aria-pressed', state.isolate);
  b.querySelector('span').textContent = state.isolate ? 'Show surroundings' : 'Isolate';
}
$('#isolate').addEventListener('click', () => {
  state.isolate = !state.isolate; setIsolateBtn();
  if (state.isolate) { setExplode(0); amount = 0; }
  needsLayout = true; layoutKey = ''; applyLayout(); fit(true);
});
$('#clearSel').addEventListener('click', clearSelection);
$('#closeDetails').addEventListener('click', clearSelection);

// ── Systems panel ────────────────────────────────────
function renderSystems() {
  const counts = {}; parts.forEach(p => counts[p.system] = (counts[p.system] || 0) + 1);
  $('#presets').innerHTML = PRESETS.map((p, i) => `<button class="chip" data-preset="${i}">${esc(p.name)}</button>`).join('');
  $('#syslist').innerHTML = SYSTEMS.filter(s => counts[s.id]).map(s => `<div class="row" data-sys="${s.id}"><button class="solo" title="Show only ${esc(s.name.toLowerCase())}"><span class="dot" style="background:${s.color}"></span>${esc(s.name)}<span class="n">${fmt(counts[s.id])}</span></button><input type="checkbox" class="sw" aria-label="Show ${esc(s.name.toLowerCase())}"></div>`).join('');
  syncSystems();
}
function syncSystems() {
  document.querySelectorAll('#syslist .row').forEach(r => { const on = state.visible.has(r.dataset.sys); r.classList.toggle('on', on); r.querySelector('input').checked = on; });
  document.querySelectorAll('#presets .chip').forEach(b => { const p = PRESETS[b.dataset.preset].systems; b.setAttribute('aria-pressed', p.length === state.visible.size && p.every(s => state.visible.has(s))); });
  const n = parts.filter((p, i) => isShown(i)).length;
  $('#visibleCount').textContent = `${fmt(n)} pieces visible`;
}
function setVisible(set) { state.visible = set; state.isolate = false; setIsolateBtn(); needsLayout = true; syncSystems(); if (amount > 0.3) { layoutKey = ''; } }
$('#presets').addEventListener('click', e => { const b = e.target.closest('[data-preset]'); if (b) setVisible(new Set(PRESETS[b.dataset.preset].systems)); });
$('#syslist').addEventListener('click', e => {
  const row = e.target.closest('.row'); if (!row) return;
  const id = row.dataset.sys;
  if (e.target.closest('.solo')) setVisible(new Set([id]));
});
$('#syslist').addEventListener('change', e => {
  const id = e.target.closest('.row').dataset.sys, v = new Set(state.visible);
  e.target.checked ? v.add(id) : v.delete(id); setVisible(v);
});
$('#hideAll').addEventListener('click', () => setVisible(new Set()));
function toggleSystems(open) {
  state.systemsOpen = open; $('#systems').classList.toggle('open', open);
  if (open && innerWidth <= 820) $('#details').hidden = true;
  applyViewOffset();
}
$('#openSystems').addEventListener('click', () => toggleSystems(!state.systemsOpen));
$('#closeSystems').addEventListener('click', () => toggleSystems(false));

// ── Search ───────────────────────────────────────────
let results = [], active = 0;
function conceptSystem(c) { const p = parts[partIdx.get(c.elements.find(id => partIdx.has(id)))]; return p ? SYS.get(p.system) : null; }
function renderResults() {
  const q = $('#q').value.trim().toLowerCase();
  if (!atlas) return;
  if (!q) {
    const byName = new Map(atlas.concepts.map(c => [c.name.toLowerCase(), c]));
    results = FEATURED.map(n => byName.get(n)).filter(Boolean);
    $('#snote').textContent = 'Popular starting points · type to search all ' + fmt(atlas.concepts.length) + ' structures';
  } else {
    const words = q.split(/\s+/);
    results = atlas.concepts.filter(c => { const n = c.name.toLowerCase(); return words.every(w => n.includes(w)) || c.id.toLowerCase() === q; })
      .sort((a, b) => (b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)) || a.name.length - b.name.length).slice(0, 60);
    $('#snote').textContent = results.length ? (results.length === 60 ? 'Showing the first 60 matches — add a word to narrow it down' : `${results.length} match${results.length > 1 ? 'es' : ''}`) : 'No structures match — try a simpler word, like “artery” or “bone”';
  }
  active = 0;
  $('#results').innerHTML = results.map((c, i) => { const s = conceptSystem(c); return `<li role="option" class="${i === 0 ? 'act' : ''}"><button data-i="${i}"><i class="dot" style="background:${s ? s.color : '#888'}"></i><span>${esc(cap(c.name))}</span><small>${c.elements.length === 1 ? '1 piece' : fmt(c.elements.length) + ' pieces'}</small></button></li>`; }).join('');
}
function openSearch() { $('#search').hidden = false; $('#scrim').hidden = false; $('#scrim').style.background = 'rgba(0,0,0,.25)'; $('#q').focus(); $('#q').select(); }
function closeSearch() { $('#search').hidden = true; if ($('#about').hidden) $('#scrim').hidden = true; }
$('#openSearch').addEventListener('click', openSearch);
$('#closeSearch').addEventListener('click', closeSearch);
$('#q').addEventListener('input', renderResults);
$('#q').addEventListener('keydown', e => {
  const items = [...document.querySelectorAll('#results li')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!items.length) return;
    items[active]?.classList.remove('act'); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[active].classList.add('act'); items[active].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && results[active] && state.ready) chooseConcept(results[active]);
});
$('#results').addEventListener('click', e => { const b = e.target.closest('button'); if (b && state.ready) chooseConcept(results[+b.dataset.i]); });

// ── About ────────────────────────────────────────────
$('#openAbout').addEventListener('click', () => { $('#about').hidden = false; $('#scrim').hidden = false; $('#scrim').style.background = ''; $('#closeAbout').focus(); });
const closeAbout = () => { $('#about').hidden = true; if ($('#search').hidden) $('#scrim').hidden = true; };
$('#closeAbout').addEventListener('click', closeAbout);
$('#scrim').addEventListener('click', () => { closeAbout(); closeSearch(); });

// ── Dock ─────────────────────────────────────────────
function syncViews() {
  document.querySelectorAll('.views button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === state.view && state.explode <= 0.8); b.disabled = state.explode > 0.8 && b.dataset.v !== 'front'; });
}
document.querySelector('.views').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  state.view = b.dataset.v; if (state.isolate) { state.isolate = false; setIsolateBtn(); needsLayout = true; }
  syncViews(); setRotate(false); fit(true);
});
function setExplode(v) {
  state.explode = v; const r = $('#explode'); r.value = Math.round(v * 100);
  r.style.setProperty('--p', r.value + '%'); $('#exOut').textContent = r.value + '%';
  syncViews(); $('#hint').textContent = v > 0.8 ? 'Drag to pan · Scroll or pinch to zoom · Click any piece to name it' : 'Drag to rotate · Scroll or pinch to zoom · Click a structure to inspect it';
}
$('#explode').addEventListener('input', e => {
  setExplode(e.target.value / 100);
  if (state.isolate) { state.isolate = false; setIsolateBtn(); needsLayout = true; }
  setRotate(false);
});
function setRotate(on) { state.rotate = on; $('#rotate').setAttribute('aria-pressed', on); controls.autoRotate = on; if (on) dirty = true; }
$('#rotate').addEventListener('click', () => setRotate(!state.rotate));
$('#reset').addEventListener('click', () => {
  state.view = 'three-quarter'; setExplode(0); setRotate(false);
  state.visible = new Set(DEFAULT_VISIBLE); syncSystems(); clearSelection(); syncViews();
});

document.addEventListener('keydown', e => {
  const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range' && e.target.type !== 'checkbox';
  if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); }
  else if (e.key === 'Escape') {
    if (!$('#about').hidden) closeAbout(); else if (!$('#search').hidden) closeSearch();
    else if (state.isolate) $('#isolate').click(); else if (state.concept) clearSelection();
  }
});

// ── Loop ─────────────────────────────────────────────
const clock = new THREE.Clock();
let lastAmount = -1;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!atlas || !partTex) return;
  const moving = Math.abs(amount - state.explode) > 0.0005;
  if (moving) amount = THREE.MathUtils.damp(amount, state.explode, 7, dt); else amount = state.explode;
  if (moving || needsLayout || amount !== lastAmount) {
    applyLayout(); needsLayout = false;
    if (!state.isolate && (moving || lastAmount < 0 || (refit && amount > 0.3))) { tween = null; fit(false); }
    refit = false; lastAmount = amount;
  }
  const flat = amount > 0.8;
  controls.enableRotate = !flat;
  controls.mouseButtons.LEFT = flat ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
  controls.touches.ONE = flat ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.7); const k = ease(tween.t);
    controls.target.lerpVectors(tween.ft, tween.tt, k); camera.position.lerpVectors(tween.fp, tween.tp, k);
    if (tween.t >= 1) tween = null; dirty = true;
  }
  controls.update();
  if (controls.autoRotate) dirty = true;
  if (dirty) { renderer.render(scene, camera); dirty = false; }
}
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('Your device paused the 3D view. Reload to continue.'); });

setExplode(0); syncViews();
onResize();
frame();
load();
}
