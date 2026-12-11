import './style.css';
import { TOKEN } from './config.js';
import { CharacterStage } from './stage.js';
import { initUI } from './ui.js';
import { initV2Features } from './v2Features.js';

// Ensure browser tab favicon & title always load cleanly even under aggressive browser caching
if (!document.querySelector('link[rel="icon"]')) {
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  link.href = '/favicon.png?v=6';
  document.head.appendChild(link);
}
if (!document.title) document.title = '$YUZUAI® // DIGITAL UNIVERSE 2026';

const loader = document.getElementById('stage-loader');
const loaderText = document.getElementById('stage-loader-text');
const speech = document.getElementById('speech');
let speechTimer;
let hud = null;

const isMini = new URLSearchParams(window.location.search).get('mini') === '1';
if (isMini) document.body.classList.add('mini-mode');
const isPhone = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
if (isPhone && !isMini) document.body.classList.add('is-phone');

const stage = new CharacterStage(document.getElementById('stage-fixed'), {
  modelUrl: (isMini || isPhone) && TOKEN.modelUrlLite ? TOKEN.modelUrlLite : TOKEN.modelUrl,
  isMini,
  onProgress: (pct) => (loaderText.textContent = isMini ? `${pct}%` : `LOADING 3D … ${pct}%`),
  onLoaded: () => {
    loader.classList.add('hidden');
    setTimeout(() => (loader.style.display = 'none'), 600);
    if (isMini) {
      stage.setCameraPreset('mini');
      try { window.parent?.postMessage({ type: 'YUZU_MINI_READY' }, '*'); } catch { }
    }
  },
  onError: (e) => {
    console.error(e);
    loaderText.textContent = 'Failed to load model';
  },
  onReaction: (type, text, patCount, affection, bondLevel) => {
    if (!isMini) {
      speech.textContent = text;
      speech.classList.add('show');
      clearTimeout(speechTimer);
      speechTimer = setTimeout(() => speech.classList.remove('show'), 3200);
      hud?.onPat(patCount, affection, bondLevel, type);
    } else {
      try {
        window.parent?.postMessage(
          {
            type: 'YUZU_MINI_REACTION',
            reaction: type,
            text,
            patCount,
            affection,
            bondLevel,
            bpm: Math.round(stage.bpm || 92),
          },
          '*'
        );
      } catch { }
    }
  },
  onOrbHit: (hitCount, pos, isCounter) => !isMini && hud?.onOrbHit?.(hitCount, pos, isCounter),
  onScreenSmash: () => !isMini && hud?.onScreenSmash?.(),
  onFrame: (state) => !isMini && hud?.onFrame(state),
});

window.__yuzuStage = stage;

if (isMini) {
  // Listen to Chrome Extension popup messages for live 3D lip-sync, poses, camera & outfits!
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'YUZU_SPEAK') {
      stage.setSpeaking(!!d.speaking);
      if (d.speaking && d.pose) stage.react(d.pose);
    } else if (d.type === 'YUZU_POSE' && d.pose) {
      stage.react(d.pose);
    } else if (d.type === 'YUZU_CAM' && d.cam) {
      stage.setCameraPreset(d.cam);
    } else if (d.type === 'YUZU_OUTFIT' && d.outfit) {
      stage.setOutfitMode(d.outfit);
    } else if (d.type === 'YUZU_VIEW' && d.view) {
      stage.setViewMode(d.view);
    }
  });
} else {
  hud = initUI(stage);
  initV2Features(stage);
}
