/**
 * 村上春樹 全著作年表 — 複数段木製書架＆年表リスト・読書ステータス絞り込み・見開き詳細・Web Audio効果音
 * window.MURAKAMI_BOOKS（data/*.js 計232冊）を描画します。
 */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    readingStatus: 'murakami_bookshelf_reading_status_v1',
    soundEnabled: 'murakami_bookshelf_sound_v1',
    wantLayout: 'murakami_bookshelf_want_layout_v1',
  };

  // 年代区分（5つの独立した木製書架）
  const BOOKSHELF_ERAS = [
    { id: '1970-1980年代', label: '1970–80s', jpLabel: '1970–1980年代' },
    { id: '1990年代', label: '1990s', jpLabel: '1990年代' },
    { id: '2000年代', label: '2000s', jpLabel: '2000年代' },
    { id: '2010年代', label: '2010s', jpLabel: '2010年代' },
    { id: '2020年代', label: '2020s', jpLabel: '2020年代' },
  ];

  // ==================== DOM参照 ====================
  const bookshelfEl = document.getElementById('bookshelf');
  const timelineListEl = document.getElementById('timeline-list');
  const emptyStateEl = document.getElementById('empty-state');
  const emptyStateTitleEl = document.getElementById('empty-state-title');
  const emptyStateDescEl = document.getElementById('empty-state-desc');
  const categoryButtons = Array.from(document.querySelectorAll('.filter-btn'));
  const statusFilterButtons = Array.from(document.querySelectorAll('.status-filter-btn'));
  const viewModeButtons = Array.from(document.querySelectorAll('.view-mode-btn'));
  const wantLayoutBarEl = document.getElementById('want-layout-bar');
  const wantLayoutButtons = Array.from(document.querySelectorAll('.want-layout-btn'));
  const statReadBtn = document.getElementById('stat-read-btn');
  const statWantBtn = document.getElementById('stat-want-btn');
  const subGenreSelectEl = document.getElementById('subgenre-select');
  const searchInputEl = document.getElementById('search-input');
  const searchClearBtn = document.getElementById('search-clear');
  const resultCountEl = document.getElementById('result-count');
  const eraJumpNavEl = document.getElementById('era-jump-nav');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');
  const randomBookBtn = document.getElementById('random-book-btn');
  const randomBookLabelEl = document.getElementById('random-book-label');
  const soundToggleBtn = document.getElementById('sound-toggle-btn');
  const soundToggleLabelEl = document.getElementById('sound-toggle-label');
  const tooltipEl = document.getElementById('spine-tooltip');

  // 見開きモーダル要素
  const modalEl = document.getElementById('book-modal');
  const openBookShellEl = document.getElementById('open-book-shell');
  const modalSpreadEl = document.getElementById('modal-spread');
  const modalCloseBtn = document.getElementById('modal-close');
  const modalRibbonEl = document.getElementById('modal-ribbon');
  const modalWantTabEl = document.getElementById('modal-want-tab');
  const modalJacketEl = document.getElementById('modal-jacket');
  const modalYearEl = document.getElementById('modal-year');
  const modalCategoryEl = document.getElementById('modal-category');
  const modalTitleEl = document.getElementById('modal-title');
  const modalSubGenreEl = document.getElementById('modal-subgenre');
  const modalCreditRowEl = document.getElementById('modal-credit-row');
  const modalCreditEl = document.getElementById('modal-credit');
  const modalShelfPositionEl = document.getElementById('modal-shelf-position');
  const modalCounterEl = document.getElementById('modal-counter');
  const modalDescEl = document.getElementById('modal-desc');
  const stampReadBtn = document.getElementById('stamp-read-btn');
  const stampWantBtn = document.getElementById('stamp-want-btn');
  const stampHintEl = document.getElementById('stamp-hint');
  const modalPrevBtn = document.getElementById('modal-prev');
  const modalNextBtn = document.getElementById('modal-next');
  const modalPrevTitleEl = document.getElementById('modal-prev-title');
  const modalNextTitleEl = document.getElementById('modal-next-title');

  // ==================== データ初期化 ====================
  window.MURAKAMI_BOOKS = window.MURAKAMI_BOOKS || [];
  const allBooks = window.MURAKAMI_BOOKS.map(function (book, idx) {
    return { book: book, order: idx };
  })
    .sort(function (a, b) {
      return (Number(a.book.year) || 0) - (Number(b.book.year) || 0) || a.order - b.order;
    })
    .map(function (entry) {
      return entry.book;
    });

  // 各年代内の「全○冊中 ○冊目」表示用インデックス
  const eraMetaMap = new Map();
  BOOKSHELF_ERAS.forEach(function (era) {
    const list = allBooks.filter(function (b) {
      return b.era === era.id;
    });
    list.forEach(function (b, idx) {
      eraMetaMap.set(b.id, {
        eraLabel: era.id,
        position: idx + 1,
        totalInEra: list.length,
      });
    });
  });

  // ==================== localStorage 読み書き ====================
  function loadReadingStatus() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.readingStatus);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function saveReadingStatus(statusMap) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.readingStatus, JSON.stringify(statusMap));
    } catch (_err) {
      // ストレージ制限環境では黙って続行
    }
  }

  function loadSoundPreference() {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.soundEnabled) === 'on';
    } catch (_err) {
      return false;
    }
  }

  function saveSoundPreference(enabled) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.soundEnabled, enabled ? 'on' : 'off');
    } catch (_err) {
      // 無視
    }
  }

  function loadWantLayoutPreference() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.wantLayout);
      return saved === 'by-era' ? 'by-era' : 'unified';
    } catch (_err) {
      return 'unified';
    }
  }

  function saveWantLayoutPreference(layout) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.wantLayout, layout);
    } catch (_err) {
      // 無視
    }
  }

  // ==================== Web Audio API 効果音エンジン ====================
  const SoundFX = (function () {
    let ctx = null;
    let noiseBuffer = null;
    let lastHoverTime = 0;

    function ensureContext() {
      if (!state.soundEnabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function getNoiseBuffer(audioCtx) {
      if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) {
        return noiseBuffer;
      }
      const length = Math.floor(audioCtx.sampleRate * 0.25);
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buffer;
      return buffer;
    }

    function playHover() {
      const nowMs = Date.now();
      if (nowMs - lastHoverTime < 65) return;
      lastHoverTime = nowMs;

      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const gain = audioCtx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.022);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.028, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.026);
    }

    function playSlide(isReturn) {
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime;
      const duration = isReturn ? 0.14 : 0.17;
      const src = audioCtx.createBufferSource();
      src.buffer = getNoiseBuffer(audioCtx);

      const bandpass = audioCtx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.Q.setValueAtTime(1.6, now);
      if (isReturn) {
        bandpass.frequency.setValueAtTime(680, now);
        bandpass.frequency.exponentialRampToValueAtTime(1150, now + duration);
      } else {
        bandpass.frequency.setValueAtTime(1350, now);
        bandpass.frequency.exponentialRampToValueAtTime(580, now + duration);
      }

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(isReturn ? 0.055 : 0.068, now + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(audioCtx.destination);

      src.start(now);
      src.stop(now + duration + 0.01);

      if (isReturn) {
        const thudOsc = audioCtx.createOscillator();
        const thudGain = audioCtx.createGain();
        thudOsc.type = 'sine';
        thudOsc.frequency.setValueAtTime(170, now + 0.09);
        thudOsc.frequency.exponentialRampToValueAtTime(75, now + 0.15);
        thudGain.gain.setValueAtTime(0.0001, now + 0.09);
        thudGain.gain.linearRampToValueAtTime(0.04, now + 0.098);
        thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.155);
        thudOsc.connect(thudGain);
        thudGain.connect(audioCtx.destination);
        thudOsc.start(now + 0.09);
        thudOsc.stop(now + 0.16);
      }
    }

    function playPageTurn() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime;
      const duration = 0.095;
      const src = audioCtx.createBufferSource();
      src.buffer = getNoiseBuffer(audioCtx);

      const bandpass = audioCtx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.Q.setValueAtTime(1.3, now);
      bandpass.frequency.setValueAtTime(1700, now);
      bandpass.frequency.exponentialRampToValueAtTime(2600, now + 0.04);
      bandpass.frequency.exponentialRampToValueAtTime(1100, now + duration);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(audioCtx.destination);

      src.start(now);
      src.stop(now + duration + 0.01);
    }

    function playStamp() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    return {
      playHover: playHover,
      playSlide: playSlide,
      playPageTurn: playPageTurn,
      playStamp: playStamp,
    };
  })();

  // ==================== アプリケーション状態 ====================
  const state = {
    category: 'all',
    subGenre: 'all',
    status: 'all', // 'all' | 'want' | 'read' | 'unread'
    viewMode: 'shelf', // 'shelf' | 'list'
    wantLayout: loadWantLayoutPreference(), // 'unified' | 'by-era'
    query: '',
    filteredBooks: allBooks.slice(),
    modalBooks: [],
    readingStatus: loadReadingStatus(),
    soundEnabled: loadSoundPreference(),
    currentModalIndex: -1,
    pulledBookId: null,
    needsRerenderOnClose: false,
    isBusy: false,
    lastRandomBookId: null,
    lastTriggerEl: null,
    lastMeasuredWidth: 0,
    searchTimer: null,
    resizeTimer: null,
  };

  // ==================== ユーティリティ ====================
  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function normalizeText(text) {
    return String(text || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/g, '');
  }

  function clamp(num, min, max, fallback) {
    const n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function parseHexRGB(hex) {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return { r: 59, g: 77, b: 97 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function getHexLuminance(hex) {
    const rgb = parseHexRGB(hex);
    const channels = [rgb.r, rgb.g, rgb.b].map(function (c) {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  function isReddishColor(hex) {
    const rgb = parseHexRGB(hex);
    return rgb.r >= 95 && rgb.r > rgb.g * 1.45 && rgb.r > rgb.b * 1.3;
  }

  function simpleHash(str) {
    let hash = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
    }
    return hash;
  }

  function estimateVerticalUnits(str, isUpright) {
    let total = 0;
    for (let i = 0; i < str.length; i += 1) {
      const isHalf = /[\x20-\x7E]/.test(str[i]);
      total += isHalf && !isUpright ? 0.62 : 1.0;
    }
    return total;
  }

  function truncateForSpine(str, maxUnits, isUpright) {
    let acc = 0;
    let out = '';
    const limit = Math.max(4, maxUnits - 1.1);
    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      const unit = /[\x20-\x7E]/.test(ch) && !isUpright ? 0.62 : 1.0;
      if (acc + unit > limit) {
        return out.replace(/[、。「（\s・―]+$/, '') + '…';
      }
      acc += unit;
      out += ch;
    }
    return str;
  }

  function resolveBookVisuals(book) {
    const color = /^#[0-9a-fA-F]{6}$/.test(book.color || '') ? book.color : '#3b4d61';
    const lum = getHexLuminance(color);
    const isLight = lum > 0.36;
    const isRed = isReddishColor(color);
    const inkColor = isLight ? '#231811' : '#f5efe2';
    const accentColor = isLight ? '#7d5628' : '#d7b678';
    const height = clamp(book.height, 175, 250, 210);
    const width = clamp(book.width, 26, 62, 40);

    const texturesByCategory = {
      小説: ['leather', 'cloth', 'paper'],
      全作品: ['leather'],
      'エッセイ・ノンフィクション': ['linen', 'paper', 'cloth'],
      翻訳書: ['cloth', 'paper', 'linen'],
    };
    const bands = ['classic', 'double', 'minimal', 'framed'];
    const hash = simpleHash(book.id || book.title);
    const texPool = texturesByCategory[book.category] || ['cloth', 'linen', 'paper'];
    const texture = texPool[hash % texPool.length];
    const bandStyle =
      book.category === '全作品' || width >= 50 ? 'framed' : bands[hash % bands.length];

    const title = String(book.title || '');
    const isSlim = width <= 33;
    const isLatinShort = /^[A-Za-z0-9\s\-]+$/.test(title) && title.length <= 10;
    const safeAvailH = Math.max(96, height * 0.92 - 48);
    const availW = Math.max(18, width - (isSlim ? 4 : 8));
    const units = estimateVerticalUnits(title, isLatinShort);

    let fontSize = 12.5;
    let letterSpacing = '0.05em';
    let useWrap = false;
    let displayTitle = title;
    let isTruncated = false;

    if (isLatinShort) {
      fontSize = isSlim ? 11.5 : 14;
      letterSpacing = '0.12em';
    } else if (units <= safeAvailH / (12.5 * 1.07)) {
      fontSize = isSlim ? 11.5 : 13;
      letterSpacing = '0.06em';
    } else if (units <= safeAvailH / (10.5 * 1.05)) {
      const fitted = Math.floor((safeAvailH / Math.max(units, 1) / 1.06) * 2) / 2;
      fontSize = clamp(fitted, 10.5, isSlim ? 11.5 : 12.5, 11);
      letterSpacing = '0.03em';
    } else {
      const multiFont = width >= 46 ? 10.5 : 10;
      const colPitch = multiFont * 1.22;
      const maxCols = isSlim ? 1 : Math.min(3, Math.max(1, Math.floor(availW / colPitch)));
      const unitsPerCol = Math.floor(safeAvailH / (multiFont * 1.04));
      const capacity = maxCols * unitsPerCol;

      fontSize = multiFont;
      letterSpacing = '0.02em';
      useWrap = maxCols >= 2;

      if (units > capacity) {
        displayTitle = truncateForSpine(title, capacity, false);
        isTruncated = true;
      }
    }

    return {
      color: color,
      isLight: isLight,
      isRed: isRed,
      inkColor: inkColor,
      accentColor: accentColor,
      height: height,
      width: width,
      isSlim: isSlim,
      useWrap: useWrap,
      isLatinShort: isLatinShort,
      isTruncated: isTruncated,
      displayTitle: displayTitle,
      texture: texture,
      bandStyle: bandStyle,
      fontSize: fontSize,
      letterSpacing: letterSpacing,
    };
  }

  // ==================== 吹き出しツールチップ制御 ====================
  function showTooltipForBook(bookBtn, book) {
    if (!tooltipEl || !bookBtn || bookBtn.classList.contains('is-pulled')) return;
    const st = state.readingStatus[book.id];
    const badge = st === 'read' ? ' ［読了］' : st === 'want' ? ' ［読みたい］' : '';
    tooltipEl.textContent = book.title + '（' + book.year + '年）' + badge;

    const rect = bookBtn.getBoundingClientRect();
    tooltipEl.style.left = '0px';
    tooltipEl.style.top = '0px';
    tooltipEl.classList.add('is-visible');
    tooltipEl.setAttribute('aria-hidden', 'false');

    const tipRect = tooltipEl.getBoundingClientRect();
    const bookCenterX = rect.left + rect.width / 2;
    const margin = 12;
    const idealLeft = bookCenterX - tipRect.width / 2;
    const clampedLeft = Math.min(
      Math.max(margin, idealLeft),
      Math.max(margin, window.innerWidth - tipRect.width - margin)
    );
    const arrowOffset = clamp(bookCenterX - clampedLeft, 14, tipRect.width - 14, tipRect.width / 2);
    const topPos = Math.max(8, rect.top - tipRect.height - 14);

    tooltipEl.style.left = Math.round(clampedLeft) + 'px';
    tooltipEl.style.top = Math.round(topPos) + 'px';
    tooltipEl.style.setProperty('--arrow-x', Math.round(arrowOffset) + 'px');
  }

  function hideTooltip() {
    if (!tooltipEl) return;
    tooltipEl.classList.remove('is-visible');
    tooltipEl.setAttribute('aria-hidden', 'true');
  }

  // ==================== 統計カウント・UI同期 ====================
  function getReadingCounts() {
    let readCount = 0;
    let wantCount = 0;
    allBooks.forEach(function (b) {
      const st = state.readingStatus[b.id];
      if (st === 'read') readCount += 1;
      else if (st === 'want') wantCount += 1;
    });
    return { readCount: readCount, wantCount: wantCount };
  }

  function syncReadingCountsAndButtons() {
    const counts = getReadingCounts();

    // 統計バッジの表示とアクティブ状態を更新
    statReadBtn.textContent = '読了：' + counts.readCount + '冊';
    statReadBtn.classList.toggle('is-active', state.status === 'read');
    statReadBtn.setAttribute('aria-pressed', String(state.status === 'read'));

    statWantBtn.textContent = '読みたい：' + counts.wantCount + '冊';
    statWantBtn.classList.toggle('is-active', state.status === 'want');
    statWantBtn.setAttribute('aria-pressed', String(state.status === 'want'));

    // 読書ステータスフィルターボタンの件数・アクティブ状態を更新
    statusFilterButtons.forEach(function (btn) {
      const s = btn.dataset.status;
      if (s === 'want') {
        btn.textContent = '読みたい (' + counts.wantCount + ')';
      } else if (s === 'read') {
        btn.textContent = '読了 (' + counts.readCount + ')';
      }
      const isActive = state.status === s;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    // ランダムボタンの文言を現在のステータスに合わせる
    if (state.status === 'want') {
      randomBookLabelEl.textContent = '読みたいから一冊引く';
    } else if (state.status === 'read') {
      randomBookLabelEl.textContent = '読了から一冊引く';
    } else {
      randomBookLabelEl.textContent = 'ランダムで一冊引く';
    }

    // 「読みたい」専用まとめ棚切替バーの表示制御
    const isWantMode = state.status === 'want';
    wantLayoutBarEl.hidden = !isWantMode;
    wantLayoutButtons.forEach(function (btn) {
      const active = btn.dataset.wantLayout === state.wantLayout;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    return counts;
  }

  function syncSoundToggleUI() {
    soundToggleBtn.classList.toggle('is-sound-on', state.soundEnabled);
    soundToggleBtn.setAttribute('aria-pressed', String(state.soundEnabled));
    soundToggleLabelEl.textContent = state.soundEnabled ? '音 ON' : '音 OFF';
  }

  function syncViewModeUI() {
    viewModeButtons.forEach(function (btn) {
      const active = btn.dataset.view === state.viewMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function setStatusFilter(nextStatus) {
    if (state.status === nextStatus) return;
    state.status = nextStatus;
    renderCurrentView();
  }

  // ==================== 絞り込み・小ジャンル ====================
  function updateSubGenreOptions() {
    const previousValue = state.subGenre;
    const subGenreSet = new Set();

    allBooks.forEach(function (book) {
      if (state.category === 'all' || book.category === state.category) {
        if (book.subGenre) subGenreSet.add(book.subGenre);
      }
    });

    const sortedSubGenres = Array.from(subGenreSet).sort(function (a, b) {
      return a.localeCompare(b, 'ja');
    });

    subGenreSelectEl.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'すべての小ジャンル';
    subGenreSelectEl.appendChild(allOpt);

    sortedSubGenres.forEach(function (sg) {
      const opt = document.createElement('option');
      opt.value = sg;
      opt.textContent = sg;
      subGenreSelectEl.appendChild(opt);
    });

    if (previousValue !== 'all' && subGenreSet.has(previousValue)) {
      subGenreSelectEl.value = previousValue;
    } else {
      state.subGenre = 'all';
      subGenreSelectEl.value = 'all';
    }
  }

  function getFilteredBooks() {
    const normalizedQuery = normalizeText(state.query);
    return allBooks.filter(function (book) {
      if (state.category !== 'all' && book.category !== state.category) return false;
      if (state.subGenre !== 'all' && book.subGenre !== state.subGenre) return false;

      // 読書ステータス絞り込み（カテゴリ・検索とAND条件）
      const bookStatus = state.readingStatus[book.id] || '';
      if (state.status === 'want' && bookStatus !== 'want') return false;
      if (state.status === 'read' && bookStatus !== 'read') return false;
      if (state.status === 'unread' && bookStatus === 'read') return false;

      if (!normalizedQuery) return true;

      const haystack = normalizeText(
        [book.title, book.credit, book.subGenre, book.category, book.year, book.desc].join(' ')
      );
      return haystack.indexOf(normalizedQuery) !== -1;
    });
  }

  // ==================== 書架の動的段分割計算 ====================
  function getShelfMetrics() {
    const isMobile = window.innerWidth <= 768;
    const gap = isMobile ? 4 : 5;
    const horizontalChrome = isMobile ? 10 * 2 + 8 * 2 + 6 : 16 * 2 + 14 * 2 + 6;
    const containerWidth =
      bookshelfEl.clientWidth ||
      timelineListEl.clientWidth ||
      Math.min(window.innerWidth - (isMobile ? 22 : 44), 1155);
    const innerWidth = Math.max(180, containerWidth - horizontalChrome);
    return { innerWidth: innerWidth, gap: gap };
  }

  function packBooksIntoRows(books, innerWidth, gap) {
    const rows = [];
    let currentRow = [];
    let usedWidth = 0;

    books.forEach(function (book) {
      const visuals = resolveBookVisuals(book);
      const bookWidth = visuals.width;
      const nextWidth = currentRow.length === 0 ? bookWidth : usedWidth + gap + bookWidth;

      if (currentRow.length > 0 && nextWidth > innerWidth) {
        rows.push({
          items: currentRow,
          usedWidth: usedWidth,
          remainingWidth: Math.max(0, innerWidth - usedWidth),
        });
        currentRow = [{ book: book, visuals: visuals }];
        usedWidth = bookWidth;
      } else {
        currentRow.push({ book: book, visuals: visuals });
        usedWidth = nextWidth;
      }
    });

    if (currentRow.length > 0) {
      rows.push({
        items: currentRow,
        usedWidth: usedWidth,
        remainingWidth: Math.max(0, innerWidth - usedWidth),
      });
    }

    return rows;
  }

  // ==================== 本棚ビュー描画 ====================
  function createBookSpineElement(book, visuals, indexInFiltered) {
    const btn = document.createElement('button');
    const st = state.readingStatus[book.id] || '';
    const isRead = st === 'read';
    const isWant = st === 'want';
    const isPulled = state.pulledBookId === book.id;

    btn.type = 'button';
    btn.className =
      'book-spine texture-' +
      visuals.texture +
      ' band-' +
      visuals.bandStyle +
      (visuals.isLight ? ' is-light-cover' : '') +
      (visuals.isRed ? ' is-red-cover' : '') +
      (visuals.isSlim ? ' is-slim' : '') +
      (isRead ? ' is-read' : '') +
      (isWant ? ' is-want' : '') +
      (isPulled ? ' is-pulled' : '');
    btn.dataset.bookId = book.id;
    btn.setAttribute(
      'aria-label',
      book.title +
        '（' +
        book.year +
        '年 / ' +
        book.category +
        (isRead ? ' / 読了' : isWant ? ' / 読みたい' : '') +
        '）の本を棚から引き抜いて開く'
    );

    btn.style.setProperty('--book-h', visuals.height + 'px');
    btn.style.setProperty('--book-w', visuals.width + 'px');
    btn.style.setProperty('--book-bg', visuals.color);
    btn.style.setProperty('--book-ink', visuals.inkColor);
    btn.style.setProperty('--book-accent', visuals.accentColor);
    btn.style.setProperty('--spine-fs', visuals.fontSize + 'px');
    btn.style.setProperty('--spine-ls', visuals.letterSpacing);

    // 読了スピン（赤/金の紐しおり）＆ 読みたい青い付箋タグ
    const ribbon = document.createElement('span');
    ribbon.className = 'spine-ribbon';
    ribbon.setAttribute('aria-hidden', 'true');

    const wantTab = document.createElement('span');
    wantTab.className = 'spine-want-tab';
    wantTab.setAttribute('aria-hidden', 'true');

    const topBand = document.createElement('span');
    topBand.className = 'spine-band spine-band--top';
    topBand.setAttribute('aria-hidden', 'true');

    const titleWrap = document.createElement('span');
    titleWrap.className = 'spine-title-wrap';

    const titleEl = document.createElement('span');
    titleEl.className = 'spine-title';
    if (visuals.isLatinShort) {
      titleEl.classList.add('is-latin-short', 'is-single-col');
    } else if (visuals.useWrap) {
      titleEl.classList.add('is-wrap');
    } else {
      titleEl.classList.add('is-single-col');
      if (visuals.isTruncated) titleEl.classList.add('is-truncated');
    }
    titleEl.textContent = visuals.displayTitle;
    titleWrap.appendChild(titleEl);

    const yearEl = document.createElement('span');
    yearEl.className = 'spine-year';
    yearEl.textContent = String(book.year);

    btn.appendChild(ribbon);
    btn.appendChild(wantTab);
    btn.appendChild(topBand);
    btn.appendChild(titleWrap);
    btn.appendChild(yearEl);

    btn.addEventListener('mouseenter', function () {
      showTooltipForBook(btn, book);
      SoundFX.playHover();
    });
    btn.addEventListener('mouseleave', hideTooltip);
    btn.addEventListener('focus', function () {
      showTooltipForBook(btn, book);
    });
    btn.addEventListener('blur', hideTooltip);

    btn.addEventListener('click', function () {
      handleBookSelect(btn, indexInFiltered);
    });

    return btn;
  }

  function buildBookcaseElement(config, books, indexMap, metrics) {
    const rows = packBooksIntoRows(books, metrics.innerWidth, metrics.gap);

    const bookcase = document.createElement('section');
    bookcase.className = 'bookcase' + (config.extraClass ? ' ' + config.extraClass : '');
    if (config.id) bookcase.id = config.id;
    bookcase.setAttribute(
      'aria-label',
      config.jpLabel + 'の書架（' + books.length + '冊・' + rows.length + '段）'
    );

    const crown = document.createElement('header');
    crown.className = 'bookcase-crown';

    const plaque = document.createElement('div');
    plaque.className = 'bookcase-era-plaque';

    const eraCode = document.createElement('span');
    eraCode.className = 'bookcase-era-code';
    eraCode.textContent = config.codeLabel;

    const eraJp = document.createElement('span');
    eraJp.className = 'bookcase-era-jp';
    eraJp.textContent = config.jpLabel;

    plaque.appendChild(eraCode);
    plaque.appendChild(eraJp);

    const meta = document.createElement('div');
    meta.className = 'bookcase-meta';

    const countPill = document.createElement('span');
    countPill.className = 'bookcase-count-pill';
    countPill.textContent = books.length + '冊 / ' + rows.length + '段';
    meta.appendChild(countPill);

    crown.appendChild(plaque);
    crown.appendChild(meta);

    const body = document.createElement('div');
    body.className = 'bookcase-body';

    rows.forEach(function (row, rowIndex) {
      const shelfRow = document.createElement('div');
      shelfRow.className = 'shelf-row';

      const booksRow = document.createElement('div');
      booksRow.className = 'shelf-books';

      row.items.forEach(function (item) {
        booksRow.appendChild(
          createBookSpineElement(item.book, item.visuals, indexMap.get(item.book.id))
        );
      });

      const isLastRow = rowIndex === rows.length - 1;
      if (isLastRow && row.remainingWidth >= 42) {
        const bookend = document.createElement('span');
        bookend.className = 'shelf-bookend';
        bookend.setAttribute('aria-hidden', 'true');
        booksRow.appendChild(bookend);
      }

      const plank = document.createElement('div');
      plank.className = 'shelf-plank';

      const firstYear = row.items[0].book.year;
      const lastYear = row.items[row.items.length - 1].book.year;
      const yearPlate = document.createElement('span');
      yearPlate.className = 'shelf-year-plate';
      yearPlate.textContent =
        firstYear === lastYear ? String(firstYear) : firstYear + ' — ' + lastYear;
      plank.appendChild(yearPlate);

      shelfRow.appendChild(booksRow);
      shelfRow.appendChild(plank);
      body.appendChild(shelfRow);
    });

    const base = document.createElement('div');
    base.className = 'bookcase-base';
    base.setAttribute('aria-hidden', 'true');

    bookcase.appendChild(crown);
    bookcase.appendChild(body);
    bookcase.appendChild(base);
    return bookcase;
  }

  // ==================== 年表リストビュー描画 ====================
  function buildTimelineGroupElement(config, books, indexMap) {
    const group = document.createElement('section');
    group.className = 'timeline-group' + (config.extraClass ? ' ' + config.extraClass : '');
    if (config.id) group.id = config.id;

    const header = document.createElement('header');
    header.className = 'timeline-group-header';

    const title = document.createElement('h2');
    title.className = 'timeline-group-title';
    title.textContent = config.title;

    const count = document.createElement('span');
    count.className = 'timeline-group-count';
    count.textContent = books.length + '冊';

    header.appendChild(title);
    header.appendChild(count);

    const list = document.createElement('ul');
    list.className = 'timeline-items';

    books.forEach(function (book) {
      const li = document.createElement('li');
      li.className = 'timeline-item';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'timeline-row-btn';
      btn.dataset.bookId = book.id;

      const swatch = document.createElement('span');
      swatch.className = 'timeline-swatch';
      swatch.style.setProperty('--book-bg', book.color || '#3b4d61');
      swatch.setAttribute('aria-hidden', 'true');

      const yearEl = document.createElement('span');
      yearEl.className = 'timeline-year';
      yearEl.textContent = book.year + '年';

      const main = document.createElement('div');
      main.className = 'timeline-main';

      const titleLine = document.createElement('div');
      titleLine.className = 'timeline-title-line';

      const titleEl = document.createElement('span');
      titleEl.className = 'timeline-book-title';
      titleEl.textContent = book.title;

      const catPill = document.createElement('span');
      catPill.className = 'timeline-cat-pill';
      catPill.textContent = book.category;

      titleLine.appendChild(titleEl);
      titleLine.appendChild(catPill);

      if (book.subGenre) {
        const subPill = document.createElement('span');
        subPill.className = 'timeline-sub-pill';
        subPill.textContent = book.subGenre;
        titleLine.appendChild(subPill);
      }

      if (book.credit) {
        const creditEl = document.createElement('span');
        creditEl.className = 'timeline-credit';
        creditEl.textContent = book.credit;
        titleLine.appendChild(creditEl);
      }

      main.appendChild(titleLine);

      if (book.desc) {
        const descEl = document.createElement('p');
        descEl.className = 'timeline-desc';
        descEl.textContent = book.desc;
        main.appendChild(descEl);
      }

      const statusSlot = document.createElement('div');
      statusSlot.className = 'timeline-status-slot';
      const statusPill = document.createElement('span');
      const st = state.readingStatus[book.id] || '';
      updateTimelineStatusPill(statusPill, st);
      statusSlot.appendChild(statusPill);

      btn.appendChild(swatch);
      btn.appendChild(yearEl);
      btn.appendChild(main);
      btn.appendChild(statusSlot);

      const idx = indexMap.get(book.id);
      btn.addEventListener('click', function () {
        state.lastTriggerEl = btn;
        SoundFX.playSlide(false);
        openModal(idx);
      });

      li.appendChild(btn);
      list.appendChild(li);
    });

    group.appendChild(header);
    group.appendChild(list);
    return group;
  }

  function updateTimelineStatusPill(pillEl, status) {
    pillEl.className = 'timeline-status-pill';
    if (status === 'read') {
      pillEl.classList.add('timeline-status-pill--read');
      pillEl.textContent = '読了';
    } else if (status === 'want') {
      pillEl.classList.add('timeline-status-pill--want');
      pillEl.textContent = '読みたい';
    } else {
      pillEl.classList.add('timeline-status-pill--unread');
      pillEl.textContent = '未読';
    }
  }

  // ==================== 年代ジャンプナビ＆空状態メッセージ ====================
  function renderEraJumpNav(eraCounts, hideNav) {
    eraJumpNavEl.innerHTML = '';
    eraJumpNavEl.hidden = hideNav;
    if (hideNav) return;

    BOOKSHELF_ERAS.forEach(function (era) {
      const count = eraCounts.get(era.id) || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'era-jump-btn';
      btn.disabled = count === 0;
      btn.setAttribute('aria-label', era.jpLabel + 'へ移動（' + count + '冊）');

      btn.appendChild(document.createTextNode(era.label));
      const countSpan = document.createElement('span');
      countSpan.className = 'era-jump-count';
      countSpan.textContent = count + '冊';
      btn.appendChild(countSpan);

      btn.addEventListener('click', function () {
        const prefix = state.viewMode === 'list' ? 'timeline-' : 'bookcase-';
        const target = document.getElementById(prefix + era.id);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

      eraJumpNavEl.appendChild(btn);
    });
  }

  function updateEmptyStateMessage(counts) {
    const hasExtraFilters =
      state.category !== 'all' || state.subGenre !== 'all' || state.query.trim() !== '';

    if (state.status === 'want' && counts.wantCount === 0 && !hasExtraFilters) {
      emptyStateTitleEl.textContent = '「読みたい」に登録された本はまだありません。';
      emptyStateDescEl.textContent =
        '気になる背表紙をタップして見開き画面から「読みたい」スタンプを押すと登録できます。';
    } else if (state.status === 'read' && counts.readCount === 0 && !hasExtraFilters) {
      emptyStateTitleEl.textContent = '「読了」に登録された本はまだありません。';
      emptyStateDescEl.textContent =
        '読み終えた本を見開き画面で「読了」にすると、背表紙に紐しおり（スピン）が付きます。';
    } else if (state.status === 'unread' && !hasExtraFilters) {
      emptyStateTitleEl.textContent = 'すべての著作が読了済みです。';
      emptyStateDescEl.textContent = '全232冊を読了されました！ステータスを「すべて」に戻すと全巻を一覧できます。';
    } else {
      emptyStateTitleEl.textContent = '該当する著作が見つかりませんでした。';
      emptyStateDescEl.textContent =
        '読書ステータス・カテゴリ・小ジャンル・検索キーワードを変更してお試しください。';
    }
  }

  // ==================== メイン描画（本棚ビュー／年表リストビュー共通） ====================
  function renderCurrentView() {
    hideTooltip();
    const counts = syncReadingCountsAndButtons();
    syncViewModeUI();

    state.filteredBooks = getFilteredBooks();
    const totalCount = allBooks.length;
    const shownCount = state.filteredBooks.length;
    resultCountEl.textContent = '表示中：' + shownCount + '冊 / 全' + totalCount + '冊';
    randomBookBtn.disabled = shownCount === 0;

    const eraMap = new Map();
    const eraCounts = new Map();
    BOOKSHELF_ERAS.forEach(function (era) {
      eraMap.set(era.id, []);
      eraCounts.set(era.id, 0);
    });

    const indexMap = new Map();
    state.filteredBooks.forEach(function (book, idx) {
      indexMap.set(book.id, idx);
      if (eraMap.has(book.era)) {
        eraMap.get(book.era).push(book);
        eraCounts.set(book.era, eraCounts.get(book.era) + 1);
      }
    });

    const isUnifiedWantShelf = state.status === 'want' && state.wantLayout === 'unified';
    renderEraJumpNav(eraCounts, isUnifiedWantShelf || shownCount === 0);

    bookshelfEl.innerHTML = '';
    timelineListEl.innerHTML = '';

    if (shownCount === 0) {
      bookshelfEl.hidden = true;
      timelineListEl.hidden = true;
      updateEmptyStateMessage(counts);
      emptyStateEl.hidden = false;
      return;
    }

    emptyStateEl.hidden = true;

    if (state.viewMode === 'shelf') {
      bookshelfEl.hidden = false;
      timelineListEl.hidden = true;

      const metrics = getShelfMetrics();
      state.lastMeasuredWidth = metrics.innerWidth;
      const fragment = document.createDocumentFragment();

      if (isUnifiedWantShelf) {
        fragment.appendChild(
          buildBookcaseElement(
            {
              id: 'bookcase-want-unified',
              codeLabel: 'MY READING LIST',
              jpLabel: 'あなたの読みたい本棚',
              extraClass: 'bookcase--want',
            },
            state.filteredBooks,
            indexMap,
            metrics
          )
        );
      } else {
        BOOKSHELF_ERAS.forEach(function (era) {
          const eraBooks = eraMap.get(era.id) || [];
          if (eraBooks.length === 0) return;
          fragment.appendChild(
            buildBookcaseElement(
              {
                id: 'bookcase-' + era.id,
                codeLabel: era.label,
                jpLabel: era.jpLabel,
              },
              eraBooks,
              indexMap,
              metrics
            )
          );
        });
      }

      bookshelfEl.appendChild(fragment);
    } else {
      bookshelfEl.hidden = true;
      timelineListEl.hidden = false;

      const fragment = document.createDocumentFragment();

      if (isUnifiedWantShelf) {
        fragment.appendChild(
          buildTimelineGroupElement(
            {
              id: 'timeline-want-unified',
              title: 'あなたの読みたいリスト',
              extraClass: 'timeline-group--want',
            },
            state.filteredBooks,
            indexMap
          )
        );
      } else {
        BOOKSHELF_ERAS.forEach(function (era) {
          const eraBooks = eraMap.get(era.id) || [];
          if (eraBooks.length === 0) return;
          fragment.appendChild(
            buildTimelineGroupElement(
              {
                id: 'timeline-' + era.id,
                title: era.label + '　' + era.jpLabel,
              },
              eraBooks,
              indexMap
            )
          );
        });
      }

      timelineListEl.appendChild(fragment);
    }
  }

  // ==================== 棚の「抜けた隙間（.is-pulled）」管理 ====================
  function findSpineByBookId(bookId) {
    if (!bookId) return null;
    const spines = bookshelfEl.querySelectorAll('.book-spine');
    for (let i = 0; i < spines.length; i += 1) {
      if (spines[i].dataset.bookId === bookId) return spines[i];
    }
    return null;
  }

  function findTimelineBtnByBookId(bookId) {
    if (!bookId) return null;
    const rows = timelineListEl.querySelectorAll('.timeline-row-btn');
    for (let i = 0; i < rows.length; i += 1) {
      if (rows[i].dataset.bookId === bookId) return rows[i];
    }
    return null;
  }

  function setPulledBook(bookId) {
    if (state.pulledBookId && state.pulledBookId !== bookId) {
      const prevEl = findSpineByBookId(state.pulledBookId);
      if (prevEl) prevEl.classList.remove('is-pulled');
    }
    state.pulledBookId = bookId || null;
    if (bookId && state.viewMode === 'shelf') {
      const nextEl = findSpineByBookId(bookId);
      if (nextEl) {
        nextEl.classList.remove('is-returning', 'is-pulling', 'is-random-pick');
        nextEl.classList.add('is-pulled');
        state.lastTriggerEl = nextEl;
      }
    }
  }

  // ==================== 引き抜き→見開きモーダル制御 ====================
  function handleBookSelect(bookBtn, indexInFiltered) {
    if (state.isBusy) return;
    const book = state.filteredBooks[indexInFiltered];
    if (!book) return;

    state.isBusy = true;
    state.lastTriggerEl = bookBtn;
    hideTooltip();

    if (prefersReducedMotion()) {
      setPulledBook(book.id);
      SoundFX.playSlide(false);
      state.isBusy = false;
      openModal(indexInFiltered);
      return;
    }

    SoundFX.playSlide(false);
    bookBtn.classList.remove('is-random-pick');
    bookBtn.classList.add('is-pulling');

    window.setTimeout(function () {
      bookBtn.classList.remove('is-pulling');
      setPulledBook(book.id);
      state.isBusy = false;
      openModal(indexInFiltered);
    }, 280);
  }

  function updateReadingStampUI(book) {
    const current = state.readingStatus[book.id] || '';
    const isRead = current === 'read';
    const isWant = current === 'want';

    stampReadBtn.classList.toggle('is-stamped', isRead);
    stampReadBtn.setAttribute('aria-pressed', String(isRead));
    stampWantBtn.classList.toggle('is-stamped', isWant);
    stampWantBtn.setAttribute('aria-pressed', String(isWant));

    modalRibbonEl.hidden = !isRead;
    modalWantTabEl.hidden = !isWant;

    if (isRead) {
      stampHintEl.textContent =
        '読了済みとして記録しました。本棚の背表紙に紐しおり（スピン）が付きます。';
    } else if (isWant) {
      stampHintEl.textContent =
        '「読みたい」に登録しました。本棚の背表紙に浅葱色の付箋タグが付きます。';
    } else {
      stampHintEl.textContent =
        '「読了」で紐しおり、「読みたい」で青い付箋タグが背表紙に付きます。';
    }
  }

  function toggleReadingStatus(targetStatus) {
    const book = state.modalBooks[state.currentModalIndex];
    if (!book) return;

    const current = state.readingStatus[book.id];
    if (current === targetStatus) {
      delete state.readingStatus[book.id];
    } else {
      state.readingStatus[book.id] = targetStatus;
    }
    saveReadingStatus(state.readingStatus);
    SoundFX.playStamp();

    const updatedStatus = state.readingStatus[book.id] || '';

    // 裏の本棚の背表紙（スピン＆青い付箋タグ）を即座に同期
    const spineEl = findSpineByBookId(book.id);
    if (spineEl) {
      spineEl.classList.toggle('is-read', updatedStatus === 'read');
      spineEl.classList.toggle('is-want', updatedStatus === 'want');
    }

    // 年表リストビュー側のステータスバッジも即座に同期
    const listBtn = findTimelineBtnByBookId(book.id);
    if (listBtn) {
      const pill = listBtn.querySelector('.timeline-status-pill');
      if (pill) updateTimelineStatusPill(pill, updatedStatus);
    }

    // 統計バッジ・フィルター件数表示を即座に更新
    syncReadingCountsAndButtons();
    const liveMatchingCount = getFilteredBooks().length;
    resultCountEl.textContent = '表示中：' + liveMatchingCount + '冊 / 全' + allBooks.length + '冊';

    // ステータス絞り込み中であれば、モーダルを閉じたタイミングで棚・段数を再計算
    if (state.status !== 'all') {
      state.needsRerenderOnClose = true;
    }

    updateReadingStampUI(book);
  }

  function populateModal(index) {
    const book = state.modalBooks[index];
    if (!book) return;

    state.currentModalIndex = index;
    const v = resolveBookVisuals(book);

    openBookShellEl.style.setProperty('--cover-bg', v.color);
    modalJacketEl.style.setProperty('--cover-bg', v.color);
    modalJacketEl.style.setProperty('--cover-ink', v.inkColor);
    modalJacketEl.style.setProperty('--cover-accent', v.accentColor);
    modalJacketEl.classList.toggle('is-light-cover', v.isLight);

    modalYearEl.textContent = book.year + '年';
    modalCategoryEl.textContent = book.category;
    modalTitleEl.textContent = book.title;
    modalTitleEl.classList.toggle('is-long-title', book.title.length >= 26);
    modalSubGenreEl.textContent = book.subGenre || '';
    modalSubGenreEl.hidden = !book.subGenre;

    if (book.credit && String(book.credit).trim() !== '') {
      modalCreditEl.textContent = book.credit;
      modalCreditRowEl.hidden = false;
    } else {
      modalCreditEl.textContent = '';
      modalCreditRowEl.hidden = true;
    }

    const eraInfo = eraMetaMap.get(book.id);
    if (eraInfo) {
      modalShelfPositionEl.textContent =
        eraInfo.eraLabel + '・全' + eraInfo.totalInEra + '冊中 ' + eraInfo.position + '冊目';
    } else {
      modalShelfPositionEl.textContent = book.era;
    }

    const total = state.modalBooks.length;
    modalCounterEl.textContent = index + 1 + ' / ' + total;
    modalDescEl.textContent = book.desc || '';
    updateReadingStampUI(book);

    const prevBook = index > 0 ? state.modalBooks[index - 1] : null;
    const nextBook = index < total - 1 ? state.modalBooks[index + 1] : null;

    modalPrevBtn.disabled = !prevBook;
    modalPrevTitleEl.textContent = prevBook ? prevBook.title : '最初の本です';
    modalPrevBtn.setAttribute(
      'aria-label',
      prevBook ? '前の本へ：' + prevBook.title : '前の本はありません'
    );

    modalNextBtn.disabled = !nextBook;
    modalNextTitleEl.textContent = nextBook ? nextBook.title : '最後の本です';
    modalNextBtn.setAttribute(
      'aria-label',
      nextBook ? '次の本へ：' + nextBook.title : '最後の本はありません'
    );

    modalSpreadEl.scrollTop = 0;
    const pages = modalSpreadEl.querySelectorAll('.spread-page');
    pages.forEach(function (p) {
      p.scrollTop = 0;
    });
  }

  function openModal(index) {
    state.modalBooks = state.filteredBooks.slice();
    state.needsRerenderOnClose = false;
    populateModal(index);
    modalEl.hidden = false;
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    window.requestAnimationFrame(function () {
      modalEl.classList.add('is-visible');
      modalCloseBtn.focus();
    });
  }

  function closeModal() {
    if (modalEl.hidden) return;
    modalEl.classList.remove('is-visible');
    modalEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    const returningBookId = state.pulledBookId;
    const shouldRerender = state.needsRerenderOnClose;
    const delay = prefersReducedMotion() ? 0 : 220;

    window.setTimeout(function () {
      modalEl.hidden = true;
      state.currentModalIndex = -1;
      state.modalBooks = [];
      state.pulledBookId = null;
      state.needsRerenderOnClose = false;

      if (shouldRerender) {
        // ステータス変更により絞り込み対象が変動したため、棚・段数・リストを再計算
        renderCurrentView();
        SoundFX.playSlide(true);
        const stillThere =
          state.viewMode === 'shelf'
            ? findSpineByBookId(returningBookId)
            : findTimelineBtnByBookId(returningBookId);
        if (stillThere) {
          stillThere.focus({ preventScroll: true });
        }
        return;
      }

      if (state.viewMode === 'shelf') {
        const spineEl = findSpineByBookId(returningBookId);
        if (spineEl) {
          spineEl.classList.remove('is-pulled');
          SoundFX.playSlide(true);
          if (!prefersReducedMotion()) {
            spineEl.classList.add('is-returning');
            window.setTimeout(function () {
              spineEl.classList.remove('is-returning');
            }, 320);
          }
          if (document.body.contains(spineEl)) {
            spineEl.focus({ preventScroll: true });
          }
        }
      } else if (state.lastTriggerEl && document.body.contains(state.lastTriggerEl)) {
        state.lastTriggerEl.focus({ preventScroll: true });
      }
    }, delay);
  }

  function navigateModal(delta) {
    const nextIndex = state.currentModalIndex + delta;
    if (nextIndex < 0 || nextIndex >= state.modalBooks.length) return;

    const turnClass = delta > 0 ? 'is-turn-next' : 'is-turn-prev';
    SoundFX.playPageTurn();

    if (prefersReducedMotion()) {
      const nextBook = state.modalBooks[nextIndex];
      setPulledBook(nextBook.id);
      populateModal(nextIndex);
      return;
    }

    modalSpreadEl.classList.add(turnClass);
    window.setTimeout(function () {
      const nextBook = state.modalBooks[nextIndex];
      setPulledBook(nextBook.id);
      populateModal(nextIndex);
      modalSpreadEl.classList.remove(turnClass);
    }, 145);
  }

  // ==================== ランダムで一冊引く（現在の絞り込み結果を対象） ====================
  function pickRandomBook() {
    if (state.isBusy || state.filteredBooks.length === 0) return;

    const total = state.filteredBooks.length;
    let chosenIndex = Math.floor(Math.random() * total);
    if (total > 1 && state.filteredBooks[chosenIndex].id === state.lastRandomBookId) {
      chosenIndex = (chosenIndex + 1) % total;
    }

    const chosenBook = state.filteredBooks[chosenIndex];
    state.lastRandomBookId = chosenBook.id;

    if (state.viewMode === 'list') {
      const rowBtn = findTimelineBtnByBookId(chosenBook.id);
      if (!rowBtn) return;
      state.isBusy = true;
      state.lastTriggerEl = rowBtn;

      rowBtn.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
      });

      window.setTimeout(function () {
        SoundFX.playHover();
        rowBtn.classList.add('is-random-pick');
        window.setTimeout(function () {
          rowBtn.classList.remove('is-random-pick');
          state.isBusy = false;
          SoundFX.playSlide(false);
          openModal(chosenIndex);
        }, prefersReducedMotion() ? 0 : 480);
      }, prefersReducedMotion() ? 0 : 420);
      return;
    }

    const spineEl = findSpineByBookId(chosenBook.id);
    if (!spineEl) return;

    state.isBusy = true;
    hideTooltip();

    const shelfRow = spineEl.closest('.shelf-row') || spineEl;
    shelfRow.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'center',
    });

    if (prefersReducedMotion()) {
      state.isBusy = false;
      handleBookSelect(spineEl, chosenIndex);
      return;
    }

    window.setTimeout(function () {
      SoundFX.playHover();
      spineEl.classList.add('is-random-pick');
      showTooltipForBook(spineEl, chosenBook);

      window.setTimeout(function () {
        hideTooltip();
        spineEl.classList.remove('is-random-pick');
        state.isBusy = false;
        handleBookSelect(spineEl, chosenIndex);
      }, 540);
    }, 480);
  }

  // ==================== フィルター・検索リセット ====================
  function updateSearchClearButton() {
    searchClearBtn.hidden = state.query.length === 0;
  }

  function resetFilters() {
    state.category = 'all';
    state.subGenre = 'all';
    state.status = 'all';
    state.query = '';
    searchInputEl.value = '';
    updateSearchClearButton();

    categoryButtons.forEach(function (btn) {
      const isAll = btn.dataset.category === 'all';
      btn.classList.toggle('is-active', isAll);
      btn.setAttribute('aria-pressed', String(isAll));
    });

    updateSubGenreOptions();
    renderCurrentView();
  }

  // ==================== イベント登録 ====================
  categoryButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const selected = btn.dataset.category;
      if (state.category === selected) return;

      state.category = selected;
      categoryButtons.forEach(function (item) {
        const active = item === btn;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });

      updateSubGenreOptions();
      renderCurrentView();
    });
  });

  // 読書ステータスフィルターボタン
  statusFilterButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setStatusFilter(btn.dataset.status);
    });
  });

  // 統計バッジからのワンクリックトグル（再クリックで「すべて」に戻る）
  [statReadBtn, statWantBtn].forEach(function (btn) {
    btn.addEventListener('click', function () {
      const target = btn.dataset.statStatus;
      setStatusFilter(state.status === target ? 'all' : target);
    });
  });

  // 表示モード切替（本棚ビュー／年表リスト）
  viewModeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const nextMode = btn.dataset.view;
      if (state.viewMode === nextMode) return;
      state.viewMode = nextMode;
      renderCurrentView();
    });
  });

  // 読みたいリストの並べ方切替（まとめ書架／年代別）
  wantLayoutButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const nextLayout = btn.dataset.wantLayout;
      if (state.wantLayout === nextLayout) return;
      state.wantLayout = nextLayout;
      saveWantLayoutPreference(nextLayout);
      renderCurrentView();
    });
  });

  subGenreSelectEl.addEventListener('change', function (event) {
    state.subGenre = event.target.value;
    renderCurrentView();
  });

  searchInputEl.addEventListener('input', function (event) {
    state.query = event.target.value;
    updateSearchClearButton();
    window.clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(renderCurrentView, 90);
  });

  searchClearBtn.addEventListener('click', function () {
    state.query = '';
    searchInputEl.value = '';
    updateSearchClearButton();
    renderCurrentView();
    searchInputEl.focus();
  });

  resetFiltersBtn.addEventListener('click', resetFilters);
  randomBookBtn.addEventListener('click', pickRandomBook);

  soundToggleBtn.addEventListener('click', function () {
    state.soundEnabled = !state.soundEnabled;
    saveSoundPreference(state.soundEnabled);
    syncSoundToggleUI();
    if (state.soundEnabled) SoundFX.playHover();
  });

  // モーダル操作
  modalCloseBtn.addEventListener('click', closeModal);
  modalEl.addEventListener('click', function (event) {
    if (event.target && event.target.dataset && event.target.dataset.closeModal === 'true') {
      closeModal();
    }
  });
  modalPrevBtn.addEventListener('click', function () {
    navigateModal(-1);
  });
  modalNextBtn.addEventListener('click', function () {
    navigateModal(1);
  });
  stampReadBtn.addEventListener('click', function () {
    toggleReadingStatus('read');
  });
  stampWantBtn.addEventListener('click', function () {
    toggleReadingStatus('want');
  });

  // キーボード操作
  document.addEventListener('keydown', function (event) {
    if (modalEl.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      navigateModal(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      navigateModal(1);
    }
  });

  // リサイズ時（デバウンス150ms）に本棚の段数を再計算
  window.addEventListener('resize', function () {
    hideTooltip();
    if (state.viewMode !== 'shelf') return;
    window.clearTimeout(state.resizeTimer);
    state.resizeTimer = window.setTimeout(function () {
      const nextWidth = getShelfMetrics().innerWidth;
      if (Math.abs(nextWidth - state.lastMeasuredWidth) >= 4) {
        renderCurrentView();
      }
    }, 150);
  });

  window.addEventListener('scroll', hideTooltip, { passive: true });

  // ==================== 初期描画 ====================
  syncSoundToggleUI();
  updateSubGenreOptions();
  renderCurrentView();
})();
