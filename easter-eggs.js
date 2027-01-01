/**
 * 村上春樹 全著作年表 — 作品別・検索ワード別の隠し演出（イースターエッグ）
 *
 * - 作品別イースターエッグ（10種）
 * - 検索ワード隠し応答（村上ワード 15種）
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
    sputnik: null,
    dance: null,
    tsukuru: null,
    quakeFrog: null,
    elephant: null,
    searchCornerSheep: null,
    searchWellShaft: null,
    searchPinball: null,
    searchSpaghetti: null,
    searchJsBar: null,
    searchPeterCat: null,
    searchWatanabe: null,
    searchLittlePeople: null,
    searchInklings: null,
    searchUnicorn: null,
    searchCrow: null,
    searchElevator: null,
    searchIroning: null,
    searchDonut: null,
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

  function emitSecretDiscovered(id) {
    window.dispatchEvent(new CustomEvent('bookshelf:secretDiscovered', { detail: { id: id } }));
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
    emitSecretDiscovered('book-kafka-fish');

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
      emitSecretDiscovered('book-commendatore-bell');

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
    emitSecretDiscovered('book-windup-well');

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
      emitSecretDiscovered('book-sheep-walk');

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
      emitSecretDiscovered('book-shadow-detach');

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

  // ==================== 6. 検索ワード隠し応答（村上ワード 15種） ====================
  let isSearchComposing = false;
  let searchDebounceTimer = null;
  let lastTriggeredSearchKey = '';
  let lastTriggeredRawQuery = '';
  let activeEmptyEggKey = '';
  let activeEmptyEggMessage = '';
  let activeSearchWordKey = '';
  let activeSearchWordMessage = '';
  let searchWhisperEl = null;
  let emptyInlineArtEl = null;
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

  // 1. ジェイズ・バー：琥珀色の冷えたビールグラスとピーナッツの小皿（インラインSVG）
  const JS_BAR_GLASS_SVG =
    '<svg class="ee-jsbar-svg" viewBox="0 0 84 78" aria-hidden="true">' +
    // カウンター接地影
    '<ellipse class="ee-jsbar-shadow" cx="36" cy="73.5" rx="22" ry="3.2"/>' +
    '<ellipse class="ee-jsbar-shadow" cx="67" cy="73.5" rx="13" ry="2.4"/>' +
    // ピーナッツの小皿
    '<path class="ee-jsbar-plate" d="M55 68.5 Q67 74.5 79 68.5 Q75 66.5 67 66.5 Q59 66.5 55 68.5 Z"/>' +
    '<ellipse class="ee-jsbar-peanut" cx="63.5" cy="65.8" rx="3.4" ry="2.1" transform="rotate(-14 63.5 65.8)"/>' +
    '<ellipse class="ee-jsbar-peanut" cx="69.6" cy="65.5" rx="3.2" ry="2" transform="rotate(16 69.6 65.5)"/>' +
    '<ellipse class="ee-jsbar-peanut" cx="66.6" cy="63.2" rx="2.9" ry="1.8" transform="rotate(-6 66.6 63.2)"/>' +
    // グラス内の琥珀色のビール
    '<path class="ee-jsbar-beer" d="M22.8 25.5 L49.2 25.5 L46.2 68.5 C46 70.6 43.8 71.8 36 71.8 C28.2 71.8 26 70.6 25.8 68.5 Z"/>' +
    // クリーミーな泡の層
    '<path class="ee-jsbar-foam" d="M21.8 18.2 C24.5 14.4 29.8 13.8 34.2 15.6 C37.8 13.4 43.6 14 47.4 16.5 C49.4 17.8 50.1 19.6 49.6 22.8 C46.2 25.2 41.2 25.6 36 25 C30.4 25.8 25.4 25 22.2 23.2 Z"/>' +
    // グラス本体の輪郭と控えめなハイライト
    '<path class="ee-jsbar-glass" d="M21 15 L51 15 L47.2 69.2 C46.9 71.7 44.3 73 36 73 C27.7 73 25.1 71.7 24.8 69.2 Z" fill="none" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path class="ee-jsbar-glint" d="M26.8 26 L29.2 66.5" fill="none" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';

  // 3. ワタナベノボル：暗がりにそっと浮かぶ琥珀色の猫の瞳（インラインSVG）
  const WATANABE_EYES_SVG =
    '<svg class="ee-watanabe-eyes-svg" viewBox="0 0 88 38" aria-hidden="true">' +
    '<g class="ee-cat-eye-pair">' +
    // 左目（アーモンド型）
    '<path class="ee-cat-eye-amber" d="M13 19 C18 11.8 30 11.8 36 19 C30 25.6 18 25.6 13 19 Z"/>' +
    '<ellipse class="ee-cat-eye-slit" cx="24.5" cy="19" rx="1.9" ry="5.1"/>' +
    '<circle class="ee-cat-eye-spark" cx="22.4" cy="17.1" r="1.15"/>' +
    // 右目（アーモンド型）
    '<path class="ee-cat-eye-amber" d="M52 19 C58 11.8 70 11.8 75 19 C70 25.6 58 25.6 52 19 Z"/>' +
    '<ellipse class="ee-cat-eye-slit" cx="63.5" cy="19" rx="1.9" ry="5.1"/>' +
    '<circle class="ee-cat-eye-spark" cx="61.4" cy="17.1" r="1.15"/>' +
    '</g>' +
    '</svg>';

  // 4. リトル・ピープル：空気さなぎを編む銀白色の細い光の糸（インラインSVG）
  const AIR_CHRYSALIS_SVG =
    '<svg class="ee-chrysalis-svg" viewBox="0 0 420 180" aria-hidden="true">' +
    '<path class="ee-chrysalis-thread ee-chrysalis-thread--1" pathLength="100" d="M24 128 C94 42, 168 22, 224 72 C276 118, 336 124, 398 54" fill="none"/>' +
    '<path class="ee-chrysalis-thread ee-chrysalis-thread--2" pathLength="100" d="M46 58 C126 134, 206 144, 266 84 C312 38, 358 46, 394 114" fill="none"/>' +
    '<path class="ee-chrysalis-thread ee-chrysalis-thread--3" pathLength="100" d="M98 148 C144 48, 256 34, 314 102 C338 130, 294 156, 212 134 C150 118, 128 74, 186 44" fill="none"/>' +
    '<path class="ee-chrysalis-thread ee-chrysalis-thread--4" pathLength="100" d="M138 36 C214 26, 298 62, 286 118 C276 154, 182 158, 134 112" fill="none"/>' +
    '</svg>';

  // 7. カラス：横向きシルエット＋ゆったり上下する翼（インラインSVG）
  const CROW_SVG =
    '<svg class="ee-crow-svg" viewBox="0 0 92 56" aria-hidden="true">' +
    '<g class="ee-crow-wing-back">' +
    '<path class="ee-crow-shape" d="M44 27 C37 15, 25 8, 12 7 C22 15, 29 22, 34 29 Z"/>' +
    '</g>' +
    // 胴体・尾羽・頭部とくちばし（右方向へ滑空）
    '<path class="ee-crow-shape" d="M8 31 L26 27 C38 23.5, 52 22.5, 64 25 C69 22.2, 74.5 22.4, 78.2 25.2 L88 26.8 L79.2 29.8 C76.6 32.2, 71.2 32.4, 65.5 31.2 C54 34.4, 41 35, 28 33.4 L11 36.2 L16 32.4 Z"/>' +
    '<g class="ee-crow-wing-front">' +
    '<path class="ee-crow-shape" d="M51 27.5 C46 13, 33 4.5, 19 4 C27 13.5, 34 22.5, 39.5 29.8 Z"/>' +
    '</g>' +
    '</svg>';

  // 10. ドーナツ：小皿にのったクラシック・ドーナツとほのかな湯気（インラインSVG）
  const CLASSIC_DONUT_SVG =
    '<svg class="ee-donut-svg" viewBox="0 0 96 68" aria-hidden="true">' +
    // ほのかな湯気
    '<path class="ee-donut-steam ee-donut-steam--1" d="M39 20 C37 14, 42 11, 39 5" fill="none" stroke-width="1.25" stroke-linecap="round"/>' +
    '<path class="ee-donut-steam ee-donut-steam--2" d="M54 19 C56 13, 51 10, 54 4" fill="none" stroke-width="1.2" stroke-linecap="round"/>' +
    // 受け皿の影と小皿
    '<ellipse class="ee-donut-plate-shadow" cx="48" cy="59.5" rx="34" ry="4.5"/>' +
    '<ellipse class="ee-donut-plate" cx="48" cy="55.5" rx="36" ry="7.2"/>' +
    '<ellipse class="ee-donut-plate-inner" cx="48" cy="55" rx="26" ry="4.2"/>' +
    // ドーナツ本体（リング）
    '<path class="ee-donut-body" fill-rule="evenodd" d="M48 25 C64 25, 74 33.2, 74 42.5 C74 51.8, 64 58.2, 48 58.2 C32 58.2, 22 51.8, 22 42.5 C22 33.2, 32 25, 48 25 Z M48 36.2 C41.6 36.2, 37.8 39, 37.8 42.3 C37.8 45.6, 41.6 48.2, 48 48.2 C54.4 48.2, 58.2 45.6, 58.2 42.3 C58.2 39, 54.4 36.2, 48 36.2 Z"/>' +
    // 焼き色のハイライトと控えめなアイシング／シュガーライン
    '<path class="ee-donut-highlight" d="M29 37.2 C33 31.4, 41 28.8, 49.5 28.8 C57 28.8, 63.2 31.2, 67 35.4" fill="none" stroke-width="2" stroke-linecap="round"/>' +
    '<path class="ee-donut-crumb" d="M35 49.5 C40 52.2, 56 52.2, 61.5 49.2" fill="none" stroke-width="1.2" stroke-linecap="round"/>' +
    '</svg>';

  function normalizeSearchWord(rawValue) {
    let s = String(rawValue || '').trim();
    if (!s) return '';
    if (typeof s.normalize === 'function') {
      s = s.normalize('NFKC');
    } else {
      s = s.replace(/[！-～]/g, function (ch) {
        return String.fromCharCode(ch.charCodeAt(0) - 0xfee0);
      });
    }
    s = s.toLowerCase();
    // 空白・全角空白・中黒・アポストロフィを吸収
    s = s.replace(/[\s\u3000・･'’‘`´]+/g, '');
    return s;
  }

  function matchSearchWord(rawValue) {
    const norm = normalizeSearchWord(rawValue);
    if (!norm) return null;

    // 既存5種
    if (norm === 'やれやれ') return 'yareyare';
    if (norm === 'スパゲッティ' || norm === 'スパゲティ') return 'spaghetti';
    if (norm === 'いるかホテル' || norm === 'イルカホテル') return 'dolphin';
    if (norm === '井戸') return 'well';
    if (norm === '1973' || norm === 'ピンボール') return 'pinball';

    // 新規10種
    if (norm === 'ジェイズバー' || norm === 'jsbar') return 'jsBar';
    if (norm === 'ピーターキャット' || norm === 'petercat') return 'peterCat';
    if (norm === 'ワタナベノボル' || norm === 'わたなべのぼる' || norm === '綿谷昇') {
      return 'watanabeNoboru';
    }
    if (norm === 'リトルピープル' || norm === '空気さなぎ') return 'littlePeople';
    if (norm === 'やみくろ' || norm === 'ヤミクロ') return 'inklings';
    if (norm === '一角獣' || norm === 'ユニコーン' || norm === '古い夢') return 'unicorn';
    if (norm === 'カラス' || norm === 'からす' || norm === 'カラスと呼ばれる少年') return 'crow';
    if (norm === 'エレベーター' || norm === 'えれべーたー') return 'elevator';
    if (norm === 'アイロン' || norm === 'アイロンがけ') return 'ironing';
    if (norm === 'ドーナツ' || norm === 'どーなつ' || norm === 'ダンキンドーナツ') return 'donut';

    return null;
  }

  function isEmptyStateVisible() {
    const emptyEl = document.getElementById('empty-state');
    return Boolean(emptyEl && !emptyEl.hidden);
  }

  function removeEmptyInlineArt() {
    if (emptyInlineArtEl && emptyInlineArtEl.parentNode) {
      emptyInlineArtEl.parentNode.removeChild(emptyInlineArtEl);
    }
    emptyInlineArtEl = null;
  }

  function mountEmptyInlineArt(html, className) {
    removeEmptyInlineArt();
    const emptyEl = document.getElementById('empty-state');
    const titleEl = document.getElementById('empty-state-title');
    if (!emptyEl || emptyEl.hidden || !titleEl) return null;

    const artWrap = document.createElement('div');
    artWrap.className = 'ee-empty-inline-art' + (className ? ' ' + className : '');
    artWrap.setAttribute('aria-hidden', 'true');
    artWrap.innerHTML = html;
    emptyEl.insertBefore(artWrap, titleEl);
    emptyInlineArtEl = artWrap;
    return artWrap;
  }

  function removeSearchWhisper() {
    if (searchWhisperEl && searchWhisperEl.parentNode) {
      searchWhisperEl.parentNode.removeChild(searchWhisperEl);
    }
    searchWhisperEl = null;
  }

  function showSearchWhisper(text, inlineArtHtml, inlineArtClass) {
    removeSearchWhisper();
    const bookshelfEl = document.getElementById('bookshelf');
    const timelineEl = document.getElementById('timeline-list');
    const anchor = bookshelfEl && !bookshelfEl.hidden ? bookshelfEl : timelineEl;
    if (!anchor || !anchor.parentNode) return;

    if (!inlineArtHtml) {
      const whisper = document.createElement('p');
      whisper.className = 'ee-search-whisper';
      whisper.setAttribute('role', 'status');
      whisper.textContent = text;
      anchor.parentNode.insertBefore(whisper, anchor);
      searchWhisperEl = whisper;
      return;
    }

    const whisper = document.createElement('div');
    whisper.className = 'ee-search-whisper';
    whisper.setAttribute('role', 'status');

    const art = document.createElement('div');
    art.className = 'ee-whisper-art' + (inlineArtClass ? ' ' + inlineArtClass : '');
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = inlineArtHtml;
    whisper.appendChild(art);

    const p = document.createElement('p');
    p.className = 'ee-search-whisper-text';
    p.textContent = text;
    whisper.appendChild(p);

    anchor.parentNode.insertBefore(whisper, anchor);
    searchWhisperEl = whisper;
  }

  function clearEmptyStateOverride() {
    cancelEgg('searchSpaghetti');
    cancelEgg('searchDonut');
    removeEmptyInlineArt();
    removeSearchWhisper();
    activeEmptyEggKey = '';
    activeEmptyEggMessage = '';
    activeSearchWordKey = '';
    activeSearchWordMessage = '';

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
    activeSearchWordKey = key;
    activeSearchWordMessage = message;
    emptyEl.classList.add('ee-empty-literary');
    titleEl.textContent = message;
    if (descEl) {
      descEl.hidden = true;
    }
    return true;
  }

  function presentSearchMessage(key, message, inlineArtHtml, inlineArtClass) {
    activeSearchWordKey = key;
    activeSearchWordMessage = message;
    if (isEmptyStateVisible()) {
      removeSearchWhisper();
      applyLiteraryEmptyState(key, message);
      if (inlineArtHtml) {
        mountEmptyInlineArt(inlineArtHtml, inlineArtClass);
      }
      return 'empty';
    }
    removeEmptyInlineArt();
    showSearchWhisper(message, inlineArtHtml, inlineArtClass);
    return 'whisper';
  }

  // 書斎の猫が現在ビューポート内に表示されているか判定
  function getVisibleStudyCat() {
    const bookshelfEl = document.getElementById('bookshelf');
    if (!bookshelfEl || bookshelfEl.hidden) return null;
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
    return catEl;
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
        activeSearchWordMessage = activeEmptyEggMessage;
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
            activeSearchWordMessage = activeEmptyEggMessage;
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

  // --- 新規検索①: ジェイズ・バー（グラス＋炭酸の泡SVG＋木質コトッ＆炭酸シュワ音） ---
  function playJsBarSound(createdNodes) {
    if (!isSoundEnabled() || document.hidden) return null;
    const ctx = acquireAudioContext();
    if (!ctx) return null;

    const now = ctx.currentTime + 0.02;

    // 1) カウンターにグラスを置く低い「コトッ」という短い木質音
    const woodFilter = ctx.createBiquadFilter();
    woodFilter.type = 'lowpass';
    woodFilter.frequency.setValueAtTime(520, now);
    woodFilter.connect(ctx.destination);

    const thumpOsc = ctx.createOscillator();
    thumpOsc.type = 'triangle';
    thumpOsc.frequency.setValueAtTime(162, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(72, now + 0.068);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.072, now + 0.006);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.082);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(woodFilter);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.095);
    createdNodes.push(woodFilter, thumpOsc, thumpGain);

    // 2) ごく微かな炭酸の「シュワ…」という短いノイズ（+70ms）
    const sampleRate = ctx.sampleRate || 44100;
    const fizzDur = 0.54;
    const frameCount = Math.max(1, Math.floor(sampleRate * (fizzDur + 0.06)));
    const buf = ctx.createBuffer(1, frameCount, sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      ch[i] = Math.random() * 2 - 1;
    }

    const fizzStart = now + 0.07;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(3600, fizzStart);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(7600, fizzStart);

    const fizzGain = ctx.createGain();
    fizzGain.gain.setValueAtTime(0.0001, fizzStart);
    fizzGain.gain.linearRampToValueAtTime(0.022, fizzStart + 0.055);
    fizzGain.gain.exponentialRampToValueAtTime(0.0001, fizzStart + fizzDur);

    noiseSrc.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(fizzGain);
    fizzGain.connect(ctx.destination);
    noiseSrc.start(fizzStart);
    noiseSrc.stop(fizzStart + fizzDur + 0.04);

    createdNodes.push(noiseSrc, hpf, lpf, fizzGain);
    return trackAudioVoice(820);
  }

  function triggerJsBar() {
    cancelEgg('searchJsBar');
    if (isDecorEditing() || document.hidden) return;

    const stage = document.createElement('div');
    stage.className = 'ee-jsbar-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML =
      JS_BAR_GLASS_SVG +
      '<span class="ee-jsbar-bubble ee-jsbar-bubble--1"></span>' +
      '<span class="ee-jsbar-bubble ee-jsbar-bubble--2"></span>' +
      '<span class="ee-jsbar-bubble ee-jsbar-bubble--3"></span>' +
      '<span class="ee-jsbar-bubble ee-jsbar-bubble--4"></span>' +
      '<span class="ee-jsbar-bubble ee-jsbar-bubble--5"></span>';
    document.body.appendChild(stage);

    const createdNodes = [];
    let releaseVoice = playJsBarSound(createdNodes);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchJsBar');
    }, 3150);

    activeCancels.searchJsBar = function () {
      window.clearTimeout(cleanupTimer);
      safeDisconnect(createdNodes);
      if (typeof releaseVoice === 'function') {
        releaseVoice();
        releaseVoice = null;
      }
      if (stage.parentNode) stage.parentNode.removeChild(stage);
    };
  }

  // --- 新規検索②: ピーター・キャット（音符＋猫連動♪＋ウッドベース4音ライン） ---
  function playPeterCatBassline(createdNodes) {
    if (!isSoundEnabled() || document.hidden) return null;
    const ctx = acquireAudioContext();
    if (!ctx) return null;

    const now = ctx.currentTime + 0.03;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(320, now);
    lpf.Q.setValueAtTime(0.85, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.11, now);
    lpf.connect(master);
    master.connect(ctx.destination);
    createdNodes.push(lpf, master);

    // 温かみのある4音ウォーキングベースライン（C2 -> E2 -> G2 -> A2）
    const notes = [
      { offset: 0.0, freq: 65.41, dur: 0.52 },
      { offset: 0.48, freq: 82.41, dur: 0.52 },
      { offset: 0.96, freq: 98.0, dur: 0.52 },
      { offset: 1.44, freq: 110.0, dur: 0.72 },
    ];

    for (let i = 0; i < notes.length; i += 1) {
      const n = notes[i];
      const t0 = now + n.offset;

      const sineOsc = ctx.createOscillator();
      sineOsc.type = 'sine';
      sineOsc.frequency.setValueAtTime(n.freq * 1.025, t0);
      sineOsc.frequency.exponentialRampToValueAtTime(n.freq, t0 + 0.028);

      const triOsc = ctx.createOscillator();
      triOsc.type = 'triangle';
      triOsc.frequency.setValueAtTime(n.freq * 1.025, t0);
      triOsc.frequency.exponentialRampToValueAtTime(n.freq, t0 + 0.028);

      const triMix = ctx.createGain();
      triMix.gain.setValueAtTime(0.32, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.75, t0 + 0.016);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

      sineOsc.connect(env);
      triOsc.connect(triMix);
      triMix.connect(env);
      env.connect(lpf);

      sineOsc.start(t0);
      sineOsc.stop(t0 + n.dur + 0.05);
      triOsc.start(t0);
      triOsc.stop(t0 + n.dur + 0.05);

      createdNodes.push(sineOsc, triOsc, triMix, env);
    }

    return trackAudioVoice(2350);
  }

  function triggerPeterCat() {
    cancelEgg('searchPeterCat');
    if (isDecorEditing() || document.hidden) return;

    const notesEl = document.createElement('div');
    notesEl.className = 'ee-jazz-notes';
    notesEl.setAttribute('aria-hidden', 'true');
    notesEl.innerHTML =
      '<span class="ee-jazz-note ee-jazz-note--1">♪</span>' +
      '<span class="ee-jazz-note ee-jazz-note--2">♫</span>' +
      '<span class="ee-jazz-note ee-jazz-note--3">♪</span>';
    document.body.appendChild(notesEl);

    // 書斎の猫が画面内にいれば小さな ♪ 吹き出しを2秒ほど添える
    let catSpeechEl = null;
    let catSpeechTimer = null;
    const visibleCat = getVisibleStudyCat();
    if (visibleCat) {
      catSpeechEl = document.createElement('span');
      catSpeechEl.className = 'ee-cat-speech ee-cat-speech--note';
      catSpeechEl.setAttribute('aria-hidden', 'true');
      catSpeechEl.textContent = '♪';
      visibleCat.appendChild(catSpeechEl);
      catSpeechTimer = window.setTimeout(function () {
        if (catSpeechEl && catSpeechEl.parentNode) {
          catSpeechEl.parentNode.removeChild(catSpeechEl);
        }
        catSpeechEl = null;
      }, 2050);
    }

    const createdNodes = [];
    let releaseVoice = playPeterCatBassline(createdNodes);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchPeterCat');
    }, 2950);

    activeCancels.searchPeterCat = function () {
      window.clearTimeout(catSpeechTimer);
      window.clearTimeout(cleanupTimer);
      safeDisconnect(createdNodes);
      if (typeof releaseVoice === 'function') {
        releaseVoice();
        releaseVoice = null;
      }
      if (catSpeechEl && catSpeechEl.parentNode) {
        catSpeechEl.parentNode.removeChild(catSpeechEl);
      }
      catSpeechEl = null;
      if (notesEl.parentNode) notesEl.parentNode.removeChild(notesEl);
    };
  }

  // --- 新規検索③: ワタナベノボル（書斎の猫に「にゃ？」反応／不在時は暗がりに琥珀色の猫の瞳） ---
  function triggerWatanabeNoboru() {
    cancelEgg('searchWatanabe');
    if (isDecorEditing() || document.hidden) return;

    const visibleCat = getVisibleStudyCat();
    let catSpeechEl = null;
    let perkTimer = null;
    let eyesEl = null;

    if (visibleCat) {
      catSpeechEl = document.createElement('span');
      catSpeechEl.className = 'ee-cat-speech ee-cat-speech--nya';
      catSpeechEl.setAttribute('aria-hidden', 'true');
      catSpeechEl.textContent = 'にゃ？';
      visibleCat.appendChild(catSpeechEl);

      visibleCat.classList.remove('ee-cat-perk');
      void visibleCat.offsetWidth;
      visibleCat.classList.add('ee-cat-perk');

      perkTimer = window.setTimeout(function () {
        visibleCat.classList.remove('ee-cat-perk');
      }, 700);
    } else {
      eyesEl = document.createElement('div');
      eyesEl.className = 'ee-watanabe-eyes';
      eyesEl.setAttribute('aria-hidden', 'true');
      eyesEl.innerHTML = WATANABE_EYES_SVG;
      document.body.appendChild(eyesEl);
    }

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchWatanabe');
    }, 2300);

    activeCancels.searchWatanabe = function () {
      window.clearTimeout(perkTimer);
      window.clearTimeout(cleanupTimer);
      if (visibleCat) {
        visibleCat.classList.remove('ee-cat-perk');
      }
      if (catSpeechEl && catSpeechEl.parentNode) {
        catSpeechEl.parentNode.removeChild(catSpeechEl);
      }
      catSpeechEl = null;
      if (eyesEl && eyesEl.parentNode) {
        eyesEl.parentNode.removeChild(eyesEl);
      }
      eyesEl = null;
    };
  }

  // --- 新規検索④: リトル・ピープル（空気さなぎを編む銀白色の細い光の糸） ---
  function triggerLittlePeople() {
    cancelEgg('searchLittlePeople');
    if (isDecorEditing() || document.hidden) return;

    const wrap = document.createElement('div');
    wrap.className = 'ee-air-chrysalis';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = AIR_CHRYSALIS_SVG;
    document.body.appendChild(wrap);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchLittlePeople');
    }, 3200);

    activeCancels.searchLittlePeople = function () {
      window.clearTimeout(cleanupTimer);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    };
  }

  // --- 新規検索⑤: やみくろ（下端の暗い水路・波紋＋澄んだ水滴音） ---
  function playWaterDroplet(createdNodes) {
    if (!isSoundEnabled() || document.hidden) return null;
    const ctx = acquireAudioContext();
    if (!ctx) return null;

    const now = ctx.currentTime + 0.05;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(3200, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.085, now);
    lpf.connect(master);
    master.connect(ctx.destination);
    createdNodes.push(lpf, master);

    // 主水滴（高いサイン波の短いピッチ上昇＋澄んだ減衰）
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(620, now);
    osc1.frequency.exponentialRampToValueAtTime(1480, now + 0.095);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, now);
    env1.gain.linearRampToValueAtTime(0.85, now + 0.007);
    env1.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc1.connect(env1);
    env1.connect(lpf);
    osc1.start(now);
    osc1.stop(now + 0.32);

    // 遠い地下空間のかすかな残響エコー（+150ms）
    const tEcho = now + 0.15;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(860, tEcho);
    osc2.frequency.exponentialRampToValueAtTime(1320, tEcho + 0.085);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, tEcho);
    env2.gain.linearRampToValueAtTime(0.24, tEcho + 0.01);
    env2.gain.exponentialRampToValueAtTime(0.0001, tEcho + 0.36);

    osc2.connect(env2);
    env2.connect(lpf);
    osc2.start(tEcho);
    osc2.stop(tEcho + 0.4);

    createdNodes.push(osc1, env1, osc2, env2);
    return trackAudioVoice(820);
  }

  function triggerInklings() {
    cancelEgg('searchInklings');
    if (isDecorEditing() || document.hidden) return;

    const canal = document.createElement('div');
    canal.className = 'ee-inklings-canal';
    canal.setAttribute('aria-hidden', 'true');
    canal.innerHTML =
      '<span class="ee-inklings-ripple ee-inklings-ripple--1"></span>' +
      '<span class="ee-inklings-ripple ee-inklings-ripple--2"></span>';
    document.body.appendChild(canal);

    const createdNodes = [];
    let releaseVoice = playWaterDroplet(createdNodes);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchInklings');
    }, 2950);

    activeCancels.searchInklings = function () {
      window.clearTimeout(cleanupTimer);
      safeDisconnect(createdNodes);
      if (typeof releaseVoice === 'function') {
        releaseVoice();
        releaseVoice = null;
      }
      if (canal.parentNode) canal.parentNode.removeChild(canal);
    };
  }

  // --- 新規検索⑥: 一角獣（静かに舞い落ちる8〜10粒の雪） ---
  function triggerUnicornSnow() {
    cancelEgg('searchUnicorn');
    if (isDecorEditing() || document.hidden) return;

    const container = document.createElement('div');
    container.className = 'ee-unicorn-snow';
    container.setAttribute('aria-hidden', 'true');

    const count = isMobileViewport() ? 8 : 10;
    let maxEndMs = 0;

    for (let i = 0; i < count; i += 1) {
      const slotMin = 5 + (i * 88) / count;
      const slotSpan = 72 / count;
      const xPct = (slotMin + Math.random() * slotSpan).toFixed(1);
      const sizePx = (3.2 + (i % 3) * 0.8 + Math.random() * 0.4).toFixed(1);
      const delayMs = Math.round(i * 110 + Math.random() * 210);
      const durMs = Math.round(3250 + Math.random() * 900);
      const swayDurMs = Math.round(1600 + Math.random() * 800);
      const swayAmp = Math.round(10 + Math.random() * 12);
      const driftPx = Math.round((Math.random() - 0.5) * 44);
      const alpha = (0.58 + Math.random() * 0.24).toFixed(2);

      if (delayMs + durMs > maxEndMs) {
        maxEndMs = delayMs + durMs;
      }

      const fallEl = document.createElement('span');
      fallEl.className = 'ee-snow-fall';
      fallEl.style.setProperty('--ee-snow-x', xPct + '%');
      fallEl.style.setProperty('--ee-snow-size', sizePx + 'px');
      fallEl.style.setProperty('--ee-snow-delay', delayMs + 'ms');
      fallEl.style.setProperty('--ee-snow-dur', durMs + 'ms');
      fallEl.style.setProperty('--ee-snow-sway-dur', swayDurMs + 'ms');
      fallEl.style.setProperty('--ee-snow-sway-amp', swayAmp + 'px');
      fallEl.style.setProperty('--ee-snow-drift', driftPx + 'px');
      fallEl.style.setProperty('--ee-snow-alpha', alpha);

      const dotEl = document.createElement('span');
      dotEl.className = 'ee-snow-dot';
      fallEl.appendChild(dotEl);
      container.appendChild(fallEl);
    }

    document.body.appendChild(container);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchUnicorn');
    }, maxEndMs + 240);

    activeCancels.searchUnicorn = function () {
      window.clearTimeout(cleanupTimer);
      if (container.parentNode) container.parentNode.removeChild(container);
    };
  }

  // --- 新規検索⑦: カラス（画面上部を斜めに横切る黒いカラスのシルエット） ---
  function triggerCrowFlight() {
    cancelEgg('searchCrow');
    if (isDecorEditing() || document.hidden) return;

    const skyEl = document.createElement('div');
    skyEl.className = 'ee-crow-sky';
    skyEl.setAttribute('aria-hidden', 'true');

    const viewW = Math.max(320, window.innerWidth || 1024);
    const durMs = Math.round(3150 + Math.min(420, viewW * 0.25));
    const startY = isMobileViewport() ? 98 : 122;
    const endY = isMobileViewport() ? 14 : 18;

    const flightEl = document.createElement('div');
    flightEl.className = 'ee-crow-flight';
    flightEl.style.setProperty('--ee-crow-x0', '-96px');
    flightEl.style.setProperty('--ee-crow-y0', startY + 'px');
    flightEl.style.setProperty('--ee-crow-x1', Math.round(viewW + 96) + 'px');
    flightEl.style.setProperty('--ee-crow-y1', endY + 'px');
    flightEl.style.setProperty('--ee-crow-dur', durMs + 'ms');
    flightEl.innerHTML = CROW_SVG;

    skyEl.appendChild(flightEl);
    document.body.appendChild(skyEl);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchCrow');
    }, durMs + 200);

    activeCancels.searchCrow = function () {
      window.clearTimeout(cleanupTimer);
      if (skyEl.parentNode) skyEl.parentNode.removeChild(skyEl);
    };
  }

  // --- 新規検索⑧: エレベーター（右上のレトロ真鍮階数パネル 1F -> B1..B4 -> ??） ---
  function triggerElevatorIndicator() {
    cancelEgg('searchElevator');
    if (isDecorEditing() || document.hidden) return;

    const panel = document.createElement('div');
    panel.className = 'ee-elevator-panel';
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML =
      '<span class="ee-elevator-arrow">▾</span>' +
      '<span class="ee-elevator-floor">1F</span>';
    document.body.appendChild(panel);

    const floorEl = panel.querySelector('.ee-elevator-floor');
    const floors = ['1F', 'B1', 'B2', 'B3', 'B4', '??'];
    const timersList = [];

    for (let i = 1; i < floors.length; i += 1) {
      (function (label, delay) {
        const id = window.setTimeout(function () {
          if (!floorEl) return;
          floorEl.textContent = label;
          floorEl.classList.toggle('is-unknown', label === '??');
          panel.classList.remove('is-ticking');
          void panel.offsetWidth;
          panel.classList.add('is-ticking');
        }, delay);
        timersList.push(id);
      })(floors[i], i * 550);
    }

    const fadeId = window.setTimeout(function () {
      panel.classList.add('is-powering-off');
    }, 3320);
    timersList.push(fadeId);

    const cleanupId = window.setTimeout(function () {
      cancelEgg('searchElevator');
    }, 3720);
    timersList.push(cleanupId);

    activeCancels.searchElevator = function () {
      for (let k = 0; k < timersList.length; k += 1) {
        window.clearTimeout(timersList[k]);
      }
      if (panel.parentNode) panel.parentNode.removeChild(panel);
    };
  }

  // --- 新規検索⑨: アイロン（ふわりと昇る白い蒸気＋優しいスチーム音） ---
  function playIronSteamSound(createdNodes) {
    if (!isSoundEnabled() || document.hidden) return null;
    const ctx = acquireAudioContext();
    if (!ctx) return null;

    const now = ctx.currentTime + 0.02;
    const dur = 0.96;
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * (dur + 0.08)));
    const buf = ctx.createBuffer(1, frameCount, sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      ch[i] = Math.random() * 2 - 1;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(740, now);

    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.Q.setValueAtTime(1.4, now);
    bpf.frequency.setValueAtTime(2450, now);
    bpf.frequency.exponentialRampToValueAtTime(1720, now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.04, now + 0.09);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noiseSrc.connect(hpf);
    hpf.connect(bpf);
    bpf.connect(env);
    env.connect(ctx.destination);

    noiseSrc.start(now);
    noiseSrc.stop(now + dur + 0.05);
    createdNodes.push(noiseSrc, hpf, bpf, env);

    return trackAudioVoice(1150);
  }

  function triggerIroningSteam() {
    cancelEgg('searchIroning');
    if (isDecorEditing() || document.hidden) return;

    const steamWrap = document.createElement('div');
    steamWrap.className = 'ee-iron-steam';
    steamWrap.setAttribute('aria-hidden', 'true');
    steamWrap.innerHTML =
      '<span class="ee-steam-plume ee-steam-plume--1"></span>' +
      '<span class="ee-steam-plume ee-steam-plume--2"></span>' +
      '<span class="ee-steam-plume ee-steam-plume--3"></span>';
    document.body.appendChild(steamWrap);

    const createdNodes = [];
    let releaseVoice = playIronSteamSound(createdNodes);

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('searchIroning');
    }, 2550);

    activeCancels.searchIroning = function () {
      window.clearTimeout(cleanupTimer);
      safeDisconnect(createdNodes);
      if (typeof releaseVoice === 'function') {
        releaseVoice();
        releaseVoice = null;
      }
      if (steamWrap.parentNode) steamWrap.parentNode.removeChild(steamWrap);
    };
  }

  // --- 新規検索⑩: ドーナツ（クラシック・ドーナツと湯気SVG） ---
  function triggerDonutDisplay() {
    cancelEgg('searchDonut');
    presentSearchMessage(
      'donut',
      'ブラックコーヒーの隣に、揚げたてのドーナツ。悪くない午後だ。',
      CLASSIC_DONUT_SVG,
      'ee-donut-art'
    );
    activeCancels.searchDonut = function () {
      removeEmptyInlineArt();
    };
  }

  function cancelTransientSearchEffects() {
    cancelEgg('searchCornerSheep');
    cancelEgg('searchWellShaft');
    cancelEgg('searchPinball');
    cancelEgg('searchJsBar');
    cancelEgg('searchPeterCat');
    cancelEgg('searchWatanabe');
    cancelEgg('searchLittlePeople');
    cancelEgg('searchInklings');
    cancelEgg('searchUnicorn');
    cancelEgg('searchCrow');
    cancelEgg('searchElevator');
    cancelEgg('searchIroning');
  }

  function clearAllSearchEggs() {
    window.clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
    clearEmptyStateOverride();
    cancelTransientSearchEffects();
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
      cancelTransientSearchEffects();
      lastTriggeredSearchKey = '';
      lastTriggeredRawQuery = '';
      return;
    }

    if (isDecorEditing()) return;

    // 0件専用の既存2ワード（やれやれ / スパゲッティ）は0件でない場合は発動しない
    if ((key === 'yareyare' || key === 'spaghetti') && !isEmptyStateVisible()) {
      clearEmptyStateOverride();
      lastTriggeredSearchKey = '';
      lastTriggeredRawQuery = '';
      return;
    }

    // 同じ文字列・同じ空状態での多重発火を防止
    if (key === lastTriggeredSearchKey && trimmed === lastTriggeredRawQuery) return;

    // 前回の空状態カスタムや実行中の別検索演出を解除してから新ワードを発動
    clearEmptyStateOverride();
    cancelTransientSearchEffects();
    lastTriggeredSearchKey = key;
    lastTriggeredRawQuery = trimmed;

    if (key === 'yareyare') {
      if (applyLiteraryEmptyState('yareyare', 'やれやれ、と僕は言った。')) {
        emitSecretDiscovered('search-yareyare');
      }
    } else if (key === 'spaghetti') {
      if (applyLiteraryEmptyState('spaghetti', 'FMラジオをつけ、スパゲッティを茹でているところだ。')) {
        mountSpaghettiTimer();
        emitSecretDiscovered('search-spaghetti');
      }
    } else if (key === 'dolphin') {
      presentSearchMessage('dolphin', 'ここにはもうないようだ。');
      triggerCornerSheepPeek();
      emitSecretDiscovered('search-dolphin-hotel');
    } else if (key === 'well') {
      if (isEmptyStateVisible()) {
        applyLiteraryEmptyState('well', '底のほうは静かで、冷たかった。');
      }
      triggerSearchWellShaft();
      emitSecretDiscovered('search-well');
    } else if (key === 'pinball') {
      triggerPinballScore();
      emitSecretDiscovered('search-1973-pinball');
    } else if (key === 'jsBar') {
      presentSearchMessage(
        'jsBar',
        'カウンターの隅に、冷えたビールとピーナッツの皿が置かれた。'
      );
      triggerJsBar();
      emitSecretDiscovered('search-js-bar');
    } else if (key === 'peterCat') {
      presentSearchMessage(
        'peterCat',
        '千駄ヶ谷の地下から、古いジャズのベースラインが聴こえてくる。'
      );
      triggerPeterCat();
      emitSecretDiscovered('search-peter-cat');
    } else if (key === 'watanabeNoboru') {
      presentSearchMessage(
        'watanabeNoboru',
        'それはいなくなった猫の名前でもあり、少し厄介な人物の名前でもある。'
      );
      triggerWatanabeNoboru();
      emitSecretDiscovered('search-watanabe-noboru');
    } else if (key === 'littlePeople') {
      presentSearchMessage(
        'littlePeople',
        'ホー、ホー、ホー……。暗がりで、誰かが目に見えない糸を編んでいる。'
      );
      triggerLittlePeople();
      emitSecretDiscovered('search-little-people');
    } else if (key === 'inklings') {
      presentSearchMessage(
        'inklings',
        '地下の暗い水路の奥で、何かが静かに身じろぎした気配がした。'
      );
      triggerInklings();
      emitSecretDiscovered('search-inklings');
    } else if (key === 'unicorn') {
      presentSearchMessage(
        'unicorn',
        '高い壁に囲まれた街で、金色の獣たちが雪の中を歩いている。'
      );
      triggerUnicornSnow();
      emitSecretDiscovered('search-unicorn');
    } else if (key === 'crow') {
      presentSearchMessage('crow', '君は世界でいちばんタフな十五歳になるんだ。');
      triggerCrowFlight();
      emitSecretDiscovered('search-crow');
    } else if (key === 'elevator') {
      presentSearchMessage(
        'elevator',
        '音もなく、果てしなくゆっくりと降り続けている気がする……。'
      );
      triggerElevatorIndicator();
      emitSecretDiscovered('search-elevator');
    } else if (key === 'ironing') {
      presentSearchMessage(
        'ironing',
        'シャツにアイロンをかけるのは、十二の工程からなる静かな儀式だ。'
      );
      triggerIroningSteam();
      emitSecretDiscovered('search-ironing');
    } else if (key === 'donut') {
      triggerDonutDisplay();
      emitSecretDiscovered('search-donut');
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

      // 入力消去・別ワードへの変更時はタイマー・空状態差し替え・実行中の検索演出を即座にクリーンアップ
      if (!currentKey || trimmed !== lastTriggeredRawQuery) {
        clearEmptyStateOverride();
        cancelTransientSearchEffects();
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

  // ==================== 追加5作品：作品別イースターエッグ ====================

  // --- 追加①: 『スプートニクの恋人』— 夜空を横切る小さな衛星（夜モード限定） ---
  function triggerSputnikSatellite() {
    cancelEgg('sputnik');
    if (isDecorEditing() || document.hidden || !isNightTheme()) return;

    const headerEl = document.querySelector('.site-header');
    if (!headerEl) return;

    const headerW = Math.max(280, headerEl.clientWidth || headerEl.getBoundingClientRect().width || 360);
    const headerH = Math.max(96, headerEl.clientHeight || headerEl.getBoundingClientRect().height || 140);
    const durMs = Math.round(4300 + Math.random() * 550); // 4.3s〜4.85s

    // 左下暗がり → 右上方向へ斜め直線軌道（ヘッダー文字・ランプの背後に配置）
    const fromX = Math.round(headerW * 0.06);
    const fromY = Math.round(headerH * 0.84);
    const toX = Math.round(headerW * 0.94);
    const toY = Math.round(headerH * 0.14);
    const angleDeg = Math.round((Math.atan2(toY - fromY, toX - fromX) * 180) / Math.PI);

    const skyEl = document.createElement('div');
    skyEl.className = 'ee-sputnik-sky';
    skyEl.setAttribute('aria-hidden', 'true');

    const dotEl = document.createElement('span');
    dotEl.className = 'ee-sputnik-dot';
    dotEl.style.setProperty('--ee-sat-x0', fromX + 'px');
    dotEl.style.setProperty('--ee-sat-y0', fromY + 'px');
    dotEl.style.setProperty('--ee-sat-x1', toX + 'px');
    dotEl.style.setProperty('--ee-sat-y1', toY + 'px');
    dotEl.style.setProperty('--ee-sat-dur', durMs + 'ms');
    dotEl.style.setProperty('--ee-sat-angle', angleDeg + 'deg');

    const coreEl = document.createElement('span');
    coreEl.className = 'ee-sputnik-core';
    dotEl.appendChild(coreEl);
    skyEl.appendChild(dotEl);

    headerEl.insertBefore(skyEl, headerEl.firstChild);
    emitSecretDiscovered('book-sputnik-satellite');

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('sputnik');
    }, durMs + 220);

    activeCancels.sputnik = function () {
      window.clearTimeout(cleanupTimer);
      if (skyEl.parentNode) skyEl.parentNode.removeChild(skyEl);
    };
  }

  // --- 追加②: 『ダンス・ダンス・ダンス』— リズムに合わせて揺れる本 ---
  function playDanceSwingRhythm(createdNodes) {
    if (!isSoundEnabled() || document.hidden) return null;
    const ctx = acquireAudioContext();
    if (!ctx) return null;

    const now = ctx.currentTime + 0.02;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(360, now);
    lpf.connect(ctx.destination);
    createdNodes.push(lpf);

    // 3拍の控えめなウッドベース風スウィング（トン、トン、トン）
    const beats = [
      { offset: 0.0, freq: 98.0, amp: 0.068, dur: 0.24 }, // G2
      { offset: 0.31, freq: 110.0, amp: 0.062, dur: 0.22 }, // A2
      { offset: 0.62, freq: 82.4, amp: 0.066, dur: 0.3 }, // E2
    ];

    for (let i = 0; i < beats.length; i += 1) {
      const b = beats[i];
      const t0 = now + b.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(b.freq * 1.04, t0);
      osc.frequency.exponentialRampToValueAtTime(b.freq, t0 + 0.032);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(b.amp, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + b.dur);
      osc.connect(gain);
      gain.connect(lpf);
      osc.start(t0);
      osc.stop(t0 + b.dur + 0.04);
      createdNodes.push(osc, gain);
    }

    return trackAudioVoice(1050);
  }

  function triggerDanceBooks(book) {
    cancelEgg('dance');
    if (isDecorEditing() || document.hidden) return;

    const timersList = [];
    const touchedSpines = [];
    const createdNodes = [];
    let releaseVoice = null;

    const startTimer = window.setTimeout(function () {
      if (isDecorEditing() || document.hidden) {
        cancelEgg('dance');
        return;
      }

      const rowEl = findBestShelfRowForBook(book && book.id);
      if (!rowEl) {
        cancelEgg('dance');
        return;
      }

      const rowSpines = Array.from(rowEl.querySelectorAll('.book-spine'));
      if (rowSpines.length === 0) {
        cancelEgg('dance');
        return;
      }

      let centerIdx = -1;
      if (book && book.id) {
        centerIdx = rowSpines.findIndex(function (sp) {
          return sp.dataset.bookId === book.id;
        });
      }
      if (centerIdx === -1) {
        centerIdx = Math.floor(rowSpines.length / 2);
      }

      const maxPick = Math.min(6, rowSpines.length);
      let startIdx = Math.max(0, centerIdx - Math.floor(maxPick / 2));
      if (startIdx + maxPick > rowSpines.length) {
        startIdx = Math.max(0, rowSpines.length - maxPick);
      }
      const dancers = rowSpines.slice(startIdx, startIdx + maxPick);

      // ジャズのスウィング感あるシンコペーション時間差
      const delays = [0, 170, 310, 490, 620, 790, 930];
      let maxFinishMs = 0;

      releaseVoice = playDanceSwingRhythm(createdNodes);
      emitSecretDiscovered('book-dance-rhythm');

      for (let i = 0; i < dancers.length; i += 1) {
        const sp = dancers[i];
        const delay = delays[i] !== undefined ? delays[i] : i * 155;
        touchedSpines.push(sp);

        (function (spineRef, d) {
          const tOn = window.setTimeout(function () {
            spineRef.classList.remove('ee-dance-hop');
            void spineRef.offsetWidth;
            spineRef.classList.add('ee-dance-hop');
          }, d);
          const tOff = window.setTimeout(function () {
            spineRef.classList.remove('ee-dance-hop');
          }, d + 320);
          timersList.push(tOn, tOff);
        })(sp, delay);

        if (delay + 320 > maxFinishMs) maxFinishMs = delay + 320;
      }

      const doneTimer = window.setTimeout(function () {
        cancelEgg('dance');
      }, maxFinishMs + 160);
      timersList.push(doneTimer);
    }, 330);

    timersList.push(startTimer);

    activeCancels.dance = function () {
      for (let i = 0; i < timersList.length; i += 1) {
        window.clearTimeout(timersList[i]);
      }
      for (let j = 0; j < touchedSpines.length; j += 1) {
        touchedSpines[j].classList.remove('ee-dance-hop');
      }
      safeDisconnect(createdNodes);
      if (typeof releaseVoice === 'function') {
        releaseVoice();
        releaseVoice = null;
      }
    };
  }

  // --- 追加③: 『色彩を持たない多崎つくると、彼の巡礼の年』— 色が抜けて戻る瞬間 ---
  function triggerTsukuruDesaturate() {
    cancelEgg('tsukuru');
    if (isDecorEditing() || document.hidden) return;

    const veil = document.createElement('div');
    veil.className = 'ee-tsukuru-veil';
    veil.setAttribute('aria-hidden', 'true');
    document.body.appendChild(veil);
    emitSecretDiscovered('book-tsukuru-color');

    const cleanupTimer = window.setTimeout(function () {
      cancelEgg('tsukuru');
    }, 3200);

    activeCancels.tsukuru = function () {
      window.clearTimeout(cleanupTimer);
      if (veil.parentNode) veil.parentNode.removeChild(veil);
    };
  }

  // --- 追加④: 『神の子どもたちはみな踊る』（かえるくん）— 微かな揺れと小さな緑のかえる ---
  const LITTLE_FROG_SVG =
    '<svg class="ee-frog-svg" viewBox="0 0 34 26" aria-hidden="true">' +
    '<path class="ee-frog-body" d="M6 21 C4 18, 6 13, 12 11 C15 9.5, 19 9, 23 10.2 C25 7.6, 28.5 8, 29.4 10.5 C31.4 12, 32 14.8, 30 16.5 C28 18, 24.5 18.6, 21.8 18.8 L24 22.8 C24.5 23.6, 23.4 24.2, 22.4 23.8 L18.5 21.4 C15.2 22.2, 11.4 22.6, 7.6 22.4 L4.2 23.8 C3.1 24.1, 2.5 23.1, 3.3 22.3 Z"/>' +
    '<path class="ee-frog-leg" d="M9.5 18 C7.5 14.5, 11.5 12, 15 14.5 C16.5 15.6, 16 18.8, 13 19.6 Z"/>' +
    '<circle class="ee-frog-eye" cx="25.6" cy="10.8" r="1.45"/>' +
    '<circle class="ee-frog-pupil" cx="26" cy="10.8" r="0.65"/>' +
    '</svg>';

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function triggerQuakeAndFrog(book) {
    cancelEgg('quakeFrog');
    if (isDecorEditing() || document.hidden) return;

    const bookshelfEl = document.getElementById('bookshelf');
    const reduced = prefersReducedMotion();
    let frogStageEl = null;
    let tremorOffTimer = null;
    let frogSpawnTimer = null;
    let cleanupTimer = null;

    const startTimer = window.setTimeout(function () {
      if (isDecorEditing() || document.hidden) {
        cancelEgg('quakeFrog');
        return;
      }

      // 1) 微かな揺れ（#bookshelf のみ・prefers-reduced-motion時は省略）
      if (bookshelfEl && !bookshelfEl.hidden && !reduced) {
        bookshelfEl.classList.remove('ee-quake-tremor');
        void bookshelfEl.offsetWidth;
        bookshelfEl.classList.add('ee-quake-tremor');
        tremorOffTimer = window.setTimeout(function () {
          bookshelfEl.classList.remove('ee-quake-tremor');
        }, 480);
      }

      // 2) 揺れが収まる頃に棚の隅から小さな緑のかえるが1回だけ「ピョンッ」と跳ねて消える
      frogSpawnTimer = window.setTimeout(function () {
        if (isDecorEditing() || document.hidden) {
          cancelEgg('quakeFrog');
          return;
        }
        const rowEl = findBestShelfRowForBook(book && book.id);
        if (!rowEl) {
          cancelEgg('quakeFrog');
          return;
        }

        const fromRight = Math.random() >= 0.4;
        frogStageEl = document.createElement('div');
        frogStageEl.className = 'ee-frog-stage' + (fromRight ? ' is-from-right' : ' is-from-left');
        frogStageEl.setAttribute('aria-hidden', 'true');

        const hopX = document.createElement('span');
        hopX.className = 'ee-frog-hop-x';
        const hopY = document.createElement('span');
        hopY.className = 'ee-frog-hop-y';
        hopY.innerHTML = LITTLE_FROG_SVG;

        hopX.appendChild(hopY);
        frogStageEl.appendChild(hopX);
        rowEl.appendChild(frogStageEl);
        emitSecretDiscovered('book-frog-quake');

        cleanupTimer = window.setTimeout(function () {
          cancelEgg('quakeFrog');
        }, 980);
      }, reduced ? 80 : 350);
    }, 260);

    activeCancels.quakeFrog = function () {
      window.clearTimeout(startTimer);
      window.clearTimeout(tremorOffTimer);
      window.clearTimeout(frogSpawnTimer);
      window.clearTimeout(cleanupTimer);
      if (bookshelfEl) bookshelfEl.classList.remove('ee-quake-tremor');
      if (frogStageEl && frogStageEl.parentNode) {
        frogStageEl.parentNode.removeChild(frogStageEl);
      }
      frogStageEl = null;
    };
  }

  // --- 追加⑤: 『象の消滅』— 薄れて戻る背表紙 ---
  function triggerElephantVanish(book) {
    cancelEgg('elephant');
    if (isDecorEditing() || document.hidden || !book || !book.id) return;

    let spineEl = null;
    let cleanupTimer = null;
    let onTapCancel = null;

    const startTimer = window.setTimeout(function () {
      if (isDecorEditing() || document.hidden) {
        cancelEgg('elephant');
        return;
      }

      const bookshelfEl = document.getElementById('bookshelf');
      if (!bookshelfEl || bookshelfEl.hidden) {
        cancelEgg('elephant');
        return;
      }

      spineEl = bookshelfEl.querySelector(
        '.book-spine[data-book-id="' + escapeAttrSelector(book.id) + '"]'
      );
      if (!spineEl) {
        cancelEgg('elephant');
        return;
      }

      spineEl.classList.remove('ee-elephant-fading');
      void spineEl.offsetWidth;
      spineEl.classList.add('ee-elephant-fading');
      emitSecretDiscovered('book-elephant-vanish');

      // 演出途中にユーザーがその本を再タップした場合は即座にクラスを外して通常開閉へ
      onTapCancel = function () {
        cancelEgg('elephant');
      };
      spineEl.addEventListener('pointerdown', onTapCancel, { passive: true });

      cleanupTimer = window.setTimeout(function () {
        cancelEgg('elephant');
      }, 3720);
    }, 340);

    activeCancels.elephant = function () {
      window.clearTimeout(startTimer);
      window.clearTimeout(cleanupTimer);
      if (spineEl) {
        spineEl.classList.remove('ee-elephant-fading');
        if (onTapCancel) spineEl.removeEventListener('pointerdown', onTapCancel);
      }
      spineEl = null;
      onTapCancel = null;
    };
  }

  // ==================== イベント購読＆初期化 ====================
  function handleBookOpened(event) {
    const detail = event && event.detail ? event.detail : null;
    const book = detail && detail.book ? detail.book : null;
    const title = getTitle(book);

    // 別の本へ移動・引き抜き開始時は待機中の鈴タイマーや薄れ演出をキャンセル
    cancelEgg('bell');
    if (title.indexOf('象の消滅') !== -1) {
      cancelEgg('elephant');
    }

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
    } else if (title.indexOf('スプートニクの恋人') !== -1) {
      triggerSputnikSatellite();
    } else if (title.indexOf('ダンス・ダンス・ダンス') !== -1) {
      triggerDanceBooks(book);
    } else if (title.indexOf('色彩を持たない多崎つくる') !== -1) {
      triggerTsukuruDesaturate();
    } else if (
      title.indexOf('神の子どもたちはみな踊る') !== -1 ||
      title.indexOf('かえるくん') !== -1
    ) {
      triggerQuakeAndFrog(book);
    } else if (title.indexOf('象の消滅') !== -1) {
      triggerElephantVanish(book);
    }
  }

  function handleThemeChanged(event) {
    const theme = event && event.detail ? event.detail.theme : null;
    if (theme !== 'night') {
      cancelEgg('bell');
      cancelEgg('sputnik');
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
        if (activeEmptyEggKey || activeSearchWordKey || searchWhisperEl || emptyInlineArtEl) {
          clearEmptyStateOverride();
        }
        cancelTransientSearchEffects();
        lastTriggeredSearchKey = '';
        lastTriggeredRawQuery = '';
      } else if (activeSearchWordKey === currentKey && activeSearchWordMessage) {
        const donutArtHtml = currentKey === 'donut' ? CLASSIC_DONUT_SVG : null;
        const donutArtClass = currentKey === 'donut' ? 'ee-donut-art' : '';
        if (isEmptyStateVisible()) {
          // フィルター切替等で空状態が再描画された場合、静かな明朝体メッセージを維持する
          removeSearchWhisper();
          applyLiteraryEmptyState(currentKey, activeSearchWordMessage);
          if (donutArtHtml && !emptyInlineArtEl) {
            mountEmptyInlineArt(donutArtHtml, donutArtClass);
          }
        } else if (currentKey === 'yareyare' || currentKey === 'spaghetti') {
          clearEmptyStateOverride();
        } else {
          // 0件 → ヒットありへ変わった場合はウィスパー表示へ自然に移行
          removeEmptyInlineArt();
          const emptyEl = document.getElementById('empty-state');
          const descEl = document.getElementById('empty-state-desc');
          if (emptyEl) emptyEl.classList.remove('ee-empty-literary');
          if (descEl) descEl.hidden = false;
          activeEmptyEggKey = '';
          if (!searchWhisperEl && currentKey !== 'well' && currentKey !== 'pinball') {
            showSearchWhisper(activeSearchWordMessage, donutArtHtml, donutArtClass);
          }
        }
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
    triggerSputnikSatellite: triggerSputnikSatellite,
    triggerDanceBooks: triggerDanceBooks,
    triggerTsukuruDesaturate: triggerTsukuruDesaturate,
    triggerQuakeAndFrog: triggerQuakeAndFrog,
    triggerElephantVanish: triggerElephantVanish,
    evaluateSearchQuery: evaluateSearchQuery,
    clearAllSearchEggs: clearAllSearchEggs,
    matchSearchWord: matchSearchWord,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
