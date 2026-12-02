// =========================================================================
// $YUZU TERMINAL v2.6.0 — PRO SOLANA & CRYPTO BROWSER SUITE
// =========================================================================

let lastBrief = '';
let lastPose = 'peace';
let isSpeaking = false;
let miniReady = false;
let currentMarket = [];
let currentFG = null;
let currentSolNet = null;
let currentBadgeSym = 'SOL';
let currentUserBags = {};
let currentWalletSnap = null;
let currentScanToken = null;
let expandedCoinId = null;
let marketSort = { key: 'default', dir: 'desc' };
let watchlistFilter = 'all';
let cachedTrendingItems = [];
let selectedFocusMin = 25;
let selectedFocusMode = 'focus';
let stageVisible = true;
let impactSolAmount = 5;

const CAM_MODES = [
  { key: 'mini', label: 'CAM: CLOSE' },
  { key: 'miniWaist', label: 'CAM: WAIST' },
  { key: 'miniFull', label: 'CAM: FULL' },
];
let camModeIdx = 0;

const OUTFIT_MODES = [
  { key: 'full', label: 'FIT: FULL' },
  { key: 'open', label: 'FIT: OPEN' },
  { key: 'beach', label: 'FIT: BEACH' },
];
let outfitModeIdx = 0;

const POPULAR_COINS = [
  { sym: 'SOL', name: 'Solana', binance: 'SOLUSDT', okx: 'SOL-USDT', cg: 'solana' },
  { sym: 'BTC', name: 'Bitcoin', binance: 'BTCUSDT', okx: 'BTC-USDT', cg: 'bitcoin' },
  { sym: 'ETH', name: 'Ethereum', binance: 'ETHUSDT', okx: 'ETH-USDT', cg: 'ethereum' },
  { sym: 'SUI', name: 'Sui', binance: 'SUIUSDT', okx: 'SUI-USDT', cg: 'sui' },
  { sym: 'DOGE', name: 'Dogecoin', binance: 'DOGEUSDT', okx: 'DOGE-USDT', cg: 'dogecoin' },
  { sym: 'XRP', name: 'XRP', binance: 'XRPUSDT', okx: 'XRP-USDT', cg: 'ripple' },
  { sym: 'HYPE', name: 'Hyperliquid', binance: null, okx: 'HYPE-USDT', cg: 'hyperliquid' },
  { sym: 'TON', name: 'Toncoin', binance: 'TONUSDT', okx: 'TON-USDT', cg: 'the-open-network' },
  { sym: 'LINK', name: 'Chainlink', binance: 'LINKUSDT', okx: 'LINK-USDT', cg: 'chainlink' },
  { sym: 'AVAX', name: 'Avalanche', binance: 'AVAXUSDT', okx: 'AVAX-USDT', cg: 'avalanche-2' },
  { sym: 'JUP', name: 'Jupiter', binance: 'JUPUSDT', okx: 'JUP-USDT', cg: 'jupiter-exchange-solana' },
  { sym: 'WIF', name: 'dogwifhat', binance: 'WIFUSDT', okx: 'WIF-USDT', cg: 'dogwifcoin' },
  { sym: 'BONK', name: 'Bonk', binance: 'BONKUSDT', okx: 'BONK-USDT', cg: 'bonk' },
  { sym: 'PEPE', name: 'Pepe', binance: 'PEPEUSDT', okx: 'PEPE-USDT', cg: 'pepe' },
  { sym: 'PENGU', name: 'Pudgy Penguins', binance: 'PENGUUSDT', okx: 'PENGU-USDT', cg: 'pudgy-penguins' },
  { sym: 'TRUMP', name: 'OFFICIAL TRUMP', binance: 'TRUMPUSDT', okx: 'TRUMP-USDT', cg: 'official-trump' },
  { sym: 'POPCAT', name: 'Popcat', binance: null, okx: 'POPCAT-USDT', cg: 'popcat' },
  { sym: 'FARTCOIN', name: 'Fartcoin', binance: null, okx: 'FARTCOIN-USDT', cg: 'fartcoin' },
  { sym: 'MEW', name: 'cat in a dogs world', binance: null, okx: 'MEW-USDT', cg: 'cat-in-a-dogs-world' },
  { sym: 'TAO', name: 'Bittensor', binance: 'TAOUSDT', okx: 'TAO-USDT', cg: 'bittensor' },
  { sym: 'ONDO', name: 'Ondo', binance: 'ONDOUSDT', okx: 'ONDO-USDT', cg: 'ondo-finance' },
  { sym: 'VIRTUAL', name: 'Virtuals Protocol', binance: 'VIRTUALUSDT', okx: 'VIRTUAL-USDT', cg: 'virtual-protocol' },
  { sym: 'ENA', name: 'Ethena', binance: 'ENAUSDT', okx: 'ENA-USDT', cg: 'ethena' },
  { sym: 'PENDLE', name: 'Pendle', binance: 'PENDLEUSDT', okx: 'PENDLE-USDT', cg: 'pendle' },
  { sym: 'RENDER', name: 'Render', binance: 'RENDERUSDT', okx: 'RENDER-USDT', cg: 'render-token' },
];

const yuzuFrame = document.getElementById('yuzu-3d-frame');
const stageWrap = document.getElementById('mini-3d-wrap');
const stageCard = document.getElementById('mini-stage-card');
const speechEl = document.getElementById('yuzu-speech');
const speechCompactEl = document.getElementById('yuzu-speech-compact');

function checkSidePanelMode() {
  if (window.innerHeight > 605 || window.innerWidth > 440) {
    document.body.classList.add('sidepanel-mode');
  }
}
checkSidePanelMode();
window.addEventListener('resize', checkSidePanelMode);

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function stripEmojis(str) {
  return String(str ?? '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function fmtPrice(p) {
  const n = Number(p) || 0;
  if (n <= 0) return '$0.00';
  if (n >= 1000) return `$${Math.round(n).toLocaleString('en-US')}`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  const s = n.toFixed(12);
  const m = s.match(/^0\.(0*)(\d{1,4})/);
  if (m) {
    const zeros = m[1].length;
    const sub = '₀₁₂₃₄₅₆₇₈₉';
    if (zeros >= 4) {
      const zSub = String(zeros).split('').map((d) => sub[d]).join('');
      return `$0.0${zSub}${m[2].slice(0, 3)}`;
    }
  }
  return `$${n.toFixed(6)}`;
}

function fmtCompactUsd(n) {
  const v = Number(n) || 0;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${Math.round(v)}`;
}

function fmtDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

function shortCA(a) {
  return a && a.length > 12 ? `${a.slice(0, 5)}...${a.slice(-4)}` : a || '';
}

// Normalize legacy number/sym bag entry vs v2.6 per-coin-id { qty, entry } object
function getBagRecord(coinOrKey, fallbackSym = '') {
  const idKey = typeof coinOrKey === 'object' ? coinOrKey.id || `cex:${coinOrKey.sym}` : String(coinOrKey || '');
  const symKey = typeof coinOrKey === 'object' ? coinOrKey.sym : fallbackSym || String(coinOrKey || '').replace(/^cex:/i, '');
  let raw = currentUserBags?.[idKey];
  // Seamless fallback to legacy symbol-keyed entry for CEX coins (or if exact idKey isn't set yet and only 1 coin has this sym)
  if (raw == null && symKey && currentUserBags?.[symKey] != null) {
    const sameSymCount = currentMarket.filter((m) => m.sym.toUpperCase() === symKey.toUpperCase()).length;
    if (idKey.startsWith('cex:') || sameSymCount <= 1) {
      raw = currentUserBags[symKey];
    }
  }
  if (raw == null) return { qty: 0, entry: 0 };
  if (typeof raw === 'number') return { qty: raw > 0 ? raw : 0, entry: 0 };
  if (typeof raw === 'object') {
    return {
      qty: Number(raw.qty) > 0 ? Number(raw.qty) : 0,
      entry: Number(raw.entry) > 0 ? Number(raw.entry) : 0,
    };
  }
  return { qty: 0, entry: 0 };
}

function setBagRecord(idKey, qty, entry, legacySymToClean = '') {
  const q = Number(qty) > 0 ? Number(qty) : 0;
  const e = Number(entry) > 0 ? Number(entry) : 0;
  if (legacySymToClean && legacySymToClean !== idKey && idKey.startsWith('cex:') && currentUserBags?.[legacySymToClean] != null) {
    delete currentUserBags[legacySymToClean];
  }
  if (q <= 0 && e <= 0) {
    delete currentUserBags[idKey];
  } else {
    currentUserBags[idKey] = { qty: q, entry: e };
  }
}

function setYuzuLine(text, pose = null) {
  const clean = stripEmojis(text);
  if (clean) {
    if (speechEl) speechEl.textContent = clean;
    if (speechCompactEl) speechCompactEl.textContent = clean;
    lastBrief = clean;
  }
  if (pose) {
    lastPose = pose;
    notify3D({ type: 'YUZU_POSE', pose });
  }
}

// =========================================================================
// LARGE INTERACTIVE 3D STAGE BRIDGE & CONTROLS
// =========================================================================
function notify3D(payload) {
  if (!miniReady) return;
  try {
    yuzuFrame?.contentWindow?.postMessage(payload, '*');
  } catch { }
}

const VIEW_MODES = [
  { key: 'normal', label: 'X-RAY' },
  { key: 'skeleton', label: 'RIG: BONES' },
  { key: 'wireframe', label: 'RIG: MESH' },
];
let viewModeIdx = 0;

window.addEventListener('message', (e) => {
  if (e.data?.type === 'YUZU_MINI_READY') {
    miniReady = true;
    stageWrap?.classList.add('ready');
    notify3D({ type: 'YUZU_CAM', cam: CAM_MODES[camModeIdx].key });
    notify3D({ type: 'YUZU_OUTFIT', outfit: OUTFIT_MODES[outfitModeIdx].key });
    notify3D({ type: 'YUZU_VIEW', view: VIEW_MODES[viewModeIdx].key });
    notify3D({ type: 'YUZU_POSE', pose: lastPose });
  } else if (e.data?.type === 'YUZU_MINI_REACTION') {
    const d = e.data;
    if (d.text) {
      const clean = stripEmojis(d.text);
      if (speechEl) speechEl.textContent = clean;
      if (speechCompactEl) speechCompactEl.textContent = clean;
      lastBrief = clean;
    }
    const bpmPill = document.getElementById('stage-bpm-pill');
    if (bpmPill) {
      const bpm = d.bpm || 96;
      const lvl = d.bondLevel ? ` · LVL ${d.bondLevel}` : '';
      bpmPill.textContent = `♥ ${bpm} BPM${lvl}`;
    }
  }
});

function boot3DFrameIfNeeded() {
  if (stageVisible && yuzuFrame && !yuzuFrame.getAttribute('src')) {
    yuzuFrame.src = 'https://yuzuha-simulator.vercel.app/?mini=1';
  }
}

const btnToggle3D = document.getElementById('btn-toggle-3d');
function applyStageVisibility(visible) {
  stageVisible = visible !== false;
  stageCard?.classList.toggle('compact', !stageVisible);
  if (btnToggle3D) {
    btnToggle3D.textContent = stageVisible ? '3D ON' : '3D OFF';
    btnToggle3D.classList.toggle('active', stageVisible);
  }
  if (stageVisible) boot3DFrameIfNeeded();
}

btnToggle3D?.addEventListener('click', () => {
  applyStageVisibility(!stageVisible);
  chrome.storage.local.set({ yuzuStageSizeV2: stageVisible ? 'large' : 'compact' });
});

document.querySelectorAll('.stage-chip[data-pose]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pose = btn.getAttribute('data-pose');
    if (pose) notify3D({ type: 'YUZU_POSE', pose });
  });
});

const btnStageXray = document.getElementById('btn-stage-xray');
btnStageXray?.addEventListener('click', () => {
  viewModeIdx = (viewModeIdx + 1) % VIEW_MODES.length;
  const v = VIEW_MODES[viewModeIdx];
  btnStageXray.textContent = v.label;
  btnStageXray.classList.toggle('active', v.key !== 'normal');
  notify3D({ type: 'YUZU_VIEW', view: v.key });
  if (v.key === 'skeleton') setYuzuLine('X-Ray Skeleton active! 149 live VRM bones + analytic IK.', 'peace');
  else if (v.key === 'wireframe') setYuzuLine('3D Topology Wireframe active! Drag to inspect mesh.', 'spin');
  else setYuzuLine('Back to full shaded MToon 3D render.', 'happy');
});

const btnStageCam = document.getElementById('btn-stage-cam');
btnStageCam?.addEventListener('click', () => {
  camModeIdx = (camModeIdx + 1) % CAM_MODES.length;
  const m = CAM_MODES[camModeIdx];
  btnStageCam.textContent = m.label;
  notify3D({ type: 'YUZU_CAM', cam: m.key });
  chrome.storage.local.set({ yuzuMiniCam: m.key });
});

const btnStageOutfit = document.getElementById('btn-stage-outfit');
btnStageOutfit?.addEventListener('click', () => {
  outfitModeIdx = (outfitModeIdx + 1) % OUTFIT_MODES.length;
  const m = OUTFIT_MODES[outfitModeIdx];
  btnStageOutfit.textContent = m.label;
  notify3D({ type: 'YUZU_OUTFIT', outfit: m.key });
  notify3D({ type: 'YUZU_POSE', pose: 'peace' });
  chrome.storage.local.set({ yuzuMiniOutfit: m.key });
});

document.getElementById('btn-open-sidepanel')?.addEventListener('click', async () => {
  try {
    if (chrome.sidePanel?.open) {
      const win = await chrome.windows.getCurrent();
      await chrome.sidePanel.open({ windowId: win.id });
      window.close();
    }
  } catch { }
});

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  if (tabName === 'focus') renderFocusAndWebStats();
  if (tabName === 'scan') probeActiveTabContext();
  if (tabName === 'wallet') renderSavedWallets();
}

document.getElementById('hdr-wallet-btn')?.addEventListener('click', () => switchTab('wallet'));

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
});

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  const inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if (e.key === '/' && !inField) {
    e.preventDefault();
    switchTab('pulse');
    document.getElementById('market-search-input')?.focus();
  } else if (e.altKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
    e.preventDefault();
    const map = { '1': 'pulse', '2': 'wallet', '3': 'scan', '4': 'focus', '5': 'tools' };
    switchTab(map[e.key]);
  }
});

// =========================================================================
// VOICE SYNTHESIS ENGINE
// =========================================================================
let cachedVoices = [];
const loadVoices = () => {
  cachedVoices = window.speechSynthesis?.getVoices?.() || [];
};
loadVoices();
if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = loadVoices;

function pickCleanEnglishVoice() {
  const voices = cachedVoices.length ? cachedVoices : window.speechSynthesis?.getVoices?.() || [];
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const prefs = [/aria|jenny|natural|neural|google us/i, /samantha|zira|female/i];
  for (const re of prefs) {
    const f = en.find((v) => re.test(v.name));
    if (f) return f;
  }
  return en[0] || voices[0] || null;
}

const btnSpeak = document.getElementById('btn-speak');
const btnSpeakCompact = document.getElementById('btn-speak-compact');

function setSpeakingUI(on) {
  isSpeaking = on;
  if (btnSpeak) btnSpeak.textContent = on ? 'STOP' : 'SPEAK';
  if (btnSpeakCompact) btnSpeakCompact.textContent = on ? 'STOP' : 'SPEAK';
  stageWrap?.classList.toggle('speaking', on);
  notify3D({ type: 'YUZU_SPEAK', speaking: on, pose: lastPose });
}

function speakText(text) {
  if (!window.speechSynthesis || !text) return;
  if (isSpeaking) {
    window.speechSynthesis.cancel();
    setSpeakingUI(false);
    return;
  }
  window.speechSynthesis.cancel();
  const clean = stripEmojis(text);
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = /[а-яіїєґё]/i.test(clean) ? 'ru-RU' : 'en-US';
  u.pitch = 1.05;
  u.rate = 1.01;
  if (u.lang === 'en-US') {
    const v = pickCleanEnglishVoice();
    if (v) u.voice = v;
  }
  u.onstart = () => setSpeakingUI(true);
  u.onend = () => setSpeakingUI(false);
  u.onerror = () => setSpeakingUI(false);
  window.speechSynthesis.speak(u);
}

btnSpeak?.addEventListener('click', () => speakText(lastBrief));
btnSpeakCompact?.addEventListener('click', () => speakText(lastBrief));

function triggerPortfolioRoast() {
  const walletUsd = Number(currentWalletSnap?.totalUsd || 0);
  let manualUsd = 0;
  let costTotal = 0;
  for (const c of currentMarket) {
    const { qty, entry } = getBagRecord(c);
    if (qty > 0) {
      manualUsd += qty * c.price;
      if (entry > 0) costTotal += qty * entry;
    }
  }
  const total = walletUsd + manualUsd;
  const sorted = [...currentMarket].sort((a, b) => b.pct - a.pct);
  const top = sorted[0];
  const bot = sorted[sorted.length - 1];

  let line = '';
  let pose = 'peace';
  if (total <= 0) {
    line = `Zero dollars tracked? Click DEMO PORTFOLIO or connect your Solana wallet before asking me to rate your bags!`;
    pose = 'pout';
  } else if (currentWalletSnap?.isDemo) {
    const totStr = fmtCompactUsd(total);
    line = `Demo Degen mode at ${totStr}! ${top ? top.sym + ' is leading at ' + (top.pct >= 0 ? '+' : '') + top.pct.toFixed(1) + '%.' : ''} Ready to test your sizing before aping real SOL.`;
    pose = 'dance';
  } else if (costTotal > 0) {
    const pnlPct = ((manualUsd - costTotal) / costTotal) * 100;
    if (pnlPct >= 2) {
      line = `Look at you, up +${pnlPct.toFixed(1)}% on your positions (${fmtCompactUsd(total)} total)! Don't forget to take profits.`;
      pose = 'dance';
    } else if (pnlPct <= -3) {
      line = `Down ${pnlPct.toFixed(1)}% on your entry... Stop chasing green candles and check Scanner before aping!`;
      pose = 'pout';
    } else {
      line = `Portfolio sitting at ${fmtCompactUsd(total)} (${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%). Patience pays on Solana.`;
      pose = 'peace';
    }
  } else if (total >= 100000) {
    line = `Whale alert! ${fmtCompactUsd(total)} across ${currentWalletSnap?.holdings?.length || 1} Solana assets. Tracking every on-chain move live.`;
    pose = 'dance';
  } else {
    line = `Tracking ${fmtCompactUsd(total)} live! ${bot && bot.pct < -3 ? bot.sym + ' dipped ' + bot.pct.toFixed(1) + '% — watch your stops.' : 'Setup looks clean, stay sharp!'}`;
    pose = 'happy';
  }
  setYuzuLine(line, pose);
  speakText(line);
}

document.getElementById('btn-roast')?.addEventListener('click', triggerPortfolioRoast);
document.getElementById('btn-roast-compact')?.addEventListener('click', triggerPortfolioRoast);

window.addEventListener('pagehide', () => {
  try {
    window.speechSynthesis?.cancel();
  } catch { }
});

// =========================================================================
// UNIVERSAL CRYPTO SEARCH, LIVE TRENDING DEX & POPULAR DRAWER
// =========================================================================
const mSearchInput = document.getElementById('market-search-input');
const mSearchClear = document.getElementById('btn-clear-msearch');
const mSearchResults = document.getElementById('market-search-results');
const popularDrawer = document.getElementById('popular-drawer');
const btnTogglePopular = document.getElementById('btn-toggle-popular');
const trendingDrawer = document.getElementById('trending-drawer');
const btnToggleTrending = document.getElementById('btn-toggle-trending');
let searchDebounce = null;
let lastSearchQuery = '';
let cachedSearchItems = [];

function renderTrendingItems(items) {
  const wrap = document.getElementById('trending-list');
  if (!wrap) return;
  cachedTrendingItems = items || [];
  if (!items || !items.length) {
    wrap.innerHTML = `<span class="hint-line">No trending DEX runners found right now. Click REFRESH.</span>`;
    return;
  }
  wrap.innerHTML = items
    .map((it, idx) => {
      const tracked = isCoinTracked(it);
      const sign = it.pct >= 0 ? '+' : '';
      const pctCol = it.pct >= 0 ? '#c8ff78' : '#f87171';
      const boostTxt = it.boosts > 0 ? ` · ⚡${it.boosts}` : '';
      return `<div class="sres-row">
        <div class="sres-meta">
          <div class="sres-title">
            <span>${esc(it.sym)}</span>
            <span class="src-badge">${esc(it.sourceTag || 'SOLANA')}</span>
          </div>
          <span class="sres-sub">MCap ${fmtCompactUsd(it.mcap)} · Liq ${fmtCompactUsd(it.liqUsd)}${esc(boostTxt)}</span>
        </div>
        <div class="sres-quote">
          <div style="color:#ffffff;font-weight:600">${fmtPrice(it.price)}</div>
          <div style="color:${pctCol}">${sign}${Number(it.pct || 0).toFixed(1)}%</div>
        </div>
        <div class="sres-actions">
          <button class="track-btn ${tracked ? 'added' : ''}" data-trend-track="${idx}">${tracked ? 'ADDED' : '+ TRACK'}</button>
          <button class="inline-btn" data-trend-scan="${idx}" title="Audit contract">SCAN</button>
        </div>
      </div>`;
    })
    .join('');

  wrap.querySelectorAll('button[data-trend-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-trend-track') || '0', 10);
      const coin = cachedTrendingItems[idx];
      if (!coin) return;
      if (isCoinTracked(coin)) {
        mutateWatchlist({ action: 'remove', id: coin.id }, `Removed ${coin.sym} from watchlist.`);
      } else {
        mutateWatchlist({ action: 'add', coin }, `Now tracking hot DEX runner ${coin.sym}!`);
      }
    });
  });

  wrap.querySelectorAll('button[data-trend-scan]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-trend-scan') || '0', 10);
      const coin = cachedTrendingItems[idx];
      if (!coin?.address) return;
      switchTab('scan');
      triggerTokenScan(coin.address);
    });
  });
}

function loadTrendingDex(force = false) {
  const wrap = document.getElementById('trending-list');
  if (wrap && (!cachedTrendingItems.length || force)) {
    wrap.innerHTML = `<span class="hint-line">Fetching live boosted Solana &amp; DEX runners...</span>`;
  }
  chrome.runtime.sendMessage({ type: 'FETCH_TRENDING_DEX', force }, (res) => {
    if (chrome.runtime.lastError || !res?.ok) {
      if (wrap) wrap.innerHTML = `<span class="hint-line">DEX feed busy — click REFRESH to retry.</span>`;
      return;
    }
    renderTrendingItems(res.items || []);
  });
}

btnToggleTrending?.addEventListener('click', () => {
  if (!trendingDrawer) return;
  const nextOpen = trendingDrawer.style.display === 'none';
  trendingDrawer.style.display = nextOpen ? 'flex' : 'none';
  btnToggleTrending.classList.toggle('active', nextOpen);
  if (nextOpen) {
    if (popularDrawer) popularDrawer.style.display = 'none';
    btnTogglePopular?.classList.remove('active');
    loadTrendingDex(false);
  }
});

document.getElementById('btn-refresh-trending')?.addEventListener('click', () => loadTrendingDex(true));

function isCoinTracked(candidate) {
  return currentMarket.some(
    (m) =>
      m.id?.toLowerCase() === String(candidate.id || '').toLowerCase() ||
      (candidate.kind !== 'dex' && m.kind !== 'dex' && m.sym.toUpperCase() === String(candidate.sym).toUpperCase())
  );
}

function renderPopularChips() {
  const wrap = document.getElementById('popular-chips');
  if (!wrap) return;
  wrap.innerHTML = POPULAR_COINS.map((c) => {
    const tracked = currentMarket.some((m) => m.kind !== 'dex' && m.sym === c.sym);
    return `<button class="chip ${tracked ? 'tracked' : ''}" data-pop-sym="${esc(c.sym)}">
      <b>${esc(c.sym)}</b> ${tracked ? 'TRACKING' : '+'}
    </button>`;
  }).join('');

  wrap.querySelectorAll('button[data-pop-sym]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sym = btn.getAttribute('data-pop-sym');
      const meta = POPULAR_COINS.find((c) => c.sym === sym);
      if (!meta) return;
      const existing = currentMarket.find((m) => m.kind !== 'dex' && m.sym === sym);
      if (existing) {
        mutateWatchlist({ action: 'remove', id: existing.id }, `Removed ${sym} from watchlist.`);
      } else {
        mutateWatchlist({ action: 'add', coin: { ...meta, id: `cex:${meta.sym}`, kind: 'cex' } }, `Now tracking ${sym} in Market.`);
      }
    });
  });
}

btnTogglePopular?.addEventListener('click', () => {
  if (!popularDrawer) return;
  const nextOpen = popularDrawer.style.display === 'none';
  popularDrawer.style.display = nextOpen ? 'flex' : 'none';
  btnTogglePopular.classList.toggle('active', nextOpen);
  if (nextOpen) {
    if (trendingDrawer) trendingDrawer.style.display = 'none';
    btnToggleTrending?.classList.remove('active');
    renderPopularChips();
  }
});

document.getElementById('btn-reset-watchlist')?.addEventListener('click', () => {
  mutateWatchlist({ action: 'reset' }, 'Watchlist restored to default coins.');
});

function renderSearchResults(items, query) {
  if (!mSearchResults) return;
  cachedSearchItems = items || [];
  if (!query) {
    mSearchResults.style.display = 'none';
    return;
  }
  mSearchResults.style.display = 'flex';
  if (!items || !items.length) {
    mSearchResults.innerHTML = `<span class="hint-line">No coins or active pools matched "${esc(query)}".</span>`;
    return;
  }

  mSearchResults.innerHTML = items
    .map((it, idx) => {
      const tracked = isCoinTracked(it);
      const sign = it.pct >= 0 ? '+' : '';
      const pctCol = it.pct >= 0 ? '#c8ff78' : '#f87171';
      const subMetric = it.liqUsd > 0 ? `Liq ${fmtCompactUsd(it.liqUsd)}` : it.volUsd > 0 ? `Vol ${fmtCompactUsd(it.volUsd)}` : it.name;
      return `<div class="sres-row">
        <div class="sres-meta">
          <div class="sres-title">
            <span>${esc(it.sym)}</span>
            <span class="src-badge">${esc(it.sourceTag || 'SPOT')}</span>
          </div>
          <span class="sres-sub">${esc(it.name)} · ${subMetric}</span>
        </div>
        <div class="sres-quote">
          <div style="color:#ffffff;font-weight:600">${fmtPrice(it.price)}</div>
          <div style="color:${pctCol}">${sign}${Number(it.pct || 0).toFixed(1)}%</div>
        </div>
        <div class="sres-actions">
          <button class="track-btn ${tracked ? 'added' : ''}" data-track-idx="${idx}">${tracked ? 'ADDED' : '+ TRACK'}</button>
          ${it.kind === 'dex' ? `<button class="inline-btn" data-scan-idx="${idx}" title="Audit contract">SCAN</button>` : ''}
        </div>
      </div>`;
    })
    .join('');

  mSearchResults.querySelectorAll('button[data-track-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-track-idx') || '0', 10);
      const coin = cachedSearchItems[idx];
      if (!coin) return;
      if (isCoinTracked(coin)) {
        const match = currentMarket.find(
          (m) => m.id?.toLowerCase() === coin.id.toLowerCase() || (coin.kind !== 'dex' && m.kind !== 'dex' && m.sym === coin.sym)
        );
        if (match) mutateWatchlist({ action: 'remove', id: match.id }, `Removed ${coin.sym} from watchlist.`);
      } else {
        mutateWatchlist({ action: 'add', coin }, `Added ${coin.sym} to your live watchlist.`);
      }
    });
  });

  mSearchResults.querySelectorAll('button[data-scan-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-scan-idx') || '0', 10);
      const coin = cachedSearchItems[idx];
      if (!coin) return;
      switchTab('scan');
      triggerTokenScan(coin.address || coin.sym);
    });
  });
}

function runMarketSearch(raw) {
  const q = String(raw ?? mSearchInput?.value ?? '').trim();
  lastSearchQuery = q;
  if (mSearchClear) mSearchClear.style.display = q ? 'block' : 'none';
  if (q) {
    if (trendingDrawer) trendingDrawer.style.display = 'none';
    if (popularDrawer) popularDrawer.style.display = 'none';
    btnToggleTrending?.classList.remove('active');
    btnTogglePopular?.classList.remove('active');
  }
  if (!q) {
    if (mSearchResults) mSearchResults.style.display = 'none';
    renderWatchlistRows();
    return;
  }

  renderWatchlistRows();

  if (mSearchResults) {
    mSearchResults.style.display = 'flex';
    mSearchResults.innerHTML = `<span class="hint-line">Searching global spot &amp; DEX feeds for "${esc(q)}"...</span>`;
  }

  chrome.runtime.sendMessage({ type: 'SEARCH_CRYPTO', query: q }, (res) => {
    const err = chrome.runtime.lastError;
    if (lastSearchQuery !== q) return;
    if (err || !res?.ok) {
      if (mSearchResults) mSearchResults.innerHTML = `<span class="hint-line">Search temporarily unavailable.</span>`;
      return;
    }
    renderSearchResults(res.results || [], q);
  });
}

mSearchInput?.addEventListener('input', () => {
  clearTimeout(searchDebounce);
  const val = mSearchInput.value.trim();
  if (!val) {
    runMarketSearch('');
    return;
  }
  searchDebounce = setTimeout(() => runMarketSearch(val), 260);
});

mSearchInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    clearTimeout(searchDebounce);
    runMarketSearch(mSearchInput.value.trim());
  } else if (e.key === 'Escape') {
    if (mSearchInput) mSearchInput.value = '';
    runMarketSearch('');
  }
});

mSearchClear?.addEventListener('click', () => {
  if (mSearchInput) mSearchInput.value = '';
  runMarketSearch('');
  mSearchInput?.focus();
});

function mutateWatchlist(payload, speechMsg = '') {
  chrome.runtime.sendMessage({ type: 'WATCHLIST_MUTATE', ...payload }, (resp) => {
    if (chrome.runtime.lastError) return;
    if (resp?.badgeSym) currentBadgeSym = resp.badgeSym;
    if (resp?.market?.length) {
      renderPulse(resp.market, resp.source, resp.updatedAt, resp.fearGreed, resp.solNetwork, resp.badgeSym);
    }
    if (popularDrawer?.style.display !== 'none') renderPopularChips();
    if (trendingDrawer?.style.display !== 'none' && cachedTrendingItems.length) renderTrendingItems(cachedTrendingItems);
    if (lastSearchQuery && cachedSearchItems.length) {
      renderSearchResults(cachedSearchItems, lastSearchQuery);
    }
    if (currentWalletSnap) renderWalletHoldings(currentWalletSnap);
    if (speechMsg) setYuzuLine(speechMsg, 'peace');
  });
}

// =========================================================================
// TAB 2: WALLET HUB (OWN WALLET, LIVE DEMO MODES, SAVED WALLETS & TX FEED)
// =========================================================================
const ALLOC_COLORS = ['#c8ff78', '#9be8ff', '#ff8bcb', '#c084fc', '#fbbf24', '#64748b'];
const btnToggleWallet = document.getElementById('btn-toggle-wallet');
const walletAddrInput = document.getElementById('wallet-addr-input');
const btnWalletSync = document.getElementById('btn-wallet-sync');

function fmtRelAge(tsMs) {
  if (!tsMs) return 'recent';
  const sec = Math.max(1, Math.round((Date.now() - tsMs) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function syncHeaderWalletPill() {
  const pill = document.getElementById('hdr-wallet-btn');
  const lbl = document.getElementById('hdr-wallet-lbl');
  if (!pill || !lbl) return;

  if (currentWalletSnap && Array.isArray(currentWalletSnap.holdings)) {
    const valStr = fmtCompactUsd(currentWalletSnap.totalUsd || 0);
    if (currentWalletSnap.isDemo) {
      pill.className = 'hdr-wallet-pill demo';
      lbl.textContent = `DEMO · ${valStr}`;
    } else {
      pill.className = 'hdr-wallet-pill connected';
      lbl.textContent = `${shortCA(currentWalletSnap.address)} · ${valStr}`;
    }
    return;
  }

  // Fallback to manual paper bags if non-zero
  let manualUsd = 0;
  for (const c of currentMarket) {
    const { qty } = getBagRecord(c);
    if (qty > 0) manualUsd += qty * c.price;
  }
  if (manualUsd > 0) {
    pill.className = 'hdr-wallet-pill demo';
    lbl.textContent = `BAGS · ${fmtCompactUsd(manualUsd)}`;
  } else {
    pill.className = 'hdr-wallet-pill';
    lbl.textContent = 'CONNECT / DEMO';
  }
}

function buildLiveDemoWalletSnap(existingDemo = null) {
  const priceOf = (sym, fallback) => {
    const found = currentMarket.find((m) => m.sym.toUpperCase() === sym.toUpperCase());
    return found && found.price > 0 ? found.price : fallback;
  };
  const pctOf = (sym, fallback) => {
    const found = currentMarket.find((m) => m.sym.toUpperCase() === sym.toUpperCase());
    return found ? Number(found.pct || 0) : fallback;
  };

  const baseHoldings = existingDemo?.holdings?.length
    ? existingDemo.holdings.map((h) => ({ ...h }))
    : [
      { sym: 'SOL', name: 'Solana', mint: null, amount: 165.0 },
      { sym: 'JUP', name: 'Jupiter', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', amount: 16400 },
      { sym: 'WIF', name: 'dogwifhat', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', amount: 22500 },
      { sym: 'BONK', name: 'Bonk', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', amount: 850000000 },
      { sym: 'USDC', name: 'USD Coin', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', amount: 2450 },
    ];

  const fallbacks = { SOL: 73.2, JUP: 0.245, WIF: 0.139, BONK: 0.0000022, USDC: 1.0, PENGU: 0.0095 };
  const pctFallbacks = { SOL: 2.6, JUP: 1.8, WIF: 3.2, BONK: 2.9, USDC: 0.0, PENGU: 4.1 };

  const holdings = baseHoldings.map((h) => {
    const pr = h.sym === 'USDC' ? 1 : priceOf(h.sym, h.priceUsd || fallbacks[h.sym] || 1);
    const pct = h.sym === 'USDC' ? 0 : pctOf(h.sym, h.pct24h ?? pctFallbacks[h.sym] ?? 1.2);
    return {
      ...h,
      priceUsd: pr,
      valueUsd: h.amount * pr,
      pct24h: pct,
    };
  });

  holdings.sort((a, b) => b.valueUsd - a.valueUsd);
  const totalUsd = holdings.reduce((s, h) => s + h.valueUsd, 0);
  const now = Date.now();
  const recentTxs = existingDemo?.recentTxs?.length
    ? existingDemo.recentTxs
    : [
      { signature: 'DemoSwap1JupV6RouterSolToWif99x', action: 'JUPITER SWAP · 12.0 SOL → WIF', blockTime: now - 38 * 1000, ok: true, isDemoTx: true },
      { signature: 'DemoBuy2RaydiumPoolJupAccum88k', action: 'RAYDIUM BUY · +6,400 JUP', blockTime: now - 7 * 60 * 1000, ok: true, isDemoTx: true },
      { signature: 'DemoClaim3MeteoraDlmmYieldSol', action: 'METEORA LP FEES · +0.84 SOL', blockTime: now - 29 * 60 * 1000, ok: true, isDemoTx: true },
      { signature: 'DemoLimit4TakeProfitUsdcVault', action: 'LIMIT FILL · +1,200 USDC', blockTime: now - 2 * 3600 * 1000, ok: true, isDemoTx: true },
    ];

  return {
    address: 'DemoDegen7x9K2mQvSolanaPaperAccountYUZU',
    label: 'DEMO DEGEN PORTFOLIO',
    isDemo: true,
    solAmount: holdings.find((x) => x.sym === 'SOL')?.amount || 0,
    totalUsd,
    holdings,
    recentTxs,
    updatedAt: now,
  };
}

async function activateDemoPortfolio() {
  const snap = buildLiveDemoWalletSnap(currentWalletSnap?.isDemo ? currentWalletSnap : null);
  currentWalletSnap = snap;
  await chrome.storage.local.set({ trackedWalletSnap: snap, trackedWalletAddr: 'DEMO' });
  if (walletAddrInput) walletAddrInput.value = 'DEMO PORTFOLIO (LIVE MARKET PRICING)';
  renderWalletHoldings(snap);
  setYuzuLine(`Demo Portfolio active (${fmtCompactUsd(snap.totalUsd)})! Click + SIMULATE SWAP to test live trades.`, 'dance');
}

async function simulateDemoSwap() {
  if (!currentWalletSnap?.isDemo) {
    await activateDemoPortfolio();
    return;
  }
  const snap = buildLiveDemoWalletSnap(currentWalletSnap);
  const solH = snap.holdings.find((h) => h.sym === 'SOL');
  const candidates = ['WIF', 'JUP', 'BONK', 'PENGU'];
  const pickSym = candidates[Math.floor(Math.random() * candidates.length)];
  const solPr = solH?.priceUsd || 73.2;
  const spendSol = Number((2 + Math.random() * 6).toFixed(1));
  const usdVal = spendSol * solPr;

  const mktCoin = currentMarket.find((m) => m.sym === pickSym);
  const targetPr = mktCoin?.price || (pickSym === 'BONK' ? 0.0000022 : pickSym === 'JUP' ? 0.245 : pickSym === 'WIF' ? 0.14 : 0.0095);
  const recvQty = usdVal / targetPr;

  if (solH && solH.amount > spendSol + 5) {
    solH.amount -= spendSol;
  }
  let targetH = snap.holdings.find((h) => h.sym === pickSym);
  if (!targetH) {
    targetH = { sym: pickSym, name: pickSym, mint: 'So11111111111111111111111111111111111111112', amount: 0, priceUsd: targetPr, pct24h: mktCoin?.pct || 2.5 };
    snap.holdings.push(targetH);
  }
  targetH.amount += recvQty;

  const qtyFmt = recvQty >= 1e6 ? `${(recvQty / 1e6).toFixed(1)}M` : recvQty >= 1e3 ? `${(recvQty / 1e3).toFixed(1)}K` : recvQty.toFixed(1);
  snap.recentTxs = [
    {
      signature: `DemoSim${Date.now().toString(36)}`,
      action: `SIMULATED SWAP · ${spendSol} SOL → +${qtyFmt} ${pickSym} ($${Math.round(usdVal)})`,
      blockTime: Date.now() - 1000,
      ok: true,
      isDemoTx: true,
    },
    ...(snap.recentTxs || []),
  ].slice(0, 12);

  const refreshed = buildLiveDemoWalletSnap(snap);
  currentWalletSnap = refreshed;
  await chrome.storage.local.set({ trackedWalletSnap: refreshed });
  renderWalletHoldings(refreshed);
  setYuzuLine(`Swapped ${spendSol} SOL into +${qtyFmt} ${pickSym} in your Demo account!`, 'dance');
}

function renderWalletHoldings(snap) {
  currentWalletSnap = snap || null;
  const nwEl = document.getElementById('wallet-net-worth');
  const titleEl = document.getElementById('wallet-title-lbl');
  const shortEl = document.getElementById('wallet-addr-short');
  const deltaEl = document.getElementById('wallet-24h-delta');
  const modeBadge = document.getElementById('wallet-mode-badge');
  const allocBar = document.getElementById('wallet-alloc-bar');
  const allocLegend = document.getElementById('wallet-alloc-legend');
  const listEl = document.getElementById('wallet-holdings-list');
  const txListEl = document.getElementById('wallet-tx-list');
  const holdLbl = document.getElementById('wallet-holdings-lbl');
  const simBtn = document.getElementById('btn-demo-sim-trade');
  const trackAllBtn = document.getElementById('btn-track-all-wallet');
  const solscanLink = document.getElementById('wallet-solscan-link');
  const demoChip = document.getElementById('btn-preset-demo');

  syncHeaderWalletPill();
  if (!nwEl || !listEl) return;

  demoChip?.classList.toggle('active', !!snap?.isDemo);
  document.querySelectorAll('button[data-whale-addr]').forEach((b) => {
    b.classList.toggle('active', !snap?.isDemo && snap?.address === b.getAttribute('data-whale-addr'));
  });

  if (!snap || !Array.isArray(snap.holdings)) {
    if (titleEl) titleEl.textContent = 'ACTIVE WALLET';
    nwEl.textContent = '$0.00';
    nwEl.style.color = '#ffffff';
    if (shortEl) shortEl.textContent = 'Not connected';
    if (deltaEl) {
      deltaEl.textContent = 'Try DEMO PORTFOLIO or paste address';
      deltaEl.style.color = '#7c899e';
    }
    if (modeBadge) {
      modeBadge.textContent = '100% READ-ONLY';
      modeBadge.className = 'status-tag safe';
    }
    if (allocBar) allocBar.innerHTML = `<span style="width:100%;background:rgba(255,255,255,0.08)"></span>`;
    if (allocLegend) allocLegend.innerHTML = '';
    if (simBtn) simBtn.style.display = 'none';
    if (trackAllBtn) trackAllBtn.style.display = 'none';
    if (solscanLink) solscanLink.style.display = 'none';
    if (holdLbl) holdLbl.textContent = 'TOKEN HOLDINGS';
    listEl.innerHTML = `<span class="hint-line">Click <b>DEMO PORTFOLIO</b> above to test live PnL &amp; simulated swaps, or paste any Phantom / Solflare address.</span>`;
    if (txListEl) txListEl.innerHTML = `<span class="hint-line">Live Solana Mainnet transactions (or Demo swap stream) appear here automatically.</span>`;
    renderPortfolioValue();
    return;
  }

  const nwVal =
    snap.totalUsd >= 100000
      ? fmtCompactUsd(snap.totalUsd)
      : `$${snap.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  nwEl.textContent = nwVal;
  nwEl.style.color = snap.isDemo ? '#ff9ed2' : '#c8ff78';

  if (titleEl) titleEl.textContent = snap.isDemo ? 'DEMO PORTFOLIO (LIVE PRICES)' : 'ON-CHAIN SOLANA WALLET';
  if (shortEl) shortEl.textContent = snap.isDemo ? 'Paper Account · Instant' : shortCA(snap.address);

  // Compute weighted 24h delta across wallet holdings
  let prev24Sum = 0;
  for (const h of snap.holdings) {
    const val = Number(h.valueUsd) || 0;
    prev24Sum += val / (1 + (Number(h.pct24h) || 0) / 100);
  }
  const diff24 = (snap.totalUsd || 0) - prev24Sum;
  const pct24 = prev24Sum > 0 ? (diff24 / prev24Sum) * 100 : 0;
  if (deltaEl) {
    const s = diff24 >= 0 ? '+' : '-';
    const dFmt = Math.abs(diff24) >= 1000 ? fmtCompactUsd(Math.abs(diff24)) : `$${Math.abs(diff24).toFixed(2)}`;
    deltaEl.textContent = `24h: ${s}${dFmt} (${diff24 >= 0 ? '+' : ''}${pct24.toFixed(1)}%)`;
    deltaEl.style.color = diff24 >= 0 ? '#c8ff78' : '#f87171';
  }

  if (modeBadge) {
    modeBadge.textContent = snap.isDemo ? 'DEMO PAPER' : 'MAINNET LIVE';
    modeBadge.className = snap.isDemo ? 'status-tag warn' : 'status-tag safe';
  }
  if (simBtn) simBtn.style.display = snap.isDemo ? 'inline-block' : 'none';
  if (trackAllBtn) trackAllBtn.style.display = snap.holdings.length > 1 ? 'inline-block' : 'none';
  if (solscanLink) {
    if (!snap.isDemo && snap.address) {
      solscanLink.style.display = 'inline-block';
      solscanLink.href = `https://solscan.io/account/${encodeURIComponent(snap.address)}`;
    } else {
      solscanLink.style.display = 'none';
    }
  }
  if (holdLbl) holdLbl.textContent = `TOKEN HOLDINGS (${snap.holdings.length})`;

  // Render Visual Allocation Bar
  if (allocBar && allocLegend && snap.totalUsd > 0) {
    const topSlices = snap.holdings.slice(0, 5);
    allocBar.innerHTML = topSlices
      .map((h, i) => {
        const w = Math.max(2, (h.valueUsd / snap.totalUsd) * 100);
        return `<span style="width:${w.toFixed(1)}%;background:${ALLOC_COLORS[i % ALLOC_COLORS.length]}"></span>`;
      })
      .join('');
    allocLegend.innerHTML = topSlices
      .slice(0, 4)
      .map((h, i) => {
        const w = Math.round((h.valueUsd / snap.totalUsd) * 100);
        return `<span><i class="alloc-dot" style="background:${ALLOC_COLORS[i % ALLOC_COLORS.length]}"></i><b>${esc(h.sym)}</b> ${w}%</span>`;
      })
      .join('');
  }

  // Render Holdings Rows
  if (!snap.holdings.length) {
    listEl.innerHTML = `<span class="hint-line">Wallet has $0.00 in liquid SOL / SPL tokens.</span>`;
  } else {
    listEl.innerHTML = snap.holdings
      .map((h, idx) => {
        const sign = h.pct24h >= 0 ? '+' : '';
        const pCol = h.pct24h >= 0 ? '#c8ff78' : '#f87171';
        const qtyTxt =
          h.amount >= 1e9
            ? `${(h.amount / 1e9).toFixed(2)}B`
            : h.amount >= 1e6
              ? `${(h.amount / 1e6).toFixed(2)}M`
              : h.amount >= 1e3
                ? `${(h.amount / 1e3).toFixed(1)}K`
                : h.amount >= 1
                  ? h.amount.toFixed(2)
                  : h.amount.toPrecision(3);
        const valTxt =
          h.valueUsd >= 10000
            ? fmtCompactUsd(h.valueUsd)
            : h.valueUsd >= 1
              ? `$${h.valueUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : `$${h.valueUsd.toFixed(4)}`;
        const isCexKnown = POPULAR_COINS.some((c) => c.sym === h.sym);
        const dexId = h.mint ? `dex:solana:${h.mint}` : `cex:${h.sym}`;
        const tracked = isCoinTracked({ id: dexId, kind: h.mint && !isCexKnown ? 'dex' : 'cex', sym: h.sym });
        return `<div class="w-row">
          <div>
            <b style="color:#ffffff">${esc(h.sym)}</b>
            <span class="muted-mono"> · ${qtyTxt}</span>
          </div>
          <span style="color:${pCol}">${sign}${Number(h.pct24h || 0).toFixed(1)}%</span>
          <b style="color:#e2e8f0">${valTxt}</b>
          ${h.sym !== 'USDC' && h.sym !== 'USDT'
            ? `<button class="inline-btn ${tracked ? 'active' : ''}" data-wtrack-idx="${idx}" style="padding:2px 5px;font-size:8px;${tracked ? 'color:#c8ff78;border-color:rgba(200,255,120,0.45)' : ''}">${tracked ? 'ADDED' : '+ TRACK'}</button>`
            : `<span style="width:42px"></span>`
          }
        </div>`;
      })
      .join('');

    listEl.querySelectorAll('button[data-wtrack-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-wtrack-idx') || '0', 10);
        const h = snap.holdings[idx];
        if (!h) return;
        const popMeta = POPULAR_COINS.find((c) => c.sym === h.sym);
        if (popMeta) {
          const cid = `cex:${popMeta.sym}`;
          if (isCoinTracked({ id: cid, kind: 'cex', sym: popMeta.sym })) {
            mutateWatchlist({ action: 'remove', id: cid }, `Removed ${h.sym} from Market.`);
          } else {
            mutateWatchlist({ action: 'add', coin: { ...popMeta, id: cid, kind: 'cex' } }, `Tracking ${h.sym} in Market.`);
          }
          return;
        }
        if (!h.mint) return;
        const dexId = `dex:solana:${h.mint}`;
        if (isCoinTracked({ id: dexId, kind: 'dex', sym: h.sym })) {
          mutateWatchlist({ action: 'remove', id: dexId }, `Removed ${h.sym} from Market watchlist.`);
        } else {
          mutateWatchlist(
            {
              action: 'add',
              coin: {
                id: dexId,
                sym: h.sym,
                name: h.name,
                kind: 'dex',
                address: h.mint,
                chainId: 'solana',
                pairUrl: h.pairUrl || `https://dexscreener.com/solana/${h.mint}`,
              },
            },
            `Tracking ${h.sym} from wallet in Market.`
          );
        }
      });
    });
  }

  // Render Live Activity / Transaction Stream
  if (txListEl) {
    const txs = Array.isArray(snap.recentTxs) ? snap.recentTxs : [];
    if (!txs.length) {
      txListEl.innerHTML = `<span class="hint-line">No recent transactions found for this wallet.</span>`;
    } else {
      txListEl.innerHTML = txs
        .map((tx) => {
          const age = fmtRelAge(tx.blockTime);
          if (tx.isDemoTx) {
            return `<div class="tx-row">
              <span class="tx-badge swap">DEMO</span>
              <span class="tx-desc">${esc(tx.action)}</span>
              <span class="tx-age">${esc(age)}</span>
              <span></span>
            </div>`;
          }
          const badgeCls = tx.ok ? 'ok' : 'err';
          const badgeTxt = tx.ok ? 'OK' : 'FAIL';
          const desc = tx.memo ? tx.memo : `TX ${shortCA(tx.signature)} · Slot ${(tx.slot || 0).toLocaleString()}`;
          return `<div class="tx-row">
            <span class="tx-badge ${badgeCls}">${badgeTxt}</span>
            <span class="tx-desc">${esc(desc)}</span>
            <span class="tx-age">${esc(age)}</span>
            <a class="tx-link" href="${esc(tx.solscanUrl)}" target="_blank" rel="noopener">TX ↗</a>
          </div>`;
        })
        .join('');
    }
  }

  renderPortfolioValue();
}

function triggerWalletSync(overrideAddr = '') {
  const raw = String(overrideAddr || walletAddrInput?.value || '').trim();
  if (!raw || raw.startsWith('DEMO')) {
    activateDemoPortfolio();
    return;
  }
  if (btnWalletSync) {
    btnWalletSync.textContent = 'WAIT';
    btnWalletSync.disabled = true;
  }
  chrome.runtime.sendMessage({ type: 'TRACK_WALLET', address: raw }, (res) => {
    if (btnWalletSync) {
      btnWalletSync.textContent = 'SYNC';
      btnWalletSync.disabled = false;
    }
    if (chrome.runtime.lastError || !res?.ok || !res.wallet) {
      const err = res?.error || 'Could not load Solana wallet.';
      const listEl = document.getElementById('wallet-holdings-list');
      if (listEl) listEl.innerHTML = `<span class="hint-line" style="color:#f87171">${esc(err)}</span>`;
      setYuzuLine(err, 'pout');
      return;
    }
    if (walletAddrInput && res.wallet.address) walletAddrInput.value = res.wallet.address;
    renderWalletHoldings(res.wallet);
    const totFmt = res.wallet.totalUsd >= 10000 ? fmtCompactUsd(res.wallet.totalUsd) : `$${res.wallet.totalUsd.toFixed(2)}`;
    setYuzuLine(`Synced wallet ${shortCA(res.wallet.address)}: ${totFmt} & ${res.wallet.recentTxs?.length || 0} live txs.`, 'dance');
  });
}

async function renderSavedWallets() {
  const wrap = document.getElementById('saved-wallets-wrap');
  if (!wrap) return;
  const { savedWallets = [] } = await chrome.storage.local.get('savedWallets');
  if (!savedWallets.length) {
    wrap.style.display = 'none';
    return;
  }
  wrap.style.display = 'flex';
  wrap.innerHTML = savedWallets
    .map(
      (w) => `<span class="chip">
        <button data-load-saved="${esc(w.address)}" style="background:none;border:none;color:#e2e8f0;font-family:inherit;font-size:inherit;cursor:pointer">
          <b>${esc(w.label || shortCA(w.address))}</b>
        </button>
        <button data-del-saved="${esc(w.address)}" title="Remove saved wallet">×</button>
      </span>`
    )
    .join('');

  wrap.querySelectorAll('button[data-load-saved]').forEach((b) => {
    b.addEventListener('click', () => {
      const a = b.getAttribute('data-load-saved') || '';
      if (walletAddrInput) walletAddrInput.value = a;
      triggerWalletSync(a);
    });
  });
  wrap.querySelectorAll('button[data-del-saved]').forEach((b) => {
    b.addEventListener('click', async () => {
      const a = b.getAttribute('data-del-saved');
      const st = await chrome.storage.local.get('savedWallets');
      const next = (st.savedWallets || []).filter((x) => x.address !== a);
      await chrome.storage.local.set({ savedWallets: next });
      renderSavedWallets();
    });
  });
}

btnToggleWallet?.addEventListener('click', () => switchTab('wallet'));
document.getElementById('btn-jump-demo')?.addEventListener('click', () => {
  switchTab('wallet');
  activateDemoPortfolio();
});
document.getElementById('btn-preset-demo')?.addEventListener('click', activateDemoPortfolio);
document.getElementById('btn-demo-sim-trade')?.addEventListener('click', simulateDemoSwap);

document.querySelectorAll('button[data-whale-addr]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const addr = btn.getAttribute('data-whale-addr') || '';
    if (walletAddrInput) walletAddrInput.value = addr;
    triggerWalletSync(addr);
  });
});

document.getElementById('btn-detect-tab-wallet')?.addEventListener('click', () => {
  try {
    chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
      void chrome.runtime.lastError;
      const tab = tabs?.[0];
      const url = tab?.url || '';
      const isRestrictedUrl =
        url && (!/^https?:\/\//i.test(url) || /chromewebstore\.google\.com|chrome\.google\.com\/webstore/i.test(url));
      if (!tab?.id || isRestrictedUrl) {
        setYuzuLine('Opening Yuzu Web 3D — connect Phantom or Solflare there to auto-sync!', 'peace');
        chrome.tabs.create({ url: 'https://yuzuha-simulator.vercel.app' });
        return;
      }
      chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_CONTEXT' }, (ctx) => {
        const sendErr = chrome.runtime.lastError;
        if (sendErr) {
          // Tab was opened before extension reload or is a browser page — check URL directly or open Web 3D
          const urlMatch = url.match(/\/(?:account|address|profile)\/([1-9A-HJ-NP-Za-km-z]{32,44})/);
          if (urlMatch?.[1]) {
            if (walletAddrInput) walletAddrInput.value = urlMatch[1];
            triggerWalletSync(urlMatch[1]);
            return;
          }
          setYuzuLine('Opening Yuzu Web 3D — connect Phantom or Solflare there to auto-sync!', 'peace');
          chrome.tabs.create({ url: 'https://yuzuha-simulator.vercel.app' });
          return;
        }
        const found = ctx?.detectedWallet || (ctx?.detectedCAs || [])[0] || '';
        if (found && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(found)) {
          if (walletAddrInput) walletAddrInput.value = found;
          triggerWalletSync(found);
        } else {
          setYuzuLine('Connect Phantom/Solflare on Yuzu Web 3D — opening tab to link automatically!', 'peace');
          chrome.tabs.create({ url: 'https://yuzuha-simulator.vercel.app' });
        }
      });
    });
  } catch { }
});

document.getElementById('btn-wallet-paste')?.addEventListener('click', async () => {
  try {
    const txt = (await navigator.clipboard.readText())?.trim();
    if (txt && walletAddrInput) {
      walletAddrInput.value = txt;
      triggerWalletSync(txt);
    }
  } catch { }
});

document.getElementById('btn-wallet-save')?.addEventListener('click', async () => {
  const addr = currentWalletSnap && !currentWalletSnap.isDemo ? currentWalletSnap.address : String(walletAddrInput?.value || '').trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) {
    setYuzuLine('Sync a valid Solana wallet address first to bookmark it.', 'shy');
    return;
  }
  const { savedWallets = [] } = await chrome.storage.local.get('savedWallets');
  if (!savedWallets.some((w) => w.address === addr)) {
    const next = [{ address: addr, label: shortCA(addr) }, ...savedWallets].slice(0, 8);
    await chrome.storage.local.set({ savedWallets: next });
    renderSavedWallets();
    setYuzuLine(`Saved wallet ${shortCA(addr)} to your quick-switch bar.`, 'peace');
  }
});

document.getElementById('btn-track-all-wallet')?.addEventListener('click', () => {
  if (!currentWalletSnap?.holdings?.length) return;
  const top = currentWalletSnap.holdings.filter((h) => h.sym !== 'USDC' && h.sym !== 'USDT').slice(0, 4);
  for (const h of top) {
    const pop = POPULAR_COINS.find((c) => c.sym === h.sym);
    if (pop && !isCoinTracked({ id: `cex:${pop.sym}`, kind: 'cex', sym: pop.sym })) {
      mutateWatchlist({ action: 'add', coin: { ...pop, id: `cex:${pop.sym}`, kind: 'cex' } });
    } else if (h.mint && !isCoinTracked({ id: `dex:solana:${h.mint}`, kind: 'dex', sym: h.sym })) {
      mutateWatchlist({
        action: 'add',
        coin: { id: `dex:solana:${h.mint}`, sym: h.sym, name: h.name, kind: 'dex', address: h.mint, chainId: 'solana' },
      });
    }
  }
  setYuzuLine(`Added top wallet tokens to your live Market watchlist!`, 'dance');
});

document.getElementById('btn-refresh-wallet')?.addEventListener('click', () => {
  if (currentWalletSnap?.isDemo) {
    activateDemoPortfolio();
  } else if (currentWalletSnap?.address) {
    triggerWalletSync(currentWalletSnap.address);
  }
});

btnWalletSync?.addEventListener('click', () => triggerWalletSync());
walletAddrInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') triggerWalletSync();
});

document.getElementById('btn-wallet-clear')?.addEventListener('click', async () => {
  if (walletAddrInput) walletAddrInput.value = '';
  currentWalletSnap = null;
  await chrome.storage.local.remove(['trackedWalletSnap', 'trackedWalletAddr']);
  renderWalletHoldings(null);
  renderPortfolioValue();
});

// =========================================================================
// TAB 1: MARKET KPIs, ENTRY PNL PORTFOLIO & WATCHLIST
// =========================================================================
function renderFGSparkline(history) {
  const svg = document.getElementById('fg-sparkline');
  if (!svg || !Array.isArray(history) || history.length < 2) return;
  const minV = Math.min(...history, 10);
  const maxV = Math.max(...history, 90);
  const span = Math.max(1, maxV - minV);
  const pts = history
    .map((v, idx) => {
      const x = (idx / (history.length - 1)) * 46;
      const y = 13 - ((v - minV) / span) * 11;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const lastVal = history[history.length - 1];
  const stroke = lastVal >= 55 ? '#c8ff78' : lastVal <= 40 ? '#f87171' : '#9be8ff';
  svg.innerHTML = `<polyline fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />`;
}

function buildBrief(market, fg, solNet) {
  const sorted = [...market].sort((a, b) => b.pct - a.pct);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const primary =
    market.find((m) => m.sym.toUpperCase() === String(currentBadgeSym || 'SOL').toUpperCase()) ||
    market.find((m) => m.sym === 'SOL') ||
    best;
  const fgPart = fg ? `F&G ${fg.value} (${fg.label}). ` : '';
  const tpsPart = solNet?.tps ? `${solNet.tps.toLocaleString()} TPS.` : '';
  const leadText =
    best.pct >= 0 ? `${best.sym} +${best.pct.toFixed(1)}%` : `${best.sym} ${best.pct.toFixed(1)}%`;
  lastPose = best.pct > 2.5 ? 'dance' : worst.pct < -4 ? 'pout' : 'peace';
  return `${fgPart}${leadText}, ${worst.sym} ${worst.pct.toFixed(1)}%. ${primary.sym} ${fmtPrice(primary.price)}. ${tpsPart}`.trim();
}

function syncCoinDropdowns() {
  const alertSel = document.getElementById('alert-sym');
  const convSel = document.getElementById('conv-sym');
  if (!currentMarket.length) return;

  const prevAlert = alertSel?.value;
  const prevConv = convSel?.value;

  const optsHtml = currentMarket
    .map((m) => `<option value="${esc(m.sym)}">${esc(m.sym)}</option>`)
    .join('');

  if (alertSel) {
    alertSel.innerHTML = optsHtml;
    if (prevAlert && currentMarket.some((m) => m.sym === prevAlert)) alertSel.value = prevAlert;
  }
  if (convSel) {
    convSel.innerHTML = optsHtml;
    if (prevConv && currentMarket.some((m) => m.sym === prevConv)) {
      convSel.value = prevConv;
    } else if (currentMarket.some((m) => m.sym === 'SOL')) {
      convSel.value = 'SOL';
    }
    syncConverterRate();
  }
}

function formatPositionReadout(qty, entry, currentPrice) {
  if (!(qty > 0)) return { text: '$0.00', subCls: '', rowText: '' };
  const val = qty * currentPrice;
  if (!(entry > 0)) {
    return {
      text: fmtPrice(val),
      subCls: 'bag-sub',
      rowText: `${qty} = ${fmtPrice(val)}`,
    };
  }
  const cost = qty * entry;
  const pnlUsd = val - cost;
  const pnlPct = ((currentPrice - entry) / entry) * 100;
  const sign = pnlUsd >= 0 ? '+' : '-';
  const absPnl = Math.abs(pnlUsd);
  const pnlStr = absPnl >= 1000 ? fmtCompactUsd(absPnl) : `$${absPnl.toFixed(2)}`;
  return {
    text: `${sign}${pnlStr} (${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%)`,
    subCls: pnlUsd >= 0 ? 'pnl-up' : 'pnl-down',
    rowText: `${fmtPrice(val)} (${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%)`,
    color: pnlUsd >= 0 ? '#c8ff78' : '#f87171',
  };
}

function renderWatchlistRows() {
  const list = document.getElementById('coin-list');
  const countLbl = document.getElementById('watchlist-count-lbl');
  if (!list) return;

  let rows = [...currentMarket];
  if (watchlistFilter === 'up') rows = rows.filter((m) => m.pct >= 0);
  else if (watchlistFilter === 'down') rows = rows.filter((m) => m.pct < 0);
  else if (watchlistFilter === 'bags') rows = rows.filter((m) => getBagRecord(m).qty > 0);
  else if (watchlistFilter === 'dex') rows = rows.filter((m) => m.kind === 'dex');

  if (marketSort.key === 'pct') {
    rows.sort((a, b) => (marketSort.dir === 'desc' ? b.pct - a.pct : a.pct - b.pct));
  } else if (marketSort.key === 'price') {
    rows.sort((a, b) => (marketSort.dir === 'desc' ? b.price - a.price : a.price - b.price));
  }

  if (countLbl) countLbl.textContent = `WATCHLIST (${rows.length}/${currentMarket.length})`;

  if (!rows.length) {
    if (watchlistFilter === 'dex') {
      list.innerHTML = `<div class="empty-filter-box"><span class="hint-line">No DEX tokens in your watchlist yet.</span><button class="inline-btn hot-btn" id="btn-empty-open-dex">+ BROWSE HOT DEX</button></div>`;
      document.getElementById('btn-empty-open-dex')?.addEventListener('click', () => {
        if (trendingDrawer && trendingDrawer.style.display === 'none') btnToggleTrending?.click();
      });
    } else if (watchlistFilter === 'bags') {
      list.innerHTML = `<div class="empty-filter-box"><span class="hint-line">No manual/paper coin positions set yet.</span><button class="inline-btn hot-btn" id="btn-empty-paper-sol">+ DEMO BUY $100 SOL</button></div>`;
      document.getElementById('btn-empty-paper-sol')?.addEventListener('click', async () => {
        const sol = currentMarket.find((x) => x.sym === 'SOL') || currentMarket[0];
        if (!sol || !(sol.price > 0)) return;
        const id = sol.id || `cex:${sol.sym}`;
        const qty = Number((100 / sol.price).toPrecision(5));
        setBagRecord(id, qty, Number(sol.price.toFixed(4)), sol.sym);
        await chrome.storage.local.set({ userBags: currentUserBags });
        renderWatchlistRows();
        initPortfolioEditor();
        renderPortfolioValue();
        setYuzuLine(`Paper-bought $100 of ${sol.sym} @ ${fmtPrice(sol.price)}!`, 'dance');
      });
    } else {
      list.innerHTML = `<div class="empty-filter-box"><span class="hint-line">No coins match "${esc(watchlistFilter.toUpperCase())}" right now.</span><button class="inline-btn" id="btn-empty-show-all">SHOW ALL</button></div>`;
      document.getElementById('btn-empty-show-all')?.addEventListener('click', () => {
        watchlistFilter = 'all';
        document.querySelectorAll('#watchlist-filters button[data-wfilter]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-wfilter') === 'all'));
        renderWatchlistRows();
      });
    }
    return;
  }

  list.innerHTML = rows
    .map((m) => {
      const id = m.id || `cex:${m.sym}`;
      const isOpen = expandedCoinId === id;
      const isBadge = String(m.sym).toUpperCase() === String(currentBadgeSym || 'SOL').toUpperCase();
      const cls = m.pct >= 0 ? 'up' : 'down';
      const sign = m.pct >= 0 ? '+' : '';
      const span = (m.high24h || 0) - (m.low24h || 0);
      const posPct = span > 0 ? Math.min(95, Math.max(5, ((m.price - m.low24h) / span) * 100)) : 50;

      const { qty: bagQty, entry: bagEntry } = getBagRecord(m);
      const posInfo = formatPositionReadout(bagQty, bagEntry, m.price);
      const defaultSub =
        m.liqUsd > 0
          ? `Liq ${fmtCompactUsd(m.liqUsd)}`
          : m.volUsd > 0
            ? `Vol ${fmtCompactUsd(m.volUsd)}`
            : m.name || 'Spot';
      const subText = bagQty > 0 ? posInfo.rowText : defaultSub;

      return `<div class="coin-item-wrap ${isOpen ? 'open' : ''}" data-coin-id="${esc(id)}">
        <div class="row" data-toggle-row="${esc(id)}">
          <div class="asset-cell">
            <div class="sym-line">
              <span class="row-sym">${esc(m.sym)}</span>
              ${m.pinnedTop ? '<span class="mini-tag top">TOP</span>' : ''}
              ${isBadge ? '<span class="mini-tag icon">ICON</span>' : ''}
              ${m.kind === 'dex' ? '<span class="mini-tag dex">DEX</span>' : ''}
            </div>
            <span class="vol-sub ${posInfo.subCls}" data-default-sub="${esc(defaultSub)}">${esc(subText)}</span>
          </div>
          <div class="range-track" title="24h Low ${fmtPrice(m.low24h)} — High ${fmtPrice(m.high24h)}">
            <span class="range-thumb" style="left:${posPct.toFixed(0)}%"></span>
          </div>
          <span class="price-cell">${fmtPrice(m.price)}</span>
          <span class="pct-pill ${cls}">${sign}${m.pct.toFixed(2)}%</span>
          <button class="row-del-btn" data-del-coin="${esc(id)}" data-del-sym="${esc(m.sym)}" title="Remove ${esc(m.sym)}">×</button>
        </div>

        <div class="row-drawer">
          <div class="drawer-inputs-row">
            <div class="calc-field">
              <label>HOLDINGS QTY</label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="0.00"
                value="${bagQty > 0 ? bagQty : ''}"
                data-inline-bag="${esc(id)}"
                class="field"
              />
            </div>
            <div class="calc-field">
              <label>AVG ENTRY ($)</label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="${m.price >= 1 ? m.price.toFixed(2) : m.price.toPrecision(3)}"
                value="${bagEntry > 0 ? bagEntry : ''}"
                data-inline-entry="${esc(id)}"
                class="field"
              />
            </div>
            <div class="drawer-pnl-readout" data-inline-bag-val="${esc(id)}" style="color:${posInfo.color || '#cbd5e1'}">
              ${esc(posInfo.text)}
            </div>
          </div>
          <div class="drawer-actions">
            <button class="d-btn paper" data-paper-coin="${esc(id)}" data-paper-usd="100" title="Paper-buy $100 at live price">+ DEMO $100</button>
            <button class="d-btn paper" data-paper-coin="${esc(id)}" data-paper-usd="1000" title="Paper-buy $1,000 at live price">+ DEMO $1K</button>
            <button class="d-btn ${m.pinnedTop ? 'active' : ''}" data-top-coin="${esc(id)}">${m.pinnedTop ? 'PINNED' : 'PIN TOP'}</button>
            <button class="d-btn ${isBadge ? 'active' : ''}" data-badge-sym="${esc(m.sym)}" title="Show on Chrome icon &amp; page overlay">${isBadge ? 'ON ICON' : 'SET ICON'}</button>
            <button class="d-btn" data-quick-alert="${esc(m.sym)}" data-qdir="above" data-qprice="${m.price}">+5% ALERT</button>
            <button class="d-btn" data-quick-alert="${esc(m.sym)}" data-qdir="below" data-qprice="${m.price}">-5% ALERT</button>
            <a class="d-btn" href="${esc(m.chartUrl)}" target="_blank" rel="noopener">CHART</a>
            ${m.kind === 'dex' && m.address ? `<button class="d-btn" data-open-scan="${esc(m.address)}">AUDIT</button>` : ''}
          </div>
        </div>
      </div>`;
    })
    .join('');

  list.querySelectorAll('[data-toggle-row]').forEach((rowEl) => {
    rowEl.addEventListener('click', (e) => {
      if (e.target.closest('button[data-del-coin]')) return;
      const id = rowEl.getAttribute('data-toggle-row');
      expandedCoinId = expandedCoinId === id ? null : id;
      renderWatchlistRows();
    });
  });

  list.querySelectorAll('button[data-del-coin]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-del-coin');
      const sym = btn.getAttribute('data-del-sym');
      if (expandedCoinId === id) expandedCoinId = null;
      mutateWatchlist({ action: 'remove', id }, `Removed ${sym} from watchlist.`);
    });
  });

  // Live Qty + Avg Entry $ personal PnL updater (scoped per coin-id so duplicate tickers stay independent)
  const bindPosInputs = (coin) => {
    const id = coin.id || `cex:${coin.sym}`;
    const wrapEl = list.querySelector(`.coin-item-wrap[data-coin-id="${CSS.escape(id)}"]`);
    if (!wrapEl) return;
    const qInp = wrapEl.querySelector('input[data-inline-bag]');
    const eInp = wrapEl.querySelector('input[data-inline-entry]');
    const valEl = wrapEl.querySelector('[data-inline-bag-val]');
    const subEl = wrapEl.querySelector('.vol-sub');
    const onInput = async () => {
      const q = Math.max(0, parseFloat(qInp?.value || '0') || 0);
      const e = Math.max(0, parseFloat(eInp?.value || '0') || 0);
      setBagRecord(id, q, e, coin.sym);
      await chrome.storage.local.set({ userBags: currentUserBags });
      const liveCoin = currentMarket.find((x) => (x.id || `cex:${x.sym}`) === id) || coin;
      const info = formatPositionReadout(q, e, liveCoin.price);
      if (valEl) {
        valEl.textContent = info.text;
        valEl.style.color = info.color || '#cbd5e1';
      }
      if (subEl) {
        const defSub = subEl.getAttribute('data-default-sub') || 'Spot';
        subEl.textContent = q > 0 ? info.rowText : defSub;
        subEl.className = `vol-sub ${q > 0 ? info.subCls : ''}`.trim();
      }
      renderPortfolioValue();
      initPortfolioEditor();
    };
    qInp?.addEventListener('click', (ev) => ev.stopPropagation());
    eInp?.addEventListener('click', (ev) => ev.stopPropagation());
    qInp?.addEventListener('input', onInput);
    eInp?.addEventListener('input', onInput);
  };

  for (const m of rows) bindPosInputs(m);

  list.querySelectorAll('button[data-top-coin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mutateWatchlist({ action: 'toggleTop', id: btn.getAttribute('data-top-coin') });
    });
  });

  list.querySelectorAll('button[data-badge-sym]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sym = btn.getAttribute('data-badge-sym');
      currentBadgeSym = sym;
      mutateWatchlist({ action: 'setBadge', sym }, `${sym} is now pinned to your Chrome icon & page overlay.`);
      renderWatchlistRows();
    });
  });

  list.querySelectorAll('button[data-quick-alert]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sym = btn.getAttribute('data-quick-alert');
      const cond = btn.getAttribute('data-qdir') || 'above';
      const baseP = parseFloat(btn.getAttribute('data-qprice') || '0');
      if (!(baseP > 0)) return;
      const rawTarget = cond === 'above' ? baseP * 1.05 : baseP * 0.95;
      const target = Number(rawTarget >= 100 ? Math.round(rawTarget) : rawTarget >= 1 ? rawTarget.toFixed(2) : rawTarget.toPrecision(3));
      const { priceAlerts = [] } = await chrome.storage.local.get('priceAlerts');
      const next = [
        { id: `${Date.now().toString(36)}`, sym, condition: cond, target, triggered: false, createdAt: Date.now() },
        ...priceAlerts,
      ].slice(0, 10);
      await chrome.storage.local.set({ priceAlerts: next });
      renderPriceAlerts();
      setYuzuLine(`Alert set: ${sym} ${cond === 'above' ? '>=' : '<='} $${target}.`, 'peace');
    });
  });

  list.querySelectorAll('button[data-open-scan]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab('scan');
      triggerTokenScan(btn.getAttribute('data-open-scan'));
    });
  });

  list.querySelectorAll('button[data-paper-coin]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-paper-coin');
      const addUsd = parseFloat(btn.getAttribute('data-paper-usd') || '100') || 100;
      const coin = currentMarket.find((x) => (x.id || `cex:${x.sym}`) === id);
      if (!coin || !(coin.price > 0)) return;
      const prev = getBagRecord(coin);
      const addQty = addUsd / coin.price;
      const newQty = prev.qty + addQty;
      const prevCost = prev.qty > 0 && prev.entry > 0 ? prev.qty * prev.entry : prev.qty * coin.price;
      const newEntry = (prevCost + addUsd) / newQty;
      const cleanQty = Number(newQty >= 100 ? newQty.toFixed(2) : newQty.toPrecision(5));
      const cleanEntry = Number(coin.price >= 1 ? newEntry.toFixed(4) : newEntry.toPrecision(5));
      setBagRecord(id, cleanQty, cleanEntry, coin.sym);
      await chrome.storage.local.set({ userBags: currentUserBags });
      renderWatchlistRows();
      initPortfolioEditor();
      renderPortfolioValue();
      setYuzuLine(`Paper-bought $${addUsd} of ${coin.sym} @ ${fmtPrice(coin.price)}! Tracking live PnL.`, 'dance');
    });
  });
}

document.querySelectorAll('#watchlist-filters button[data-wfilter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    watchlistFilter = btn.getAttribute('data-wfilter') || 'all';
    document.querySelectorAll('#watchlist-filters button[data-wfilter]').forEach((b) => b.classList.toggle('active', b === btn));
    renderWatchlistRows();
  });
});

document.querySelectorAll('.th-sort').forEach((th) => {
  th.addEventListener('click', () => {
    const key = th.getAttribute('data-sort') || 'default';
    if (marketSort.key === key && key !== 'default') {
      marketSort.dir = marketSort.dir === 'desc' ? 'asc' : 'desc';
    } else {
      marketSort = { key, dir: 'desc' };
    }
    document.querySelectorAll('.th-sort').forEach((b) => b.classList.toggle('active', b === th));
    renderWatchlistRows();
  });
});

function renderPulse(market, source = '', updatedAt = 0, fg = null, solNet = null, badgeSym = null) {
  if (!Array.isArray(market) || !market.length) return;
  currentMarket = market;
  if (fg) currentFG = fg;
  if (solNet) currentSolNet = solNet;
  if (badgeSym) currentBadgeSym = badgeSym;

  const upCount = market.filter((m) => m.pct >= 0).length;
  const downCount = market.length - upCount;
  const totalVol = market.reduce((s, m) => s + (Number(m.volUsd) || 0), 0);

  const breadthEl = document.getElementById('macro-breadth');
  const volEl = document.getElementById('macro-vol');
  const tpsEl = document.getElementById('sol-tps-pill');
  const tpsStatusEl = document.getElementById('sol-net-status');

  if (breadthEl) breadthEl.textContent = `${upCount} UP / ${downCount} DN`;
  if (volEl) volEl.textContent = totalVol > 0 ? `Vol ${fmtCompactUsd(totalVol)}` : '24h Live';
  if (tpsEl && currentSolNet?.tps) {
    tpsEl.textContent = `${currentSolNet.tps.toLocaleString()} TPS`;
  }
  if (tpsStatusEl && currentSolNet?.status) {
    tpsStatusEl.textContent = `Mainnet ${currentSolNet.status}`;
  }

  if (currentFG) {
    const fgScore = document.getElementById('fg-score');
    const fgLabel = document.getElementById('fg-label');
    const fgFill = document.getElementById('fg-bar-fill');
    const col = currentFG.value >= 55 ? '#c8ff78' : currentFG.value <= 40 ? '#f87171' : '#9be8ff';
    if (fgScore) {
      fgScore.textContent = String(currentFG.value);
      fgScore.style.color = col;
    }
    if (fgLabel) fgLabel.textContent = currentFG.label;
    if (fgFill) fgFill.style.width = `${Math.min(100, Math.max(4, currentFG.value))}%`;
    renderFGSparkline(currentFG.history);
  }

  const metaEl = document.getElementById('feed-meta');
  if (metaEl) {
    const secs = updatedAt ? Math.max(0, Math.round((Date.now() - updatedAt) / 1000)) : 0;
    metaEl.textContent = source ? `${source.toUpperCase()} · ${secs < 5 ? 'LIVE' : secs + 'S'}` : 'LIVE';
  }

  const activeTab = document.querySelector('.tab-btn.active')?.getAttribute('data-tab');
  if (activeTab === 'pulse' || !lastBrief) {
    setYuzuLine(buildBrief(market, currentFG, currentSolNet), lastPose);
  }

  syncCoinDropdowns();
  if (currentWalletSnap?.isDemo) {
    currentWalletSnap = buildLiveDemoWalletSnap(currentWalletSnap);
    renderWalletHoldings(currentWalletSnap);
  }
  renderWatchlistRows();
  initPortfolioEditor();
  renderPortfolioValue();
}

async function initPortfolioEditor() {
  const { userBags = {} } = await chrome.storage.local.get('userBags');
  currentUserBags = userBags;
  const grid = document.getElementById('bag-inputs-grid');
  if (!grid) return;

  const items = currentMarket.length
    ? currentMarket.slice(0, 12)
    : ['SOL', 'BTC', 'ETH', 'SUI', 'JUP', 'WIF'].map((sym) => ({ id: `cex:${sym}`, sym, kind: 'cex' }));

  grid.innerHTML = items
    .map((m) => {
      const id = m.id || `cex:${m.sym}`;
      const { qty } = getBagRecord(m);
      const lbl = m.kind === 'dex' ? `${m.sym}*` : m.sym;
      return `<div class="calc-field">
        <label>${esc(lbl)}</label>
        <input type="number" step="any" min="0" placeholder="0" data-bag-id="${esc(id)}" data-bag-sym="${esc(m.sym)}" value="${qty > 0 ? qty : ''}" class="field" />
      </div>`;
    })
    .join('');

  grid.querySelectorAll('input[data-bag-id]').forEach((inp) => {
    inp.addEventListener('input', async () => {
      const id = inp.getAttribute('data-bag-id');
      const sym = inp.getAttribute('data-bag-sym') || '';
      const v = Math.max(0, parseFloat(inp.value || '0') || 0);
      const prev = getBagRecord(id, sym);
      setBagRecord(id, v, prev.entry, sym);
      await chrome.storage.local.set({ userBags: currentUserBags });
      renderPortfolioValue();
      renderWatchlistRows();
    });
  });
}

async function renderPortfolioValue() {
  const { userBags = {} } = await chrome.storage.local.get('userBags');
  currentUserBags = userBags;
  const totalEl = document.getElementById('bag-total-val');
  const pnlEl = document.getElementById('bag-24h-pnl');
  if (!totalEl || !pnlEl) return;

  let manualNow = 0;
  let manualPrev24 = 0;
  let costBasisTotal = 0;
  let costBasisCurrent = 0;

  for (const c of currentMarket) {
    const { qty, entry } = getBagRecord(c);
    if (!(qty > 0)) continue;
    const val = qty * c.price;
    const prev24 = val / (1 + (c.pct || 0) / 100);
    manualNow += val;
    manualPrev24 += prev24;
    if (entry > 0) {
      costBasisTotal += qty * entry;
      costBasisCurrent += val;
    }
  }

  const walletUsd = Number(currentWalletSnap?.totalUsd || 0);
  const grandTotal = manualNow + walletUsd;

  totalEl.textContent =
    grandTotal >= 1e6
      ? fmtCompactUsd(grandTotal)
      : `$${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (costBasisTotal > 0) {
    const diff = costBasisCurrent - costBasisTotal;
    const pct = (diff / costBasisTotal) * 100;
    const sign = diff >= 0 ? '+' : '-';
    const absD = Math.abs(diff);
    const dStr = absD >= 1000 ? fmtCompactUsd(absD) : `$${absD.toFixed(2)}`;
    const wSuffix = walletUsd > 0 ? ' + Wallet' : '';
    pnlEl.textContent = `PnL ${sign}${dStr} (${diff >= 0 ? '+' : ''}${pct.toFixed(1)}%)${wSuffix}`;
    pnlEl.style.color = diff >= 0 ? '#c8ff78' : '#f87171';
  } else if (manualNow > 0) {
    const diff = manualNow - manualPrev24;
    const pct = manualPrev24 > 0 ? (diff / manualPrev24) * 100 : 0;
    const sign = diff >= 0 ? '+' : '-';
    const wSuffix = walletUsd > 0 ? ' + Wallet' : '';
    pnlEl.textContent = `24h: ${sign}$${Math.abs(diff).toFixed(2)} (${diff >= 0 ? '+' : ''}${pct.toFixed(1)}%)${wSuffix}`;
    pnlEl.style.color = diff >= 0 ? '#c8ff78' : '#f87171';
  } else if (walletUsd > 0) {
    const modePrefix = currentWalletSnap?.isDemo ? 'Demo Portfolio' : 'Synced SOL Wallet';
    pnlEl.textContent = `${modePrefix} (${currentWalletSnap.holdings.length} assets)`;
    pnlEl.style.color = currentWalletSnap?.isDemo ? '#ff9ed2' : '#9be8ff';
  } else {
    pnlEl.textContent = 'Connect WALLET or try DEMO';
    pnlEl.style.color = '#7c899e';
  }
  syncHeaderWalletPill();
}

document.getElementById('btn-clear-bags')?.addEventListener('click', async () => {
  currentUserBags = {};
  await chrome.storage.local.set({ userBags: {} });
  initPortfolioEditor();
  renderWatchlistRows();
  renderPortfolioValue();
  setYuzuLine('Cleared manual paper holdings.', 'shy');
});

document.getElementById('btn-edit-bags')?.addEventListener('click', (e) => {
  const ed = document.getElementById('bag-editor');
  if (!ed) return;
  const open = ed.style.display === 'none';
  ed.style.display = open ? 'flex' : 'none';
  e.currentTarget.textContent = open ? 'CLOSE' : 'BAGS';
});

// Price Target Alerts
async function renderPriceAlerts() {
  const { priceAlerts = [] } = await chrome.storage.local.get('priceAlerts');
  const wrap = document.getElementById('alert-pills');
  const countLbl = document.getElementById('alert-count-lbl');
  const activeCount = priceAlerts.filter((a) => !a.triggered).length;
  if (countLbl) countLbl.textContent = `${activeCount} active`;
  if (!wrap) return;

  if (!priceAlerts.length) {
    wrap.innerHTML = `<span class="hint-line">Expand any coin for 1-click +/-5% alerts or enter a target above.</span>`;
    return;
  }

  wrap.innerHTML = priceAlerts
    .map((a) => {
      const op = a.condition === 'above' ? '>=' : '<=';
      return `<span class="chip ${a.triggered ? 'hit' : ''}">
        <b>${esc(a.sym)}</b> ${op} $${a.target}${a.triggered ? ' (HIT)' : ''}
        <button data-del-alert="${esc(a.id)}" title="Delete alert">×</button>
      </span>`;
    })
    .join('');

  wrap.querySelectorAll('button[data-del-alert]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.getAttribute('data-del-alert');
      const st = await chrome.storage.local.get('priceAlerts');
      const next = (st.priceAlerts || []).filter((x) => x.id !== id);
      await chrome.storage.local.set({ priceAlerts: next });
      renderPriceAlerts();
    });
  });
}

document.getElementById('btn-add-alert')?.addEventListener('click', async () => {
  const sym = document.getElementById('alert-sym')?.value || 'SOL';
  const condition = document.getElementById('alert-cond')?.value || 'above';
  const targetInput = document.getElementById('alert-target');
  const target = parseFloat(targetInput?.value || '');
  if (!target || target <= 0) return;

  const { priceAlerts = [] } = await chrome.storage.local.get('priceAlerts');
  const next = [
    { id: `${Date.now().toString(36)}`, sym, condition, target, triggered: false, createdAt: Date.now() },
    ...priceAlerts,
  ].slice(0, 10);
  await chrome.storage.local.set({ priceAlerts: next });
  if (targetInput) targetInput.value = '';
  renderPriceAlerts();
  setYuzuLine(`Alert set: ${sym} ${condition === 'above' ? '>=' : '<='} $${target}.`, 'peace');
});

// =========================================================================
// TAB 2: DEEP SCANNER (DEX PAID + AUTHORITIES + TOP 10 HOLDERS + SLIPPAGE)
// =========================================================================
function computePriceImpactText(solSize, liquidityUsd) {
  const solCoin = currentMarket.find((m) => m.sym === 'SOL');
  const solUsd = Number(solCoin?.price || 75);
  const tradeUsd = Math.max(0, Number(solSize) || 0) * solUsd;
  const halfPool = Math.max(1, (Number(liquidityUsd) || 0) / 2);
  const impactPct = (tradeUsd / (halfPool + tradeUsd)) * 100;
  const label = impactPct < 1.2 ? 'LOW' : impactPct < 5 ? 'MODERATE' : 'HIGH SLIPPAGE';
  const color = impactPct < 1.2 ? '#c8ff78' : impactPct < 5 ? '#fbbf24' : '#f87171';
  return { text: `~${impactPct.toFixed(2)}% (${label})`, color };
}

async function renderScanCard(token) {
  const card = document.getElementById('scan-result-card');
  if (!card || !token) return;
  currentScanToken = token;

  const dexId = `dex:${token.chainId || 'solana'}:${token.address}`;
  const isTracked = currentMarket.some(
    (m) => m.id?.toLowerCase() === dexId.toLowerCase() || (m.address && m.address.toLowerCase() === token.address.toLowerCase())
  );

  const lvl = token.safety?.level || 'SAFE';
  const badgeCls = lvl === 'SAFE' || lvl === 'VERIFIED LIQ' ? 'safe' : lvl === 'HIGH RISK' ? 'risk' : 'warn';
  const buyPct = token.buyRatioPct ?? 50;
  const sellPct = 100 - buyPct;

  const momCell = (lbl, val) => {
    const v = Number(val) || 0;
    const col = v >= 0 ? '#c8ff78' : '#f87171';
    return `<div class="mom-cell"><div class="label" style="font-size:8px">${lbl}</div><b style="color:${col}">${v >= 0 ? '+' : ''}${v.toFixed(1)}%</b></div>`;
  };

  // Deep Security Matrix cells (DEX Paid + Mint Auth + Freeze Auth + Top 10 Holders %)
  const ds = token.dexStatus || {};
  const dexPaidVal = ds.paid ? 'PAID' : ds.cto ? 'CTO' : 'UNPAID';
  const dexPaidCol = ds.paid ? '#c8ff78' : ds.cto ? '#9be8ff' : '#94a3b8';
  const dexBoostSub = ds.boosts > 0 ? `+${ds.boosts} Boosts` : ds.ad ? 'Ads Active' : 'DexScreener';

  const mintRev = token.safety?.mintRevoked;
  const mintVal = mintRev === true ? 'REVOKED' : mintRev === false ? 'ACTIVE' : '—';
  const mintCol = mintRev === true ? '#c8ff78' : mintRev === false ? '#f87171' : '#94a3b8';

  const freezeRev = token.safety?.freezeRevoked;
  const freezeVal = freezeRev === true ? 'REVOKED' : freezeRev === false ? 'ACTIVE' : '—';
  const freezeCol = freezeRev === true ? '#c8ff78' : freezeRev === false ? '#f87171' : '#94a3b8';

  const hInfo = token.holders || {};
  const t10 = hInfo.top10Pct;
  const t10Val = t10 != null ? `${t10}%` : '—';
  const t10Col = t10 == null ? '#94a3b8' : t10 <= 25 ? '#c8ff78' : t10 <= 45 ? '#fbbf24' : '#f87171';
  const t1Sub =
    hInfo.insidersCount > 0
      ? `${hInfo.insidersCount} Insiders`
      : hInfo.top1Pct != null
        ? `#1 Holds ${hInfo.top1Pct}%`
        : 'Excl. LP';

  const risks = token.safety?.risks || [];
  const lpTxt =
    token.safety?.lpLockedPct != null
      ? `LP Locked: ${token.safety.lpLockedPct}%`
      : token.safety?.auditedByRugCheck
        ? 'RugCheck Audited'
        : `${token.chainId.toUpperCase()} Pool`;
  const volRatioTxt = token.volToMcPct != null ? ` · Vol/MCap ${token.volToMcPct}%` : '';
  const riskTxt = risks.length
    ? `Flags: ${risks.map((r) => esc(r.name)).join(' · ')}`
    : `${esc(lpTxt)}${esc(volRatioTxt)} · Clean contract check`;

  const impactInfo = computePriceImpactText(impactSolAmount, token.liquidityUsd);

  const jupUrl =
    token.chainId === 'solana'
      ? `https://jup.ag/swap/SOL-${encodeURIComponent(token.address)}`
      : token.pairUrl;
  const rugUrl =
    token.chainId === 'solana'
      ? `https://rugcheck.xyz/tokens/${encodeURIComponent(token.address)}`
      : token.pairUrl;

  card.innerHTML = `
    <div class="scan-top">
      <div>
        <div class="scan-title">${esc(token.symbol)} <span class="muted-mono">${esc(token.name)}</span></div>
        <div class="muted-mono" style="margin-top:2px">${esc(token.chainId.toUpperCase())} · ${esc(token.dexId.toUpperCase())} · Age ${esc(token.ageLabel)} · ${esc(shortCA(token.address))}</div>
      </div>
      <div class="scan-badges">
        <button id="btn-pin-token" class="pin-btn ${isTracked ? 'pinned' : ''}">${isTracked ? 'TRACKING' : '+ TRACK'}</button>
        <span class="status-tag ${badgeCls}">${esc(lvl)}</span>
      </div>
    </div>

    <div class="kpi-grid-4">
      <div class="stat-cell"><span class="label" style="font-size:7.5px">PRICE</span><b>${fmtPrice(token.priceUsd)}</b></div>
      <div class="stat-cell"><span class="label" style="font-size:7.5px">MCAP</span><b>${fmtCompactUsd(token.marketCap)}</b></div>
      <div class="stat-cell"><span class="label" style="font-size:7.5px">LIQUIDITY</span><b>${fmtCompactUsd(token.liquidityUsd)}</b></div>
      <div class="stat-cell"><span class="label" style="font-size:7.5px">24H VOL</span><b>${fmtCompactUsd(token.vol24h)}</b></div>
    </div>

    <!-- 4-Pillar Anti-Rug Security Matrix -->
    <div class="sec-grid-4">
      <div class="stat-cell">
        <span class="label" style="font-size:7.5px">DEX PAID</span>
        <b style="color:${dexPaidCol}">${dexPaidVal}</b>
        <span class="sub-mini">${esc(dexBoostSub)}</span>
      </div>
      <div class="stat-cell">
        <span class="label" style="font-size:7.5px">MINT AUTH</span>
        <b style="color:${mintCol}">${mintVal}</b>
        <span class="sub-mini">Supply lock</span>
      </div>
      <div class="stat-cell">
        <span class="label" style="font-size:7.5px">FREEZE</span>
        <b style="color:${freezeCol}">${freezeVal}</b>
        <span class="sub-mini">Wallet lock</span>
      </div>
      <div class="stat-cell">
        <span class="label" style="font-size:7.5px">TOP 10</span>
        <b style="color:${t10Col}">${t10Val}</b>
        <span class="sub-mini">${esc(t1Sub)}</span>
      </div>
    </div>

    <div class="flow-wrap">
      <div class="flow-labels">
        <span style="color:#c8ff78">BUYS ${buyPct}% (${token.buys24h.toLocaleString()})</span>
        <span style="color:#f87171">SELLS ${sellPct}% (${token.sells24h.toLocaleString()})</span>
      </div>
      <div class="flow-bar"><div class="flow-buy" style="width:${buyPct}%"></div></div>
    </div>

    <div class="mom-grid">
      ${momCell('5M', token.priceChange?.m5)}
      ${momCell('1H', token.priceChange?.h1)}
      ${momCell('6H', token.priceChange?.h6)}
      ${momCell('24H', token.priceChange?.h24)}
    </div>

    <!-- Pool Slippage / Price Impact Calculator -->
    <div class="impact-strip">
      <div class="impact-left">
        <span class="label" style="color:#9be8ff">IMPACT FOR</span>
        <input id="scan-impact-sol" type="number" step="any" min="0.1" value="${impactSolAmount}" class="field impact-inp" />
        <span class="muted-mono">SOL</span>
      </div>
      <b id="scan-impact-out" style="color:${impactInfo.color}">${esc(impactInfo.text)}</b>
    </div>

    <div class="audit-note" style="color:${risks.length ? '#fbbf24' : '#cbd5e1'}">${riskTxt}</div>

    <div class="scan-links">
      <a href="${esc(token.pairUrl)}" target="_blank" rel="noopener">DEXSCREENER</a>
      <a href="${esc(jupUrl)}" target="_blank" rel="noopener">${token.chainId === 'solana' ? 'JUPITER' : 'TRADE'}</a>
      <a href="${esc(rugUrl)}" target="_blank" rel="noopener">${token.chainId === 'solana' ? 'RUGCHECK' : 'CHART'}</a>
      <button id="btn-copy-scanned-ca" data-ca="${esc(token.address)}">COPY CA</button>
    </div>
  `;

  document.getElementById('scan-impact-sol')?.addEventListener('input', (e) => {
    impactSolAmount = parseFloat(e.currentTarget.value || '0') || 0;
    const out = document.getElementById('scan-impact-out');
    if (out) {
      const info = computePriceImpactText(impactSolAmount, token.liquidityUsd);
      out.textContent = info.text;
      out.style.color = info.color;
    }
  });

  document.getElementById('btn-pin-token')?.addEventListener('click', () => {
    const existing = currentMarket.find(
      (m) => m.id?.toLowerCase() === dexId.toLowerCase() || (m.address && m.address.toLowerCase() === token.address.toLowerCase())
    );
    if (existing) {
      chrome.runtime.sendMessage({ type: 'WATCHLIST_MUTATE', action: 'remove', id: existing.id }, (resp) => {
        if (chrome.runtime.lastError) return;
        if (resp?.market) renderPulse(resp.market, resp.source, resp.updatedAt, resp.fearGreed, resp.solNetwork, resp.badgeSym);
        renderScanCard(token);
        setYuzuLine(`Removed ${token.symbol} from Market watchlist.`, 'shy');
      });
    } else {
      const coin = {
        id: dexId,
        sym: token.symbol,
        name: token.name,
        kind: 'dex',
        address: token.address,
        chainId: token.chainId,
        pairUrl: token.pairUrl,
      };
      chrome.runtime.sendMessage({ type: 'WATCHLIST_MUTATE', action: 'add', coin }, (resp) => {
        if (chrome.runtime.lastError) return;
        if (resp?.market) renderPulse(resp.market, resp.source, resp.updatedAt, resp.fearGreed, resp.solNetwork, resp.badgeSym);
        renderScanCard(token);
        setYuzuLine(`Added ${token.symbol} to your live Market watchlist.`, 'dance');
      });
    }
  });

  document.getElementById('btn-copy-scanned-ca')?.addEventListener('click', (e) => {
    const ca = e.currentTarget.getAttribute('data-ca');
    if (ca) {
      navigator.clipboard?.writeText(ca);
      e.currentTarget.textContent = 'COPIED';
      setTimeout(() => {
        if (e.currentTarget) e.currentTarget.textContent = 'COPY CA';
      }, 1200);
    }
  });
}

async function renderRecentScans() {
  const { recentScans = [] } = await chrome.storage.local.get('recentScans');
  const box = document.getElementById('recent-scans-box');
  const wrap = document.getElementById('recent-scan-chips');
  if (!box || !wrap) return;
  if (!recentScans.length) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'flex';
  wrap.innerHTML = recentScans
    .map(
      (s) =>
        `<button class="chip" data-scan-q="${esc(s.address)}"><b>${esc(String(s.symbol).replace(/^\$+/, ''))}</b> ${fmtPrice(s.priceUsd)}</button>`
    )
    .join('');
  wrap.querySelectorAll('button[data-scan-q]').forEach((b) => {
    b.addEventListener('click', () => triggerTokenScan(b.getAttribute('data-scan-q')));
  });
}

function triggerTokenScan(query) {
  const inp = document.getElementById('scan-input');
  const btn = document.getElementById('btn-scan-go');
  const card = document.getElementById('scan-result-card');
  const q = String(query ?? inp?.value ?? '').trim();
  if (!q) return;
  if (inp) inp.value = q;
  if (btn) {
    btn.textContent = 'WAIT';
    btn.disabled = true;
  }
  if (card) {
    card.innerHTML = `<div class="empty-state"><p class="empty-desc">Auditing DEX orders, Mint/Freeze authorities &amp; Top 10 holders for <b>${esc(shortCA(q))}</b>...</p></div>`;
  }

  chrome.runtime.sendMessage({ type: 'SCAN_TOKEN', query: q }, (res) => {
    if (btn) {
      btn.textContent = 'SCAN';
      btn.disabled = false;
    }
    if (chrome.runtime.lastError || !res?.ok || !res.token) {
      const errMsg = res?.error || 'Scanner unavailable right now.';
      if (card) card.innerHTML = `<div class="empty-state"><p class="empty-desc" style="color:#f87171">${esc(errMsg)}</p></div>`;
      setYuzuLine(errMsg, 'pout');
      return;
    }
    renderScanCard(res.token);
    renderRecentScans();
    setYuzuLine(`${res.token.symbol}: ${res.token.verdict}`, res.token.pose || 'peace');
  });
}

document.getElementById('btn-scan-go')?.addEventListener('click', () => triggerTokenScan());
document.getElementById('scan-input')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') triggerTokenScan();
});

function probeActiveTabContext() {
  try {
    chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
      void chrome.runtime.lastError;
      const tab = tabs?.[0];
      const url = tab?.url || '';
      const isRestrictedUrl =
        url && (!/^https?:\/\//i.test(url) || /chromewebstore\.google\.com|chrome\.google\.com\/webstore/i.test(url));
      if (!tab?.id || isRestrictedUrl) return;
      chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_CONTEXT' }, (ctx) => {
        const sendErr = chrome.runtime.lastError;
        if (sendErr || !ctx?.ok) return;
        const items = [
          ...(ctx.detectedCAs || []).map((ca) => ({ label: shortCA(ca), q: ca })),
          ...(ctx.detectedTickers || []).slice(0, 4).map((t) => ({ label: t, q: t })),
        ];
        const box = document.getElementById('page-detected-box');
        const wrap = document.getElementById('page-detected-chips');
        if (box && wrap && items.length) {
          box.style.display = 'flex';
          wrap.innerHTML = items
            .slice(0, 6)
            .map((it) => `<button class="chip" data-page-q="${esc(it.q)}">${esc(it.label)}</button>`)
            .join('');
          wrap.querySelectorAll('button[data-page-q]').forEach((b) => {
            b.addEventListener('click', () => triggerTokenScan(b.getAttribute('data-page-q')));
          });
        }
      });
    });
  } catch { }
}

// =========================================================================
// TAB 3: ACTIVITY (FOCUS TIMER & LOCAL SCREEN-TIME BREAKDOWN)
// =========================================================================
const CAT_META = [
  { key: 'work', label: 'Development & Work', color: '#9be8ff' },
  { key: 'crypto', label: 'Markets & Charts', color: '#c8ff78' },
  { key: 'social', label: 'Social & Feeds', color: '#e2e8f0' },
  { key: 'media', label: 'Video & Media', color: '#64748b' },
  { key: 'other', label: 'General Web', color: '#475569' },
];

let focusTickInterval = null;

function syncFocusTimerUI(focusState, todayFocus) {
  const disp = document.getElementById('focus-timer-display');
  const btn = document.getElementById('btn-focus-toggle');
  const modeLbl = document.getElementById('focus-mode-lbl');
  const streakLbl = document.getElementById('focus-streak-lbl');

  if (streakLbl) {
    const sess = todayFocus?.sessions || 0;
    const mins = todayFocus?.minutes || 0;
    streakLbl.textContent = `Completed today: ${sess} ${sess === 1 ? 'session' : 'sessions'} (${mins}m)`;
  }

  if (focusTickInterval) {
    clearInterval(focusTickInterval);
    focusTickInterval = null;
  }

  if (focusState?.active && focusState.endsAt > Date.now()) {
    if (btn) btn.textContent = 'STOP SESSION';
    if (modeLbl) modeLbl.textContent = focusState.mode === 'break' ? 'FOCUS TIMER // BREAK' : 'FOCUS TIMER // ACTIVE';

    const tick = () => {
      const rem = Math.max(0, Math.ceil((focusState.endsAt - Date.now()) / 1000));
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      if (disp) disp.textContent = `${mm}:${ss}`;
      if (rem <= 0) {
        clearInterval(focusTickInterval);
        renderFocusAndWebStats();
      }
    };
    tick();
    focusTickInterval = setInterval(tick, 1000);
  } else {
    if (btn) btn.textContent = selectedFocusMode === 'break' ? 'START BREAK' : 'START SESSION';
    if (modeLbl) modeLbl.textContent = selectedFocusMode === 'break' ? 'FOCUS TIMER // BREAK' : 'FOCUS TIMER // READY';
    if (disp) disp.textContent = `${String(selectedFocusMin).padStart(2, '0')}:00`;
  }
}

async function renderFocusAndWebStats() {
  const key = todayKey();
  const st = await chrome.storage.local.get(['webStats', 'focusState', 'focusStats']);
  const todayFocus = st.focusStats?.[key] || { sessions: 0, minutes: 0 };
  syncFocusTimerUI(st.focusState, todayFocus);

  const day = st.webStats?.[key] || {
    totalSec: 0,
    domains: {},
    categories: { work: 0, crypto: 0, social: 0, media: 0, other: 0 },
  };

  const totalEl = document.getElementById('web-total-time');
  const totalSec = Math.max(0, day.totalSec || 0);
  const workShare = totalSec > 0 ? Math.round(((day.categories?.work || 0) / totalSec) * 100) : 0;
  if (totalEl) {
    totalEl.textContent = totalSec > 0 ? `${fmtDuration(totalSec)} (${workShare}% Work)` : '0m tracked';
  }

  const stackBar = document.getElementById('cat-stack-bar');
  const legend = document.getElementById('cat-legend');
  if (stackBar && legend) {
    if (totalSec === 0) {
      stackBar.innerHTML = `<span style="width:100%;background:rgba(255,255,255,0.08)"></span>`;
      legend.innerHTML = CAT_META.slice(0, 4)
        .map(
          (c) =>
            `<div class="cat-item"><span><i class="cat-swatch" style="background:${c.color}"></i>${c.label}</span><b>0m</b></div>`
        )
        .join('');
    } else {
      stackBar.innerHTML = CAT_META.map((c) => {
        const val = day.categories?.[c.key] || 0;
        const pct = (val / totalSec) * 100;
        return pct > 0 ? `<span style="width:${pct.toFixed(1)}%;background:${c.color}"></span>` : '';
      }).join('');
      legend.innerHTML = CAT_META.filter((c) => (day.categories?.[c.key] || 0) > 0 || c.key !== 'other')
        .slice(0, 4)
        .map((c) => {
          const val = day.categories?.[c.key] || 0;
          return `<div class="cat-item"><span><i class="cat-swatch" style="background:${c.color}"></i>${c.label}</span><b>${fmtDuration(val)}</b></div>`;
        })
        .join('');
    }
  }

  const domList = document.getElementById('top-domains-list');
  if (domList) {
    const entries = Object.entries(day.domains || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!entries.length) {
      domList.innerHTML = `<p class="hint-line">Active tab time is tallied locally in browser storage as you browse.</p>`;
    } else {
      const maxSec = entries[0][1] || 1;
      domList.innerHTML = entries
        .map(([host, sec], idx) => {
          const w = Math.max(5, Math.round((sec / maxSec) * 100));
          const rank = String(idx + 1).padStart(2, '0');
          return `<div class="domain-row">
            <div class="domain-meta"><span><span class="muted-mono">${rank}</span> <b>${esc(host)}</b></span><span>${fmtDuration(sec)}</span></div>
            <div class="domain-bar-bg"><div class="domain-bar-fill" style="width:${w}%"></div></div>
          </div>`;
        })
        .join('');
    }
  }
}

document.querySelectorAll('button[data-fmin]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('button[data-fmin]').forEach((b) => b.classList.toggle('active', b === btn));
    selectedFocusMin = parseInt(btn.getAttribute('data-fmin') || '25', 10);
    selectedFocusMode = btn.getAttribute('data-fmode') || 'focus';
    chrome.storage.local.get(['focusState', 'focusStats']).then((st) => {
      if (!st.focusState?.active) {
        syncFocusTimerUI(null, st.focusStats?.[todayKey()]);
      }
    });
  });
});

document.getElementById('btn-focus-toggle')?.addEventListener('click', async () => {
  const { focusState } = await chrome.storage.local.get('focusState');
  if (focusState?.active && focusState.endsAt > Date.now()) {
    chrome.runtime.sendMessage({ type: 'FOCUS_STOP' }, () => {
      void chrome.runtime.lastError;
      renderFocusAndWebStats();
      setYuzuLine('Session stopped. Ready when you want to resume.', 'shy');
    });
  } else {
    chrome.runtime.sendMessage({ type: 'FOCUS_START', minutes: selectedFocusMin, mode: selectedFocusMode }, () => {
      void chrome.runtime.lastError;
      renderFocusAndWebStats();
      setYuzuLine(
        selectedFocusMode === 'break'
          ? `5-minute break started.`
          : `Focus timer set for ${selectedFocusMin} minutes.`,
        'dance'
      );
    });
  }
});

document.getElementById('btn-reset-webstats')?.addEventListener('click', async () => {
  const key = todayKey();
  const { webStats = {} } = await chrome.storage.local.get('webStats');
  delete webStats[key];
  await chrome.storage.local.set({ webStats });
  renderFocusAndWebStats();
});

// =========================================================================
// TAB 4: LOCAL TOOLS (ANY-COIN CONVERTER, R:R SIZER & NOTES)
// =========================================================================
const convSymSel = document.getElementById('conv-sym');
const convCoinInp = document.getElementById('conv-coin');
const convUsdInp = document.getElementById('conv-usd');

function getSelectedConvPrice() {
  const sym = convSymSel?.value || 'SOL';
  const c = currentMarket.find((m) => m.sym === sym);
  return { sym, price: Number(c?.price) || 0 };
}

function syncConverterRate() {
  const { sym, price } = getSelectedConvPrice();
  const rateEl = document.getElementById('calc-coin-rate');
  if (rateEl && price > 0) rateEl.textContent = `1 ${sym} = ${fmtPrice(price)}`;
  if (convCoinInp && convUsdInp && price > 0 && document.activeElement !== convUsdInp) {
    const qty = parseFloat(convCoinInp.value || '1') || 0;
    convUsdInp.value = (qty * price).toFixed(2);
  }
}

convSymSel?.addEventListener('change', syncConverterRate);
convCoinInp?.addEventListener('input', () => {
  const { price } = getSelectedConvPrice();
  if (price > 0 && convUsdInp) {
    convUsdInp.value = ((parseFloat(convCoinInp.value || '0') || 0) * price).toFixed(2);
  }
});
convUsdInp?.addEventListener('input', () => {
  const { price } = getSelectedConvPrice();
  if (price > 0 && convCoinInp) {
    convCoinInp.value = ((parseFloat(convUsdInp.value || '0') || 0) / price).toFixed(4);
  }
});

function recalcPnL() {
  const size = parseFloat(document.getElementById('pnl-size')?.value || '0') || 0;
  const entry = parseFloat(document.getElementById('pnl-entry')?.value || '0') || 0;
  const target = parseFloat(document.getElementById('pnl-target')?.value || '0') || 0;
  const stop = parseFloat(document.getElementById('pnl-stop')?.value || '0') || 0;
  const outTarget = document.getElementById('pnl-result');
  const outRisk = document.getElementById('pnl-risk');
  const rrBadge = document.getElementById('rr-badge');

  if (entry <= 0 || size <= 0 || target <= 0) {
    if (outTarget) outTarget.textContent = 'TARGET: —';
    if (outRisk) outRisk.textContent = 'STOP: —';
    if (rrBadge) rrBadge.textContent = 'R:R —';
    return;
  }

  // Auto-detect LONG vs SHORT setup (if Target < Entry, trader is sizing a SHORT)
  const isShort = target < entry;
  const dirMul = isShort ? -1 : 1;

  const targetRoi = (((target - entry) * dirMul) / entry) * 100;
  const targetUsd = size * (targetRoi / 100);
  const tSign = targetRoi >= 0 ? '+' : '-';
  if (outTarget) {
    outTarget.textContent = `TARGET: ${tSign}${Math.abs(targetRoi).toFixed(1)}% (${tSign}$${Math.abs(targetUsd).toFixed(2)})`;
  }

  const stopRoi = stop > 0 ? (((stop - entry) * dirMul) / entry) * 100 : 0;
  const stopUsd = size * (stopRoi / 100);
  const sSign = stopRoi >= 0 ? '+' : '-';
  if (outRisk) {
    outRisk.textContent =
      stop > 0 ? `STOP: ${sSign}${Math.abs(stopRoi).toFixed(1)}% (${sSign}$${Math.abs(stopUsd).toFixed(2)})` : 'STOP: —';
  }

  const rewardAbs = Math.abs(target - entry);
  const riskAbs = stop > 0 ? Math.abs(entry - stop) : 0;
  const sideLbl = isShort ? 'SHORT · ' : 'LONG · ';
  if (rrBadge) {
    rrBadge.textContent = riskAbs > 0 ? `${sideLbl}R:R 1 : ${(rewardAbs / riskAbs).toFixed(2)}` : `${sideLbl}R:R —`;
  }
}
['pnl-size', 'pnl-entry', 'pnl-target', 'pnl-stop'].forEach((id) => {
  document.getElementById(id)?.addEventListener('input', recalcPnL);
});
recalcPnL();

const alphaNotesEl = document.getElementById('alpha-notes');
const persistNotesNow = () => {
  if (alphaNotesEl) {
    chrome.storage.local.set({ alphaNotes: alphaNotesEl.value });
  }
};
alphaNotesEl?.addEventListener('input', persistNotesNow);
alphaNotesEl?.addEventListener('change', persistNotesNow);
window.addEventListener('pagehide', persistNotesNow);
document.getElementById('btn-copy-notes')?.addEventListener('click', (e) => {
  if (alphaNotesEl?.value) {
    navigator.clipboard?.writeText(alphaNotesEl.value);
    e.currentTarget.textContent = 'COPIED';
    setTimeout(() => (e.currentTarget.textContent = 'COPY'), 1200);
  }
});
document.getElementById('btn-clear-notes')?.addEventListener('click', () => {
  if (alphaNotesEl) alphaNotesEl.value = '';
  chrome.storage.local.set({ alphaNotes: '' });
});

// =========================================================================
// CONTEXT MENU & INLINE X BADGE HANDOFF
// =========================================================================
async function consumePendingAction(action) {
  if (!action || Date.now() - (action.ts || 0) > 60000) return;
  await chrome.storage.local.remove('pendingAction');
  if (action.type === 'scan' && action.query) {
    switchTab('scan');
    triggerTokenScan(action.query);
  }
}

chrome.storage.onChanged.addListener((changes) => {
  if (changes.pendingAction?.newValue) {
    consumePendingAction(changes.pendingAction.newValue);
  }
  if (changes.priceAlerts) {
    renderPriceAlerts();
  }
  if (changes.trackedWalletSnap?.newValue) {
    renderWalletHoldings(changes.trackedWalletSnap.newValue);
  }
});

// =========================================================================
// INITIAL BOOT & REFRESH
// =========================================================================
function requestRefresh() {
  const btn = document.getElementById('btn-refresh');
  btn?.classList.add('spinning');

  let settled = false;
  const finish = async (resp) => {
    if (settled) return;
    settled = true;
    clearTimeout(watchdog);
    btn?.classList.remove('spinning');
    if (resp?.ok && resp.market?.length) {
      renderPulse(resp.market, resp.source, resp.updatedAt, resp.fearGreed, resp.solNetwork, resp.badgeSym);
      renderPriceAlerts();
      if (currentScanToken) renderScanCard(currentScanToken);
      return;
    }
    try {
      const stored = await chrome.storage.local.get(['market', 'source', 'updatedAt', 'fearGreed', 'solNetwork', 'badgeSym']);
      if (stored.market?.length) {
        renderPulse(stored.market, stored.source, stored.updatedAt, stored.fearGreed, stored.solNetwork, stored.badgeSym);
      } else {
        setYuzuLine('Market feed unreachable. Click REFRESH to retry.');
      }
    } catch { }
  };

  const watchdog = setTimeout(() => finish(null), 5000);
  try {
    chrome.runtime.sendMessage({ type: 'REFRESH_MARKET' }, (resp) => {
      if (chrome.runtime.lastError) finish(null);
      else finish(resp);
    });
  } catch {
    finish(null);
  }
}

const btnWidget = document.getElementById('btn-widget');
const btnAlerts = document.getElementById('btn-alerts');

chrome.storage.local
  .get([
    'widgetEnabled',
    'alertsEnabled',
    'market',
    'source',
    'updatedAt',
    'fearGreed',
    'solNetwork',
    'badgeSym',
    'userBags',
    'trackedWalletSnap',
    'trackedWalletAddr',
    'lastScan',
    'yuzuStageSizeV2',
    'yuzuMiniCam',
    'yuzuMiniOutfit',
    'alphaNotes',
    'pendingAction',
  ])
  .then((st) => {
    const wOn = st.widgetEnabled !== false;
    const aOn = st.alertsEnabled !== false;
    if (btnWidget) {
      btnWidget.textContent = wOn ? 'X BADGES & OVERLAY: ON' : 'X BADGES & OVERLAY: OFF';
      btnWidget.classList.toggle('off', !wOn);
    }
    if (btnAlerts) {
      btnAlerts.textContent = aOn ? 'ALERTS: ON' : 'ALERTS: OFF';
      btnAlerts.classList.toggle('off', !aOn);
    }

    currentBadgeSym = st.badgeSym || 'SOL';
    currentUserBags = st.userBags || {};
    if (st.trackedWalletAddr && walletAddrInput) {
      walletAddrInput.value = st.trackedWalletAddr === 'DEMO' ? 'DEMO PORTFOLIO (LIVE MARKET PRICING)' : st.trackedWalletAddr;
    }
    if (st.trackedWalletSnap) renderWalletHoldings(st.trackedWalletSnap);
    renderSavedWallets();

    if (st.yuzuMiniCam) {
      const idx = CAM_MODES.findIndex((c) => c.key === st.yuzuMiniCam);
      if (idx >= 0) {
        camModeIdx = idx;
        if (btnStageCam) btnStageCam.textContent = CAM_MODES[idx].label;
      }
    }

    if (st.yuzuMiniOutfit) {
      const oIdx = OUTFIT_MODES.findIndex((o) => o.key === st.yuzuMiniOutfit);
      if (oIdx >= 0) {
        outfitModeIdx = oIdx;
        if (btnStageOutfit) btnStageOutfit.textContent = OUTFIT_MODES[oIdx].label;
      }
    } else if (btnStageOutfit) {
      btnStageOutfit.textContent = OUTFIT_MODES[0].label;
    }

    applyStageVisibility(st.yuzuStageSizeV2 !== 'compact');

    if (alphaNotesEl && st.alphaNotes) alphaNotesEl.value = st.alphaNotes;
    if (st.market?.length) {
      renderPulse(st.market, st.source, st.updatedAt, st.fearGreed, st.solNetwork, currentBadgeSym);
    } else {
      initPortfolioEditor();
      renderWalletHoldings(st.trackedWalletSnap || null);
    }
    if (st.lastScan) renderScanCard(st.lastScan);
    renderPriceAlerts();
    renderRecentScans();
    renderFocusAndWebStats();
    probeActiveTabContext();
    if (st.pendingAction) consumePendingAction(st.pendingAction);
    requestRefresh();
  });

btnWidget?.addEventListener('click', async () => {
  const { widgetEnabled } = await chrome.storage.local.get('widgetEnabled');
  const next = widgetEnabled === false;
  await chrome.storage.local.set({ widgetEnabled: next });
  btnWidget.textContent = next ? 'X BADGES & OVERLAY: ON' : 'X BADGES & OVERLAY: OFF';
  btnWidget.classList.toggle('off', !next);
});

btnAlerts?.addEventListener('click', async () => {
  const { alertsEnabled } = await chrome.storage.local.get('alertsEnabled');
  const next = alertsEnabled === false;
  await chrome.storage.local.set({ alertsEnabled: next });
  btnAlerts.textContent = next ? 'ALERTS: ON' : 'ALERTS: OFF';
  btnAlerts.classList.toggle('off', !next);
});

document.getElementById('btn-refresh')?.addEventListener('click', requestRefresh);
