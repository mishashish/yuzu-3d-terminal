import { TOKEN } from './config.js';

const $ = (s) => document.querySelector(s);

function fmtCompact(n) {
  if (!n || Number.isNaN(n)) return '—';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n.toFixed(0);
}

function showToast(msg) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(window.__yuzuV2Toast);
  window.__yuzuV2Toast = setTimeout(() => t.classList.remove('show'), 2800);
}

export function initV2Features(stage) {
  let holderBalance = 0;
  let holderTier = 'VISITOR'; // VISITOR | HOLDER | WHALE
  let vipDemoTimer = null;
  let lastPrice = 0;
  let lastBuys = 0;
  let liveStats = { mcap: 0, vol1h: 0, buys: 0, sells: 0, priceUsd: '—', change1h: 0 };

  // =========================================================================
  // 1. LIVE ON-CHAIN PUMP-REACTION ENGINE (DexScreener polling + ⚡ PUMP FX)
  // =========================================================================
  const rayBar = $('#v2-ray-bar');
  const rayPctEl = $('#v2-ray-pct');
  const volEl = $('#v2-vol-1h');
  const txEl = $('#v2-tx-1h');
  const pulseTag = $('#v2-pump-tag');

  async function pollPumpStats() {
    if (!TOKEN.contractAddress) return;
    try {
      const r = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${TOKEN.contractAddress}`);
      const data = await r.json();
      const pair = data.pairs?.[0];
      if (!pair) return;

      const price = Number(pair.priceUsd || 0);
      const mcap = Number(pair.marketCap || pair.fdv || 0);
      const vol1h = Number(pair.volume?.h1 || pair.volume?.h24 || 0);
      const buys = Number(pair.txns?.h1?.buys || 0);
      const sells = Number(pair.txns?.h1?.sells || 0);
      const ch1h = Number(pair.priceChange?.h1 || pair.priceChange?.h24 || 0);

      liveStats = { mcap, vol1h, buys, sells, priceUsd: pair.priceUsd || '—', change1h: ch1h };

      // Pump.fun Raydium graduation target (~$69K MC)
      const gradPct = Math.min(100, Math.max(4, Math.round((mcap / 69000) * 100)));
      if (rayBar) rayBar.style.width = `${gradPct}%`;
      if (rayPctEl) rayPctEl.textContent = `${gradPct}%`;
      if (volEl) volEl.textContent = fmtCompact(vol1h);
      if (txEl) txEl.textContent = `${buys}B / ${sells}S`;

      if (pulseTag) {
        if (ch1h >= 15) {
          pulseTag.textContent = `PUMPING +${ch1h.toFixed(0)}%`;
          pulseTag.className = 'v2-tag pump';
        } else if (ch1h >= 0) {
          pulseTag.textContent = `GREEN +${ch1h.toFixed(0)}%`;
          pulseTag.className = 'v2-tag green';
        } else {
          pulseTag.textContent = `ACCUMULATING`;
          pulseTag.className = 'v2-tag';
        }
      }

      // Auto-trigger 3D Pump FX when new buys jump or price spikes > 2.5% since last poll!
      if (lastPrice > 0 && (price > lastPrice * 1.025 || (lastBuys > 0 && buys >= lastBuys + 3))) {
        stage.triggerPumpFX(`🚀 NEW $${TOKEN.ticker} BUY WAVE! (${fmtCompact(mcap)} MC)`);
        showToast(`🚀 $${TOKEN.ticker} PUMP DETECTED! (${fmtCompact(mcap)} MC)`);
      }
      lastPrice = price;
      lastBuys = buys;
    } catch { }
  }

  pollPumpStats();
  setInterval(pollPumpStats, 15000);

  $('#btn-v2-pump-fx')?.addEventListener('click', () => {
    stage.triggerPumpFX(`🚀 WHALE BUY MODE! $${TOKEN.ticker} TO RAYDIUM!`);
    showToast(`⚡ PUMP FX ACTIVATED — $${TOKEN.ticker} LIVE REACTION`);
  });

  // =========================================================================
  // 2. HOLDER VIP TIERS & ON-CHAIN UTILITY (VISITOR / HOLDER 100K+ / WHALE 1M+)
  // =========================================================================
  const tierBadge = $('#v2-tier-badge');
  const tierHint = $('#v2-tier-hint');

  function updateTierUI() {
    if (holderBalance >= 1_000_000) {
      holderTier = 'WHALE';
      if (tierBadge) {
        tierBadge.textContent = '👑 WHALE TIER';
        tierBadge.className = 'v2-tier whale';
      }
      if (tierHint) tierHint.textContent = `${Math.round(holderBalance).toLocaleString()} $${TOKEN.ticker} · ALL VIP MODES UNLOCKED`;
    } else if (holderBalance >= 100_000) {
      holderTier = 'HOLDER';
      if (tierBadge) {
        tierBadge.textContent = '✦ HOLDER TIER';
        tierBadge.className = 'v2-tier holder';
      }
      if (tierHint) tierHint.textContent = `${Math.round(holderBalance).toLocaleString()} $${TOKEN.ticker} · GOLD & OVERDRIVE UNLOCKED`;
    } else {
      holderTier = 'VISITOR';
      if (tierBadge) {
        tierBadge.textContent = 'VISITOR · 15S VIP DEMO';
        tierBadge.className = 'v2-tier';
      }
      if (tierHint) tierHint.textContent = `HOLD 100K $${TOKEN.ticker} FOR HOLDER · 1M FOR WHALE VIP`;
    }
  }

  window.addEventListener('yuzu:holder', (e) => {
    holderBalance = Number(e.detail?.balance || 0);
    updateTierUI();
    if (holderTier !== 'VISITOR') {
      stage.triggerPumpFX(`✨ WELCOME ${holderTier}! VIP MODES UNLOCKED`);
      showToast(`✦ ${holderTier} VERIFIED ON-CHAIN!`);
    }
  });
  updateTierUI();

  document.querySelectorAll('[data-vip-aura]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.vipAura;
      document.querySelectorAll('[data-vip-aura]').forEach((b) => b.classList.toggle('active', b === btn));

      if (mode === 'normal') {
        clearTimeout(vipDemoTimer);
        stage.setVipAura('normal');
        return;
      }

      const required = mode === 'vip' ? 'WHALE' : 'HOLDER';
      const unlocked =
        holderTier === 'WHALE' || (holderTier === 'HOLDER' && required === 'HOLDER');

      clearTimeout(vipDemoTimer);
      stage.setVipAura(mode);

      if (unlocked) {
        showToast(`✦ ${mode.toUpperCase()} VIP AURA ACTIVE`);
      } else {
        showToast(`✨ 15s VIP Preview — Hold ${required === 'WHALE' ? '1M' : '100K'} $${TOKEN.ticker} to unlock forever`);
        vipDemoTimer = setTimeout(() => {
          stage.setVipAura('normal');
          document.querySelectorAll('[data-vip-aura]').forEach((b) => b.classList.toggle('active', b.dataset.vipAura === 'normal'));
          showToast(`VIP Preview ended — Connect wallet with $${TOKEN.ticker} to unlock ✦`);
        }, 15000);
      }
    });
  });

  // =========================================================================
  // 3. LIVE AI VOICE CALL WITH YUZU (Microphone -> Groq AI -> Spoken Reply)
  // =========================================================================
  const micBtn = $('#btn-v2-mic');
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  let listening = false;

  if (micBtn) {
    if (!SpeechRec) {
      micBtn.title = 'Voice input requires Chrome / Safari';
    }
    micBtn.addEventListener('click', () => {
      if (!SpeechRec) {
        showToast('Voice mic requires Chrome, Edge, or Safari');
        return;
      }
      if (listening && rec) {
        try { rec.stop(); } catch { }
        return;
      }
      // Make sure voice reply is enabled so Yuzu speaks back!
      const voiceToggle = $('#btn-voice');
      if (voiceToggle && voiceToggle.textContent.includes('OFF')) {
        voiceToggle.click();
      }
      rec = new SpeechRec();
      rec.lang = navigator.language?.startsWith('ru') ? 'ru-RU' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        listening = true;
        micBtn.classList.add('listening');
        micBtn.textContent = '● REC';
        showToast('🎙 Listening… speak to Yuzu now');
      };
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          const input = $('#chat-input');
          const form = $('#chat-form');
          if (input && form) {
            input.value = transcript;
            form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
          }
        }
      };
      rec.onerror = (ev) => {
        if (ev.error !== 'aborted') showToast(`Mic error: ${ev.error}`);
      };
      rec.onend = () => {
        listening = false;
        micBtn.classList.remove('listening');
        micBtn.textContent = '🎙';
      };
      try {
        rec.start();
      } catch {
        listening = false;
      }
    });
  }

  // =========================================================================
  // 4. VIRAL 3D HOLDER PHOTO CARD GENERATOR (📸 SNAP CARD -> PNG / POST TO X)
  // =========================================================================
  const snapOverlay = $('#snap-overlay');
  const snapImg = $('#snap-preview-img');
  const snapDownload = $('#btn-snap-download');
  const snapShareX = $('#btn-snap-x');
  let latestSnapUrl = '';

  async function buildViralHolderCard() {
    const W = 1200;
    const H = 675;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    // Deep obsidian cyber-luxury backdrop
    const bg = ctx.createRadialGradient(W * 0.65, H * 0.42, 40, W * 0.5, H * 0.5, W * 0.78);
    bg.addColorStop(0, '#161428');
    bg.addColorStop(0.5, '#090910');
    bg.addColorStop(1, '#040407');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle neon grid
    ctx.strokeStyle = 'rgba(114, 231, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Draw live 3D Yuzu snapshot cleanly on the right side
    try {
      const snap3d = stage.captureCanvasDataUrl();
      await new Promise((res) => {
        const im = new Image();
        im.onload = () => {
          const scale = Math.max((W * 0.72) / im.width, H / im.height);
          const dw = im.width * scale;
          const dh = im.height * scale;
          const dx = W * 0.68 - dw / 2;
          const dy = H * 0.5 - dh / 2;
          ctx.drawImage(im, dx, dy, dw, dh);
          res();
        };
        im.onerror = res;
        im.src = snap3d;
      });
    } catch { }

    // Left editorial vignette so typography pops
    const vig = ctx.createLinearGradient(0, 0, W * 0.56, 0);
    vig.addColorStop(0, 'rgba(5, 5, 8, 0.94)');
    vig.addColorStop(0.75, 'rgba(5, 5, 8, 0.72)');
    vig.addColorStop(1, 'rgba(5, 5, 8, 0)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W * 0.6, H);

    // Draw official chrome star logo at top-left
    try {
      await new Promise((res) => {
        const logo = new Image();
        logo.crossOrigin = 'anonymous';
        logo.onload = () => {
          ctx.drawImage(logo, 52, 46, 68, 68);
          res();
        };
        logo.onerror = res;
        logo.src = '/yuzu-logo.png?v=6';
      });
    } catch { }

    // Brand header
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 34px "Space Grotesk", sans-serif';
    ctx.fillText(`$${TOKEN.ticker}®`, 134, 88);
    ctx.fillStyle = '#B8FF65';
    ctx.font = '600 14px "IBM Plex Mono", monospace';
    ctx.fillText('LIVE 3D AI COMPANION · SOLANA', 134, 112);

    // Big headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 58px "Space Grotesk", sans-serif';
    ctx.fillText(holderTier === 'WHALE' ? 'WHALE ACCESS' : holderTier === 'HOLDER' ? 'VERIFIED HOLDER' : 'YUZU TERMINAL', 52, 232);

    // Tier pill
    const tierColor = holderTier === 'WHALE' ? '#FFD76A' : holderTier === 'HOLDER' ? '#B8FF65' : '#FF8BCB';
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = tierColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(52, 260, 290, 46, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tierColor;
    ctx.font = '700 18px "IBM Plex Mono", monospace';
    ctx.fillText(
      holderTier === 'WHALE' ? '👑 WHALE TIER · VIP' : holderTier === 'HOLDER' ? '✦ HOLDER TIER · VIP' : '✦ LIVE 3D SNAPSHOT',
      74,
      289
    );

    // Live stats cards
    const bondText = $('#bond-rank')?.textContent?.trim() || 'LVL 1 · STRANGER';
    const cards = [
      { k: 'LIVE MCAP', v: liveStats.mcap ? fmtCompact(liveStats.mcap) : 'LIVE ON SOLANA', c: '#B8FF65' },
      { k: '1H VOLUME', v: liveStats.vol1h ? fmtCompact(liveStats.vol1h) : 'ACTIVE', c: '#72E7FF' },
      { k: 'BOND RANK', v: bondText, c: '#FF8BCB' },
    ];
    cards.forEach((card, i) => {
      const y = 336 + i * 74;
      ctx.fillStyle = 'rgba(14, 16, 24, 0.88)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(52, y, 420, 58, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = card.c;
      ctx.fillRect(52, y + 10, 4, 38);

      ctx.fillStyle = 'rgba(217, 217, 232, 0.65)';
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.fillText(card.k, 72, y + 25);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.fillText(card.v, 72, y + 48);
    });

    // Footer with CA & URL
    ctx.fillStyle = 'rgba(217, 217, 232, 0.55)';
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText(`CA: ${TOKEN.contractAddress || 'LAUNCHING SOON'}`, 52, 608);
    ctx.fillStyle = '#72E7FF';
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillText('YUZUAI.SITE  ·  X.COM/GIRL_YUZU_', 52, 636);

    // Outer metallic border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

    return c.toDataURL('image/png');
  }

  const openSnapCard = async () => {
    showToast('📸 Generating 3D Holder Card…');
    latestSnapUrl = await buildViralHolderCard();
    if (snapImg) snapImg.src = latestSnapUrl;
    snapOverlay?.classList.add('open');
  };

  $('#btn-v2-snap')?.addEventListener('click', openSnapCard);
  $('#btn-nav-snap')?.addEventListener('click', openSnapCard);
  $('#btn-close-snap')?.addEventListener('click', () => snapOverlay?.classList.remove('open'));
  snapOverlay?.addEventListener('click', (e) => {
    if (e.target === snapOverlay) snapOverlay.classList.remove('open');
  });

  snapDownload?.addEventListener('click', () => {
    if (!latestSnapUrl) return;
    const a = document.createElement('a');
    a.href = latestSnapUrl;
    a.download = `yuzuai-${holderTier.toLowerCase()}-card.png`;
    a.click();
    showToast('✦ 3D Card downloaded — attach to your X post!');
  });

  snapShareX?.addEventListener('click', () => {
    const text =
      `Just snapped my live 3D $${TOKEN.ticker} companion card ✦\n\n` +
      `Real-time 3D AI + voice + Solana terminal already live.\n\n` +
      `CA: ${TOKEN.contractAddress}\n` +
      `🌐 https://yuzuai.site/`;
    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });
}
