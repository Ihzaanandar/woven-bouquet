import './style.css';
import { CONFIG, detectDeviceProfile } from './config.js';
import { BouquetScene } from './scene/BouquetScene.js';

const canvas = document.getElementById('webgl-canvas');
const stageFrame = document.getElementById('stage-frame');
const introOverlay = document.getElementById('intro-overlay');
const introProgressWrap = document.getElementById('intro-progress-wrap');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingPercent = document.getElementById('loading-percent');
const btnEnter = document.getElementById('btn-enter');
const uiLayer = document.getElementById('ui-layer');

const presetBar = document.getElementById('preset-bar');
const btnReweave = document.getElementById('btn-reweave');
const btnAutorotate = document.getElementById('btn-autorotate');
const btnSave = document.getElementById('btn-save');

const deviceProfile = detectDeviceProfile();
const bouquetScene = new BouquetScene(canvas, stageFrame, CONFIG, deviceProfile.maxDpr);

let activePreset = 'mixed_bouquet';
let isTransitioning = false;
let autoRotate = true;
let hasEntered = false;

// Build preset pill buttons
const presetButtons = new Map();
for (const preset of CONFIG.PRESETS) {
  const btn = document.createElement('button');
  btn.className = 'pill-btn' + (preset.id === activePreset ? ' active' : '');
  btn.textContent = preset.label;
  btn.dataset.preset = preset.id;
  btn.addEventListener('click', () => switchPreset(preset.id));
  presetBar.appendChild(btn);
  presetButtons.set(preset.id, btn);
}

function runWorker(presetId, onProgress, onDone) {
  const worker = new Worker(new URL('./workers/bouquetWorker.js', import.meta.url), {
    type: 'module',
  });

  worker.onmessage = (e) => {
    const { type, value, payload } = e.data;
    if (type === 'progress') {
      if (onProgress) onProgress(value);
    } else if (type === 'done') {
      worker.terminate();
      onDone(payload);
    }
  };

  worker.postMessage({
    seed: CONFIG.SEED,
    targetParticles: deviceProfile.targetParticles,
    timing: CONFIG.TIMING,
    presetId,
  });
}

function switchPreset(nextPresetId) {
  if (nextPresetId === activePreset || isTransitioning) return;
  isTransitioning = true;

  for (const [id, btn] of presetButtons.entries()) {
    btn.classList.toggle('active', id === nextPresetId);
  }
  activePreset = nextPresetId;

  let pendingPayload = null;
  let unravelFinished = false;

  const tryApply = () => {
    if (!pendingPayload || !unravelFinished) return;
    console.info(
      `[Woven Bouquet] Switched to ${pendingPayload.count.toLocaleString()} voxel particles (${pendingPayload.presetId}, tier=${deviceProfile.tier}).`
    );
    bouquetScene.setBouquetData(pendingPayload);
    bouquetScene.replay();
    isTransitioning = false;
  };

  bouquetScene.startUnravel(() => {
    unravelFinished = true;
    tryApply();
  });

  runWorker(nextPresetId, null, (payload) => {
    pendingPayload = payload;
    tryApply();
  });
}

function enterBouquet() {
  if (hasEntered) return;
  hasEntered = true;
  bouquetScene.replay();
  bouquetScene.startLoop();
  introOverlay.classList.add('fade-out');
  setTimeout(() => introOverlay.classList.add('hidden'), 650);
  uiLayer.classList.remove('hidden');
}

btnEnter.addEventListener('click', enterBouquet);
window.addEventListener('keydown', (e) => {
  if (!hasEntered && !btnEnter.classList.contains('hidden') && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    enterBouquet();
  }
});

btnReweave.addEventListener('click', () => {
  if (!isTransitioning) bouquetScene.replay();
});

btnAutorotate.addEventListener('click', () => {
  autoRotate = !autoRotate;
  btnAutorotate.classList.toggle('active', autoRotate);
  btnAutorotate.textContent = `Putar otomatis: ${autoRotate ? 'On' : 'Off'}`;
  bouquetScene.setAutoRotate(autoRotate);
});

btnSave.addEventListener('click', () => {
  bouquetScene.savePng();
});

// Pre-generate bouquet in background while user reads the intro note
runWorker(
  activePreset,
  (val) => {
    const pct = Math.round(val * 100);
    loadingBarFill.style.width = `${pct}%`;
    loadingPercent.textContent = `Menyiapkan buket… ${pct}%`;
  },
  (payload) => {
    console.info(
      `[Woven Bouquet] Generated ${payload.count.toLocaleString()} voxel particles (${payload.presetId}, tier=${deviceProfile.tier}).`
    );
    bouquetScene.setBouquetData(payload);
    introProgressWrap.classList.add('hidden');
    btnEnter.classList.remove('hidden');
  }
);
