import { TOKEN } from './config.js';

const $ = (s) => document.querySelector(s);

function fmtCompact(n) {
  if (!n || Number.isNaN(n)) return '—';
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n.toFixed(0);
}

function fmtPriceShort(v) {
  const n = Number(v);
  if (!n || Number.isNaN(n)) return '—';
  if (n >= 1000) return '$' + Math.round(n).toLocaleString('en-US');
  if (n >= 1) return '$' + n.toFixed(3);
  if (n >= 0.001) return '$' + n.toFixed(5);
  return '$' + n.toFixed(8).replace(/0+$/, '');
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
  // 1. LIVE ON-CHAIN PUMP-REACTION ENGINE (DexScreener polling + PUMP FX)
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

      const gradPct = Math.min(100, Math.max(4, Math.round((mcap / 69000) * 100)));
      if (rayBar) rayBar.style.width = `${gradPct}%`;
      if (rayPctEl) rayPctEl.textContent = `${gradPct}%`;
      if (volEl) volEl.textContent = fmtCompact(vol1h);
      if (txEl) txEl.textContent = `${buys}B / ${sells}S`;

      if (pulseTag) {
        if (ch1h >= 15) {
          pulseTag.textContent = `PUMP +${ch1h.toFixed(0)}%`;
          pulseTag.className = 'v2-tag pump';
        } else if (ch1h >= 0) {
          pulseTag.textContent = `GREEN +${ch1h.toFixed(0)}%`;
          pulseTag.className = 'v2-tag green';
        } else {
          pulseTag.textContent = 'ACCUMULATING';
          pulseTag.className = 'v2-tag';
        }
      }

      if (lastPrice > 0 && (price > lastPrice * 1.025 || (lastBuys > 0 && buys >= lastBuys + 3))) {
        stage.triggerPumpFX(`BUY WAVE DETECTED // $${TOKEN.ticker} ${fmtCompact(mcap)} MC`);
        showToast(`BUY WAVE // $${TOKEN.ticker} (${fmtCompact(mcap)} MC)`);
      }
      lastPrice = price;
      lastBuys = buys;
    } catch { }
  }

  pollPumpStats();
  setInterval(pollPumpStats, 15000);

  $('#btn-v2-pump-fx')?.addEventListener('click', () => {
    stage.triggerPumpFX(`PUMP FX ACTIVE // $${TOKEN.ticker}`);
    showToast(`PUMP FX // $${TOKEN.ticker} LIVE REACTION`);
  });

  // =========================================================================
  // 2. AUDIO SYNC // 60 FPS REALTIME FFT AUDIO-REACTIVE 3D ENGINE
  // =========================================================================
  const audioBtn = $('#btn-v2-audio');
  let audioCtx = null;
  let audioStream = null;
  let audioRaf = 0;

  function stopAudioSync() {
    if (audioRaf) cancelAnimationFrame(audioRaf);
    audioRaf = 0;
    if (audioStream) {
      audioStream.getTracks().forEach((t) => t.stop());
      audioStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => { });
      audioCtx = null;
    }
    stage.setAudioLevel(0, 0);
    if (audioBtn) {
      audioBtn.classList.remove('active');
      audioBtn.textContent = 'AUDIO SYNC';
    }
  }

  audioBtn?.addEventListener('click', async () => {
    if (audioStream) {
      stopAudioSync();
      showToast('AUDIO SYNC OFF');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('AUDIO SYNC REQUIRES HTTPS + MIC PERMISSION');
      return;
    }
    try {
      audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      const src = audioCtx.createMediaStreamSource(audioStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);

      audioBtn.classList.add('active');
      audioBtn.textContent = 'SYNC LIVE';
      stage.react('dance');
      showToast('AUDIO SYNC LIVE // PLAY MUSIC OR SPEAK');

      const loop = () => {
        if (!audioStream) return;
        analyser.getByteFrequencyData(bins);
        let bassSum = 0;
        for (let i = 0; i < 10; i++) bassSum += bins[i];
        let midSum = 0;
        for (let i = 10; i < 42; i++) midSum += bins[i];
        const bass = Math.min(1, bassSum / (10 * 210));
        const mid = Math.min(1, midSum / (32 * 180));
        stage.setAudioLevel(bass, mid);
        audioRaf = requestAnimationFrame(loop);
      };
      audioRaf = requestAnimationFrame(loop);
    } catch {
      stopAudioSync();
      showToast('MIC ACCESS DENIED');
    }
  });

  // =========================================================================
  // 3. ON-CHAIN 3D SOLANA TOKEN SCANNER (REAL DEXSCREENER AUDIT + LASER SCAN)
  // =========================================================================
  const scanOverlay = $('#scan-overlay');
  const scanInput = $('#scan-ca-input');
  const scanOut = $('#scan-result');

  async function runTokenScan(query) {
    const q = (query || '').trim();
    if (!q || !scanOut) return;
    scanOut.innerHTML = '<div class="scan-loading">INITIALIZING 3D LASER AUDIT...</div>';
    stage.triggerLaserScan(2.6);

    try {
      const isAddr = /^[1-9A-HJ-NP-Za-km-z]{32,48}$/.test(q);
      const url = isAddr
        ? `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(q)}`
        : `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`;
      const r = await fetch(url);
      const data = await r.json();
      const pairs = (data.pairs || []).filter((p) => p.chainId === 'solana');
      const pair = pairs[0] || (data.pairs || [])[0];
      if (!pair) {
        scanOut.innerHTML = '<div class="scan-loading">NO SOLANA PAIR FOUND FOR THIS INPUT</div>';
        return;
      }

      const sym = (pair.baseToken?.symbol || 'TOKEN').replace(/^\$+/, '');
      const addr = pair.baseToken?.address || q;
      const mcap = Number(pair.marketCap || pair.fdv || 0);
      const liq = Number(pair.liquidity?.usd || 0);
      const vol24 = Number(pair.volume?.h24 || 0);
      const vol1h = Number(pair.volume?.h1 || 0);
      const buys = Number(pair.txns?.h1?.buys || pair.txns?.h24?.buys || 0);
      const sells = Number(pair.txns?.h1?.sells || pair.txns?.h24?.sells || 0);
      const totalTx = buys + sells;
      const buyPct = totalTx > 0 ? Math.round((buys / totalTx) * 100) : 50;
      const ch24 = Number(pair.priceChange?.h24 || 0);
      const ageHrs = pair.pairCreatedAt ? Math.max(0.1, (Date.now() - pair.pairCreatedAt) / 3600000) : null;
      const ageStr = ageHrs == null ? '—' : ageHrs < 24 ? `${ageHrs.toFixed(1)}H` : `${(ageHrs / 24).toFixed(1)}D`;

      // Objective on-chain momentum & liquidity score (0-100)
      let score = 45;
      if (liq >= 25000) score += 18;
      else if (liq >= 5000) score += 10;
      else if (pair.dexId === 'pumpfun') score += 8;
      if (vol1h >= 10000) score += 15;
      else if (vol1h >= 2000) score += 8;
      if (buyPct >= 55) score += 12;
      else if (buyPct < 42) score -= 10;
      if (totalTx >= 200) score += 10;
      score = Math.max(12, Math.min(98, score));

      const verdict =
        score >= 78 ? 'STRONG MOMENTUM' :
        score >= 58 ? 'ACTIVE / WATCHLIST' :
        'HIGH VOLATILITY / EARLY';
      const verdictClass = score >= 78 ? 'good' : score >= 58 ? 'mid' : 'warn';

      scanOut.innerHTML = `
        <div class="scan-head-row">
          <div>
            <div class="scan-sym">$${sym} <span class="scan-dex">${(pair.dexId || 'SOLANA').toUpperCase()}</span></div>
            <div class="scan-addr">${addr}</div>
          </div>
          <div class="scan-score ${verdictClass}">
            <span>SCORE</span>
            <b>${score}/100</b>
          </div>
        </div>
        <div class="scan-grid">
          <div><span>PRICE</span><b>${fmtPriceShort(pair.priceUsd)}</b></div>
          <div><span>MCAP</span><b>${fmtCompact(mcap)}</b></div>
          <div><span>LIQUIDITY</span><b>${liq ? fmtCompact(liq) : 'BONDING'}</b></div>
          <div><span>1H VOL</span><b>${fmtCompact(vol1h)}</b></div>
          <div><span>24H VOL</span><b>${fmtCompact(vol24)}</b></div>
          <div><span>BUY PRESSURE</span><b>${buyPct}% (${buys}B/${sells}S)</b></div>
          <div><span>24H CHANGE</span><b class="${ch24 >= 0 ? 'up' : 'dn'}">${ch24 >= 0 ? '+' : ''}${ch24.toFixed(1)}%</b></div>
          <div><span>PAIR AGE</span><b>${ageStr}</b></div>
        </div>
        <div class="scan-verdict ${verdictClass}">VERDICT // ${verdict}</div>
        <div class="btn-row" style="margin-top:10px">
          <a class="gloss-btn gloss-pink" href="https://jup.ag/swap/SOL-${addr}" target="_blank" rel="noopener">BUY ON JUPITER</a>
          <a class="gloss-btn" href="https://dexscreener.com/solana/${addr}" target="_blank" rel="noopener">OPEN DEXSCREENER</a>
        </div>
      `;

      stage.opts.onReaction?.('happy', `SCAN COMPLETE // $${sym} SCORE ${score}/100`, stage.patCount);
    } catch {
      scanOut.innerHTML = '<div class="scan-loading">NETWORK ERROR // RETRY SCAN</div>';
    }
  }

  const openScanner = () => {
    scanOverlay?.classList.add('open');
    if (scanInput && !scanInput.value) {
      scanInput.value = TOKEN.contractAddress || '';
    }
    if (scanInput?.value) runTokenScan(scanInput.value);
  };

  $('#btn-nav-scan')?.addEventListener('click', openScanner);
  $('#btn-v2-scan')?.addEventListener('click', openScanner);
  $('#btn-close-scan')?.addEventListener('click', () => scanOverlay?.classList.remove('open'));
  scanOverlay?.addEventListener('click', (e) => {
    if (e.target === scanOverlay) scanOverlay.classList.remove('open');
  });
  $('#scan-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    runTokenScan(scanInput?.value);
  });
  document.querySelectorAll('[data-scan-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.scanPreset === 'YUZUAI' ? TOKEN.contractAddress : btn.dataset.scanPreset;
      if (scanInput) scanInput.value = val;
      runTokenScan(val);
    });
  });

  // =========================================================================
  // 4. HOLDER VIP TIERS & ON-CHAIN UTILITY (VISITOR / HOLDER 100K+ / WHALE 1M+)
  // =========================================================================
  const tierBadge = $('#v2-tier-badge');
  const tierHint = $('#v2-tier-hint');

  function updateTierUI() {
    if (holderBalance >= 1_000_000) {
      holderTier = 'WHALE';
      if (tierBadge) {
        tierBadge.textContent = 'WHALE TIER';
        tierBadge.className = 'v2-tier whale';
      }
      if (tierHint) tierHint.textContent = `${Math.round(holderBalance).toLocaleString()} $${TOKEN.ticker} // ALL VIP MODES UNLOCKED`;
    } else if (holderBalance >= 100_000) {
      holderTier = 'HOLDER';
      if (tierBadge) {
        tierBadge.textContent = 'HOLDER TIER';
        tierBadge.className = 'v2-tier holder';
      }
      if (tierHint) tierHint.textContent = `${Math.round(holderBalance).toLocaleString()} $${TOKEN.ticker} // GOLD & NEON UNLOCKED`;
    } else {
      holderTier = 'VISITOR';
      if (tierBadge) {
        tierBadge.textContent = 'VISITOR // 15S DEMO';
        tierBadge.className = 'v2-tier';
      }
      if (tierHint) tierHint.textContent = `HOLD 100K $${TOKEN.ticker} FOR HOLDER / 1M FOR WHALE VIP`;
    }
  }

  window.addEventListener('yuzu:holder', (e) => {
    holderBalance = Number(e.detail?.balance || 0);
    updateTierUI();
    if (holderTier !== 'VISITOR') {
      stage.triggerPumpFX(`${holderTier} VERIFIED // VIP MODES UNLOCKED`);
      showToast(`${holderTier} VERIFIED ON-CHAIN`);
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
      const unlocked = holderTier === 'WHALE' || (holderTier === 'HOLDER' && required === 'HOLDER');

      clearTimeout(vipDemoTimer);
      stage.setVipAura(mode);

      if (unlocked) {
        showToast(`${mode.toUpperCase()} VIP AURA ACTIVE`);
      } else {
        showToast(`15S VIP PREVIEW // HOLD ${required === 'WHALE' ? '1M' : '100K'} $${TOKEN.ticker} TO UNLOCK`);
        vipDemoTimer = setTimeout(() => {
          stage.setVipAura('normal');
          document.querySelectorAll('[data-vip-aura]').forEach((b) => b.classList.toggle('active', b.dataset.vipAura === 'normal'));
          showToast(`VIP PREVIEW ENDED // CONNECT WALLET WITH $${TOKEN.ticker}`);
        }, 15000);
      }
    });
  });

  // =========================================================================
  // 5. LIVE AI VOICE CALL WITH YUZU (Microphone -> Groq AI -> Spoken Reply)
  // =========================================================================
  const micBtn = $('#btn-v2-mic');
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  let listening = false;

  if (micBtn) {
    micBtn.addEventListener('click', () => {
      if (!SpeechRec) {
        showToast('VOICE INPUT REQUIRES CHROME, EDGE OR SAFARI');
        return;
      }
      if (listening && rec) {
        try { rec.stop(); } catch { }
        return;
      }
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
        micBtn.textContent = 'REC';
        showToast('LISTENING // SPEAK TO YUZU');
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
        if (ev.error !== 'aborted') showToast(`MIC ERROR: ${ev.error}`);
      };
      rec.onend = () => {
        listening = false;
        micBtn.classList.remove('listening');
        micBtn.textContent = 'MIC';
      };
      try {
        rec.start();
      } catch {
        listening = false;
      }
    });
  }

  // =========================================================================
  // 6. VIRAL 3D HOLDER PHOTO CARD GENERATOR (SNAP CARD -> PNG / POST TO X)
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

    const bg = ctx.createRadialGradient(W * 0.65, H * 0.42, 40, W * 0.5, H * 0.5, W * 0.78);
    bg.addColorStop(0, '#161428');
    bg.addColorStop(0.5, '#090910');
    bg.addColorStop(1, '#040407');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(114, 231, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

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

    const vig = ctx.createLinearGradient(0, 0, W * 0.56, 0);
    vig.addColorStop(0, 'rgba(5, 5, 8, 0.94)');
    vig.addColorStop(0.75, 'rgba(5, 5, 8, 0.72)');
    vig.addColorStop(1, 'rgba(5, 5, 8, 0)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W * 0.6, H);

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

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 34px "Space Grotesk", sans-serif';
    ctx.fillText(`$${TOKEN.ticker}`, 134, 88);
    ctx.fillStyle = '#B8FF65';
    ctx.font = '600 14px "IBM Plex Mono", monospace';
    ctx.fillText('LIVE 3D AI TERMINAL // SOLANA', 134, 112);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 58px "Space Grotesk", sans-serif';
    ctx.fillText(holderTier === 'WHALE' ? 'WHALE ACCESS' : holderTier === 'HOLDER' ? 'VERIFIED HOLDER' : 'YUZU TERMINAL', 52, 232);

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
      holderTier === 'WHALE' ? 'WHALE TIER // VIP' : holderTier === 'HOLDER' ? 'HOLDER TIER // VIP' : 'LIVE 3D SNAPSHOT',
      74,
      289
    );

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

    ctx.fillStyle = 'rgba(217, 217, 232, 0.55)';
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText(`CA: ${TOKEN.contractAddress || 'LAUNCHING SOON'}`, 52, 608);
    ctx.fillStyle = '#72E7FF';
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillText('YUZUAI.SITE  //  X.COM/GIRL_YUZU_', 52, 636);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

    return c.toDataURL('image/png');
  }

  const openSnapCard = async () => {
    showToast('GENERATING 3D CARD...');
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
    showToast('3D CARD SAVED // READY FOR X');
  });

  snapShareX?.addEventListener('click', () => {
    const text =
      `Live 3D $${TOKEN.ticker} terminal card.\n\n` +
      `Real-time 3D AI, DUO stage mode, on-chain Solana scanner & audio-reactive 3D.\n\n` +
      `CA: ${TOKEN.contractAddress}\n` +
      `https://yuzuai.site/`;
    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });

  // =========================================================================
  // 7. MULTI-COMPANION ROSTER (YUZU / HANA / ALICIA) & LIVE DUO STAGE
  // =========================================================================
  const duoBtns = [$('#btn-v2-duo'), $('#btn-nav-duo')].filter(Boolean);
  let duoBusy = false;

  document.querySelectorAll('[data-entity]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.entity;
      document.querySelectorAll('[data-entity]').forEach((b) => b.classList.toggle('active', b === btn));
      stage.switchCompanion(key);
      showToast(`SUMMONING ${key.toUpperCase()}...`);
    });
  });

  const handleToggleDuo = async () => {
    if (duoBusy) return;
    duoBusy = true;
    const next = !stage.duoActive;
    duoBtns.forEach((b) => {
      b.textContent = next ? 'LOADING DUO...' : 'DUO STAGE';
    });
    showToast(next ? 'SUMMONING PARTNER TO 3D STAGE...' : 'RETURNING TO SOLO STAGE');
    const active = await stage.setDuoMode(next);
    duoBtns.forEach((b) => {
      b.classList.toggle('active', active);
      b.textContent = active ? 'DUO LIVE' : 'DUO STAGE';
    });
    duoBusy = false;
  };

  duoBtns.forEach((b) => b.addEventListener('click', handleToggleDuo));
}
