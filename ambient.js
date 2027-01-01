/**
 * 村上春樹 全著作年表 — ジャズ喫茶の環境音ジェネレーター＆書斎の雰囲気パネル
 * 外部音声ファイルは一切使用せず、Web Audio APIのみで「静かな雨音」と「レコード針のパチパチ音」を生成します。
 * 音量・夜モード連動・書斎の猫ON/OFF設定を localStorage（murakami_bookshelf_gimmicks）に保存します。
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'murakami_bookshelf_gimmicks';
  const SOUND_STORAGE_KEY = 'murakami_bookshelf_sound_v1';
  const DEFAULT_PREFS = {
    rainVolume: 55,
    vinylVolume: 45,
    nightBoost: true,
    catEnabled: true,
  };

  // ==================== 共有設定ストア（murakami_bookshelf_gimmicks） ====================
  function clampInt(val, min, max, fallback) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function loadPrefs() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== 'object') return Object.assign({}, DEFAULT_PREFS);
      return {
        rainVolume: clampInt(parsed.rainVolume, 0, 100, DEFAULT_PREFS.rainVolume),
        vinylVolume: clampInt(parsed.vinylVolume, 0, 100, DEFAULT_PREFS.vinylVolume),
        nightBoost:
          typeof parsed.nightBoost === 'boolean' ? parsed.nightBoost : DEFAULT_PREFS.nightBoost,
        catEnabled:
          typeof parsed.catEnabled === 'boolean' ? parsed.catEnabled : DEFAULT_PREFS.catEnabled,
      };
    } catch (_err) {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function savePrefs(partial) {
    const merged = Object.assign(loadPrefs(), partial || {});
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch (_err) {
      // ストレージ制限環境では黙って続行
    }
    return merged;
  }

  // ==================== 状態 ====================
  const prefs = loadPrefs();
  const state = {
    rainOn: false, // リロード時は必ずOFFから開始（自動再生制限＆配慮）
    vinylOn: false,
    rainVolume: prefs.rainVolume,
    vinylVolume: prefs.vinylVolume,
    nightBoost: prefs.nightBoost,
    catEnabled: prefs.catEnabled,
    panelOpen: false,
    isNight: document.documentElement.getAttribute('data-theme') === 'night',
  };

  // ==================== Web Audio API 音響合成エンジン ====================
  const Engine = (function () {
    let ctx = null;
    let masterGain = null;

    // 雨音ノード群
    let rainGain = null;
    let rainSource = null;
    let rainLfo = null;
    let rainFilter = null;
    let rainBuffer = null;

    // レコードノイズノード群
    let vinylGain = null;
    let vinylHissSource = null;
    let vinylHissBuffer = null;
    let crackleTimer = null;
    let suspendTimer = null;

    function cancelPendingSuspend() {
      window.clearTimeout(suspendTimer);
      suspendTimer = null;
    }

    function scheduleSuspendIfSilent() {
      cancelPendingSuspend();
      if (!ctx || state.rainOn || state.vinylOn) return;
      // 滑らかなフェードアウト完了後にAudioContextを完全休止してCPU消費をゼロにする
      suspendTimer = window.setTimeout(function () {
        suspendTimer = null;
        if (ctx && !state.rainOn && !state.vinylOn && ctx.state === 'running' && typeof ctx.suspend === 'function') {
          ctx.suspend().catch(function () {});
        }
      }, 520);
    }

    function ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(1.0, ctx.currentTime);
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function getThemeMultiplier() {
      if (!state.nightBoost) return 1.0;
      return state.isNight ? 1.18 : 0.78;
    }

    // 4秒ループ用のピンク／ブラウン特性ノイズバッファ（ループ境界をクロスフェードしてクリックゼロ）
    function getRainBuffer(audioCtx) {
      if (rainBuffer && rainBuffer.sampleRate === audioCtx.sampleRate) {
        return rainBuffer;
      }
      const durationSec = 4;
      const length = Math.floor(audioCtx.sampleRate * durationSec);
      const buffer = audioCtx.createBuffer(2, length, audioCtx.sampleRate);

      for (let ch = 0; ch < 2; ch += 1) {
        const out = buffer.getChannelData(ch);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        let brown = 0;

        for (let i = 0; i < length; i += 1) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
          b6 = white * 0.115926;

          brown = (brown + 0.03 * white) / 1.03;
          out[i] = pink * 0.65 + brown * 0.85;
        }

        // 先頭・末尾を150msクロスフェードして継ぎ目を完全消去
        const fadeLen = Math.min(Math.floor(audioCtx.sampleRate * 0.15), Math.floor(length / 8));
        for (let i = 0; i < fadeLen; i += 1) {
          const t = i / fadeLen;
          const tailIdx = length - fadeLen + i;
          out[tailIdx] = out[tailIdx] * (1 - t) + out[i] * t;
        }
      }

      rainBuffer = buffer;
      return buffer;
    }

    // 3秒ループ用の極小レコード盤面ヒスバッファ
    function getVinylHissBuffer(audioCtx) {
      if (vinylHissBuffer && vinylHissBuffer.sampleRate === audioCtx.sampleRate) {
        return vinylHissBuffer;
      }
      const length = Math.floor(audioCtx.sampleRate * 3);
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < length; i += 1) {
        const w = Math.random() * 2 - 1;
        prev = prev * 0.62 + w * 0.38;
        data[i] = prev * 0.28;
      }
      vinylHissBuffer = buffer;
      return buffer;
    }

    function ensureRainGraph(audioCtx) {
      if (rainSource && rainGain) return;

      rainSource = audioCtx.createBufferSource();
      rainSource.buffer = getRainBuffer(audioCtx);
      rainSource.loop = true;

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(135, audioCtx.currentTime);

      rainFilter = audioCtx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.setValueAtTime(940, audioCtx.currentTime);
      rainFilter.Q.setValueAtTime(0.65, audioCtx.currentTime);

      // ごく緩やかなLFOで雨足の強弱を自然に揺らす
      rainLfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      rainLfo.type = 'sine';
      rainLfo.frequency.setValueAtTime(0.13, audioCtx.currentTime);
      lfoGain.gain.setValueAtTime(190, audioCtx.currentTime);
      rainLfo.connect(lfoGain);
      lfoGain.connect(rainFilter.frequency);

      rainGain = audioCtx.createGain();
      rainGain.gain.setValueAtTime(0.00001, audioCtx.currentTime);

      rainSource.connect(hp);
      hp.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(masterGain);

      rainSource.start(audioCtx.currentTime);
      rainLfo.start(audioCtx.currentTime);
    }

    function ensureVinylGraph(audioCtx) {
      if (vinylHissSource && vinylGain) return;

      vinylHissSource = audioCtx.createBufferSource();
      vinylHissSource.buffer = getVinylHissBuffer(audioCtx);
      vinylHissSource.loop = true;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, audioCtx.currentTime);
      bp.Q.setValueAtTime(0.85, audioCtx.currentTime);

      const hissLevel = audioCtx.createGain();
      hissLevel.gain.setValueAtTime(0.18, audioCtx.currentTime);

      vinylGain = audioCtx.createGain();
      vinylGain.gain.setValueAtTime(0.00001, audioCtx.currentTime);

      vinylHissSource.connect(bp);
      bp.connect(hissLevel);
      hissLevel.connect(vinylGain);
      vinylGain.connect(masterGain);

      vinylHissSource.start(audioCtx.currentTime);
    }

    function triggerSingleCrackle(audioCtx) {
      if (!vinylGain || !state.vinylOn) return;
      const now = audioCtx.currentTime;
      const isPop = Math.random() < 0.24;
      const sampleCount = Math.max(12, Math.floor(audioCtx.sampleRate * (isPop ? 0.0038 : 0.0018)));
      const buf = audioCtx.createBuffer(1, sampleCount, audioCtx.sampleRate);
      const data = buf.getChannelData(0);

      for (let i = 0; i < sampleCount; i += 1) {
        const env = Math.pow(1 - i / sampleCount, 2.2);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const src = audioCtx.createBufferSource();
      src.buffer = buf;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isPop ? 1800 + Math.random() * 1400 : 2800 + Math.random() * 2400, now);
      filter.Q.setValueAtTime(isPop ? 1.1 : 1.8, now);

      const amp = audioCtx.createGain();
      const peak = isPop ? 0.24 + Math.random() * 0.24 : 0.09 + Math.random() * 0.14;
      amp.gain.setValueAtTime(peak, now);

      src.connect(filter);
      filter.connect(amp);
      amp.connect(vinylGain);

      src.start(now);
      src.stop(now + sampleCount / audioCtx.sampleRate + 0.005);
    }

    function scheduleNextCrackle() {
      window.clearTimeout(crackleTimer);
      crackleTimer = null;
      if (!state.vinylOn || !ctx) return;

      // 不規則な間隔で微細なパチパチ音を発生（60ms〜420ms）
      const delay = 60 + Math.floor(Math.random() * Math.random() * 360);
      crackleTimer = window.setTimeout(function () {
        if (!state.vinylOn || !ctx) return;
        try {
          triggerSingleCrackle(ctx);
          // ときどき二連の極小クラックル
          if (Math.random() < 0.18) {
            window.setTimeout(function () {
              if (state.vinylOn && ctx) triggerSingleCrackle(ctx);
            }, 18 + Math.floor(Math.random() * 28));
          }
        } catch (_err) {}
        scheduleNextCrackle();
      }, delay);
    }

    function updateGains() {
      if (!ctx) return;
      const now = ctx.currentTime;
      const mult = getThemeMultiplier();

      if (rainGain) {
        const targetRain = state.rainOn ? (state.rainVolume / 100) * 0.24 * mult : 0;
        rainGain.gain.cancelScheduledValues(now);
        rainGain.gain.setTargetAtTime(Math.max(0, targetRain), now, 0.14);
      }

      if (vinylGain) {
        const targetVinyl = state.vinylOn ? (state.vinylVolume / 100) * 0.26 * mult : 0;
        vinylGain.gain.cancelScheduledValues(now);
        vinylGain.gain.setTargetAtTime(Math.max(0, targetVinyl), now, 0.12);
      }
    }

    function setRainPlaying(on) {
      state.rainOn = Boolean(on);
      if (state.rainOn) {
        cancelPendingSuspend();
        const audioCtx = ensureContext();
        if (audioCtx) ensureRainGraph(audioCtx);
      }
      updateGains();
      if (!state.rainOn && !state.vinylOn) {
        scheduleSuspendIfSilent();
      }
    }

    function setVinylPlaying(on) {
      state.vinylOn = Boolean(on);
      if (state.vinylOn) {
        cancelPendingSuspend();
        const audioCtx = ensureContext();
        if (audioCtx) {
          ensureVinylGraph(audioCtx);
          scheduleNextCrackle();
        }
      } else {
        window.clearTimeout(crackleTimer);
        crackleTimer = null;
      }
      updateGains();
      if (!state.rainOn && !state.vinylOn) {
        scheduleSuspendIfSilent();
      }
    }

    return {
      setRainPlaying: setRainPlaying,
      setVinylPlaying: setVinylPlaying,
      updateGains: updateGains,
    };
  })();

  // ==================== UI構築（統合「音の設定」パネル） ====================
  let panelEl = null;
  let desktopTriggerBtn = null;
  let mobileTriggerBtn = null;
  let muteAllBtn = null;
  let rainSwitchBtn = null;
  let rainSliderEl = null;
  let rainValueEl = null;
  let vinylSwitchBtn = null;
  let vinylSliderEl = null;
  let vinylValueEl = null;
  let nightBoostCheckbox = null;
  let catSwitchBtn = null;

  function isAnyPlaying() {
    return state.rainOn || state.vinylOn;
  }

  function isSfxEnabled() {
    const sfxBtn = document.getElementById('sound-toggle-btn');
    if (sfxBtn) {
      return sfxBtn.getAttribute('aria-pressed') === 'true';
    }
    try {
      return window.localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
    } catch (_err) {
      return false;
    }
  }

  function isAnySoundActive() {
    return isAnyPlaying() || isSfxEnabled();
  }

  function getActiveTriggerBtn() {
    return mobileTriggerBtn || desktopTriggerBtn || null;
  }

  function syncUI() {
    const playing = isAnyPlaying();
    const sfxOn = isSfxEnabled();
    const anyActive = playing || sfxOn;
    const allMuted = !anyActive;

    [desktopTriggerBtn, mobileTriggerBtn].forEach(function (btn) {
      if (!btn) return;
      btn.classList.toggle('is-ambient-playing', playing);
      btn.classList.toggle('is-sound-active', anyActive);
      btn.classList.toggle('is-sound-muted', allMuted);
      btn.setAttribute('aria-expanded', String(state.panelOpen));
    });

    if (muteAllBtn) {
      muteAllBtn.disabled = allMuted;
    }

    if (panelEl) {
      panelEl.hidden = !state.panelOpen;
      panelEl.setAttribute('aria-hidden', String(!state.panelOpen));
    }

    if (rainSwitchBtn) {
      rainSwitchBtn.classList.toggle('is-on', state.rainOn);
      rainSwitchBtn.setAttribute('aria-pressed', String(state.rainOn));
      rainSwitchBtn.textContent = state.rainOn ? 'ON' : 'OFF';
    }
    if (rainSliderEl) rainSliderEl.value = String(state.rainVolume);
    if (rainValueEl) rainValueEl.textContent = state.rainVolume + '%';

    if (vinylSwitchBtn) {
      vinylSwitchBtn.classList.toggle('is-on', state.vinylOn);
      vinylSwitchBtn.setAttribute('aria-pressed', String(state.vinylOn));
      vinylSwitchBtn.textContent = state.vinylOn ? 'ON' : 'OFF';
    }
    if (vinylSliderEl) vinylSliderEl.value = String(state.vinylVolume);
    if (vinylValueEl) vinylValueEl.textContent = state.vinylVolume + '%';

    if (nightBoostCheckbox) {
      nightBoostCheckbox.checked = state.nightBoost;
    }

    if (catSwitchBtn) {
      catSwitchBtn.classList.toggle('is-on', state.catEnabled);
      catSwitchBtn.setAttribute('aria-pressed', String(state.catEnabled));
      catSwitchBtn.textContent = state.catEnabled ? 'ON' : 'OFF';
    }
  }

  function muteAll() {
    if (state.rainOn) Engine.setRainPlaying(false);
    if (state.vinylOn) Engine.setVinylPlaying(false);

    if (isSfxEnabled()) {
      const sfxBtn = document.getElementById('sound-toggle-btn');
      if (sfxBtn) {
        // script.js と easter-eggs.js の既存ハンドラへ確実に連動させる
        sfxBtn.click();
      } else {
        try {
          window.localStorage.setItem(SOUND_STORAGE_KEY, 'off');
        } catch (_err) {}
        window.dispatchEvent(
          new CustomEvent('bookshelf:setSoundEnabled', { detail: { enabled: false } })
        );
      }
    }

    syncUI();
  }

  function positionPanel(anchorBtn) {
    if (!panelEl) return;
    if (window.innerWidth <= 768) {
      panelEl.style.left = '';
      panelEl.style.top = '';
      panelEl.style.right = '';
      return;
    }
    const targetBtn = anchorBtn || getActiveTriggerBtn();
    if (!targetBtn || typeof targetBtn.getBoundingClientRect !== 'function') return;
    const rect = targetBtn.getBoundingClientRect();
    const panelW = Math.min(344, window.innerWidth - 24);
    const margin = 14;
    const idealLeft = rect.right - panelW;
    const clampedLeft = Math.min(
      Math.max(margin, idealLeft),
      Math.max(margin, window.innerWidth - panelW - margin)
    );
    const estHeight = Math.min(panelEl.offsetHeight || 420, Math.round(window.innerHeight * 0.82));
    const topPos = Math.min(
      Math.max(margin, rect.bottom + 10),
      Math.max(margin, window.innerHeight - estHeight - margin)
    );
    panelEl.style.left = Math.round(clampedLeft) + 'px';
    panelEl.style.top = Math.round(topPos) + 'px';
    panelEl.style.right = 'auto';
  }

  function openPanel(anchorBtn) {
    // 他のポップオーバー（Aa見やすさ設定）が開いていれば排他で閉じる
    if (window.MurakamiA11y && typeof window.MurakamiA11y.closePanel === 'function') {
      window.MurakamiA11y.closePanel(false);
    }
    state.panelOpen = true;
    syncUI();
    positionPanel(anchorBtn || getActiveTriggerBtn());
  }

  function closePanel() {
    if (!state.panelOpen) return;
    state.panelOpen = false;
    syncUI();
  }

  function buildPanel() {
    if (panelEl) return;

    const existing = document.getElementById('ambient-panel');
    if (existing) {
      panelEl = existing;
    } else {
      panelEl = document.createElement('section');
      panelEl.id = 'ambient-panel';
      panelEl.className = 'ambient-panel sound-panel';
      panelEl.setAttribute('role', 'dialog');
      panelEl.setAttribute('aria-label', '音の設定（効果音・書斎の音）');
      panelEl.setAttribute('aria-hidden', 'true');
      panelEl.hidden = true;

      panelEl.innerHTML =
        '<header class="ambient-panel-header">' +
        '  <div class="ambient-header-title-wrap">' +
        '    <p class="ambient-panel-eyebrow">STUDY SOUND &amp; AMBIENCE</p>' +
        '    <h3 class="ambient-panel-title">音の設定</h3>' +
        '  </div>' +
        '  <div class="ambient-header-actions">' +
        '    <button type="button" id="sound-mute-all-btn" class="ambient-mute-all-btn" disabled aria-label="効果音と環境音をすべて消音">すべて消音</button>' +
        '    <button type="button" id="ambient-panel-close" class="ambient-close-btn" aria-label="音の設定を閉じる">×</button>' +
        '  </div>' +
        '</header>' +
        '<div class="ambient-panel-body">' +
        '  <div class="sound-section sound-section--sfx">' +
        '    <p class="sound-section-heading">効果音</p>' +
        '    <div class="ambient-cat-row sound-sfx-row">' +
        '      <div class="ambient-cat-info">' +
        '        <span class="ambient-track-name">効果音</span>' +
        '        <span class="ambient-cat-sub">本の開閉・小物・隠し演出の音</span>' +
        '      </div>' +
        '      <button type="button" id="sound-toggle-btn" class="ambient-switch sound-sfx-switch" aria-pressed="false" aria-label="効果音のオン・オフを切り替え"><span id="sound-toggle-label">OFF</span></button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="ambient-divider"></div>' +
        '  <div class="sound-section sound-section--ambient">' +
        '    <p class="sound-section-heading">書斎の環境音</p>' +
        '    <div class="ambient-track">' +
        '      <div class="ambient-track-top">' +
        '        <span class="ambient-track-name">静かな雨音</span>' +
        '        <div class="ambient-track-meta">' +
        '          <span id="ambient-rain-val" class="ambient-vol-val">55%</span>' +
        '          <button type="button" id="ambient-rain-toggle" class="ambient-switch" aria-pressed="false">OFF</button>' +
        '        </div>' +
        '      </div>' +
        '      <input type="range" id="ambient-rain-slider" class="ambient-slider" min="0" max="100" value="55" aria-label="静かな雨音の音量">' +
        '    </div>' +
        '    <div class="ambient-track">' +
        '      <div class="ambient-track-top">' +
        '        <span class="ambient-track-name">レコード針のパチパチ音</span>' +
        '        <div class="ambient-track-meta">' +
        '          <span id="ambient-vinyl-val" class="ambient-vol-val">45%</span>' +
        '          <button type="button" id="ambient-vinyl-toggle" class="ambient-switch" aria-pressed="false">OFF</button>' +
        '        </div>' +
        '      </div>' +
        '      <input type="range" id="ambient-vinyl-slider" class="ambient-slider" min="0" max="100" value="45" aria-label="レコード針ノイズの音量">' +
        '    </div>' +
        '    <label class="ambient-checkbox-row">' +
        '      <input type="checkbox" id="ambient-night-boost" checked>' +
        '      <span>夜の書斎では音量を少し豊かにする（昼は控えめ）</span>' +
        '    </label>' +
        '  </div>' +
        '  <div class="ambient-divider"></div>' +
        '  <div class="ambient-cat-row">' +
        '    <div class="ambient-cat-info">' +
        '      <span class="ambient-track-name">書斎の猫</span>' +
        '      <span class="ambient-cat-sub">棚の端で気ままに過ごします</span>' +
        '    </div>' +
        '    <button type="button" id="gimmick-cat-toggle" class="ambient-switch is-on" aria-pressed="true">ON</button>' +
        '  </div>' +
        '</div>';

      document.body.appendChild(panelEl);
    }

    const closeBtn = document.getElementById('ambient-panel-close');
    muteAllBtn = document.getElementById('sound-mute-all-btn');
    rainSwitchBtn = document.getElementById('ambient-rain-toggle');
    rainSliderEl = document.getElementById('ambient-rain-slider');
    rainValueEl = document.getElementById('ambient-rain-val');
    vinylSwitchBtn = document.getElementById('ambient-vinyl-toggle');
    vinylSliderEl = document.getElementById('ambient-vinyl-slider');
    vinylValueEl = document.getElementById('ambient-vinyl-val');
    nightBoostCheckbox = document.getElementById('ambient-night-boost');
    catSwitchBtn = document.getElementById('gimmick-cat-toggle');

    if (closeBtn) {
      closeBtn.addEventListener('click', closePanel);
    }

    if (muteAllBtn) {
      muteAllBtn.addEventListener('click', muteAll);
    }

    if (rainSwitchBtn) {
      rainSwitchBtn.addEventListener('click', function () {
        Engine.setRainPlaying(!state.rainOn);
        syncUI();
      });
    }

    if (rainSliderEl) {
      rainSliderEl.addEventListener('input', function () {
        state.rainVolume = clampInt(rainSliderEl.value, 0, 100, 55);
        savePrefs({ rainVolume: state.rainVolume });
        if (state.rainVolume > 0 && !state.rainOn) {
          Engine.setRainPlaying(true);
        } else {
          Engine.updateGains();
        }
        syncUI();
      });
    }

    if (vinylSwitchBtn) {
      vinylSwitchBtn.addEventListener('click', function () {
        Engine.setVinylPlaying(!state.vinylOn);
        syncUI();
      });
    }

    if (vinylSliderEl) {
      vinylSliderEl.addEventListener('input', function () {
        state.vinylVolume = clampInt(vinylSliderEl.value, 0, 100, 45);
        savePrefs({ vinylVolume: state.vinylVolume });
        if (state.vinylVolume > 0 && !state.vinylOn) {
          Engine.setVinylPlaying(true);
        } else {
          Engine.updateGains();
        }
        syncUI();
      });
    }

    if (nightBoostCheckbox) {
      nightBoostCheckbox.addEventListener('change', function () {
        state.nightBoost = Boolean(nightBoostCheckbox.checked);
        savePrefs({ nightBoost: state.nightBoost });
        Engine.updateGains();
      });
    }

    if (catSwitchBtn) {
      catSwitchBtn.addEventListener('click', function () {
        state.catEnabled = !state.catEnabled;
        savePrefs({ catEnabled: state.catEnabled });
        syncUI();
        window.dispatchEvent(
          new CustomEvent('gimmicks:catSettingChanged', {
            detail: { enabled: state.catEnabled },
          })
        );
      });
    }
  }

  function init() {
    desktopTriggerBtn = document.getElementById('ambient-toggle-btn');
    mobileTriggerBtn = document.getElementById('mobile-ambient-btn');
    buildPanel();
    syncUI();

    [desktopTriggerBtn, mobileTriggerBtn].forEach(function (btn) {
      if (!btn) return;
      btn.addEventListener('click', function (event) {
        event.stopPropagation();
        if (state.panelOpen) {
          closePanel();
        } else {
          openPanel(btn);
        }
      });
    });

    // パネル外クリックで閉じる
    document.addEventListener('click', function (event) {
      if (!state.panelOpen || !panelEl) return;
      const t = event.target;
      if (panelEl.contains(t)) return;
      if (desktopTriggerBtn && desktopTriggerBtn.contains(t)) return;
      if (mobileTriggerBtn && mobileTriggerBtn.contains(t)) return;
      closePanel();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.panelOpen) {
        closePanel();
      }
    });

    // 効果音ON/OFF変更時に ♪ ボタンと「すべて消音」ボタンを同期
    window.addEventListener('bookshelf:soundChanged', function () {
      syncUI();
    });

    // 昼夜テーマ切替イベントを受け取って音量を滑らかに連動
    window.addEventListener('bookshelf:themeChanged', function (event) {
      const theme = event && event.detail ? event.detail.theme : '';
      state.isNight = theme === 'night';
      Engine.updateGains();
    });

    let lastWindowWidth = window.innerWidth;
    window.addEventListener(
      'resize',
      function () {
        const nextWidth = window.innerWidth;
        if (nextWidth === lastWindowWidth) return;
        lastWindowWidth = nextWidth;
        if (state.panelOpen) {
          positionPanel(getActiveTriggerBtn());
        }
      },
      { passive: true }
    );
  }

  // ==================== グローバル公開 ====================
  window.MURAKAMI_AMBIENT = {
    STORAGE_KEY: STORAGE_KEY,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    isPlaying: isAnyPlaying,
    isSfxEnabled: isSfxEnabled,
    isAnySoundActive: isAnySoundActive,
    muteAll: muteAll,
    setRainPlaying: function (on) {
      Engine.setRainPlaying(on);
      syncUI();
    },
    setVinylPlaying: function (on) {
      Engine.setVinylPlaying(on);
      syncUI();
    },
    setRainVolume: function (vol) {
      state.rainVolume = clampInt(vol, 0, 100, 55);
      savePrefs({ rainVolume: state.rainVolume });
      Engine.updateGains();
      syncUI();
    },
    setVinylVolume: function (vol) {
      state.vinylVolume = clampInt(vol, 0, 100, 45);
      savePrefs({ vinylVolume: state.vinylVolume });
      Engine.updateGains();
      syncUI();
    },
    openPanel: openPanel,
    closePanel: closePanel,
    getState: function () {
      return Object.assign({}, state, { sfxEnabled: isSfxEnabled() });
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
