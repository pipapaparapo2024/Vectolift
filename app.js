import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { SVGLoader } from 'three/addons/SVGLoader.js';

const STAR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="black"/></svg>';

const PIXEL_GRID = 16;
const PIXEL_HEART_MARKS = [
  [1, [3, 4, 5, 9, 10, 11]],
  [2, [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]],
  [3, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]],
  [4, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]],
  [5, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]],
  [6, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]],
  [7, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]],
  [8, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  [9, [3, 4, 5, 6, 7, 8, 9, 10, 11]],
  [10, [4, 5, 6, 7, 8, 9, 10]],
  [11, [5, 6, 7, 8, 9]],
  [12, [6, 7, 8]],
  [13, [7]],
];

const pixelState = {
  tool: 'brush',
  grid: createEmptyPixelGrid(),
  drawing: false,
  syncTimer: null,
};

function createEmptyPixelGrid() {
  return Array.from({ length: PIXEL_GRID }, () => Array(PIXEL_GRID).fill(0));
}

function gridFromPattern(rows) {
  const grid = createEmptyPixelGrid();
  const offsetY = Math.floor((PIXEL_GRID - rows.length) / 2);
  rows.forEach((row, y) => {
    const offsetX = Math.floor((PIXEL_GRID - row.length) / 2);
    [...row].forEach((ch, x) => {
      if (ch === '#') grid[offsetY + y][offsetX + x] = 1;
    });
  });
  return grid;
}

function gridFromMarks(marks) {
  const grid = createEmptyPixelGrid();
  marks.forEach(([y, cols]) => {
    cols.forEach((x) => {
      if (y >= 0 && y < PIXEL_GRID && x >= 0 && x < PIXEL_GRID) grid[y][x] = 1;
    });
  });
  return grid;
}

function heartExampleGrid() {
  return gridFromMarks(PIXEL_HEART_MARKS);
}

function pixelsToSvg(grid) {
  const rects = [];
  for (let y = 0; y < PIXEL_GRID; y += 1) {
    for (let x = 0; x < PIXEL_GRID; x += 1) {
      if (grid[y][x]) rects.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    }
  }
  if (!rects.length) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PIXEL_GRID} ${PIXEL_GRID}"><g fill="#000">${rects.join('')}</g></svg>`;
}

function renderPixelCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const cell = size / PIXEL_GRID;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#e8e8ec';
  ctx.lineWidth = 1;
  for (let i = 0; i <= PIXEL_GRID; i += 1) {
    const p = Math.floor(i * cell) + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.fillStyle = '#111111';
  for (let y = 0; y < PIXEL_GRID; y += 1) {
    for (let x = 0; x < PIXEL_GRID; x += 1) {
      if (pixelState.grid[y][x]) {
        ctx.fillRect(x * cell + 1, y * cell + 1, cell - 1, cell - 1);
      }
    }
  }
}

function paintPixel(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = canvas.width / rect.width;
  const px = (clientX - rect.left) * scale;
  const py = (clientY - rect.top) * scale;
  const cell = canvas.width / PIXEL_GRID;
  const x = Math.floor(px / cell);
  const y = Math.floor(py / cell);
  if (x < 0 || y < 0 || x >= PIXEL_GRID || y >= PIXEL_GRID) return false;
  const value = pixelState.tool === 'eraser' ? 0 : 1;
  if (pixelState.grid[y][x] === value) return false;
  pixelState.grid[y][x] = value;
  return true;
}

function syncPixelsTo3d({ resetCamera = false, silent = false } = {}) {
  const svg = pixelsToSvg(pixelState.grid);
  const codeArea = document.getElementById('codeArea');
  if (!svg) {
    state.svg = '';
    if (codeArea) codeArea.value = '';
    clearGroup();
    if (!silent) showToast('Canvas cleared');
    return;
  }
  state.svg = svg;
  if (codeArea) codeArea.value = svg;
  rebuild();
  if (resetCamera) frameCameraProfile();
}

function schedulePixelSync(options = {}) {
  clearTimeout(pixelState.syncTimer);
  pixelState.syncTimer = setTimeout(() => syncPixelsTo3d(options), 60);
}

function initPixelEditor() {
  const canvas = document.getElementById('pixelCanvas');
  const brushBtn = document.getElementById('pixelBrush');
  const eraserBtn = document.getElementById('pixelEraser');
  const clearBtn = document.getElementById('pixelClear');
  const loadExampleBtn = document.getElementById('pixelLoadExample');
  if (!canvas) return;

  const setTool = (tool) => {
    pixelState.tool = tool;
    brushBtn?.classList.toggle('is-active', tool === 'brush');
    eraserBtn?.classList.toggle('is-active', tool === 'eraser');
  };

  brushBtn?.addEventListener('click', () => setTool('brush'));
  eraserBtn?.addEventListener('click', () => setTool('eraser'));
  clearBtn?.addEventListener('click', () => {
    pixelState.grid = createEmptyPixelGrid();
    renderPixelCanvas(canvas);
    syncPixelsTo3d({ silent: true });
    showToast('Pixel canvas cleared');
  });
  loadExampleBtn?.addEventListener('click', () => {
    pixelState.grid = heartExampleGrid();
    renderPixelCanvas(canvas);
    syncPixelsTo3d({ resetCamera: true });
    showToast('Heart example loaded');
  });

  const redraw = () => renderPixelCanvas(canvas);

  const onPointerDown = (e) => {
    e.preventDefault();
    pixelState.drawing = true;
    canvas.setPointerCapture(e.pointerId);
    if (paintPixel(canvas, e.clientX, e.clientY)) {
      redraw();
      schedulePixelSync();
    }
  };
  const onPointerMove = (e) => {
    if (!pixelState.drawing) return;
    if (paintPixel(canvas, e.clientX, e.clientY)) {
      redraw();
      schedulePixelSync();
    }
  };
  const onPointerUp = () => {
    pixelState.drawing = false;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerUp);

  pixelState.grid = heartExampleGrid();
  redraw();
  syncPixelsTo3d({ resetCamera: true, silent: true });
}

const state = {
  svg: STAR_SVG,
  depth: 1,
  smoothness: 0.6,
  color: '#4f46e5',
  bgColor: '#6961ff',
  zoom: 8,
  animate: 'float',
  animateSpeed: 1,
  material: 'default',
  cursorOrbit: false,
  orbitStrength: 0.15,
  lightAmbient: 0.6,
  lightDir: 1.2,
};

const MATERIALS = {
  default: { metalness: 0.15, roughness: 0.45 },
  plastic: { metalness: 0, roughness: 0.35 },
  metal: { metalness: 0.9, roughness: 0.25 },
  glass: { metalness: 0.1, roughness: 0.05 },
  rubber: { metalness: 0, roughness: 0.85 },
  chrome: { metalness: 1, roughness: 0.08 },
  gold: { metalness: 1, roughness: 0.2, color: '#d4af37' },
  clay: { metalness: 0, roughness: 0.95 },
  emissive: { metalness: 0, roughness: 0.4, emissive: true },
};

const canvasHost = document.getElementById('canvasHost');
const scene = new THREE.Scene();
scene.background = new THREE.Color(state.bgColor);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
camera.position.set(0, 0, state.zoom);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
canvasHost.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;

const ambient = new THREE.AmbientLight(0xffffff, state.lightAmbient);
scene.add(ambient);
const dirLight = new THREE.DirectionalLight(0xffffff, state.lightDir);
dirLight.position.set(4, 6, 8);
scene.add(dirLight);

const svgGroup = new THREE.Group();
scene.add(svgGroup);

let meshScale = 1;
let meshCenterY = 0;
let meshMaterial = makeMaterial();
const clock = new THREE.Clock();
const pointer = new THREE.Vector2();
let baseRotation = { x: 0, y: 0 };

function makeMaterial() {
  const preset = MATERIALS[state.material] || MATERIALS.default;
  const params = {
    color: new THREE.Color(preset.color || state.color),
    metalness: preset.metalness,
    roughness: preset.roughness,
  };
  if (preset.emissive) {
    params.emissive = new THREE.Color(state.color);
    params.emissiveIntensity = 0.35;
  }
  return new THREE.MeshStandardMaterial(params);
}

function clearGroup() {
  while (svgGroup.children.length) {
    const child = svgGroup.children[0];
    svgGroup.remove(child);
    child.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
  }
}

function buildSvg(svgText) {
  clearGroup();
  if (!svgText || !svgText.trim()) return;

  const loader = new SVGLoader();
  let data;
  try {
    data = loader.parse(svgText);
  } catch (e) {
    console.warn('SVG parse error', e);
    showToast('Could not parse SVG file.');
    return;
  }

  if (!data.paths.length) {
    showToast('SVG has no drawable paths.');
    return;
  }

  const bevel = state.smoothness * 0.35;
  const extrudeSettings = {
    depth: state.depth,
    bevelEnabled: state.smoothness > 0.02,
    bevelThickness: bevel,
    bevelSize: bevel * 0.6,
    bevelSegments: 3,
  };

  data.paths.forEach((path) => {
    const shapes = SVGLoader.createShapes(path);
    shapes.forEach((shape) => {
      const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      const mesh = new THREE.Mesh(geometry, meshMaterial);
      svgGroup.add(mesh);
    });
  });

  const box = new THREE.Box3().setFromObject(svgGroup);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  svgGroup.position.set(-center.x, -center.y, -center.z);
  meshCenterY = svgGroup.position.y;

  const maxDim = Math.max(size.x, size.y, 1);
  meshScale = 4 / maxDim;
  svgGroup.scale.set(meshScale, -meshScale, meshScale);
  svgGroup.rotation.x = 0;
  svgGroup.rotation.y = 0;
  svgGroup.rotation.z = 0;
  baseRotation = { x: 0, y: 0 };
  frameCameraProfile();
}

function frameCameraProfile() {
  if (!svgGroup.children.length) return;

  const box = new THREE.Box3().setFromObject(svgGroup);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.01);

  // Front profile: camera faces the flat SVG face (+Z), slight elevation for depth cues.
  const dist = Math.max(maxDim * 2.6, 5);
  camera.position.set(center.x, center.y + maxDim * 0.08, center.z + dist);
  controls.target.copy(center);
  camera.lookAt(center);
  controls.update();

  state.zoom = camera.position.distanceTo(center);
  const zoomEl = document.getElementById('zoomRange');
  const zoomVal = document.getElementById('zoomRangeVal');
  if (zoomEl) {
    zoomEl.min = String(Math.max(1, state.zoom * 0.35));
    zoomEl.max = String(Math.max(24, state.zoom * 2.5));
    zoomEl.value = String(state.zoom);
  }
  if (zoomVal) zoomVal.textContent = state.zoom.toFixed(1);
}

function resize() {
  const w = canvasHost.clientWidth;
  const h = canvasHost.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

function updateCameraZoom() {
  const offset = camera.position.clone().sub(controls.target);
  if (offset.lengthSq() < 1e-6) offset.set(0, 0, 1);
  offset.setLength(state.zoom);
  camera.position.copy(controls.target).add(offset);
  controls.update();
}

function applyMaterial() {
  meshMaterial.dispose();
  meshMaterial = makeMaterial();
  svgGroup.traverse((obj) => {
    if (obj.isMesh) obj.material = meshMaterial;
  });
}

function applyBackground() {
  scene.background = new THREE.Color(state.bgColor);
}

function applyLights() {
  ambient.intensity = state.lightAmbient;
  dirLight.intensity = state.lightDir;
}

function animateLoop() {
  requestAnimationFrame(animateLoop);
  const t = clock.getElapsedTime() * state.animateSpeed;

  if (state.animate === 'float') {
    svgGroup.position.y = meshCenterY + Math.sin(t * 1.5) * 0.15;
  } else if (state.animate === 'spin') {
    svgGroup.position.y = meshCenterY;
    svgGroup.rotation.y = baseRotation.y + t * 0.8;
  } else if (state.animate === 'pulse') {
    svgGroup.position.y = meshCenterY;
    const s = 1 + Math.sin(t * 2) * 0.06;
    svgGroup.scale.set(meshScale * s, -meshScale * s, meshScale * s);
  } else {
    svgGroup.position.y = meshCenterY;
    svgGroup.scale.set(meshScale, -meshScale, meshScale);
  }

  if (state.cursorOrbit) {
    svgGroup.rotation.y = baseRotation.y + pointer.x * state.orbitStrength * 2;
    svgGroup.rotation.x = baseRotation.x + pointer.y * state.orbitStrength * 2;
  }

  controls.update();
  renderer.render(scene, camera);
}

function rebuild() {
  buildSvg(state.svg);
}

function exportPng() {
  renderer.render(scene, camera);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  link.download = `vectolift-${stamp}.png`;
  link.href = renderer.domElement.toDataURL('image/png');
  link.click();
  showToast('PNG saved');
}

let mediaRecorder = null;
let recordedChunks = [];
let recordTimer = null;

function toggleVideoCapture(shutterEl, modeVideoEl) {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    return;
  }

  const stream = renderer.domElement.captureStream(30);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  recordedChunks = [];
  mediaRecorder = new MediaRecorder(stream, { mimeType: mime });

  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size) recordedChunks.push(e.data);
  };
  mediaRecorder.onstop = () => {
    shutterEl?.classList.remove('is-recording');
    modeVideoEl?.classList.remove('is-recording');
    if (recordTimer) clearTimeout(recordTimer);
    if (!recordedChunks.length) return;
    const blob = new Blob(recordedChunks, { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vectolift-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Video saved');
  };

  mediaRecorder.start();
  shutterEl?.classList.add('is-recording');
  modeVideoEl?.classList.add('is-recording');
  showToast('Recording 4s…');
  recordTimer = setTimeout(() => {
    if (mediaRecorder?.state === 'recording') mediaRecorder.stop();
  }, 4000);
}

function showToast(message) {
  const el = document.getElementById('bootError');
  if (!el) return;
  el.textContent = message;
  el.style.display = 'block';
  el.style.background = '#1e3a5f';
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    el.style.display = 'none';
  }, 2800);
}

function loadSvgText(text, fileName, resetCamera = true) {
  state.svg = text;
  const codeArea = document.getElementById('codeArea');
  if (codeArea) codeArea.value = text;
  if (fileName) {
    document.getElementById('fileName').textContent = fileName;
    document.getElementById('fileEmpty').classList.add('hidden');
    document.getElementById('fileReady').classList.remove('hidden');
  }
  rebuild();
  if (resetCamera) frameCameraProfile();
  showToast(fileName ? `Loaded ${fileName}` : 'SVG updated');
}

function clearLoadedFile() {
  state.svg = '';
  document.getElementById('fileInput').value = '';
  document.getElementById('fileName').textContent = '';
  document.getElementById('fileReady').classList.add('hidden');
  document.getElementById('fileEmpty').classList.remove('hidden');
  document.getElementById('codeArea').value = '';
  pixelState.grid = createEmptyPixelGrid();
  const pixelCanvas = document.getElementById('pixelCanvas');
  if (pixelCanvas) renderPixelCanvas(pixelCanvas);
  clearGroup();
  showToast('File cleared');
}

function bindRange(id, key, parser = Number) {
  const el = document.getElementById(id);
  const label = document.getElementById(id + 'Val');
  if (!el) return;
  const update = () => {
    state[key] = parser(el.value);
    if (label) label.textContent = el.value + (id.includes('smooth') ? '%' : '');
    if (key === 'depth' || key === 'smoothness') rebuild();
    if (key === 'zoom') updateCameraZoom();
    if (key === 'lightAmbient' || key === 'lightDir') applyLights();
  };
  el.addEventListener('input', update);
  update();
}

function bindColor(id, key, onChange) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', () => {
    state[key] = el.value;
    onChange();
  });
}

function initUI() {
  const fileInput = document.getElementById('fileInput');
  const fileDrop = document.getElementById('fileDrop');
  const codeArea = document.getElementById('codeArea');
  const loadStar = document.getElementById('loadStar');
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsPanel = document.getElementById('settingsPanel');
  const shutter = document.getElementById('shutter');
  const modeImage = document.getElementById('modeImage');
  const modeVideo = document.getElementById('modeVideo');
  const resetBtn = document.getElementById('resetBtn');
  const materialSelect = document.getElementById('materialSelect');
  const animateSelect = document.getElementById('animateSelect');
  const cursorOrbit = document.getElementById('cursorOrbit');
  const chooseFileBtn = document.getElementById('chooseFileBtn');
  const replaceFileBtn = document.getElementById('replaceFileBtn');
  const clearFileBtn = document.getElementById('clearFileBtn');
  const modeAuto = document.getElementById('modeAuto');
  const feedbackModal = document.getElementById('feedbackModal');

  let exportMode = 'image';
  let dragDepth = 0;
  let autoSpin = false;

  const openFilePicker = () => fileInput.click();
  chooseFileBtn.addEventListener('click', openFilePicker);
  replaceFileBtn.addEventListener('click', openFilePicker);
  clearFileBtn?.addEventListener('click', clearLoadedFile);

  document.getElementById('feedbackBtn')?.addEventListener('click', () => {
    feedbackModal?.classList.remove('hidden');
    feedbackModal?.setAttribute('aria-hidden', 'false');
    document.getElementById('feedbackText')?.focus();
  });
  document.getElementById('feedbackCancel')?.addEventListener('click', () => {
    feedbackModal?.classList.add('hidden');
    feedbackModal?.setAttribute('aria-hidden', 'true');
  });
  document.getElementById('feedbackSend')?.addEventListener('click', () => {
    feedbackModal?.classList.add('hidden');
    feedbackModal?.setAttribute('aria-hidden', 'true');
    document.getElementById('feedbackText').value = '';
    showToast('Thanks for your feedback!');
  });
  feedbackModal?.addEventListener('click', (e) => {
    if (e.target === feedbackModal) {
      feedbackModal.classList.add('hidden');
      feedbackModal.setAttribute('aria-hidden', 'true');
    }
  });

  document.getElementById('downloadBtn')?.addEventListener('click', exportPng);

  document.getElementById('brandChip')?.addEventListener('click', () => {
    showToast('VectoLift — SVG to 3D in your browser');
  });

  const editorToolbar = document.getElementById('editorToolbar');
  const editorPanel = document.getElementById('editorPanel');

  const closeEditorPanel = () => {
    editorPanel?.classList.add('hidden');
    document.querySelectorAll('[data-tab]').forEach((b) => b.classList.remove('is-active'));
  };

  const openEditorTab = (tabBtn) => {
    document.querySelectorAll('[data-tab]').forEach((b) => b.classList.remove('is-active'));
    document.querySelectorAll('[data-panel]').forEach((p) => p.classList.add('hidden'));
    tabBtn.classList.add('is-active');
    const inner = document.querySelector(`[data-panel="${tabBtn.dataset.tab}"]`);
    if (inner) inner.classList.remove('hidden');
    editorPanel?.classList.remove('hidden');
  };

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => openEditorTab(btn));
  });

  document.addEventListener('pointerdown', (e) => {
    if (!editorPanel || editorPanel.classList.contains('hidden')) return;
    if (editorToolbar?.contains(e.target)) return;
    if (e.target.closest('.modal-backdrop:not(.hidden)')) return;
    closeEditorPanel();
  });

  document.querySelectorAll('[data-accordion]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      trigger.closest('.acc')?.classList.toggle('is-open');
    });
  });

  loadStar.addEventListener('click', () => {
    loadSvgText(STAR_SVG, null, true);
    pixelState.grid = createEmptyPixelGrid();
    const pixelCanvas = document.getElementById('pixelCanvas');
    if (pixelCanvas) renderPixelCanvas(pixelCanvas);
    document.getElementById('fileEmpty')?.classList.remove('hidden');
    document.getElementById('fileReady')?.classList.add('hidden');
    showToast('Example loaded');
  });

  codeArea.addEventListener('input', () => {
    state.svg = codeArea.value;
    rebuild();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      loadSvgText(String(ev.target?.result || ''), file.name);
      pixelState.grid = createEmptyPixelGrid();
      const pixelCanvas = document.getElementById('pixelCanvas');
      if (pixelCanvas) renderPixelCanvas(pixelCanvas);
    };
    reader.onerror = () => showToast('Failed to read file.');
    reader.readAsText(file);
    fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    window.addEventListener(evt, (e) => {
      e.preventDefault();
      dragDepth += 1;
      fileDrop.classList.remove('hidden');
      fileDrop.classList.add('is-active');
    });
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      fileDrop.classList.add('hidden');
      fileDrop.classList.remove('is-active');
    }
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    fileDrop.classList.add('hidden');
    fileDrop.classList.remove('is-active');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!/\.svg$/i.test(file.name) && file.type !== 'image/svg+xml') {
      showToast('Please drop an .svg file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      loadSvgText(String(ev.target?.result || ''), file.name);
      pixelState.grid = createEmptyPixelGrid();
      const pixelCanvas = document.getElementById('pixelCanvas');
      if (pixelCanvas) renderPixelCanvas(pixelCanvas);
    };
    reader.readAsText(file);
  });

  settingsBtn.addEventListener('click', () => {
    const open = settingsPanel.classList.toggle('is-open');
    settingsBtn.classList.toggle('is-active', open);
    settingsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  document.getElementById('closeSettings')?.addEventListener('click', () => {
    settingsPanel.classList.remove('is-open');
    settingsBtn.classList.remove('is-active');
    settingsBtn.setAttribute('aria-expanded', 'false');
  });

  modeImage.addEventListener('click', () => {
    exportMode = 'image';
    modeImage.classList.add('is-active');
    modeVideo.classList.remove('is-active');
    modeAuto?.classList.remove('is-active');
    shutter.classList.remove('video');
  });
  modeVideo.addEventListener('click', () => {
    exportMode = 'video';
    modeVideo.classList.add('is-active');
    modeImage.classList.remove('is-active');
    modeAuto?.classList.remove('is-active');
    shutter.classList.add('video');
  });

  modeAuto?.addEventListener('click', () => {
    autoSpin = !autoSpin;
    modeAuto.classList.toggle('is-active', autoSpin);
    if (autoSpin) {
      state.animate = 'spin';
      animateSelect.value = 'spin';
      exportMode = 'image';
      modeImage.classList.add('is-active');
      modeVideo.classList.remove('is-active');
      shutter.classList.remove('video');
      showToast('Auto spin on');
    } else {
      state.animate = 'float';
      animateSelect.value = 'float';
      showToast('Auto spin off');
    }
  });

  shutter.addEventListener('click', () => {
    if (exportMode === 'image') exportPng();
    else toggleVideoCapture(shutter, modeVideo);
  });

  resetBtn.addEventListener('click', () => {
    baseRotation = { x: 0, y: 0 };
    svgGroup.rotation.set(0, 0, 0);
    frameCameraProfile();
    showToast('View reset');
  });

  bindColor('colorPick', 'color', () => {
    meshMaterial.color.set(state.color);
    if (meshMaterial.emissive) meshMaterial.emissive.set(state.color);
  });
  bindColor('bgPick', 'bgColor', applyBackground);

  bindRange('depthRange', 'depth');
  bindRange('zoomRange', 'zoom');
  bindRange('orbitRange', 'orbitStrength');
  bindRange('ambientRange', 'lightAmbient');
  bindRange('dirRange', 'lightDir');

  const smoothEl = document.getElementById('smoothRange');
  const smoothVal = document.getElementById('smoothRangeVal');
  smoothEl.value = String(Math.round(state.smoothness * 100));
  smoothVal.textContent = smoothEl.value + '%';
  smoothEl.addEventListener('input', () => {
    state.smoothness = Number(smoothEl.value) / 100;
    smoothVal.textContent = smoothEl.value + '%';
    rebuild();
  });

  materialSelect.addEventListener('change', () => {
    state.material = materialSelect.value;
    applyMaterial();
  });

  animateSelect.addEventListener('change', () => {
    state.animate = animateSelect.value;
    autoSpin = state.animate === 'spin';
    modeAuto?.classList.toggle('is-active', autoSpin);
  });

  cursorOrbit.addEventListener('change', () => {
    state.cursorOrbit = cursorOrbit.checked;
  });

  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  });

  window.addEventListener('resize', resize);
  initPixelEditor();
  resize();
  animateLoop();
}

try {
  initUI();
} catch (err) {
  console.error(err);
  const el = document.getElementById('bootError');
  if (el) {
    el.style.display = 'block';
    el.textContent = 'App failed to start: ' + err.message;
  }
}
