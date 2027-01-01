/**
 * 村上春樹 全著作年表 — 作品別の隠し演出（イースターエッグ 5種）
 *
 * 1. 『海辺のカフカ』— 空から降る魚（modalClosed・昼夜）
 * 2. 『騎士団長殺し』— 遠くで鳴る鈴の音（bookOpened・夜モード＆効果音ON時のみ）
 * 3. 『ねじまき鳥クロニクル』— ぜんまい鳥の鳴き声と井戸の底（modalClosed・昼夜・音は効果音ON時のみ）
 * 4. 『羊をめぐる冒険』— 星形の斑紋を持つ羊（modalClosed・昼夜）
 * 5. 『世界の終りとハードボイルド・ワンダーランド』／『街とその不確かな壁』— 離れる影（modalClosed・昼夜・猫連動）
 *
 * パフォーマンス設計:
 * - 常駐DOMゼロ／常駐タイマーゼロ（条件を満たした瞬間だけ生成し終了時に必ず remove）
 * - Web Audio ノードは再生後に stop/disconnect し、無音時は AudioContext を自動 suspend
 * - すべての視覚要素は pointer-events: none でスクロール・タップ操作を一切妨げない
 */
(function () {
  'use strict';

  const SOUND_STORAGE_KEY = 'murakami_bookshelf_sound_v1';

  let decorEditActive = false;
  let audioCtx = null;
  let activeAudioVoices = 0;
  let audioSuspendTimer = null;

  // 各イースターエッグの実行中クリーンアップ関数（多重発火時は前演出を綺麗にキャンセル）
  const activeCancels = {
    kafka: null,
    bell: null,
    well: null,
    sheep: null,
    shadow: null,
    searchCornerSheep: null,
    searchWellShaft: null,
    searchPinball: null,
    searchSpaghetti: null,
  };

  // ==================== 共通ヘルパー ====================
  function isNightTheme() {
    return document.documentElement.getAttribute('data-theme') === 'night';
  }

  function isSoundEnabled() {
    const btn = document.getElementById('sound-toggle-btn');
    if (btn) {
      return btn.getAttribute('aria-pressed') === 'true';
    }
    try {
      return window.localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
    } catch (_e) {
      return false;
    }
  }

  function isDecorEditing() {
    if (decorEditActive) return true;
    return Boolean(window.MURAKAMI_DECOR && window.MURAKAMI_DECOR.isEditMode());
  }

  function isModalOpen() {
    const modalEl = document.getElementById('book-modal');
    return Boolean(modalEl && !modalEl.hidden);
  }

  function isMobileViewport() {
    return (window.innerWidth || 1024) <= 768;
  }

  function cancelEgg(key) {
    if (typeof activeCancels[key] === 'function') {
      const fn = activeCancels[key];
      activeCancels[key] = null;
      try {
        fn();
      } catch (_e) {}
    }
  }

  function cancelAllEggs() {
    Object.keys(activeCancels).forEach(cancelEgg);
  }

  function getTitle(book) {
    return book && typeof book.title === 'string' ? book.title : '';
  }

  function escapeAttrSelector(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  // ==================== 共有 Web Audio ヘルパー（使用時のみ起動・終了後自動 suspend） ====================
  function acquireAudioContext() {
    if (!isSoundEnabled()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!audioCtx) {
        audioCtx = new AudioCtx();
      }
      if (audioSuspendTimer) {
        window.clearTimeout(audioSuspendTimer);
        audioSuspendTimer = null;
      }
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (_e) {
      return null;
    }
  }

  function trackAudioVoice(durationMs) {
    activeAudioVoices += 1;
    let released = false;
    const release = function () {
      if (released) return;
      released = true;
      activeAudioVoices = Math.max(0, activeAudioVoices - 1);
      if (activeAudioVoices === 0 && audioCtx && audioCtx.state === 'running') {
        if (audioSuspendTimer) window.clearTimeout(audioSuspendTimer);
        audioSuspendTimer = window.setTimeout(function () {
          audioSuspendTimer = null;
          if (activeAudioVoices === 0 && audioCtx && audioCtx.state === 'running' && typeof audioCtx.suspend === 'function') {
            audioCtx.suspend().catch(function () {});
          }
        }, 350);
      }
    };
    const timer = window.setTimeout(release, durationMs);
    return function cancelRelease() {
      window.clearTimeout(timer);
      release();
    };
  }

  function safeDisconnect(nodes) {
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      if (!n) continue;
      try {
        if (typeof n.stop === 'function') n.stop();
      } catch (_e) {}
      try {
        if (typeof n.disconnect === 'function') n.disconnect();
      } catch (_e) {}
    }
  }

  // ==================== 1. 『海辺のカフカ』— 空から降る魚 ====================
  // アジ・イワシ風のすっきりした半透明シルエット（インラインSVG）
  const FISH_SVG =
    '<svg class="ee-kafka-fish-svg" viewBox="0 0 64 26" aria-hidden="true">' +
    '<path fill="currentColor" d="M59 13c-6.5-5.6-16.5-8.5-26.2-7.8-7.4.5-14.2 3.1-19.6 6.2L5.2 5.4c-.9-.6-1.9.1-1.6 1.1L6.4 13l-2.8 6.5c-.3 1 .7 1.7 1.6 1.1l8-6c5.4 3.1 12.2 5.7 19.6 6.2C42.5 21.5 52.5 18.6 59 13z"/>' +
    '<path fill="currentColor" opacity="0.72" d="M35.5 5.4c-3.5-2.6-7.6-3.7-11.2-3.4 2.1 1.6 3.5 2.8 4.4 3.9z"/>' +
    '<path fill="currentColor" opacity="0.65" d="M40 18.4c-2.6 2.6-5.8 4-8.8 4.1 1.5-1.4 2.7-2.7 3.6-4z"/>' +
    '<circle cx="49.5" cy="11.4" r="1.45" fill="rgba(255,255,255,0.45)"/>' +
    '</svg>';

  function triggerKafkaFish() {
    cancelEgg('kafka');
    if (isDecorEditing() || document.hidden) return;

    const container = document.createElement('div');
    container.className = 'ee-kafka-rain';
    container.setAttribute('aria-hidden', 'true');

    const count = isMobileViewport() ? 6 : 7;
    const sizes = [34, 42, 52];
    const dayColors = ['#53697a', '#64798a', '#4b5f70'];
    const nightColors = ['#cadbee', '#dce8f5', '#b9cee3'];

    let maxEndMs = 0;

    for (let i = 0; i < count; i += 1) {
      const slotMin = 7 + (i * 82) / count;
      const slotSpan = 74 / count;
      const xPct = (slotMin + Math.random() * slotSpan).toFixed(1);
      const widthPx = sizes[(i + Math.floor(Math.random() * sizes.length)) % sizes.length];
      const delayMs = Math.round(i * 135 + Math.random() * 190);
      const durMs = Math.round(2700 + Math.random() * 1200);
      const swayDurMs = Math.round(1450 + Math.random() * 750);
      const swayAmp = Math.round(8 + Math.random() * 10);
      const driftPx = Math.round((Math.random() - 0.5) * 48);
      const tiltDeg = Math.round(10 + Math.random() * 16) * (i % 2 === 0 ? 1 : -1);
      const flip = i % 2 === 0 ? 1 : -1;
      const alpha = (0.36 + Math.random() * 0.13).toFixed(2);

      if (delayMs + durMs > maxEndMs) {
        maxEndMs = delayMs + durMs;
      }

      const fallEl = document.createElement('span');
      fallEl.className = 'ee-kafka-fish-fall';
      fallEl.style.setProperty('--ee-fish-x', xPct + '%');
      fallEl.style.setProperty('--ee-fish-w', widthPx + 'px');
      fallEl.style.setProperty('--ee-fish-delay', delayMs + 'ms');
      fallEl.style.setProperty('--ee-fish-dur', durMs + 'ms');
      fallEl.style.setProperty('--ee-sway-dur', swayDurMs + 'ms');
      fallEl.style.setProperty('--ee-sway-amp', swayAmp + 'px');
      fallEl.style.setProperty('--ee-fish-drift', driftPx + 'px');
      fallEl.style.setProperty('--ee-fish-tilt', tiltDeg + 'deg');
      fallEl.style.setProperty('--ee-fish-flip', String(flip));
      fallEl.style.setProperty('--ee-fish-alpha', alpha);
      fallEl.style.setProperty('--ee-fish-color', dayColors[i % dayColors.length]);
      fallEl.style.setProperty('--ee-fish-night-color', nightColors[i % nightColors.length]);

      const swayEl = document.createElement('span');
      swayEl.className = 'ee-kafka-fish-sway';
      swayEl.innerHTML = FISH_SVG;

      fallEl.appendChild(swayEl);
      container.appendChild(fallEl);
    }

    document.body.appendChild(container);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('kafka');
    }, maxEndMs + 260);

    activeCancels.kafka = function () {
      window.clearTimeout(cleanupTimer);
      if (container.parentNode) container.parentNode.removeChild(container);
    };
  }

  // ==================== 2. 『騎士団長殺し』— 遠くで鳴る鈴の音 ====================
  function synthesizeDistantBellStrike(ctx, startTime, baseFreq, volume, createdNodes) {
    // 金属鈴の非整数倍音構成（基音 + 2.76倍 + 4.08倍 + 控えめな打音トランジェント）
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(volume, startTime);

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.setValueAtTime(4500, startTime);
    airFilter.Q.setValueAtTime(0.65, startTime);

    airFilter.connect(masterGain);
    masterGain.connect(ctx.destination);
    createdNodes.push(airFilter, masterGain);

    // 遠くの森から返る微かな残響エコー（+115ms 遅延・柔らかめの LPF）
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.setValueAtTime(2800, startTime);
    const echoGain = ctx.createGain();
    echoGain.gain.setValueAtTime(volume * 0.25, startTime);
    echoFilter.connect(echoGain);
    echoGain.connect(ctx.destination);
    createdNodes.push(echoFilter, echoGain);

    const partials = [
      { mult: 1.0, type: 'sine', amp: 0.56, decay: 1.65 },
      { mult: 2.76, type: 'sine', amp: 0.22, decay: 1.15 },
      { mult: 4.08, type: 'triangle', amp: 0.11, decay: 0.78 },
      { mult: 1.503, type: 'sine', amp: 0.14, decay: 1.35 },
    ];

    for (let i = 0; i < partials.length; i += 1) {
      const p = partials[i];
      const freq = Math.min(baseFreq * p.mult, 12500);

      // 主音
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq, startTime);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(p.amp, startTime + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + p.decay);

      osc.connect(env);
      env.connect(airFilter);
      osc.start(startTime);
      osc.stop(startTime + p.decay + 0.05);
      createdNodes.push(osc, env);

      // 微小エコー（最初の2倍音のみ）
      if (i < 2) {
        const echoStart = startTime + 0.115;
        const eOsc = ctx.createOscillator();
        const eEnv = ctx.createGain();
        eOsc.type = 'sine';
        eOsc.frequency.setValueAtTime(freq * 0.998, echoStart);

        eEnv.gain.setValueAtTime(0.0001, echoStart);
        eEnv.gain.linearRampToValueAtTime(p.amp * 0.65, echoStart + 0.018);
        eEnv.gain.exponentialRampToValueAtTime(0.0001, echoStart + p.decay * 0.9);

        eOsc.connect(eEnv);
        eEnv.connect(echoFilter);
        eOsc.start(echoStart);
        eOsc.stop(echoStart + p.decay * 0.9 + 0.05);
        createdNodes.push(eOsc, eEnv);
      }
    }
  }

  function scheduleCommendatoreBell() {
    cancelEgg('bell');
    if (isDecorEditing() || document.hidden) return;
    if (!isNightTheme() || !isSoundEnabled()) return;

    const waitMs = Math.round(2250 + Math.random() * 500); // 2.25s〜2.75s の静かな間
    const createdNodes = [];
    let toastEl = null;
    let releaseAudioVoice = null;
    let cleanupTimer = null;

    const waitTimer = window.setTimeout(function () {
      // 鳴動直前にも条件を再検証（閉じた・昼へ切替・音OFF・模様替えONならキャンセル）
      if (!isModalOpen() || !isNightTheme() || !isSoundEnabled() || isDecorEditing() || document.hidden) {
        cancelEgg('bell');
        return;
      }

      const ctx = acquireAudioContext();
      if (!ctx) {
        cancelEgg('bell');
        return;
      }

      const now = ctx.currentTime + 0.03;
      const baseFreq1 = 2520 + Math.random() * 110;
      const baseFreq2 = baseFreq1 + 18;
      const gapSec = 1.42;

      synthesizeDistantBellStrike(ctx, now, baseFreq1, 0.13, createdNodes);
      synthesizeDistantBellStrike(ctx, now + gapSec, baseFreq2, 0.105, createdNodes);
      releaseAudioVoice = trackAudioVoice(Math.round((gapSec + 1.95) * 1000));

      // ごく控えめな明朝体トーストを3.4秒だけそっと表示
      toastEl = document.createElement('div');
      toastEl.className = 'ee-bell-toast';
      toastEl.setAttribute('aria-hidden', 'true');
      toastEl.textContent = 'どこかで、小さな鈴の音が鳴った。';
      document.body.appendChild(toastEl);

      cleanupTimer = window.setTimeout(function () {
        cancelEgg('bell');
      }, 3600);
    }, waitMs);

    activeCancels.bell = function () {
      window.clearTimeout(waitTimer);
      window.clearTimeout(cleanupTimer);
      safeDisconnect(createdNodes);
      if (typeof releaseAudioVoice === 'function') {
        releaseAudioVoice();
        releaseAudioVoice = null;
      }
      if (toastEl && toastEl.parentNode) {
        toastEl.parentNode.removeChild(toastEl);
      }
      toastEl = null;
    };
  }

  // ==================== 3. 『ねじまき鳥クロニクル』— ぜんまい鳥の鳴き声と井戸の底 ====================
  function synthesizeWindUpBirdCry(ctx, startTime, durationSec, volume, createdNodes) {
    // 乾いた金属のねじ巻き＋鳥の鳴き声の中間のような質感
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * (durationSec + 0.08)));
    const noiseBuffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.setValueAtTime(7.2, startTime);
    bandpass.frequency.setValueAtTime(1950, startTime);
    bandpass.frequency.exponentialRampToValueAtTime(3100, startTime + durationSec * 0.55);
    bandpass.frequency.exponentialRampToValueAtTime(2250, startTime + durationSec);

    // 細い金属摩擦の芯（控えめ）
    const metalOsc = ctx.createOscillator();
    metalOsc.type = 'triangle';
    metalOsc.frequency.setValueAtTime(2150, startTime);
    metalOsc.frequency.exponentialRampToValueAtTime(2880, startTime + durationSec * 0.6);
    metalOsc.frequency.exponentialRampToValueAtTime(2300, startTime + durationSec);

    const metalGain = ctx.createGain();
    metalGain.gain.setValueAtTime(0.18, startTime);

    // AM変調（約30Hzの乾いたクリック連打・ぜんまい感）
    const amGain = ctx.createGain();
    amGain.gain.setValueAtTime(0.55, startTime);

    const amLfo = ctx.createOscillator();
    amLfo.type = 'sine';
    amLfo.frequency.setValueAtTime(31, startTime);
    amLfo.frequency.linearRampToValueAtTime(25, startTime + durationSec);

    const amDepth = ctx.createGain();
    amDepth.gain.setValueAtTime(0.45, startTime);
    amLfo.connect(amDepth);
    amDepth.connect(amGain.gain);

    // 遠くからかすかに響くエンベロープ＋ローパス
    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, startTime);
    envGain.gain.linearRampToValueAtTime(volume, startTime + 0.045);
    envGain.gain.setValueAtTime(volume * 0.92, startTime + durationSec * 0.65);
    envGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    const distantFilter = ctx.createBiquadFilter();
    distantFilter.type = 'lowpass';
    distantFilter.frequency.setValueAtTime(3800, startTime);

    noiseSrc.connect(bandpass);
    bandpass.connect(amGain);
    metalOsc.connect(metalGain);
    metalGain.connect(amGain);
    amGain.connect(envGain);
    envGain.connect(distantFilter);
    distantFilter.connect(ctx.destination);

    noiseSrc.start(startTime);
    noiseSrc.stop(startTime + durationSec + 0.04);
    metalOsc.start(startTime);
    metalOsc.stop(startTime + durationSec + 0.04);
    amLfo.start(startTime);
    amLfo.stop(startTime + durationSec + 0.04);

    createdNodes.push(
      noiseSrc,
      bandpass,
      metalOsc,
      metalGain,
      amLfo,
      amDepth,
      amGain,
      envGain,
      distantFilter
    );
  }

  function triggerWindUpWell() {
    cancelEgg('well');
    if (isDecorEditing() || document.hidden) return;

    const overlay = document.createElement('div');
    overlay.className = 'ee-well-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlay);

    const createdNodes = [];
    let releaseAudioVoice = null;
    let soundTimer = null;

    if (isSoundEnabled()) {
      soundTimer = window.setTimeout(function () {
        if (!isSoundEnabled() || isDecorEditing() || document.hidden) return;
        const ctx = acquireAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime + 0.02;
        synthesizeWindUpBirdCry(ctx, now, 0.72, 0.095, createdNodes);
        synthesizeWindUpBirdCry(ctx, now + 1.18, 0.54, 0.062, createdNodes);
        releaseAudioVoice = trackAudioVoice(2150);
      }, 360);
    }

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('well');
    }, 3400);

    activeCancels.well = function () {
      window.clearTimeout(soundTimer);
      window.clearTimeout(cleanupTimer);
      safeDisconnect(createdNodes);
      if (typeof releaseAudioVoice === 'function') {
        releaseAudioVoice();
        releaseAudioVoice = null;
      }
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };
  }

  // ==================== 4. 『羊をめぐる冒険』— 星形の斑紋を持つ羊 ====================
  // 横向きの白い羊（背中に小さな五芒星の斑紋＋前後2組の歩行脚）
  const STAR_SHEEP_SVG =
    '<svg class="ee-sheep-svg" viewBox="0 0 64 46" aria-hidden="true">' +
    // 奥側の脚（グループB）
    '<rect class="ee-sheep-leg ee-sheep-leg--b" x="23" y="30" width="3.2" height="12" rx="1.4"/>' +
    '<rect class="ee-sheep-leg ee-sheep-leg--a" x="39" y="30" width="3.2" height="12" rx="1.4"/>' +
    // 尻尾
    '<circle class="ee-sheep-wool" cx="14" cy="23.5" r="3.6"/>' +
    // もこもこした白い胴体
    '<path class="ee-sheep-wool" d="M18 29c-3.8 0-6.2-2.7-6.2-6.1 0-2.6 1.5-4.7 3.7-5.6.5-3.2 3.4-5.5 6.9-5.5 1.8 0 3.4.6 4.7 1.6 1.4-1.7 3.6-2.8 6.1-2.8 3.2 0 5.9 1.8 7 4.4 2.7.2 5 2.1 5.6 4.7 2.4 1.1 3.9 3.4 3.9 6.1 0 3.7-2.9 6.5-6.8 6.5H20.5c-.9 0-1.7-.1-2.5-.3z"/>' +
    // お腹の淡い陰影
    '<path class="ee-sheep-wool-shade" d="M18.5 30.8c2.6 1.1 5.8 1.5 11.8 1.5 6.2 0 10.6-.4 13.8-1.4-1.6 1.4-3.7 2.1-6.2 2.1H23c-1.8 0-3.4-.8-4.5-2.2z"/>' +
    // 手前側の脚（グループA/B交互）
    '<rect class="ee-sheep-leg ee-sheep-leg--a" x="20" y="31" width="3.4" height="12.5" rx="1.5"/>' +
    '<rect class="ee-sheep-leg ee-sheep-leg--b" x="36" y="31" width="3.4" height="12.5" rx="1.5"/>' +
    // 頭と垂れ耳（右向き）
    '<ellipse class="ee-sheep-face" cx="51.2" cy="19.6" rx="6.4" ry="5.2" transform="rotate(14 51.2 19.6)"/>' +
    '<ellipse class="ee-sheep-ear" cx="46.4" cy="17.2" rx="3.4" ry="1.8" transform="rotate(-24 46.4 17.2)"/>' +
    '<circle class="ee-sheep-wool" cx="47.2" cy="14.5" r="3.4"/>' +
    '<circle class="ee-sheep-eye" cx="53.1" cy="18.6" r="1.05"/>' +
    // 背中の星形の斑紋（夜モードで淡いハローが映える）
    '<circle class="ee-sheep-star-halo" cx="30.5" cy="19.5" r="6.2"/>' +
    '<polygon class="ee-sheep-star" points="30.5,14.8 31.8,17.8 35.1,18.1 32.6,20.2 33.4,23.4 30.5,21.7 27.6,23.4 28.4,20.2 25.9,18.1 29.2,17.8"/>' +
    '</svg>';

  function findBestShelfRowForBook(bookId) {
    const bookshelfEl = document.getElementById('bookshelf');
    if (!bookshelfEl || bookshelfEl.hidden) return null;

    if (bookId) {
      const spine = bookshelfEl.querySelector('.book-spine[data-book-id="' + escapeAttrSelector(bookId) + '"]');
      if (spine) {
        const row = spine.closest('.shelf-row');
        if (row) return row;
      }
    }

    // 見つからない場合はビューポート中央に最も近い棚段を選ぶ
    const rows = bookshelfEl.querySelectorAll('.shelf-row');
    const viewH = window.innerHeight || 844;
    const centerY = viewH * 0.5;
    let bestRow = null;
    let bestDist = Infinity;

    for (let i = 0; i < rows.length; i += 1) {
      const rect = rows[i].getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > viewH) continue;
      const dist = Math.abs((rect.top + rect.bottom) * 0.5 - centerY);
      if (dist < bestDist) {
        bestDist = dist;
        bestRow = rows[i];
      }
    }
    return bestRow || rows[0] || null;
  }

  function triggerStarSheep(book) {
    cancelEgg('sheep');
    if (isDecorEditing() || document.hidden) return;

    let trackEl = null;
    let cleanupTimer = null;

    // 本が棚へ戻るアニメーションの直後に現れる
    const startTimer = window.setTimeout(function () {
      if (isDecorEditing() || document.hidden) {
        cancelEgg('sheep');
        return;
      }
      const rowEl = findBestShelfRowForBook(book && book.id);
      if (!rowEl) {
        cancelEgg('sheep');
        return;
      }

      const rowWidth = Math.max(240, rowEl.clientWidth || rowEl.getBoundingClientRect().width || 340);
      const sheepWidth = isMobileViewport() ? 44 : 52;
      const goingRight = Math.random() >= 0.45;
      const fromX = goingRight ? -(sheepWidth + 8) : rowWidth + 8;
      const toX = goingRight ? rowWidth + 8 : -(sheepWidth + 8);
      const durMs = Math.round(3400 + Math.min(800, rowWidth * 0.55));

      trackEl = document.createElement('div');
      trackEl.className = 'ee-sheep-track';
      trackEl.setAttribute('aria-hidden', 'true');

      const walkerEl = document.createElement('div');
      walkerEl.className = 'ee-sheep-walker';
      walkerEl.style.setProperty('--ee-sheep-from', Math.round(fromX) + 'px');
      walkerEl.style.setProperty('--ee-sheep-to', Math.round(toX) + 'px');
      walkerEl.style.setProperty('--ee-sheep-dur', durMs + 'ms');
      walkerEl.style.setProperty('--ee-sheep-dir', goingRight ? '1' : '-1');

      const bobEl = document.createElement('span');
      bobEl.className = 'ee-sheep-bob';
      bobEl.innerHTML = STAR_SHEEP_SVG;

      walkerEl.appendChild(bobEl);
      trackEl.appendChild(walkerEl);
      rowEl.appendChild(trackEl);

      cleanupTimer = window.setTimeout(function () {
        cancelEgg('sheep');
      }, durMs + 240);
    }, 320);

    activeCancels.sheep = function () {
      window.clearTimeout(startTimer);
      window.clearTimeout(cleanupTimer);
      if (trackEl && trackEl.parentNode) trackEl.parentNode.removeChild(trackEl);
      trackEl = null;
    };
  }

  // ==================== 5. 『世界の終りとハードボイルド・ワンダーランド』／『街とその不確かな壁』— 離れる影 ====================
  function spawnDetachedCatShadowIfVisible() {
    const catEl = document.getElementById('study-resident-cat');
    if (!catEl) return null;
    if (
      catEl.classList.contains('is-cat-suppressed') ||
      catEl.classList.contains('is-cat-vanishing') ||
      catEl.classList.contains('is-cat-walking-move')
    ) {
      return null;
    }

    const rect = catEl.getBoundingClientRect();
    const viewH = window.innerHeight || 844;
    if (rect.width === 0 || rect.height === 0 || rect.bottom < 0 || rect.top > viewH) {
      return null;
    }

    const catBtn = catEl.querySelector('.study-cat-btn');
    const origSvg = catBtn ? catBtn.querySelector('svg') : null;
    if (!origSvg) return null;

    const shadowWrap = document.createElement('span');
    shadowWrap.className = 'ee-detached-cat-shadow';
    shadowWrap.setAttribute('aria-hidden', 'true');

    if (typeof origSvg.cloneNode === 'function') {
      const cloned = origSvg.cloneNode(true);
      cloned.removeAttribute('id');
      shadowWrap.appendChild(cloned);
    } else {
      // モックDOM等のフォールバック
      shadowWrap.innerHTML = origSvg.innerHTML || '';
    }

    catEl.insertBefore(shadowWrap, catBtn);
    return shadowWrap;
  }

  function triggerDetachedShadow(book) {
    cancelEgg('shadow');
    if (isDecorEditing() || document.hidden || !book || !book.id) return;

    let bookShadowEl = null;
    let ownerSpineEl = null;
    let catShadowEl = null;
    let cleanupTimer = null;

    // 本が元の棚位置へ戻って静止した直後（約340ms後）に影が静かにズレ始める
    const startTimer = window.setTimeout(function () {
      if (isDecorEditing() || document.hidden) {
        cancelEgg('shadow');
        return;
      }

      const bookshelfEl = document.getElementById('bookshelf');
      if (!bookshelfEl || bookshelfEl.hidden) {
        cancelEgg('shadow');
        return;
      }

      const spineEl = bookshelfEl.querySelector(
        '.book-spine[data-book-id="' + escapeAttrSelector(book.id) + '"]'
      );
      if (!spineEl) {
        cancelEgg('shadow');
        return;
      }

      const shelfBooksEl = spineEl.closest('.shelf-books');
      if (!shelfBooksEl) {
        cancelEgg('shadow');
        return;
      }

      const booksRect = shelfBooksEl.getBoundingClientRect();
      const spineRect = spineEl.getBoundingClientRect();
      const relLeft = Math.round(spineRect.left - booksRect.left);
      const relTop = Math.round(spineRect.top - booksRect.top);
      const w = Math.max(18, Math.round(spineRect.width || parseFloat(spineEl.style.width) || 40));
      const h = Math.max(110, Math.round(spineRect.height || parseFloat(spineEl.style.height) || 190));

      // 右端ギリギリの本は左方向へズレるように調整してはみ出しを防ぐ
      const nearRightEdge = booksRect.right - spineRect.right < 24;
      const dx = nearRightEdge ? -14 : 14;
      const skew = nearRightEdge ? '6deg' : '-6deg';

      ownerSpineEl = spineEl;
      ownerSpineEl.classList.add('ee-shadow-owner');

      bookShadowEl = document.createElement('span');
      bookShadowEl.className = 'ee-detached-book-shadow';
      bookShadowEl.setAttribute('aria-hidden', 'true');
      bookShadowEl.style.left = relLeft + 'px';
      bookShadowEl.style.top = relTop + 'px';
      bookShadowEl.style.width = w + 'px';
      bookShadowEl.style.height = h + 'px';
      bookShadowEl.style.setProperty('--ee-shadow-dx', dx + 'px');
      bookShadowEl.style.setProperty('--ee-shadow-skew', skew);

      shelfBooksEl.appendChild(bookShadowEl);

      // 画面内に「書斎の猫」がいれば、猫の影も連動してそっとズレて戻る
      catShadowEl = spawnDetachedCatShadowIfVisible();

      cleanupTimer = window.setTimeout(function () {
        cancelEgg('shadow');
      }, 4950);
    }, 340);

    activeCancels.shadow = function () {
      window.clearTimeout(startTimer);
      window.clearTimeout(cleanupTimer);
      if (ownerSpineEl) {
        ownerSpineEl.classList.remove('ee-shadow-owner');
        ownerSpineEl = null;
      }
      if (bookShadowEl && bookShadowEl.parentNode) {
        bookShadowEl.parentNode.removeChild(bookShadowEl);
      }
      bookShadowEl = null;
      if (catShadowEl && catShadowEl.parentNode) {
        catShadowEl.parentNode.removeChild(catShadowEl);
      }
      catShadowEl = null;
    };
  }

  // ==================== 6. 検索ワード隠し応答（村上ワード 5種） ====================
  let isSearchComposing = false;
  let searchDebounceTimer = null;
  let lastTriggeredSearchKey = '';
  let lastTriggeredRawQuery = '';
  let activeEmptyEggKey = '';
  let activeEmptyEggMessage = '';
  let searchWhisperEl = null;
  let originalEyebrowText = null;

  // 画面の隅から顔をひょっこり覗かせる白い羊（インラインSVG・軽量フラット構成）
  const CORNER_SHEEP_SVG =
    '<svg class="ee-corner-sheep-svg" viewBox="0 0 88 76" aria-hidden="true">' +
    // もこもこした肩と頭頂の羊毛
    '<path class="ee-cs-wool" d="M16 76c-4-7-5-16-1-24 2-4 6-7 10-8 1-8 7-15 16-17 3-6 10-10 18-9 7 1 13 5 16 11 7 2 11 9 11 17 0 9-4 20-10 30H16z"/>' +
    '<path class="ee-cs-wool-shade" d="M22 76c-2-5-2-10 0-15 8 4 22 6 36 4 6-1 11-2 15-5-2 6-5 11-8 16H22z"/>' +
    // 左・右の垂れ耳
    '<ellipse class="ee-cs-ear" cx="25" cy="40" rx="10" ry="5" transform="rotate(-24 25 40)"/>' +
    '<ellipse class="ee-cs-ear" cx="67" cy="40" rx="10" ry="5" transform="rotate(24 67 40)"/>' +
    // 顔（静かにこちらを覗き込む表情）
    '<ellipse class="ee-cs-face" cx="46" cy="47" rx="18" ry="16"/>' +
    // 前髪の白いもこもこ
    '<path class="ee-cs-wool" d="M31 37c0-6 5-10 11-9 3-4 10-4 13 0 6-1 11 3 11 9-3 3-8 4-13 2-3 2-9 2-12 0-4 1-8 0-10-2z"/>' +
    // 瞳（少し控えめにこちらを見つめる）
    '<circle class="ee-cs-eye" cx="39" cy="46.5" r="2.1"/>' +
    '<circle class="ee-cs-eye" cx="53" cy="46.5" r="2.1"/>' +
    '<circle class="ee-cs-eye-dot" cx="38.5" cy="45.9" r="0.7"/>' +
    '<circle class="ee-cs-eye-dot" cx="52.5" cy="45.9" r="0.7"/>' +
    // 鼻と口元
    '<path class="ee-cs-muzzle" d="M43 54.5c1.5 1.4 4.5 1.4 6 0M46 53v2.5" fill="none" stroke-width="1.4" stroke-linecap="round"/>' +
    '</svg>';

  function matchSearchWord(rawValue) {
    const trimmed = String(rawValue || '').trim();
    if (!trimmed) return null;
    if (trimmed === 'やれやれ') return 'yareyare';
    if (trimmed === 'スパゲッティ' || trimmed === 'スパゲティ') return 'spaghetti';
    if (trimmed === 'いるかホテル' || trimmed === 'イルカホテル') return 'dolphin';
    if (trimmed === '井戸') return 'well';
    if (trimmed === '1973' || trimmed === '１９７３' || trimmed === 'ピンボール') return 'pinball';
    return null;
  }

  function isEmptyStateVisible() {
    const emptyEl = document.getElementById('empty-state');
    return Boolean(emptyEl && !emptyEl.hidden);
  }

  function removeSearchWhisper() {
    if (searchWhisperEl && searchWhisperEl.parentNode) {
      searchWhisperEl.parentNode.removeChild(searchWhisperEl);
    }
    searchWhisperEl = null;
  }

  function showSearchWhisper(text) {
    removeSearchWhisper();
    const bookshelfEl = document.getElementById('bookshelf');
    const timelineEl = document.getElementById('timeline-list');
    const anchor = bookshelfEl && !bookshelfEl.hidden ? bookshelfEl : timelineEl;
    if (!anchor || !anchor.parentNode) return;

    const whisper = document.createElement('p');
    whisper.className = 'ee-search-whisper';
    whisper.setAttribute('role', 'status');
    whisper.textContent = text;
    anchor.parentNode.insertBefore(whisper, anchor);
    searchWhisperEl = whisper;
  }

  function clearEmptyStateOverride() {
    cancelEgg('searchSpaghetti');
    removeSearchWhisper();
    activeEmptyEggKey = '';
    activeEmptyEggMessage = '';

    const emptyEl = document.getElementById('empty-state');
    const descEl = document.getElementById('empty-state-desc');
    if (emptyEl) {
      emptyEl.classList.remove('ee-empty-literary');
    }
    if (descEl) {
      descEl.hidden = false;
    }
  }

  function applyLiteraryEmptyState(key, message) {
    const emptyEl = document.getElementById('empty-state');
    const titleEl = document.getElementById('empty-state-title');
    const descEl = document.getElementById('empty-state-desc');
    if (!emptyEl || emptyEl.hidden || !titleEl) return false;

    activeEmptyEggKey = key;
    activeEmptyEggMessage = message;
    emptyEl.classList.add('ee-empty-literary');
    titleEl.textContent = message;
    if (descEl) {
      descEl.hidden = true;
    }
    return true;
  }

  // --- 検索②: スパゲッティ（極小7分タイマー＋完了時の控えめなキッチンベル音） ---
  function playKitchenBellDing() {
    if (!isSoundEnabled() || document.hidden) return;
    const ctx = acquireAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.02;
    const createdNodes = [];

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.12, now);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(6200, now);

    lpf.connect(master);
    master.connect(ctx.destination);
    createdNodes.push(lpf, master);

    const partials = [
      { freq: 1760, amp: 0.58, decay: 1.35 },
      { freq: 3528, amp: 0.28, decay: 0.92 },
      { freq: 5260, amp: 0.14, decay: 0.55 },
    ];

    for (let i = 0; i < partials.length; i += 1) {
      const p = partials[i];
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(p.amp, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(env);
      env.connect(lpf);
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
      createdNodes.push(osc, env);
    }

    const releaseVoice = trackAudioVoice(1550);
    window.setTimeout(function () {
      safeDisconnect(createdNodes);
      releaseVoice();
    }, 1520);
  }

  function formatMinSec(totalSec) {
    const clamped = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function mountSpaghettiTimer() {
    cancelEgg('searchSpaghetti');
    const emptyEl = document.getElementById('empty-state');
    const titleEl = document.getElementById('empty-state-title');
    const resetBtn = document.getElementById('reset-filters-btn');
    if (!emptyEl || emptyEl.hidden) return;

    const INITIAL_SEC = 420; // 7分
    let remainingSec = INITIAL_SEC;
    let running = false;
    let finished = false;
    let intervalId = null;

    const wrap = document.createElement('div');
    wrap.className = 'ee-spaghetti-timer';
    wrap.setAttribute('aria-label', 'スパゲッティ7分タイマー');

    const readout = document.createElement('span');
    readout.className = 'ee-spaghetti-readout';
    readout.textContent = formatMinSec(remainingSec);

    const actions = document.createElement('div');
    actions.className = 'ee-spaghetti-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'ee-spaghetti-btn ee-spaghetti-btn--primary';
    toggleBtn.textContent = '茹ではじめる';

    const resetTimerBtn = document.createElement('button');
    resetTimerBtn.type = 'button';
    resetTimerBtn.className = 'ee-spaghetti-btn';
    resetTimerBtn.textContent = 'リセット';
    resetTimerBtn.hidden = true;

    function syncTimerUI() {
      readout.textContent = formatMinSec(remainingSec);
      wrap.classList.toggle('is-running', running);
      wrap.classList.toggle('is-done', finished);

      if (finished) {
        toggleBtn.textContent = 'もう一度茹でる';
        resetTimerBtn.hidden = true;
      } else if (running) {
        toggleBtn.textContent = '一時停止';
        resetTimerBtn.hidden = false;
      } else if (remainingSec < INITIAL_SEC) {
        toggleBtn.textContent = '再開';
        resetTimerBtn.hidden = false;
      } else {
        toggleBtn.textContent = '茹ではじめる';
        resetTimerBtn.hidden = true;
      }
    }

    function stopInterval() {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
      running = false;
    }

    function resetTimer() {
      stopInterval();
      remainingSec = INITIAL_SEC;
      finished = false;
      if (titleEl && activeEmptyEggKey === 'spaghetti') {
        activeEmptyEggMessage = 'FMラジオをつけ、スパゲッティを茹でているところだ。';
        titleEl.textContent = activeEmptyEggMessage;
      }
      syncTimerUI();
    }

    function startTimer() {
      if (finished) {
        resetTimer();
      }
      if (running) return;
      running = true;
      syncTimerUI();
      intervalId = window.setInterval(function () {
        if (!wrap.isConnected) {
          stopInterval();
          return;
        }
        remainingSec = Math.max(0, remainingSec - 1);
        if (remainingSec === 0) {
          stopInterval();
          finished = true;
          if (titleEl && activeEmptyEggKey === 'spaghetti') {
            activeEmptyEggMessage = 'ちょうどアルデンテに茹で上がったようだ。';
            titleEl.textContent = activeEmptyEggMessage;
          }
          playKitchenBellDing();
        }
        syncTimerUI();
      }, 1000);
    }

    toggleBtn.addEventListener('click', function () {
      if (running) {
        stopInterval();
        syncTimerUI();
      } else {
        startTimer();
      }
    });

    resetTimerBtn.addEventListener('click', resetTimer);

    actions.appendChild(toggleBtn);
    actions.appendChild(resetTimerBtn);
    wrap.appendChild(readout);
    wrap.appendChild(actions);

    if (resetBtn && resetBtn.parentNode === emptyEl) {
      emptyEl.insertBefore(wrap, resetBtn);
    } else {
      emptyEl.appendChild(wrap);
    }

    activeCancels.searchSpaghetti = function () {
      stopInterval();
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    };
  }

  // --- 検索③: いるかホテル（画面隅からそっと覗く白い羊） ---
  function triggerCornerSheepPeek() {
    cancelEgg('searchCornerSheep');
    if (isDecorEditing() || document.hidden) return;

    const sheepWrap = document.createElement('div');
    sheepWrap.className = 'ee-corner-sheep';
    sheepWrap.setAttribute('aria-hidden', 'true');
    sheepWrap.innerHTML = CORNER_SHEEP_SVG;
    document.body.appendChild(sheepWrap);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchCornerSheep');
    }, 2850);

    activeCancels.searchCornerSheep = function () {
      window.clearTimeout(cleanupTimer);
      if (sheepWrap.parentNode) sheepWrap.parentNode.removeChild(sheepWrap);
    };
  }

  // --- 検索④: 井戸（昼モードでも発動する一筋の縦の光） ---
  function triggerSearchWellShaft() {
    cancelEgg('searchWellShaft');
    if (isDecorEditing() || document.hidden) return;

    const overlay = document.createElement('div');
    overlay.className = 'ee-search-well-shaft';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlay);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchWellShaft');
    }, 3350);

    activeCancels.searchWellShaft = function () {
      window.clearTimeout(cleanupTimer);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };
  }

  // --- 検索⑤: 1973 / ピンボール（ヘッダー年号の電光スコア回転＋電子チャイム） ---
  function playPinballChime(createdNodes) {
    if (!isSoundEnabled() || document.hidden) return null;
    const ctx = acquireAudioContext();
    if (!ctx) return null;

    const now = ctx.currentTime + 0.02;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.075, now);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(5400, now);

    lpf.connect(master);
    master.connect(ctx.destination);
    createdNodes.push(lpf, master);

    // 軽やかなレトロ電子ピンボール・アルペジオ（ピ・ポ・パーン）
    const notes = [
      { offset: 0.08, freq: 1318.5, dur: 0.14, gain: 0.55 }, // E6
      { offset: 0.22, freq: 1760.0, dur: 0.15, gain: 0.62 }, // A6
      { offset: 0.38, freq: 2217.5, dur: 0.52, gain: 0.72 }, // C#7（1973停止と同期）
    ];

    for (let i = 0; i < notes.length; i += 1) {
      const n = notes[i];
      const t0 = now + n.offset;

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(n.freq, t0);

      const osc2 = ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(n.freq * 2, t0);

      const sqMix = ctx.createGain();
      sqMix.gain.setValueAtTime(0.14, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(n.gain, t0 + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

      osc1.connect(env);
      osc2.connect(sqMix);
      sqMix.connect(env);
      env.connect(lpf);

      osc1.start(t0);
      osc1.stop(t0 + n.dur + 0.04);
      osc2.start(t0);
      osc2.stop(t0 + n.dur + 0.04);

      createdNodes.push(osc1, osc2, sqMix, env);
    }

    return trackAudioVoice(1050);
  }

  function triggerPinballScore() {
    cancelEgg('searchPinball');
    if (isDecorEditing() || document.hidden) return;

    const eyebrowEl = document.querySelector('.site-eyebrow');
    if (!eyebrowEl) return;

    // 初回のみ元の文字列を保存し、連打時でも正確に「1979 – 2026」へ復元する
    if (originalEyebrowText === null) {
      originalEyebrowText = eyebrowEl.textContent || 'HARUKI MURAKAMI COMPLETE BIBLIOGRAPHY · 1979 – 2026';
    }

    const match = originalEyebrowText.match(/^(.*?)(\d{4}\s*[–—-]\s*\d{4})(.*)$/);
    const prefix = match ? match[1] : originalEyebrowText + ' ';
    const origRange = match ? match[2] : '1979 – 2026';
    const suffix = match ? match[3] : '';

    eyebrowEl.textContent = '';
    if (prefix) eyebrowEl.appendChild(document.createTextNode(prefix));
    const digitSpan = document.createElement('span');
    digitSpan.className = 'ee-pinball-digits';
    digitSpan.textContent = origRange;
    eyebrowEl.appendChild(digitSpan);
    if (suffix) eyebrowEl.appendChild(document.createTextNode(suffix));
    eyebrowEl.classList.add('ee-pinball-active');

    const createdNodes = [];
    let releaseVoice = playPinballChime(createdNodes);

    const spinFramesA = [
      '1984 – 2011',
      '1969 – 2004',
      '1991 – 1982',
      '1977 – 2019',
      '1958 – 1998',
      '1971 – 1975',
      '1974 – 1972',
    ];
    const spinFramesB = [
      '1974 – 1987',
      '1982 – 2002',
      '1976 – 2014',
      '1980 – 2021',
      '1978 – 2024',
      origRange,
    ];

    const timersList = [];
    function schedule(fn, ms) {
      const id = window.setTimeout(fn, ms);
      timersList.push(id);
      return id;
    }

    // Phase 1: 高速回転（0〜420ms）
    for (let i = 0; i < spinFramesA.length; i += 1) {
      (function (frameText, delay) {
        schedule(function () {
          digitSpan.textContent = frameText;
        }, delay);
      })(spinFramesA[i], i * 60);
    }

    // Phase 2: 「1973 – 1973」で 0.38s ピタッと停止＆煌めき
    schedule(function () {
      digitSpan.textContent = '1973 – 1973';
      digitSpan.classList.add('is-locked');
    }, 440);

    // Phase 3: 再びパラパラ回って元の「1979 – 2026」へ着地
    schedule(function () {
      digitSpan.classList.remove('is-locked');
    }, 820);

    for (let j = 0; j < spinFramesB.length; j += 1) {
      (function (frameText, delay) {
        schedule(function () {
          digitSpan.textContent = frameText;
        }, delay);
      })(spinFramesB[j], 840 + j * 70);
    }

    // 完了後に元テキストとスタイルを完全復元
    schedule(function () {
      cancelEgg('searchPinball');
    }, 1340);

    activeCancels.searchPinball = function () {
      for (let k = 0; k < timersList.length; k += 1) {
        window.clearTimeout(timersList[k]);
      }
      safeDisconnect(createdNodes);
      if (typeof releaseVoice === 'function') {
        releaseVoice();
        releaseVoice = null;
      }
      eyebrowEl.classList.remove('ee-pinball-active');
      if (originalEyebrowText !== null) {
        eyebrowEl.textContent = originalEyebrowText;
      }
    };
  }

  function clearAllSearchEggs() {
    window.clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
    clearEmptyStateOverride();
    cancelEgg('searchCornerSheep');
    cancelEgg('searchWellShaft');
    cancelEgg('searchPinball');
    lastTriggeredSearchKey = '';
    lastTriggeredRawQuery = '';
  }

  function evaluateSearchQuery() {
    const inputEl = document.getElementById('search-input');
    if (!inputEl) return;

    const trimmed = String(inputEl.value || '').trim();
    const key = matchSearchWord(trimmed);
    if (!key) {
      clearEmptyStateOverride();
      lastTriggeredSearchKey = '';
      lastTriggeredRawQuery = '';
      return;
    }

    if (isDecorEditing()) return;

    // 0件専用の2ワード（やれやれ / スパゲッティ）は0件でない場合は発動しない
    if ((key === 'yareyare' || key === 'spaghetti') && !isEmptyStateVisible()) {
      clearEmptyStateOverride();
      lastTriggeredSearchKey = '';
      lastTriggeredRawQuery = '';
      return;
    }

    // 同じ文字列・同じ空状態での多重発火を防止
    if (key === lastTriggeredSearchKey && trimmed === lastTriggeredRawQuery) return;

    // 前回の空状態カスタムがあれば解除してから新ワードを発動
    clearEmptyStateOverride();
    lastTriggeredSearchKey = key;
    lastTriggeredRawQuery = trimmed;

    if (key === 'yareyare') {
      applyLiteraryEmptyState('yareyare', 'やれやれ、と僕は言った。');
    } else if (key === 'spaghetti') {
      if (applyLiteraryEmptyState('spaghetti', 'FMラジオをつけ、スパゲッティを茹でているところだ。')) {
        mountSpaghettiTimer();
      }
    } else if (key === 'dolphin') {
      if (isEmptyStateVisible()) {
        applyLiteraryEmptyState('dolphin', 'ここにはもうないようだ。');
      } else {
        showSearchWhisper('ここにはもうないようだ。');
      }
      triggerCornerSheepPeek();
    } else if (key === 'well') {
      if (isEmptyStateVisible()) {
        applyLiteraryEmptyState('well', '底のほうは静かで、冷たかった。');
      }
      triggerSearchWellShaft();
    } else if (key === 'pinball') {
      triggerPinballScore();
    }
  }

  function bindSearchEasterEggs() {
    const inputEl = document.getElementById('search-input');
    if (!inputEl) return;

    inputEl.addEventListener('compositionstart', function () {
      isSearchComposing = true;
      window.clearTimeout(searchDebounceTimer);
    });

    inputEl.addEventListener('compositionend', function () {
      isSearchComposing = false;
      window.clearTimeout(searchDebounceTimer);
      searchDebounceTimer = window.setTimeout(evaluateSearchQuery, 370);
    });

    inputEl.addEventListener('input', function () {
      window.clearTimeout(searchDebounceTimer);
      const trimmed = String(inputEl.value || '').trim();
      const currentKey = matchSearchWord(trimmed);

      // 入力消去・別ワードへの変更時はタイマー・空状態差し替えを即座にクリーンアップ
      if (!currentKey || trimmed !== lastTriggeredRawQuery) {
        clearEmptyStateOverride();
        if (!currentKey) {
          lastTriggeredSearchKey = '';
          lastTriggeredRawQuery = '';
        }
      }

      if (isSearchComposing) return;
      searchDebounceTimer = window.setTimeout(evaluateSearchQuery, 370);
    });

    const clearBtn = document.getElementById('search-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', clearAllSearchEggs);
    }

    const resetBtn = document.getElementById('reset-filters-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', clearAllSearchEggs);
    }
  }

  // ==================== イベント購読＆初期化 ====================
  function handleBookOpened(event) {
    const detail = event && event.detail ? event.detail : null;
    const book = detail && detail.book ? detail.book : null;
    const title = getTitle(book);

    // 別の本へ移動・引き抜き開始時は待機中の鈴タイマーを必ずキャンセル
    cancelEgg('bell');

    // モーダルが実際に開いたタイミング（fromShelf === false）で判定
    if (detail && detail.fromShelf) return;
    if (title.indexOf('騎士団長殺し') !== -1) {
      scheduleCommendatoreBell();
    }
  }

  function handleModalClosed(event) {
    // モーダルを閉じたら『騎士団長殺し』の鈴待機を必ずキャンセル
    cancelEgg('bell');

    if (isDecorEditing()) return;
    const detail = event && event.detail ? event.detail : null;
    const book = detail && detail.book ? detail.book : null;
    const title = getTitle(book);
    if (!title) return;

    if (title.indexOf('海辺のカフカ') !== -1) {
      triggerKafkaFish();
    } else if (title.indexOf('ねじまき鳥クロニクル') !== -1) {
      triggerWindUpWell();
    } else if (title.indexOf('羊をめぐる冒険') !== -1) {
      triggerStarSheep(book);
    } else if (
      title.indexOf('世界の終りとハードボイルド・ワンダーランド') !== -1 ||
      title.indexOf('街とその不確かな壁') !== -1
    ) {
      triggerDetachedShadow(book);
    }
  }

  function handleThemeChanged(event) {
    const theme = event && event.detail ? event.detail.theme : null;
    if (theme !== 'night') {
      cancelEgg('bell');
    }
  }

  function handleDecorModeChanged(event) {
    decorEditActive = Boolean(event && event.detail && event.detail.active);
    if (decorEditActive) {
      cancelAllEggs();
      clearEmptyStateOverride();
      lastTriggeredSearchKey = '';
    }
  }

  function init() {
    window.addEventListener('bookshelf:bookOpened', handleBookOpened);
    window.addEventListener('bookshelf:modalClosed', handleModalClosed);
    window.addEventListener('bookshelf:themeChanged', handleThemeChanged);
    window.addEventListener('bookshelf:decorModeChanged', handleDecorModeChanged);
    window.addEventListener('bookshelf:rendered', function () {
      // 棚の再描画で本の影がDOMから剥がれた場合、連動中の猫の影も即座に片付ける
      const strayCatShadows = document.querySelectorAll('.ee-detached-cat-shadow');
      if (strayCatShadows.length > 0 && !document.querySelector('.ee-detached-book-shadow')) {
        cancelEgg('shadow');
      }

      // 検索入力がクリアされた場合は検索系イースターエッグを確実に片付ける
      const inputEl = document.getElementById('search-input');
      const currentKey = inputEl ? matchSearchWord(inputEl.value) : null;
      if (!currentKey) {
        if (activeEmptyEggKey || searchWhisperEl) {
          clearEmptyStateOverride();
        }
        lastTriggeredSearchKey = '';
        lastTriggeredRawQuery = '';
      } else if (activeEmptyEggKey === currentKey && isEmptyStateVisible()) {
        // フィルター切替等で空状態が再描画された場合、静かな明朝体メッセージを維持する
        const emptyEl = document.getElementById('empty-state');
        const titleEl = document.getElementById('empty-state-title');
        const descEl = document.getElementById('empty-state-desc');
        if (emptyEl) emptyEl.classList.add('ee-empty-literary');
        if (titleEl && activeEmptyEggMessage) titleEl.textContent = activeEmptyEggMessage;
        if (descEl) descEl.hidden = true;
      } else if (currentKey === 'dolphin' && searchWhisperEl && isEmptyStateVisible()) {
        removeSearchWhisper();
        applyLiteraryEmptyState('dolphin', 'ここにはもうないようだ。');
      } else if (activeEmptyEggKey && !isEmptyStateVisible()) {
        clearEmptyStateOverride();
      }
    });

    bindSearchEasterEggs();

    // 効果音ボタンOFF化時に待機中の鈴タイマーを即キャンセル
    const soundBtn = document.getElementById('sound-toggle-btn');
    if (soundBtn) {
      soundBtn.addEventListener('click', function () {
        if (!isSoundEnabled()) {
          cancelEgg('bell');
        }
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        cancelEgg('bell');
      }
    });
  }

  window.MURAKAMI_EASTER_EGGS = {
    cancelAll: cancelAllEggs,
    triggerKafkaFish: triggerKafkaFish,
    triggerWindUpWell: triggerWindUpWell,
    triggerStarSheep: triggerStarSheep,
    triggerDetachedShadow: triggerDetachedShadow,
    evaluateSearchQuery: evaluateSearchQuery,
    clearAllSearchEggs: clearAllSearchEggs,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
