/**
 * 村上春樹 全著作年表 — 本に付いたホコリを払う演出（Dust）
 * 長いあいだ開いていない本・未読の本に繊細な時間経過のニュアンスを宿らせ、
 * 手に取った瞬間に微細な光の粒がふわりと舞い上がって綺麗になる演出を提供します。
 */
(function () {
  'use strict';

  const OPENED_STORAGE_KEY = 'murakami_bookshelf_last_opened';
  const GIMMICKS_STORAGE_KEY = 'murakami_bookshelf_gimmicks';
  const STATUS_STORAGE_KEY = 'murakami_bookshelf_reading_status_v1';
  const SOUND_STORAGE_KEY = 'murakami_bookshelf_sound_v1';
  const DAY_MS = 24 * 60 * 60 * 1000;

  let lastOpenedMap = {};
  let dustEnabled = true;
  let audioCtx = null;
  let toastEl = null;
  let toastTimer = null;
  let dustSwitchBtn = null;
  let sweepAllBtn = null;

  // 232冊の簡易参照マップ
  const bookMap = new Map();

  function refreshBookIndex() {
    bookMap.clear();
    const list = window.MURAKAMI_BOOKS || [];
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id) {
        bookMap.set(list[i].id, list[i]);
      }
    }
  }

  function simpleHash(str) {
    let h = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      h = (h * 31 + s.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function isNightTheme() {
    return document.documentElement.getAttribute('data-theme') === 'night';
  }

  // ==================== localStorage 読み書き ====================
  function sanitizeLastOpened(rawObj) {
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return {};
    const cleaned = {};
    Object.keys(rawObj).forEach(function (id) {
      const ts = Number(rawObj[id]);
      if (Number.isFinite(ts) && ts > 0 && (bookMap.size === 0 || bookMap.has(id))) {
        cleaned[id] = Math.round(ts);
      }
    });
    return cleaned;
  }

  function loadLastOpened() {
    try {
      const raw = window.localStorage.getItem(OPENED_STORAGE_KEY);
      return raw ? sanitizeLastOpened(JSON.parse(raw)) : {};
    } catch (_err) {
      return {};
    }
  }

  function saveLastOpened() {
    try {
      window.localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(lastOpenedMap));
    } catch (_err) {
      // ストレージ制限時は無視
    }
  }

  function loadDustEnabled() {
    try {
      const raw = window.localStorage.getItem(GIMMICKS_STORAGE_KEY);
      if (!raw) return true;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.dustEnabled === 'boolean' ? parsed.dustEnabled : true;
    } catch (_err) {
      return true;
    }
  }

  function saveDustEnabled(flag) {
    try {
      const raw = window.localStorage.getItem(GIMMICKS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const next = parsed && typeof parsed === 'object' ? parsed : {};
      next.dustEnabled = Boolean(flag);
      window.localStorage.setItem(GIMMICKS_STORAGE_KEY, JSON.stringify(next));
    } catch (_err) {
      // 無視
    }
  }

  function loadReadingStatusMap() {
    try {
      const raw = window.localStorage.getItem(STATUS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  // ==================== ホコリ度（0〜3）の算出 ====================
  function computeDustLevel(bookId, nowMs, statusMap) {
    if (!dustEnabled || !bookId) return 0;

    const ts = lastOpenedMap[bookId];
    if (Number.isFinite(ts) && ts > 0) {
      const elapsedDays = Math.max(0, (nowMs - ts) / DAY_MS);
      if (elapsedDays < 7) return 0;
      if (elapsedDays < 30) return 1;
      if (elapsedDays < 90) return 2;
      return 3;
    }

    // 一度も開いたことがない本の初期ホコリ度（自然かつ控えめにばらけさせる）
    const statuses = statusMap || loadReadingStatusMap();
    const st = statuses[bookId] || '';
    const h = simpleHash(bookId);

    if (st === 'read' || st === 'want') {
      return h % 3 === 0 ? 1 : 0;
    }

    // 未読かつ未閲覧：出版年代が古い本ほどわずかにホコリ度が高くなりやすい
    const book = bookMap.get(bookId);
    const year = book ? Number(book.year) || 2000 : 2000;
    const ageWeight = year < 1990 ? 18 : year < 2000 ? 12 : year < 2010 ? 6 : year < 2020 ? 0 : -12;
    const score = (h % 100) + ageWeight;

    if (score >= 76) return 3;
    if (score >= 42) return 2;
    return 1;
  }

  // ==================== ごく繊細な「払う」効果音（Web Audio API） ====================
  function playBrushSound() {
    try {
      if (window.localStorage.getItem(SOUND_STORAGE_KEY) !== 'on') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(function () {});
      }

      const now = audioCtx.currentTime;
      const duration = 0.14;
      const len = Math.floor(audioCtx.sampleRate * duration);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = audioCtx.createBufferSource();
      src.buffer = buf;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.1, now);
      bp.frequency.setValueAtTime(2400, now);
      bp.frequency.exponentialRampToValueAtTime(4200, now + 0.055);
      bp.frequency.exponentialRampToValueAtTime(1800, now + duration);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.028);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(audioCtx.destination);

      src.start(now);
      src.stop(now + duration + 0.01);
    } catch (_err) {
      // Audio API未対応環境では黙って続行
    }
  }

  // ==================== 舞い上がる微細パーティクル ====================
  function spawnDustParticles(anchorEl, level, maxOverride) {
    if (!anchorEl || prefersReducedMotion() || typeof anchorEl.getBoundingClientRect !== 'function') {
      return 0;
    }

    const rect = anchorEl.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return 0;

    const baseCount = level >= 3 ? 11 : level === 2 ? 8 : 6;
    const count = Math.min(maxOverride || 12, Math.max(2, baseCount));
    const night = isNightTheme();

    for (let i = 0; i < count; i += 1) {
      const mote = document.createElement('span');
      mote.className = 'dust-particle' + (night ? ' dust-particle--night' : '');
      mote.setAttribute('aria-hidden', 'true');

      const size = (2 + Math.random() * 2.2).toFixed(1);
      const startX = rect.left + 3 + Math.random() * Math.max(6, rect.width - 6);
      const startY = rect.top + Math.random() * 14;
      const driftX = (Math.random() - 0.5) * 44;
      const liftY = -(22 + Math.random() * 34);
      const swayX = (Math.random() - 0.5) * 16;
      const durationMs = Math.round(720 + Math.random() * 480);
      const delayMs = Math.round(Math.random() * 90);

      mote.style.left = Math.round(startX) + 'px';
      mote.style.top = Math.round(startY) + 'px';
      mote.style.width = size + 'px';
      mote.style.height = size + 'px';
      mote.style.setProperty('--dust-dx', Math.round(driftX) + 'px');
      mote.style.setProperty('--dust-dy', Math.round(liftY) + 'px');
      mote.style.setProperty('--dust-sway', Math.round(swayX) + 'px');
      mote.style.setProperty('--dust-dur', durationMs + 'ms');
      mote.style.setProperty('--dust-delay', delayMs + 'ms');

      let removed = false;
      function cleanup() {
        if (removed) return;
        removed = true;
        if (mote.parentNode) mote.parentNode.removeChild(mote);
      }

      mote.addEventListener('animationend', cleanup);
      // animationend が発火しない環境向けの安全なフォールバック回収
      window.setTimeout(cleanup, durationMs + delayMs + 220);
      document.body.appendChild(mote);
    }

    return count;
  }

  // ==================== 本棚の背表紙へホコリ層を適用 ====================
  function ensureDustLayerOnSpine(spineEl) {
    let layer = spineEl.querySelector('.book-dust-layer');
    if (!layer) {
      layer = document.createElement('span');
      layer.className = 'book-dust-layer';
      layer.setAttribute('aria-hidden', 'true');
      spineEl.appendChild(layer);
    }
    return layer;
  }

  function applyDustToBookshelf() {
    const bookshelf = document.getElementById('bookshelf');
    if (!bookshelf) return;

    document.body.classList.toggle('is-dust-disabled', !dustEnabled);

    const spines = bookshelf.querySelectorAll('.book-spine');
    const nowMs = Date.now();
    const statuses = loadReadingStatusMap();

    for (let i = 0; i < spines.length; i += 1) {
      const sp = spines[i];
      const bookId = sp.dataset ? sp.dataset.bookId : '';
      // 表紙を向けて大切に飾っている本（面出し）にはホコリを重ねない
      const isFaceOut = Boolean(sp.classList && sp.classList.contains('is-face-out'));
      const level = isFaceOut ? 0 : computeDustLevel(bookId, nowMs, statuses);
      const levelStr = String(level);
      if (sp.dataset.dustLevel !== levelStr) {
        sp.dataset.dustLevel = levelStr;
      }

      if (level >= 1) {
        ensureDustLayerOnSpine(sp);
      } else {
        const existing = sp.querySelector('.book-dust-layer');
        if (existing && !sp.classList.contains('is-dust-clearing') && existing.parentNode) {
          existing.parentNode.removeChild(existing);
        }
      }
    }
  }

  function findSpineElement(bookId, preferredEl) {
    if (preferredEl && preferredEl.classList && preferredEl.classList.contains('book-spine')) {
      return preferredEl;
    }
    const bookshelf = document.getElementById('bookshelf');
    if (!bookshelf || !bookId) return null;
    const spines = bookshelf.querySelectorAll('.book-spine');
    for (let i = 0; i < spines.length; i += 1) {
      if (spines[i].dataset && spines[i].dataset.bookId === bookId) {
        return spines[i];
      }
    }
    return null;
  }

  // ==================== 本を開いたときのホコリ払い処理 ====================
  function clearBookDust(bookId, spineEl, withParticles) {
    if (!bookId) return false;

    const targetSpine = findSpineElement(bookId, spineEl);
    const prevLevel = targetSpine
      ? Number(targetSpine.dataset.dustLevel || 0)
      : computeDustLevel(bookId, Date.now());

    // 閲覧タイムスタンプを記録
    lastOpenedMap[bookId] = Date.now();
    saveLastOpened();

    if (!dustEnabled || prevLevel < 1) {
      if (targetSpine) targetSpine.dataset.dustLevel = '0';
      return false;
    }

    if (targetSpine) {
      targetSpine.classList.add('is-dust-clearing');
      targetSpine.dataset.dustLevel = '0';

      if (withParticles) {
        spawnDustParticles(targetSpine, prevLevel);
        playBrushSound();
      }

      window.setTimeout(function () {
        if (targetSpine) {
          targetSpine.classList.remove('is-dust-clearing');
          if (targetSpine.dataset.dustLevel === '0') {
            const layer = targetSpine.querySelector('.book-dust-layer');
            if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
          }
        }
      }, 620);
    }

    return true;
  }

  function handleBookOpened(event) {
    if (window.MURAKAMI_DECOR && window.MURAKAMI_DECOR.isEditMode()) return;
    const detail = event && event.detail ? event.detail : null;
    const book = detail && detail.book ? detail.book : null;
    if (!book || !book.id) return;

    const fromShelf = Boolean(detail.fromShelf);
    clearBookDust(book.id, detail.element || null, fromShelf);
  }

  // ==================== すべての本を一斉に払う（書斎の掃除） ====================
  function showDustToast(text) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'dust-toast';
      toastEl.className = 'dust-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      toastEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.classList.add('is-visible');
    toastEl.setAttribute('aria-hidden', 'false');

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      if (toastEl) {
        toastEl.classList.remove('is-visible');
        toastEl.setAttribute('aria-hidden', 'true');
      }
    }, 2400);
  }

  function sweepAllBooks() {
    refreshBookIndex();
    const now = Date.now();
    const list = window.MURAKAMI_BOOKS || [];
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id) {
        lastOpenedMap[list[i].id] = now;
      }
    }
    saveLastOpened();

    const bookshelf = document.getElementById('bookshelf');
    let sweptCount = 0;
    let totalParticles = 0;

    if (bookshelf) {
      const spines = bookshelf.querySelectorAll('.book-spine');
      const visibleDustySpines = [];
      const viewH = window.innerHeight || 844;

      // 読み取り（getBoundingClientRect）を先にバッチ実行してレイアウトスラッシングを防止
      for (let i = 0; i < spines.length; i += 1) {
        const sp = spines[i];
        const prev = Number(sp.dataset.dustLevel || 0);
        if (prev >= 1 && visibleDustySpines.length < 8 && dustEnabled && typeof sp.getBoundingClientRect === 'function') {
          const r = sp.getBoundingClientRect();
          if (r && r.bottom > 0 && r.top < viewH) {
            visibleDustySpines.push(sp);
          }
        }
      }

      const sweptSpines = [];
      for (let i = 0; i < spines.length; i += 1) {
        const sp = spines[i];
        const prev = Number(sp.dataset.dustLevel || 0);
        if (prev >= 1) {
          sweptCount += 1;
          sp.classList.add('is-dust-clearing');
          sp.dataset.dustLevel = '0';
          sweptSpines.push(sp);
        }
      }

      if (sweptSpines.length > 0) {
        window.setTimeout(function () {
          for (let k = 0; k < sweptSpines.length; k += 1) {
            const spineRef = sweptSpines[k];
            spineRef.classList.remove('is-dust-clearing');
            if (spineRef.dataset.dustLevel === '0') {
              const layer = spineRef.querySelector('.book-dust-layer');
              if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
            }
          }
        }, 620);
      }

      for (let j = 0; j < visibleDustySpines.length && totalParticles < 24; j += 1) {
        totalParticles += spawnDustParticles(visibleDustySpines[j], 1, 3);
      }
    }

    if (dustEnabled && sweptCount > 0) {
      playBrushSound();
    }
    showDustToast(
      sweptCount > 0
        ? '書架の本のホコリをすべてそっと払いました。'
        : '書架の本はすでにすべて綺麗です。'
    );
  }

  // ==================== 「書斎の音・雰囲気」パネルへの控えめな設定追加 ====================
  function syncControlsUI() {
    if (dustSwitchBtn) {
      dustSwitchBtn.classList.toggle('is-on', dustEnabled);
      dustSwitchBtn.setAttribute('aria-pressed', String(dustEnabled));
      dustSwitchBtn.textContent = dustEnabled ? 'ON' : 'OFF';
    }
    if (sweepAllBtn) {
      sweepAllBtn.disabled = !dustEnabled;
    }
  }

  function setDustEnabled(flag) {
    dustEnabled = Boolean(flag);
    saveDustEnabled(dustEnabled);
    syncControlsUI();
    applyDustToBookshelf();
  }

  function mountDustControlsIntoAmbientPanel() {
    const panel = document.getElementById('ambient-panel');
    if (!panel || document.getElementById('gimmick-dust-toggle')) return;

    const body = panel.querySelector('.ambient-panel-body') || panel;

    const divider = document.createElement('div');
    divider.className = 'ambient-divider';

    const row = document.createElement('div');
    row.className = 'ambient-dust-row';

    const info = document.createElement('div');
    info.className = 'ambient-cat-info';

    const title = document.createElement('span');
    title.className = 'ambient-track-name';
    title.textContent = '本のホコリ演出';

    const sub = document.createElement('span');
    sub.className = 'ambient-cat-sub';
    sub.textContent = '開くとホコリが払われて綺麗になります';

    info.appendChild(title);
    info.appendChild(sub);

    const actions = document.createElement('div');
    actions.className = 'ambient-dust-actions';

    dustSwitchBtn = document.createElement('button');
    dustSwitchBtn.type = 'button';
    dustSwitchBtn.id = 'gimmick-dust-toggle';
    dustSwitchBtn.className = 'ambient-switch';
    dustSwitchBtn.addEventListener('click', function () {
      setDustEnabled(!dustEnabled);
    });

    actions.appendChild(dustSwitchBtn);
    row.appendChild(info);
    row.appendChild(actions);

    const sweepRow = document.createElement('div');
    sweepRow.className = 'ambient-sweep-row';

    sweepAllBtn = document.createElement('button');
    sweepAllBtn.type = 'button';
    sweepAllBtn.id = 'dust-sweep-all-btn';
    sweepAllBtn.className = 'dust-sweep-btn';
    sweepAllBtn.textContent = 'すべての本を払う';
    sweepAllBtn.addEventListener('click', sweepAllBooks);

    sweepRow.appendChild(sweepAllBtn);

    body.appendChild(divider);
    body.appendChild(row);
    body.appendChild(sweepRow);
    syncControlsUI();
  }

  // ==================== JSONバックアップ連携API ====================
  function getLastOpenedMap() {
    return Object.assign({}, lastOpenedMap);
  }

  function replaceLastOpened(incomingMap) {
    lastOpenedMap = sanitizeLastOpened(incomingMap);
    saveLastOpened();
    applyDustToBookshelf();
  }

  function mergeLastOpened(incomingMap) {
    const clean = sanitizeLastOpened(incomingMap);
    Object.keys(clean).forEach(function (id) {
      const prev = lastOpenedMap[id] || 0;
      lastOpenedMap[id] = Math.max(prev, clean[id]);
    });
    saveLastOpened();
    applyDustToBookshelf();
  }

  // ==================== 初期化 ====================
  function init() {
    refreshBookIndex();
    lastOpenedMap = loadLastOpened();
    dustEnabled = loadDustEnabled();

    mountDustControlsIntoAmbientPanel();
    applyDustToBookshelf();

    window.addEventListener('bookshelf:rendered', applyDustToBookshelf);
    window.addEventListener('bookshelf:bookOpened', handleBookOpened);
  }

  window.MURAKAMI_DUST = {
    STORAGE_KEY: OPENED_STORAGE_KEY,
    isEnabled: function () {
      return dustEnabled;
    },
    setEnabled: setDustEnabled,
    computeDustLevel: function (bookId, nowMs) {
      return computeDustLevel(bookId, nowMs || Date.now());
    },
    getLastOpened: getLastOpenedMap,
    sanitizeLastOpened: sanitizeLastOpened,
    replaceLastOpened: replaceLastOpened,
    mergeLastOpened: mergeLastOpened,
    clearBookDust: clearBookDust,
    sweepAllBooks: sweepAllBooks,
    applyDustToBookshelf: applyDustToBookshelf,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
