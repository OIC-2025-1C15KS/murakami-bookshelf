/**
 * 村上春樹 全著作年表 — 複数段木製書架＆年表リスト・読書ステータス絞り込み・見開き詳細・Web Audio効果音
 * window.MURAKAMI_BOOKS（data/*.js 計232冊）を描画します。
 */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    readingStatus: 'murakami_bookshelf_reading_status_v1',
    notes: 'murakami_bookshelf_notes',
    faceOut: 'murakami_bookshelf_faceout',
    soundEnabled: 'murakami_bookshelf_sound_v1',
    wantLayout: 'murakami_bookshelf_want_layout_v1',
    theme: 'murakami_bookshelf_theme_v1',
    searchCollapsed: 'murakami_bookshelf_search_collapsed',
  };

  // 年代区分（5つの独立した木製書架）
  const BOOKSHELF_ERAS = [
    { id: '1970-1980年代', label: '1970–80s', jpLabel: '1970–1980年代' },
    { id: '1990年代', label: '1990s', jpLabel: '1990年代' },
    { id: '2000年代', label: '2000s', jpLabel: '2000年代' },
    { id: '2010年代', label: '2010s', jpLabel: '2010年代' },
    { id: '2020年代', label: '2020s', jpLabel: '2020年代' },
  ];

  // 出版社 → 公式ドメインの対応マップ
  const PUBLISHER_DOMAINS = {
    新潮社: 'shinchosha.co.jp',
    講談社: 'kodansha.co.jp',
    文藝春秋: 'bunshun.co.jp',
    中央公論新社: 'chuko.co.jp',
    中央公論社: 'chuko.co.jp',
    平凡社: 'heibonsha.co.jp',
    早川書房: 'hayakawa-online.co.jp',
    河出書房新社: 'kawade.co.jp',
    あすなろ書房: 'asunaroshobo.co.jp',
    白水社: 'hakusuisha.co.jp',
    朝日新聞出版: 'publications.asahi.com',
    朝日新聞社: 'publications.asahi.com',
    ポプラ社: 'poplar.co.jp',
    'スイッチ・パブリッシング': 'switch-pub.co.jp',
    マガジンハウス: 'magazineworld.jp',
    光文社: 'kobunsha.com',
    作品社: 'sakuhinsha.com',
    'ハーパーコリンズ・ジャパン': 'harpercollins.co.jp',
    実業之日本社: 'j-n.co.jp',
    岩波書店: 'iwanami.co.jp',
    文化出版局: 'books.bunka.ac.jp',
    アルク: 'alc.co.jp',
  };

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
  const mobileStatReadBtn = document.getElementById('mobile-stat-read-btn');
  const mobileStatWantBtn = document.getElementById('mobile-stat-want-btn');
  const subGenreSelectEl = document.getElementById('subgenre-select');
  const searchInputEl = document.getElementById('search-input');
  const searchBoxEl = searchInputEl ? searchInputEl.closest('.search-box') : null;
  const mobileUtilityRowEl = document.querySelector('.mobile-utility-row');
  const desktopSearchSlotEl = document.getElementById('desktop-search-slot');
  const searchClearBtn = document.getElementById('search-clear');
  const resultCountEl = document.getElementById('result-count');
  const mobileResultCountEl = document.getElementById('mobile-result-count');
  const eraJumpNavEl = document.getElementById('era-jump-nav');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');
  const randomBookBtn = document.getElementById('random-book-btn');
  const randomBookLabelEl = document.getElementById('random-book-label');
  const soundToggleBtn = document.getElementById('sound-toggle-btn');
  const soundToggleLabelEl = document.getElementById('sound-toggle-label');
  const backupOpenBtn = document.getElementById('backup-open-btn');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const themeToggleIconEl = document.getElementById('theme-toggle-icon');
  const themeToggleLabelEl = document.getElementById('theme-toggle-label');
  const mobileThemeBtn = document.getElementById('mobile-theme-btn');
  const mobileThemeIconEl = document.getElementById('mobile-theme-icon');
  const mobileDrawerToggleBtn = document.getElementById('mobile-drawer-toggle');
  const controlDrawerEl = document.getElementById('control-drawer');
  const controlBarEl = document.getElementById('control-bar');
  const controlBarCollapsibleEl = document.getElementById('control-bar-collapsible');
  const controlBarToggleBtn = document.getElementById('control-bar-toggle');
  const controlBarToggleTextEl = document.getElementById('control-bar-toggle-text');
  const controlBarToggleHintEl = document.getElementById('control-bar-toggle-hint');
  const mobileFabWrapEl = document.getElementById('mobile-fab-wrap');
  const fabEraBtn = document.getElementById('fab-era-btn');
  const fabEraMenuEl = document.getElementById('fab-era-menu');
  const fabTopBtn = document.getElementById('fab-top-btn');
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
  const modalPublisherRowEl = document.getElementById('modal-publisher-row');
  const modalPublisherEl = document.getElementById('modal-publisher');
  const modalPublisherMetaEl = document.getElementById('modal-publisher-meta');
  const modalShelfPositionEl = document.getElementById('modal-shelf-position');
  const modalCounterEl = document.getElementById('modal-counter');
  const modalDescEl = document.getElementById('modal-desc');
  const stampReadBtn = document.getElementById('stamp-read-btn');
  const stampWantBtn = document.getElementById('stamp-want-btn');
  const stampHintEl = document.getElementById('stamp-hint');
  let faceOutToggleBtn = null;
  let faceOutToggleLabelEl = null;
  const modalNoteInputEl = document.getElementById('modal-note-input');
  const noteSaveStatusEl = document.getElementById('note-save-status');
  const noteClearBtn = document.getElementById('note-clear-btn');
  const modalPrevBtn = document.getElementById('modal-prev');
  const modalNextBtn = document.getElementById('modal-next');
  const modalPrevTitleEl = document.getElementById('modal-prev-title');
  const modalNextTitleEl = document.getElementById('modal-next-title');
  const mobileModalPrevBtn = document.getElementById('mobile-modal-prev');
  const mobileModalCloseBtn = document.getElementById('mobile-modal-close');
  const mobileModalNextBtn = document.getElementById('mobile-modal-next');
  const lookupAmazonEl = document.getElementById('lookup-amazon');
  const lookupCalilEl = document.getElementById('lookup-calil');
  const lookupPublisherItemEl = document.getElementById('lookup-publisher-item');
  const lookupPublisherEl = document.getElementById('lookup-publisher');
  const lookupPublisherTextEl = document.getElementById('lookup-publisher-text');
  const lookupNdlEl = document.getElementById('lookup-ndl');

  // JSONバックアップ（記録の保存・復元）モーダル要素
  const backupModalEl = document.getElementById('backup-modal');
  const backupCloseBtn = document.getElementById('backup-close-btn');
  const backupSummaryEl = document.getElementById('backup-summary');
  const backupExportBtn = document.getElementById('backup-export-btn');
  const backupFileInputEl = document.getElementById('backup-file-input');
  const backupFeedbackEl = document.getElementById('backup-feedback');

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

  const validBookIds = new Set(
    allBooks.map(function (book) {
      return book.id;
    })
  );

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

  function loadNotes() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.notes);
      const parsed = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const cleaned = {};
      Object.keys(parsed).forEach(function (id) {
        const val = parsed[id];
        if (typeof val === 'string' && val.trim() !== '') {
          cleaned[id] = val;
        }
      });
      return cleaned;
    } catch (_err) {
      return {};
    }
  }

  function saveNotes(notesMap) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notesMap));
    } catch (_err) {
      // ストレージ制限環境では黙って続行
    }
  }

  function sanitizeFaceOutIds(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const cleaned = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const id = rawList[i];
      if (typeof id === 'string' && validBookIds.has(id) && !seen.has(id)) {
        seen.add(id);
        cleaned.push(id);
      }
    }
    return cleaned;
  }

  function loadFaceOutIds() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.faceOut);
      if (!raw) return new Set();
      return new Set(sanitizeFaceOutIds(JSON.parse(raw)));
    } catch (_err) {
      return new Set();
    }
  }

  function saveFaceOutIds(idSet) {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.faceOut,
        JSON.stringify(Array.from(idSet || state.faceOutIds))
      );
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

  function loadThemePreference() {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.theme) === 'night' ? 'night' : 'day';
    } catch (_err) {
      return 'day';
    }
  }

  function saveThemePreference(theme) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch (_err) {
      // 無視
    }
  }

  function loadSearchCollapsedPreference() {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.searchCollapsed) === 'true';
    } catch (_err) {
      return false;
    }
  }

  function saveSearchCollapsedPreference(collapsed) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.searchCollapsed, collapsed ? 'true' : 'false');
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

    function playLampSwitch() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.025);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    }

    return {
      playHover: playHover,
      playSlide: playSlide,
      playPageTurn: playPageTurn,
      playStamp: playStamp,
      playLampSwitch: playLampSwitch,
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
    notes: loadNotes(),
    faceOutIds: loadFaceOutIds(),
    faceOutChangedInModal: false,
    noteSaveTimer: null,
    notePendingBookId: null,
    soundEnabled: loadSoundPreference(),
    theme: loadThemePreference(), // 'day' | 'night'
    currentModalIndex: -1,
    pulledBookId: null,
    needsRerenderOnClose: false,
    isBusy: false,
    drawerOpen: false,
    searchCollapsed: loadSearchCollapsedPreference(),
    fabMenuOpen: false,
    lockedScrollY: 0,
    lastRandomBookId: null,
    lastTriggerEl: null,
    lastMeasuredWidth: 0,
    lastWindowWidth: window.innerWidth,
    lastIsMobile: window.innerWidth <= 768,
    scrollRafPending: false,
    searchTimer: null,
    resizeTimer: null,
  };

  // ==================== ユーティリティ ====================
  function isMobileViewport() {
    return window.innerWidth <= 768;
  }

  function supportsFineHover() {
    return Boolean(
      window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches
    );
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  /**
   * 検索ボックスと統合「♪」音設定ボタンを画面幅に応じて配置
   * （PCは中段スロットに検索欄＋♪を並置、スマホは常時表示バーへ配置）
   */
  function syncSearchBoxPlacement() {
    if (!searchBoxEl || !mobileUtilityRowEl || !desktopSearchSlotEl) return;
    const soundPanelBtn = document.getElementById('mobile-ambient-btn');

    if (isMobileViewport()) {
      if (searchBoxEl.parentNode !== mobileUtilityRowEl) {
        mobileUtilityRowEl.insertBefore(searchBoxEl, mobileUtilityRowEl.firstChild);
      }
      if (soundPanelBtn && soundPanelBtn.parentNode !== mobileUtilityRowEl) {
        const themeAnchor = document.getElementById('mobile-theme-btn');
        if (themeAnchor && themeAnchor.parentNode === mobileUtilityRowEl) {
          mobileUtilityRowEl.insertBefore(soundPanelBtn, themeAnchor);
        } else {
          mobileUtilityRowEl.appendChild(soundPanelBtn);
        }
      }
      const mobileA11yBtn = document.getElementById('mobile-a11y-btn');
      if (
        mobileA11yBtn &&
        soundPanelBtn &&
        mobileA11yBtn.parentNode === mobileUtilityRowEl &&
        soundPanelBtn.parentNode === mobileUtilityRowEl &&
        mobileA11yBtn.nextSibling !== soundPanelBtn
      ) {
        mobileUtilityRowEl.insertBefore(mobileA11yBtn, soundPanelBtn);
      }
    } else {
      if (searchBoxEl.parentNode !== desktopSearchSlotEl) {
        desktopSearchSlotEl.appendChild(searchBoxEl);
      }
      if (soundPanelBtn && soundPanelBtn.parentNode !== desktopSearchSlotEl) {
        desktopSearchSlotEl.appendChild(soundPanelBtn);
      }
    }
  }

  function setDrawerOpen(open) {
    state.drawerOpen = Boolean(open);
    if (controlDrawerEl) {
      controlDrawerEl.classList.toggle('is-open', state.drawerOpen);
    }
    if (mobileDrawerToggleBtn) {
      mobileDrawerToggleBtn.setAttribute('aria-expanded', String(state.drawerOpen));
    }
  }

  function getActiveSearchFilterSummary() {
    const trimmedQuery = String(state.query || '').trim();
    const hasQuery = trimmedQuery.length > 0;
    const hasCategory = state.category !== 'all';
    const hasSubGenre = state.subGenre !== 'all';
    const hasStatus = state.status !== 'all';
    const active = hasQuery || hasCategory || hasSubGenre || hasStatus;

    if (!active) {
      return { active: false, preview: '' };
    }

    let preview = '';
    if (hasQuery) {
      const clipped = trimmedQuery.length > 8 ? trimmedQuery.slice(0, 8) + '…' : trimmedQuery;
      preview = '「' + clipped + '」';
    } else if (hasStatus) {
      preview = state.status === 'want' ? '読みたい' : state.status === 'read' ? '読了' : '未読';
    } else if (hasSubGenre) {
      preview = state.subGenre;
    } else if (hasCategory) {
      preview = state.category;
    }

    return { active: true, preview: preview };
  }

  function syncSearchCollapseUI() {
    if (!controlBarEl || !controlBarToggleBtn) return;

    const collapsed = Boolean(state.searchCollapsed);
    const summary = getActiveSearchFilterSummary();

    controlBarEl.classList.toggle('is-collapsed', collapsed);
    if (controlBarCollapsibleEl) {
      controlBarCollapsibleEl.setAttribute('aria-hidden', String(collapsed));
      controlBarCollapsibleEl.inert = collapsed;
    }

    controlBarToggleBtn.setAttribute('aria-expanded', String(!collapsed));

    if (collapsed) {
      controlBarToggleBtn.classList.toggle('has-active-filters', summary.active);
      if (controlBarToggleTextEl) {
        controlBarToggleTextEl.textContent = summary.active
          ? '検索・絞り込み中'
          : '検索・絞り込みを開く';
      }
      if (controlBarToggleHintEl) {
        controlBarToggleHintEl.textContent = summary.active ? summary.preview : '';
        controlBarToggleHintEl.hidden = !summary.active || !summary.preview;
      }
      controlBarToggleBtn.setAttribute(
        'aria-label',
        summary.active
          ? '検索・絞り込みエリアを開く（現在絞り込み中）'
          : '検索・絞り込みエリアを開く'
      );
    } else {
      controlBarToggleBtn.classList.remove('has-active-filters');
      if (controlBarToggleTextEl) {
        controlBarToggleTextEl.textContent = '検索タブを閉じる';
      }
      if (controlBarToggleHintEl) {
        controlBarToggleHintEl.textContent = '';
        controlBarToggleHintEl.hidden = true;
      }
      controlBarToggleBtn.setAttribute('aria-label', '検索・絞り込みエリアを閉じる');
    }
  }

  function closeSubpanelsForControlBarCollapse() {
    if (state.drawerOpen) {
      setDrawerOpen(false);
    }

    // 統合「音の設定」パネルが開いていれば同時に閉じる
    if (window.MURAKAMI_AMBIENT && typeof window.MURAKAMI_AMBIENT.closePanel === 'function') {
      window.MURAKAMI_AMBIENT.closePanel();
    } else {
      const ambientPanel = document.getElementById('ambient-panel');
      const ambientCloseBtn = document.getElementById('ambient-panel-close');
      if (ambientPanel && !ambientPanel.hidden && ambientCloseBtn) {
        ambientCloseBtn.click();
      }
    }

    // 見やすさ設定（Aa）パネルが開いていれば同時に閉じる
    if (window.MurakamiA11y && typeof window.MurakamiA11y.closePanel === 'function') {
      window.MurakamiA11y.closePanel(false);
    }

    // 検索欄等にフォーカスがあれば外し、スマホのソフトキーボードを自然に閉じる
    if (
      document.activeElement &&
      controlBarCollapsibleEl &&
      controlBarCollapsibleEl.contains(document.activeElement) &&
      typeof document.activeElement.blur === 'function'
    ) {
      document.activeElement.blur();
    } else if (searchInputEl && document.activeElement === searchInputEl && typeof searchInputEl.blur === 'function') {
      searchInputEl.blur();
    }
  }

  function setSearchCollapsed(collapsed, persist) {
    const next = Boolean(collapsed);
    state.searchCollapsed = next;
    if (next) {
      closeSubpanelsForControlBarCollapse();
    }
    syncSearchCollapseUI();
    if (persist !== false) {
      saveSearchCollapsedPreference(next);
    }
  }

  function setFabMenuOpen(open) {
    state.fabMenuOpen = Boolean(open);
    if (fabEraMenuEl) {
      fabEraMenuEl.hidden = !state.fabMenuOpen;
    }
    if (fabEraBtn) {
      fabEraBtn.setAttribute('aria-expanded', String(state.fabMenuOpen));
    }
  }

  function updateMobileFabVisibility() {
    if (!mobileFabWrapEl) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const backupClosed = !backupModalEl || backupModalEl.hidden;
    const shouldShow = isMobileViewport() && scrollY > 260 && modalEl.hidden && backupClosed;
    mobileFabWrapEl.classList.toggle('is-visible', shouldShow);
    mobileFabWrapEl.setAttribute('aria-hidden', String(!shouldShow));
    if (!shouldShow && state.fabMenuOpen) {
      setFabMenuOpen(false);
    }
  }

  /**
   * 意図しないスムーズスクロールを絶対に発生させず、指定位置へ瞬間復元する
   */
  function restoreScrollInstant(targetY) {
    const safeY = Math.max(0, Number(targetY) || 0);
    const currentY = window.scrollY || window.pageYOffset || 0;
    if (Math.abs(currentY - safeY) <= 1) return;

    const rootStyle = document.documentElement.style;
    const prevBehavior = rootStyle.scrollBehavior;
    rootStyle.scrollBehavior = 'auto';

    if (typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: safeY, left: 0, behavior: 'instant' });
      } catch (_err) {
        window.scrollTo(0, safeY);
      }
    }

    window.requestAnimationFrame(function () {
      rootStyle.scrollBehavior = prevBehavior || '';
    });
  }

  function lockBodyScroll() {
    state.lockedScrollY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
  }

  function unlockBodyScroll() {
    const savedY = state.lockedScrollY;
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    restoreScrollInstant(savedY);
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

  function getA11yBookScale() {
    if (window.MurakamiA11y && typeof window.MurakamiA11y.getBookScale === 'function') {
      return window.MurakamiA11y.getBookScale();
    }
    const attr = document.documentElement.getAttribute('data-font-scale');
    if (attr === 'xlarge') return 1.4;
    if (attr === 'large') return 1.2;
    return 1;
  }

  function resolveBookVisuals(book, mobileMode, options) {
    const isMobile = typeof mobileMode === 'boolean' ? mobileMode : isMobileViewport();
    const bookScale = getA11yBookScale();
    const isFaceOut = Boolean(options && options.isFaceOut);
    const maxShelfInnerWidth = options && Number(options.maxShelfInnerWidth) > 0 ? Number(options.maxShelfInnerWidth) : 0;
    const color = /^#[0-9a-fA-F]{6}$/.test(book.color || '') ? book.color : '#3b4d61';
    const lum = getHexLuminance(color);
    const isLight = lum > 0.36;
    const isRed = isReddishColor(color);
    const inkColor = isLight ? '#231811' : '#f5efe2';
    const accentColor = isLight ? '#7d5628' : '#d7b678';

    const rawH = clamp(book.height, 175, 250, 210);
    const rawW = clamp(book.width, 26, 62, 40);

    // スマホ幅ではタップしやすい幅（36〜50px）と程よい高さ（155〜195px）に最適化
    const baseHeight = isMobile
      ? clamp(Math.round(158 + ((rawH - 180) / 55) * 36), 155, 195, 176)
      : rawH;
    const baseWidth = isMobile
      ? clamp(Math.round(36 + ((rawW - 26) / 32) * 14), 36, 50, 41)
      : rawW;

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
      book.category === '全作品' || rawW >= 50 ? 'framed' : bands[hash % bands.length];

    const title = String(book.title || '');
    const isSlim = !isFaceOut && baseWidth <= (isMobile ? 37 : 33);
    const isLatinShort = /^[A-Za-z0-9\s\-]+$/.test(title) && title.length <= 10;
    const safeAvailH = isMobile ? Math.max(82, baseHeight - 42) : Math.max(96, baseHeight * 0.92 - 48);
    const availW = Math.max(20, baseWidth - (isSlim ? 4 : 8));
    const units = estimateVerticalUnits(title, isLatinShort);

    let fontSize = isMobile ? 11.5 : 12.5;
    let letterSpacing = isMobile ? '0.03em' : '0.05em';
    let useWrap = false;
    let displayTitle = title;
    let isTruncated = false;

    if (isLatinShort) {
      fontSize = isMobile ? 11.5 : isSlim ? 11.5 : 14;
      letterSpacing = '0.1em';
    } else if (units <= safeAvailH / ((isMobile ? 11.5 : 12.5) * 1.07)) {
      fontSize = isMobile ? 11.5 : isSlim ? 11.5 : 13;
      letterSpacing = isMobile ? '0.04em' : '0.06em';
    } else if (units <= safeAvailH / (10.2 * 1.05)) {
      const fitted = Math.floor((safeAvailH / Math.max(units, 1) / 1.06) * 2) / 2;
      fontSize = clamp(fitted, 10, isMobile ? 11.5 : isSlim ? 11.5 : 12.5, 10.5);
      letterSpacing = '0.02em';
    } else {
      const multiFont = isMobile ? 9.8 : baseWidth >= 46 ? 10.5 : 10;
      const colPitch = multiFont * 1.22;
      const maxCols = isSlim ? 1 : Math.min(isMobile ? 2 : 3, Math.max(1, Math.floor(availW / colPitch)));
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

    // アクセシビリティ表示サイズ倍率（標準 1.0 では既存と1pxも変わらず維持）
    const height = bookScale === 1 ? baseHeight : Math.round(baseHeight * bookScale);
    let width;
    if (isFaceOut) {
      // 面出し（表紙向き）：書籍らしい約 1:1.45〜1.6 比率で算出（PC 118〜136px / スマホ 96〜112px）
      const baseFaceW = isMobile
        ? clamp(Math.round(baseHeight * 0.6), 96, 112, 104)
        : clamp(Math.round(baseHeight * 0.63), 118, 136, 128);
      const scaledFaceW = bookScale === 1 ? baseFaceW : Math.round(baseFaceW * bookScale);
      width =
        maxShelfInnerWidth > 0
          ? Math.min(scaledFaceW, Math.max(88, Math.floor(maxShelfInnerWidth - 12)))
          : scaledFaceW;
    } else {
      width = bookScale === 1 ? baseWidth : Math.round(baseWidth * bookScale);
    }
    const scaledFontSize = bookScale === 1 ? fontSize : Math.round(fontSize * bookScale * 2) / 2;

    return {
      color: color,
      isLight: isLight,
      isRed: isRed,
      isFaceOut: isFaceOut,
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
      fontSize: scaledFontSize,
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
    if (!tooltipEl || !tooltipEl.classList.contains('is-visible')) return;
    tooltipEl.classList.remove('is-visible');
    tooltipEl.setAttribute('aria-hidden', 'true');
  }

  // ==================== 統計カウント・UI同期 ====================
  function hasNote(bookId) {
    if (!bookId) return false;
    const val = state.notes[bookId];
    return typeof val === 'string' && val.trim() !== '';
  }

  function getNoteCount() {
    let count = 0;
    allBooks.forEach(function (b) {
      if (hasNote(b.id)) count += 1;
    });
    return count;
  }

  function getReadingCounts() {
    let readCount = 0;
    let wantCount = 0;
    allBooks.forEach(function (b) {
      const st = state.readingStatus[b.id];
      if (st === 'read') readCount += 1;
      else if (st === 'want') wantCount += 1;
    });
    return { readCount: readCount, wantCount: wantCount, noteCount: getNoteCount() };
  }

  function syncReadingCountsAndButtons() {
    const counts = getReadingCounts();

    // 統計バッジの表示とアクティブ状態を更新（PC＆スマホ両方）
    [statReadBtn, mobileStatReadBtn].forEach(function (btn) {
      if (!btn) return;
      btn.textContent = '読了：' + counts.readCount + '冊';
      btn.classList.toggle('is-active', state.status === 'read');
      btn.setAttribute('aria-pressed', String(state.status === 'read'));
    });

    [statWantBtn, mobileStatWantBtn].forEach(function (btn) {
      if (!btn) return;
      btn.textContent = '読みたい：' + counts.wantCount + '冊';
      btn.classList.toggle('is-active', state.status === 'want');
      btn.setAttribute('aria-pressed', String(state.status === 'want'));
    });

    // スマホの「絞り込み」ボタンは数字を出さず、適用中のみ枠線・背景を控えめにハイライト
    if (mobileDrawerToggleBtn) {
      const hasActiveDrawerFilter = state.status !== 'all' || state.subGenre !== 'all';
      mobileDrawerToggleBtn.classList.toggle('has-active-filters', hasActiveDrawerFilter);
    }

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

    syncSearchCollapseUI();

    return counts;
  }

  function syncSoundToggleUI() {
    if (soundToggleBtn) {
      soundToggleBtn.classList.toggle('is-sound-on', state.soundEnabled);
      soundToggleBtn.classList.toggle('is-on', state.soundEnabled);
      soundToggleBtn.setAttribute('aria-pressed', String(state.soundEnabled));
    }
    if (soundToggleLabelEl) {
      soundToggleLabelEl.textContent = state.soundEnabled ? 'ON' : 'OFF';
    }
    window.dispatchEvent(
      new CustomEvent('bookshelf:soundChanged', {
        detail: { enabled: state.soundEnabled },
      })
    );
  }

  function applyTheme(theme) {
    const isNight = theme === 'night';
    state.theme = isNight ? 'night' : 'day';

    if (isNight) {
      document.documentElement.setAttribute('data-theme', 'night');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }

    const themeColorMeta = document.getElementById('theme-color-meta');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', isNight ? '#14100d' : '#efe7d8');
    }

    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-pressed', String(isNight));
      themeToggleBtn.title = isNight
        ? 'クリックして昼の書斎へ戻す'
        : 'クリックして夜の書斎（ランプ照明）へ切り替え';
    }
    if (themeToggleIconEl) {
      themeToggleIconEl.textContent = isNight ? '🕯' : '☀';
    }
    if (themeToggleLabelEl) {
      themeToggleLabelEl.textContent = isNight ? '夜の書斎' : '昼の書斎';
    }
    if (mobileThemeBtn) {
      mobileThemeBtn.setAttribute('aria-pressed', String(isNight));
    }
    if (mobileThemeIconEl) {
      mobileThemeIconEl.textContent = isNight ? '🕯' : '☀';
    }

    window.dispatchEvent(
      new CustomEvent('bookshelf:themeChanged', { detail: { theme: state.theme } })
    );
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
        [
          book.title,
          book.credit,
          book.publisher,
          book.subGenre,
          book.category,
          book.year,
          book.desc,
          state.notes[book.id] || '',
        ].join(' ')
      );
      return haystack.indexOf(normalizedQuery) !== -1;
    });
  }

  // ==================== 書架の動的段分割計算 ====================
  function getShelfMetrics() {
    const isMobile = isMobileViewport();
    const bookScale = getA11yBookScale();
    const gap = isMobile ? (bookScale > 1.25 ? 4 : 3) : bookScale > 1.25 ? 6 : 5;
    const horizontalChrome = isMobile ? 8 * 2 + 6 * 2 + 4 : 16 * 2 + 14 * 2 + 6;
    const containerWidth =
      bookshelfEl.clientWidth ||
      timelineListEl.clientWidth ||
      Math.min(window.innerWidth - (isMobile ? 21 : 44), 1155);
    const innerWidth = Math.max(180, containerWidth - horizontalChrome);
    return { innerWidth: innerWidth, gap: gap, isMobile: isMobile };
  }

  function packShelfEntriesIntoRows(entries, innerWidth, gap) {
    const rows = [];
    let currentRow = [];
    let usedWidth = 0;

    entries.forEach(function (entry) {
      const entryWidth = entry.width;
      const nextWidth = currentRow.length === 0 ? entryWidth : usedWidth + gap + entryWidth;

      if (currentRow.length > 0 && nextWidth > innerWidth) {
        rows.push({
          items: currentRow,
          usedWidth: usedWidth,
          remainingWidth: Math.max(0, innerWidth - usedWidth),
        });
        currentRow = [entry];
        usedWidth = entryWidth;
      } else {
        currentRow.push(entry);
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

  function getCompactCategoryLabel(category) {
    if (category === 'エッセイ・ノンフィクション') return 'エッセイ';
    return category || '';
  }

  // ==================== 本棚ビュー描画 ====================
  function createBookSpineElement(book, visuals, indexInFiltered) {
    const btn = document.createElement('button');
    const st = state.readingStatus[book.id] || '';
    const isRead = st === 'read';
    const isWant = st === 'want';
    const isNoted = hasNote(book.id);
    const isFaceOut = Boolean(visuals.isFaceOut);
    const isPulled = state.pulledBookId === book.id;
    const isDecorEdit = Boolean(window.MURAKAMI_DECOR && window.MURAKAMI_DECOR.isEditMode());

    btn.type = 'button';
    btn.className =
      'book-spine texture-' +
      visuals.texture +
      ' band-' +
      visuals.bandStyle +
      (visuals.isLight ? ' is-light-cover' : '') +
      (visuals.isRed ? ' is-red-cover' : '') +
      (visuals.isSlim ? ' is-slim' : '') +
      (isFaceOut ? ' is-face-out' : '') +
      (isRead ? ' is-read' : '') +
      (isWant ? ' is-want' : '') +
      (isNoted ? ' is-noted' : '') +
      (isPulled ? ' is-pulled' : '');
    btn.dataset.bookId = book.id;
    btn.setAttribute(
      'aria-label',
      book.title +
        '（' +
        book.year +
        '年 / ' +
        book.category +
        (isFaceOut ? ' / 表紙を向けて飾っています' : '') +
        (isRead ? ' / 読了' : isWant ? ' / 読みたい' : '') +
        (isNoted ? ' / メモあり' : '') +
        '）' +
        (isDecorEdit
          ? isFaceOut
            ? 'をタップして背表紙に戻す'
            : 'をタップして表紙を向けて飾る'
          : 'の本を棚から引き抜いて開く')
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

    const noteMark = document.createElement('span');
    noteMark.className = 'spine-note-mark';
    noteMark.setAttribute('aria-hidden', 'true');

    btn.appendChild(ribbon);
    btn.appendChild(wantTab);

    if (isFaceOut) {
      // 表紙を向けて飾る（面陳）専用ハードカバー装丁レイアウト
      const spineEdge = document.createElement('span');
      spineEdge.className = 'faceout-spine-edge';
      spineEdge.setAttribute('aria-hidden', 'true');

      const frame = document.createElement('span');
      frame.className = 'faceout-frame';

      const header = document.createElement('span');
      header.className = 'faceout-header';

      const yearSpan = document.createElement('span');
      yearSpan.className = 'faceout-year';
      yearSpan.textContent = String(book.year);

      const catSpan = document.createElement('span');
      catSpan.className = 'faceout-cat';
      catSpan.textContent = getCompactCategoryLabel(book.category);

      header.appendChild(yearSpan);
      header.appendChild(catSpan);

      const titleArea = document.createElement('span');
      titleArea.className = 'faceout-title-wrap';

      const topRule = document.createElement('span');
      topRule.className = 'faceout-rule';
      topRule.setAttribute('aria-hidden', 'true');

      const coverTitle = document.createElement('span');
      const titleLen = String(book.title || '').length;
      coverTitle.className =
        'faceout-title' +
        (titleLen >= 20 ? ' is-long-title' : titleLen >= 13 ? ' is-medium-title' : '');
      coverTitle.textContent = book.title;

      const bottomRule = document.createElement('span');
      bottomRule.className = 'faceout-rule';
      bottomRule.setAttribute('aria-hidden', 'true');

      titleArea.appendChild(topRule);
      titleArea.appendChild(coverTitle);
      titleArea.appendChild(bottomRule);

      const footer = document.createElement('span');
      footer.className = 'faceout-footer';
      const pubText = book.publisher ? String(book.publisher).trim() : '';
      const subText = book.credit ? String(book.credit).trim() : book.subGenre || '';
      footer.textContent = pubText || subText || 'MURAKAMI';

      frame.appendChild(header);
      frame.appendChild(titleArea);
      frame.appendChild(footer);

      btn.appendChild(spineEdge);
      btn.appendChild(frame);
      btn.appendChild(noteMark);
    } else {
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

      btn.appendChild(topBand);
      btn.appendChild(titleWrap);
      btn.appendChild(noteMark);
      btn.appendChild(yearEl);
    }

    // ホバー演出・吹き出しは精密ポインタ端末（マウス）のみに限定しスマホの1タップ開閉を保証
    btn.addEventListener('mouseenter', function () {
      if (!supportsFineHover()) return;
      showTooltipForBook(btn, book);
      SoundFX.playHover();
    });
    btn.addEventListener('mouseleave', hideTooltip);
    btn.addEventListener('focus', function () {
      if (!supportsFineHover()) return;
      showTooltipForBook(btn, book);
    });
    btn.addEventListener('blur', hideTooltip);

    btn.addEventListener('click', function () {
      handleBookSelect(btn, indexInFiltered);
    });

    return btn;
  }

  function buildBookcaseElement(config, books, indexMap, metrics) {
    const bookEntries = books.map(function (book) {
      const visuals = resolveBookVisuals(book, metrics.isMobile, {
        isFaceOut: state.faceOutIds.has(book.id),
        maxShelfInnerWidth: metrics.innerWidth,
      });
      return {
        type: 'book',
        book: book,
        visuals: visuals,
        width: visuals.width,
      };
    });

    const shelfEntries =
      window.MURAKAMI_DECOR && config.eraId
        ? window.MURAKAMI_DECOR.buildShelfEntriesForEra(config.eraId, bookEntries, metrics.isMobile)
        : bookEntries;

    const rows = packShelfEntriesIntoRows(shelfEntries, metrics.innerWidth, metrics.gap);

    const bookcase = document.createElement('section');
    bookcase.className = 'bookcase' + (config.extraClass ? ' ' + config.extraClass : '');
    if (config.id) bookcase.id = config.id;
    if (config.eraId) bookcase.dataset.era = config.eraId;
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
      shelfRow.dataset.rowIndex = String(rowIndex);
      shelfRow.dataset.totalRows = String(rows.length);

      const booksRow = document.createElement('div');
      booksRow.className = 'shelf-books';

      row.items.forEach(function (item) {
        if (item.type === 'decor' && window.MURAKAMI_DECOR) {
          booksRow.appendChild(window.MURAKAMI_DECOR.createDecorElement(item));
        } else if (item.book) {
          booksRow.appendChild(
            createBookSpineElement(item.book, item.visuals, indexMap.get(item.book.id))
          );
        }
      });

      const isLastRow = rowIndex === rows.length - 1;
      const lastItem = row.items[row.items.length - 1];
      const bookendMinSpace = metrics.isMobile ? 48 : 42;
      const rowBooks = row.items.filter(function (entry) {
        return entry.type === 'book' && entry.book;
      });

      if (
        isLastRow &&
        lastItem &&
        lastItem.type === 'book' &&
        row.remainingWidth >= bookendMinSpace
      ) {
        const bookend = document.createElement('span');
        bookend.className = 'shelf-bookend';
        bookend.setAttribute('aria-hidden', 'true');
        booksRow.appendChild(bookend);
      }

      const plank = document.createElement('div');
      plank.className = 'shelf-plank';

      const yearPlate = document.createElement('span');
      yearPlate.className = 'shelf-year-plate';
      if (rowBooks.length > 0) {
        const firstYear = rowBooks[0].book.year;
        const lastYear = rowBooks[rowBooks.length - 1].book.year;
        yearPlate.textContent =
          firstYear === lastYear ? String(firstYear) : firstYear + ' — ' + lastYear;
      } else {
        yearPlate.textContent = config.codeLabel || 'STUDY';
      }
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

      const notePill = document.createElement('span');
      notePill.className = 'timeline-note-pill';
      notePill.textContent = 'メモあり';
      notePill.hidden = !hasNote(book.id);
      statusSlot.appendChild(notePill);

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

  // ==================== 年代ジャンプナビ＆モバイルFABミニメニュー ====================
  function scrollToEra(eraId) {
    const prefix = state.viewMode === 'list' ? 'timeline-' : 'bookcase-';
    const target = document.getElementById(prefix + eraId);
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function renderEraJumpNav(eraCounts, hideNav) {
    eraJumpNavEl.innerHTML = '';
    eraJumpNavEl.hidden = hideNav;

    if (fabEraMenuEl) {
      fabEraMenuEl.innerHTML = '';
    }
    if (fabEraBtn) {
      fabEraBtn.hidden = hideNav;
    }
    if (hideNav) {
      setFabMenuOpen(false);
      return;
    }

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
        if (isMobileViewport()) setDrawerOpen(false);
        scrollToEra(era.id);
      });

      eraJumpNavEl.appendChild(btn);

      // スマホ用フローティングミニメニューにも同項目を追加
      if (fabEraMenuEl) {
        const fabItem = document.createElement('button');
        fabItem.type = 'button';
        fabItem.className = 'fab-era-item';
        fabItem.setAttribute('role', 'menuitem');
        fabItem.disabled = count === 0;

        const nameSpan = document.createElement('span');
        nameSpan.textContent = era.label;
        const cntSpan = document.createElement('span');
        cntSpan.className = 'era-jump-count';
        cntSpan.textContent = count + '冊';

        fabItem.appendChild(nameSpan);
        fabItem.appendChild(cntSpan);
        fabItem.addEventListener('click', function () {
          setFabMenuOpen(false);
          scrollToEra(era.id);
        });
        fabEraMenuEl.appendChild(fabItem);
      }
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
    // レイアウトスラッシング防止：DOM書き換え前に書架幅を一度だけ先読みする
    const preMeasuredMetrics = state.viewMode === 'shelf' ? getShelfMetrics() : null;
    hideTooltip();
    const counts = syncReadingCountsAndButtons();
    syncViewModeUI();

    state.filteredBooks = getFilteredBooks();
    const totalCount = allBooks.length;
    const shownCount = state.filteredBooks.length;
    const countLabel = '表示中：' + shownCount + '冊 / 全' + totalCount + '冊';
    resultCountEl.textContent = countLabel;
    if (mobileResultCountEl) mobileResultCountEl.textContent = countLabel;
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
      window.dispatchEvent(
        new CustomEvent('bookshelf:rendered', {
          detail: { viewMode: state.viewMode, count: 0 },
        })
      );
      return;
    }

    emptyStateEl.hidden = true;

    if (state.viewMode === 'shelf') {
      bookshelfEl.hidden = false;
      timelineListEl.hidden = true;

      const metrics = preMeasuredMetrics || getShelfMetrics();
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
                eraId: era.id,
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

    window.dispatchEvent(
      new CustomEvent('bookshelf:rendered', {
        detail: { viewMode: state.viewMode, count: shownCount },
      })
    );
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

    // 模様替えモード中は本をタップしても詳細モーダルを開かず、その場で「背表紙 ⇔ 表紙（面出し）」を切り替え
    if (window.MURAKAMI_DECOR && window.MURAKAMI_DECOR.isEditMode()) {
      hideTooltip();
      if (
        typeof window.MURAKAMI_DECOR.isDragging === 'function' &&
        window.MURAKAMI_DECOR.isDragging()
      ) {
        return;
      }
      toggleBookFaceOut(book.id, { fromDecorMode: true });
      return;
    }

    state.isBusy = true;
    state.lastTriggerEl = bookBtn;
    hideTooltip();

    window.dispatchEvent(
      new CustomEvent('bookshelf:bookOpened', {
        detail: { book: book, element: bookBtn, fromShelf: true },
      })
    );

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

  function ensureFaceOutModalButton() {
    if (faceOutToggleBtn) return faceOutToggleBtn;
    const panel = stampHintEl ? stampHintEl.parentNode : null;
    if (!panel) return null;

    const row = document.createElement('div');
    row.className = 'faceout-toggle-row';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'faceout-toggle-btn';
    btn.className = 'faceout-toggle-btn';
    btn.setAttribute('aria-pressed', 'false');

    const icon = document.createElement('span');
    icon.className = 'faceout-btn-icon';
    icon.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'faceout-btn-label';
    label.textContent = '表紙を向けて飾る';

    btn.appendChild(icon);
    btn.appendChild(label);
    row.appendChild(btn);
    panel.insertBefore(row, stampHintEl);

    btn.addEventListener('click', function () {
      const book = state.modalBooks[state.currentModalIndex];
      if (!book) return;
      toggleBookFaceOut(book.id, { fromModal: true });
    });

    faceOutToggleBtn = btn;
    faceOutToggleLabelEl = label;
    return btn;
  }

  function updateFaceOutButtonUI(book) {
    ensureFaceOutModalButton();
    if (!faceOutToggleBtn || !book) return;
    const isFaceOut = state.faceOutIds.has(book.id);
    faceOutToggleBtn.classList.toggle('is-active', isFaceOut);
    faceOutToggleBtn.setAttribute('aria-pressed', String(isFaceOut));
    if (faceOutToggleLabelEl) {
      faceOutToggleLabelEl.textContent = isFaceOut ? '表紙を向けている' : '表紙を向けて飾る';
    }
  }

  function toggleBookFaceOut(bookId, options) {
    if (!bookId || !validBookIds.has(bookId)) return false;
    const opts = options || {};
    const willBeFaceOut = !state.faceOutIds.has(bookId);

    if (willBeFaceOut) {
      state.faceOutIds.add(bookId);
    } else {
      state.faceOutIds.delete(bookId);
    }
    saveFaceOutIds(state.faceOutIds);
    SoundFX.playSlide(!willBeFaceOut);

    if (opts.fromModal) {
      state.faceOutChangedInModal = true;
    }

    const savedY = opts.fromModal
      ? state.lockedScrollY
      : window.scrollY || window.pageYOffset || 0;

    if (state.viewMode === 'shelf') {
      renderCurrentView();
      if (!opts.fromModal) {
        restoreScrollInstant(savedY);
      }
    }

    const currentModalBook =
      state.currentModalIndex >= 0 ? state.modalBooks[state.currentModalIndex] : null;
    if (currentModalBook && currentModalBook.id === bookId) {
      updateFaceOutButtonUI(currentModalBook);
    }

    if (window.MURAKAMI_DECOR && typeof window.MURAKAMI_DECOR.syncFaceOutUI === 'function') {
      window.MURAKAMI_DECOR.syncFaceOutUI();
    }

    if (opts.fromDecorMode && window.MURAKAMI_DECOR && typeof window.MURAKAMI_DECOR.showToast === 'function') {
      const targetBook = allBooks.find(function (b) {
        return b.id === bookId;
      });
      if (targetBook) {
        const anchor = findSpineByBookId(bookId);
        window.MURAKAMI_DECOR.showToast(
          willBeFaceOut
            ? '『' + targetBook.title + '』を表紙向きにして飾りました'
            : '『' + targetBook.title + '』を背表紙に戻しました',
          anchor
        );
      }
    }

    window.dispatchEvent(
      new CustomEvent('bookshelf:faceOutChanged', {
        detail: { bookId: bookId, isFaceOut: willBeFaceOut, count: state.faceOutIds.size },
      })
    );

    return willBeFaceOut;
  }

  function clearAllFaceOut() {
    if (state.faceOutIds.size === 0) return false;
    state.faceOutIds.clear();
    saveFaceOutIds(state.faceOutIds);
    SoundFX.playSlide(true);

    const savedY = window.scrollY || window.pageYOffset || 0;
    if (state.viewMode === 'shelf') {
      renderCurrentView();
      restoreScrollInstant(savedY);
    }

    const currentModalBook =
      state.currentModalIndex >= 0 ? state.modalBooks[state.currentModalIndex] : null;
    if (currentModalBook) {
      updateFaceOutButtonUI(currentModalBook);
    }

    if (window.MURAKAMI_DECOR && typeof window.MURAKAMI_DECOR.syncFaceOutUI === 'function') {
      window.MURAKAMI_DECOR.syncFaceOutUI();
    }

    window.dispatchEvent(
      new CustomEvent('bookshelf:faceOutChanged', {
        detail: { bookId: null, isFaceOut: false, count: 0 },
      })
    );

    return true;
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
    const liveCountLabel = '表示中：' + liveMatchingCount + '冊 / 全' + allBooks.length + '冊';
    resultCountEl.textContent = liveCountLabel;
    if (mobileResultCountEl) mobileResultCountEl.textContent = liveCountLabel;

    // ステータス絞り込み中であれば、モーダルを閉じたタイミングで棚・段数を再計算
    if (state.status !== 'all') {
      state.needsRerenderOnClose = true;
    }

    updateReadingStampUI(book);
  }

  // ==================== 一言読書メモ（自動保存・即時フラッシュ・UI同期） ====================
  function syncNoteIndicators(bookId) {
    const noted = hasNote(bookId);

    const spineEl = findSpineByBookId(bookId);
    if (spineEl) {
      spineEl.classList.toggle('is-noted', noted);
    }

    const listBtn = findTimelineBtnByBookId(bookId);
    if (listBtn) {
      const notePill = listBtn.querySelector('.timeline-note-pill');
      if (notePill) notePill.hidden = !noted;
    }

    // 検索キーワードが入力されている場合は、メモ更新後の検索結果を閉じる際に反映する
    if (state.query.trim() !== '') {
      state.needsRerenderOnClose = true;
    }
  }

  function saveNoteForBook(bookId, rawValue) {
    if (!bookId) return;
    const text = typeof rawValue === 'string' ? rawValue : '';
    const prev = state.notes[bookId] || '';

    if (text.trim() === '') {
      if (Object.prototype.hasOwnProperty.call(state.notes, bookId)) {
        delete state.notes[bookId];
        saveNotes(state.notes);
      }
    } else if (text !== prev) {
      state.notes[bookId] = text;
      saveNotes(state.notes);
    }

    syncNoteIndicators(bookId);
  }

  function updateNoteEditorUI(book) {
    if (!modalNoteInputEl) return;
    const saved = (book && state.notes[book.id]) || '';
    modalNoteInputEl.value = saved;
    if (noteClearBtn) {
      noteClearBtn.hidden = saved.length === 0;
    }
    if (noteSaveStatusEl) {
      noteSaveStatusEl.textContent = hasNote(book && book.id) ? '保存済み' : '';
    }
  }

  function flushPendingNoteSave() {
    if (state.noteSaveTimer) {
      window.clearTimeout(state.noteSaveTimer);
      state.noteSaveTimer = null;
    }

    const currentBook =
      state.currentModalIndex >= 0 ? state.modalBooks[state.currentModalIndex] : null;
    const targetBookId = state.notePendingBookId || (currentBook ? currentBook.id : null);
    state.notePendingBookId = null;

    if (!targetBookId || !modalNoteInputEl || modalEl.hidden) return;

    saveNoteForBook(targetBookId, modalNoteInputEl.value);
    if (noteSaveStatusEl) {
      noteSaveStatusEl.textContent = hasNote(targetBookId) ? '保存済み' : '';
    }
  }

  // ==================== JSONバックアップ（エクスポート／インポート） ====================
  function updateBackupSummary() {
    if (!backupSummaryEl) return;
    const counts = getReadingCounts();
    const decorCount = window.MURAKAMI_DECOR ? window.MURAKAMI_DECOR.getPlacements().length : 0;
    const nbCount = window.MurakamiNotebook ? window.MurakamiNotebook.getCount() : null;
    const faceOutCount = state.faceOutIds.size;
    backupSummaryEl.textContent =
      '読了：' +
      counts.readCount +
      '冊 ／ 読みたい：' +
      counts.wantCount +
      '冊 ／ メモ：' +
      counts.noteCount +
      '件' +
      (faceOutCount > 0 ? ' ／ 表紙飾り：' + faceOutCount + '冊' : '') +
      (window.MURAKAMI_DECOR ? ' ／ 小物：' + decorCount + '個' : '') +
      (nbCount ? ' ／ 探索ノート：' + nbCount.found + '/' + nbCount.total : '');
  }

  function showBackupFeedback(message, isError) {
    if (!backupFeedbackEl) return;
    backupFeedbackEl.textContent = message;
    backupFeedbackEl.classList.toggle('is-error', Boolean(isError));
    backupFeedbackEl.classList.toggle('is-success', !isError);
    backupFeedbackEl.hidden = false;
  }

  function clearBackupFeedback() {
    if (!backupFeedbackEl) return;
    backupFeedbackEl.textContent = '';
    backupFeedbackEl.classList.remove('is-error', 'is-success');
    backupFeedbackEl.hidden = true;
  }

  function openBackupModal() {
    if (!backupModalEl) return;
    flushPendingNoteSave();
    if (isMobileViewport() && state.drawerOpen) setDrawerOpen(false);
    setFabMenuOpen(false);
    hideTooltip();

    updateBackupSummary();
    clearBackupFeedback();
    lockBodyScroll();

    backupModalEl.hidden = false;
    backupModalEl.setAttribute('aria-hidden', 'false');
    updateMobileFabVisibility();

    window.requestAnimationFrame(function () {
      backupModalEl.classList.add('is-visible');
      if (backupCloseBtn) backupCloseBtn.focus({ preventScroll: true });
    });
  }

  function closeBackupModal() {
    if (!backupModalEl || backupModalEl.hidden) return;
    backupModalEl.classList.remove('is-visible');
    backupModalEl.setAttribute('aria-hidden', 'true');

    const savedY = state.lockedScrollY;
    const delay = prefersReducedMotion() ? 0 : 220;
    unlockBodyScroll();

    window.setTimeout(function () {
      backupModalEl.hidden = true;
      updateMobileFabVisibility();
      if (backupOpenBtn && document.body.contains(backupOpenBtn)) {
        backupOpenBtn.focus({ preventScroll: true });
      }
      restoreScrollInstant(savedY);
    }, delay);
  }

  function formatDateStamp(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function exportBackupJson() {
    flushPendingNoteSave();

    const now = new Date();
    const payload = {
      app: 'murakami-bookshelf',
      version: 1,
      exportedAt: now.toISOString(),
      statuses: Object.assign({}, state.readingStatus),
      notes: Object.assign({}, state.notes),
      faceOut: Array.from(state.faceOutIds),
      decor: window.MURAKAMI_DECOR ? window.MURAKAMI_DECOR.getPlacements() : [],
      lastOpened: window.MURAKAMI_DUST ? window.MURAKAMI_DUST.getLastOpened() : {},
      secrets: window.MurakamiNotebook ? window.MurakamiNotebook.getSecrets() : {},
    };

    try {
      const jsonText = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const filename = 'murakami-bookshelf-backup-' + formatDateStamp(now) + '.json';

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);

      showBackupFeedback('バックアップファイル（' + filename + '）を保存しました。', false);
    } catch (_err) {
      showBackupFeedback('バックアップファイルの作成に失敗しました。', true);
    }
  }

  function isPlainObject(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function parseAndValidateBackup(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (_err) {
      return {
        ok: false,
        error: 'JSONファイルの形式が正しくありません。ファイル内容をご確認ください。',
      };
    }

    if (!isPlainObject(parsed)) {
      return {
        ok: false,
        error: 'バックアップデータの形式が不正です（オブジェクト形式が必要です）。',
      };
    }

    if (parsed.app !== undefined && parsed.app !== 'murakami-bookshelf') {
      return {
        ok: false,
        error: 'このファイルは「村上春樹 全著作年表」のバックアップファイルではありません。',
      };
    }

    const hasStatusesField = Object.prototype.hasOwnProperty.call(parsed, 'statuses');
    const hasNotesField = Object.prototype.hasOwnProperty.call(parsed, 'notes');
    const hasFaceOutField =
      Object.prototype.hasOwnProperty.call(parsed, 'faceOut') ||
      Object.prototype.hasOwnProperty.call(parsed, 'faceout');
    const rawFaceOut = Object.prototype.hasOwnProperty.call(parsed, 'faceOut')
      ? parsed.faceOut
      : parsed.faceout;
    const hasDecorField = Object.prototype.hasOwnProperty.call(parsed, 'decor');
    const hasLastOpenedField = Object.prototype.hasOwnProperty.call(parsed, 'lastOpened');
    const hasSecretsField = Object.prototype.hasOwnProperty.call(parsed, 'secrets');
    if (
      !hasStatusesField &&
      !hasNotesField &&
      !hasFaceOutField &&
      !hasDecorField &&
      !hasLastOpenedField &&
      !hasSecretsField
    ) {
      return {
        ok: false,
        error: '読書ステータス・メモ・表紙飾り・小物・探索ノートのデータが見つかりませんでした。',
      };
    }

    if (hasStatusesField && !isPlainObject(parsed.statuses)) {
      return { ok: false, error: 'ステータスデータ（statuses）の形式が不正です。' };
    }
    if (hasNotesField && !isPlainObject(parsed.notes)) {
      return { ok: false, error: 'メモデータ（notes）の形式が不正です。' };
    }
    if (hasFaceOutField && !Array.isArray(rawFaceOut)) {
      return { ok: false, error: '表紙飾りデータ（faceOut）の形式が不正です。' };
    }
    if (hasDecorField && !Array.isArray(parsed.decor)) {
      return { ok: false, error: '小物データ（decor）の形式が不正です。' };
    }
    if (hasLastOpenedField && !isPlainObject(parsed.lastOpened)) {
      return { ok: false, error: '閲覧履歴データ（lastOpened）の形式が不正です。' };
    }
    if (hasSecretsField && !isPlainObject(parsed.secrets)) {
      return { ok: false, error: '探索ノートデータ（secrets）の形式が不正です。' };
    }

    const cleanStatuses = {};
    if (hasStatusesField) {
      Object.keys(parsed.statuses).forEach(function (id) {
        const st = parsed.statuses[id];
        if (validBookIds.has(id) && (st === 'read' || st === 'want')) {
          cleanStatuses[id] = st;
        }
      });
    }

    const cleanNotes = {};
    if (hasNotesField) {
      Object.keys(parsed.notes).forEach(function (id) {
        const noteVal = parsed.notes[id];
        if (validBookIds.has(id) && typeof noteVal === 'string' && noteVal.trim() !== '') {
          cleanNotes[id] = noteVal;
        }
      });
    }

    const cleanFaceOut = hasFaceOutField ? sanitizeFaceOutIds(rawFaceOut) : null;

    const cleanDecor =
      hasDecorField && window.MURAKAMI_DECOR
        ? window.MURAKAMI_DECOR.sanitizePlacements(parsed.decor)
        : null;

    const cleanLastOpened =
      hasLastOpenedField && window.MURAKAMI_DUST
        ? window.MURAKAMI_DUST.sanitizeLastOpened(parsed.lastOpened)
        : null;

    const cleanSecrets =
      hasSecretsField && window.MurakamiNotebook
        ? window.MurakamiNotebook.sanitizeSecrets(parsed.secrets)
        : null;

    return {
      ok: true,
      statuses: cleanStatuses,
      notes: cleanNotes,
      faceOut: cleanFaceOut,
      decor: cleanDecor,
      lastOpened: cleanLastOpened,
      secrets: cleanSecrets,
      hasFaceOut: hasFaceOutField,
      hasDecor: hasDecorField,
      hasLastOpened: hasLastOpenedField,
      hasSecrets: hasSecretsField,
      statusCount: Object.keys(cleanStatuses).length,
      noteCount: Object.keys(cleanNotes).length,
      faceOutCount: cleanFaceOut ? cleanFaceOut.length : 0,
      decorCount: cleanDecor ? cleanDecor.length : 0,
      secretCount: cleanSecrets ? Object.keys(cleanSecrets).length : 0,
    };
  }

  function getSelectedImportMode() {
    const checked = document.querySelector('input[name="backup-import-mode"]:checked');
    return checked && checked.value === 'overwrite' ? 'overwrite' : 'merge';
  }

  function applyImportedBackup(validated, mode) {
    if (mode === 'overwrite') {
      state.readingStatus = Object.assign({}, validated.statuses);
      state.notes = Object.assign({}, validated.notes);
      if (validated.hasFaceOut) {
        state.faceOutIds = new Set(validated.faceOut);
      }
      if (validated.hasDecor && window.MURAKAMI_DECOR) {
        window.MURAKAMI_DECOR.replacePlacements(validated.decor);
      }
      if (validated.hasLastOpened && window.MURAKAMI_DUST) {
        window.MURAKAMI_DUST.replaceLastOpened(validated.lastOpened);
      }
      if (validated.hasSecrets && window.MurakamiNotebook) {
        window.MurakamiNotebook.replaceSecrets(validated.secrets);
      }
    } else {
      state.readingStatus = Object.assign({}, state.readingStatus, validated.statuses);
      state.notes = Object.assign({}, state.notes, validated.notes);
      if (validated.hasFaceOut && Array.isArray(validated.faceOut)) {
        validated.faceOut.forEach(function (id) {
          state.faceOutIds.add(id);
        });
      }
      if (validated.hasDecor && window.MURAKAMI_DECOR) {
        window.MURAKAMI_DECOR.mergePlacements(validated.decor);
      }
      if (validated.hasLastOpened && window.MURAKAMI_DUST) {
        window.MURAKAMI_DUST.mergeLastOpened(validated.lastOpened);
      }
      if (validated.hasSecrets && window.MurakamiNotebook) {
        window.MurakamiNotebook.mergeSecrets(validated.secrets);
      }
    }

    saveReadingStatus(state.readingStatus);
    saveNotes(state.notes);
    saveFaceOutIds(state.faceOutIds);
    renderCurrentView();
    if (window.MURAKAMI_DECOR && typeof window.MURAKAMI_DECOR.syncFaceOutUI === 'function') {
      window.MURAKAMI_DECOR.syncFaceOutUI();
    }
    updateBackupSummary();

    const modeLabel = mode === 'overwrite' ? 'すべて上書き' : '統合（マージ）';
    const faceOutSummary = validated.hasFaceOut ? '・表紙飾り ' + validated.faceOutCount + '冊' : '';
    const decorSummary = validated.hasDecor ? '・小物 ' + validated.decorCount + '個' : '';
    const secretSummary = validated.hasSecrets ? '・探索ノート ' + validated.secretCount + '件' : '';
    showBackupFeedback(
      '「' +
        modeLabel +
        '」で復元しました（読み込み：ステータス ' +
        validated.statusCount +
        '件・メモ ' +
        validated.noteCount +
        '件' +
        faceOutSummary +
        decorSummary +
        secretSummary +
        '）。',
      false
    );
  }

  function handleBackupFileSelect(event) {
    const input = event.target;
    const file = input && input.files && input.files[0];
    if (!file) return;

    const mode = getSelectedImportMode();
    const reader = new FileReader();
    reader.onload = function () {
      const result = parseAndValidateBackup(String(reader.result || ''));
      if (!result.ok) {
        showBackupFeedback(result.error, true);
        return;
      }
      applyImportedBackup(result, mode);
    };
    reader.onerror = function () {
      showBackupFeedback('ファイルの読み込みに失敗しました。', true);
    };
    reader.readAsText(file, 'utf-8');

    // 同じファイルを連続選択しても change イベントが発火するようクリア
    input.value = '';
  }

  /**
   * 外部検索用にタイトルの補助表記を軽く整形
   */
  function cleanTitleForSearch(title) {
    return String(title || '')
      // シリーズ補助表記・上下巻・読み仮名ルビを取り除く
      .replace(/[（(]\s*HARUKI MURAKAMI 9 STORIES\s*[）)]/gi, ' ')
      .replace(/[（(]\s*[上下]\s*[）)]/g, ' ')
      .replace(/[（(][ぁ-んー]+[）)]/g, '')
      // 区切り記号や丸数字をスペースに整える
      .replace(/[―／①②③④⑤⑥⑦⑧]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * 開いている本に合わせて外部購入・出版社公式・図書館検索リンクのURLを更新
   */
  function updateExternalLookupLinks(book) {
    const cleanedTitle = cleanTitleForSearch(book.title);
    const query = encodeURIComponent('村上春樹 ' + cleanedTitle);

    if (lookupAmazonEl) {
      lookupAmazonEl.href = 'https://www.amazon.co.jp/s?k=' + query + '&i=stripbooks';
    }
    if (lookupCalilEl) {
      lookupCalilEl.href = 'https://calil.jp/search?q=' + query;
    }

    // 出版社公式サイト検索リンク（対応ドメインがある場合のみ表示）
    const publisher = book.publisher ? String(book.publisher).trim() : '';
    const officialDomain = publisher ? PUBLISHER_DOMAINS[publisher] : '';
    if (lookupPublisherItemEl && lookupPublisherEl && lookupPublisherTextEl) {
      if (officialDomain) {
        const siteQuery = encodeURIComponent('site:' + officialDomain + ' 村上春樹 ' + cleanedTitle);
        lookupPublisherEl.href = 'https://www.google.com/search?q=' + siteQuery;
        lookupPublisherTextEl.textContent = publisher + '公式で探す';
        lookupPublisherItemEl.hidden = false;
      } else {
        lookupPublisherEl.href = '#';
        lookupPublisherItemEl.hidden = true;
      }
    }

    if (lookupNdlEl) {
      lookupNdlEl.href = 'https://ndlsearch.ndl.go.jp/search?keyword=' + query;
    }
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

    const publisherText = book.publisher ? String(book.publisher).trim() : '';
    if (modalPublisherRowEl && modalPublisherEl) {
      modalPublisherEl.textContent = publisherText;
      modalPublisherRowEl.hidden = !publisherText;
    }
    if (modalPublisherMetaEl) {
      modalPublisherMetaEl.textContent = publisherText;
      modalPublisherMetaEl.hidden = !publisherText;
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
    updateFaceOutButtonUI(book);
    updateNoteEditorUI(book);
    updateExternalLookupLinks(book);
    window.dispatchEvent(
      new CustomEvent('bookshelf:bookOpened', {
        detail: { book: book, element: findSpineByBookId(book.id), fromShelf: false },
      })
    );

    const prevBook = index > 0 ? state.modalBooks[index - 1] : null;
    const nextBook = index < total - 1 ? state.modalBooks[index + 1] : null;

    modalPrevBtn.disabled = !prevBook;
    if (mobileModalPrevBtn) mobileModalPrevBtn.disabled = !prevBook;
    modalPrevTitleEl.textContent = prevBook ? prevBook.title : '最初の本です';
    modalPrevBtn.setAttribute(
      'aria-label',
      prevBook ? '前の本へ：' + prevBook.title : '前の本はありません'
    );

    modalNextBtn.disabled = !nextBook;
    if (mobileModalNextBtn) mobileModalNextBtn.disabled = !nextBook;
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
    state.faceOutChangedInModal = false;
    setFabMenuOpen(false);
    populateModal(index);
    lockBodyScroll();
    modalEl.hidden = false;
    modalEl.setAttribute('aria-hidden', 'false');
    updateMobileFabVisibility();

    window.requestAnimationFrame(function () {
      modalEl.classList.add('is-visible');
      modalCloseBtn.focus({ preventScroll: true });
    });
  }

  function closeModal() {
    if (modalEl.hidden) return;
    const closedBook =
      state.currentModalIndex >= 0 ? state.modalBooks[state.currentModalIndex] : null;
    flushPendingNoteSave();
    modalEl.classList.remove('is-visible');
    modalEl.setAttribute('aria-hidden', 'true');

    const savedY = state.lockedScrollY;
    const returningBookId = state.pulledBookId;
    const shouldRerender = state.needsRerenderOnClose;
    const faceOutChanged = state.faceOutChangedInModal;
    const delay = prefersReducedMotion() ? 0 : 220;

    unlockBodyScroll();

    window.setTimeout(function () {
      modalEl.hidden = true;
      state.currentModalIndex = -1;
      state.modalBooks = [];
      state.pulledBookId = null;
      state.needsRerenderOnClose = false;
      state.faceOutChangedInModal = false;
      updateMobileFabVisibility();
      window.dispatchEvent(
        new CustomEvent('bookshelf:modalClosed', { detail: { book: closedBook } })
      );

      if (shouldRerender) {
        // ステータス絞り込み中のステータス変更時のみ棚・段数・リストを再計算し、位置を瞬間復元
        renderCurrentView();
        restoreScrollInstant(savedY);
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
          if (faceOutChanged && typeof spineEl.getBoundingClientRect === 'function') {
            const rect = spineEl.getBoundingClientRect();
            const vh = window.innerHeight || 800;
            if (rect && (rect.bottom < 40 || rect.top > vh - 40)) {
              const targetY = Math.max(
                0,
                (window.scrollY || window.pageYOffset || 0) + rect.top - Math.round(vh * 0.34)
              );
              restoreScrollInstant(targetY);
            }
          }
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

      restoreScrollInstant(savedY);
    }, delay);
  }

  function navigateModal(delta) {
    const nextIndex = state.currentModalIndex + delta;
    if (nextIndex < 0 || nextIndex >= state.modalBooks.length) return;

    flushPendingNoteSave();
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
    if (isMobileViewport() && state.drawerOpen) {
      setDrawerOpen(false);
    }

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

  // 統計バッジからのワンクリックトグル（PC＆スマホ共通・再クリックで「すべて」に戻る）
  [statReadBtn, statWantBtn, mobileStatReadBtn, mobileStatWantBtn].forEach(function (btn) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      const target = btn.dataset.statStatus;
      setStatusFilter(state.status === target ? 'all' : target);
    });
  });

  // モバイル用フィルターパネル開閉ボタン
  if (mobileDrawerToggleBtn) {
    mobileDrawerToggleBtn.addEventListener('click', function () {
      setDrawerOpen(!state.drawerOpen);
    });
  }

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

  if (controlBarToggleBtn) {
    controlBarToggleBtn.addEventListener('click', function () {
      setSearchCollapsed(!state.searchCollapsed, true);
    });
  }

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', function () {
      state.soundEnabled = !state.soundEnabled;
      saveSoundPreference(state.soundEnabled);
      syncSoundToggleUI();
      if (state.soundEnabled) SoundFX.playHover();
    });
  }

  window.addEventListener('bookshelf:setSoundEnabled', function (event) {
    const enabled = Boolean(event && event.detail && event.detail.enabled);
    if (state.soundEnabled === enabled) return;
    state.soundEnabled = enabled;
    saveSoundPreference(state.soundEnabled);
    syncSoundToggleUI();
  });

  // JSONバックアップモーダル操作
  if (backupOpenBtn) {
    backupOpenBtn.addEventListener('click', openBackupModal);
  }
  if (backupCloseBtn) {
    backupCloseBtn.addEventListener('click', closeBackupModal);
  }
  if (backupModalEl) {
    backupModalEl.addEventListener('click', function (event) {
      if (event.target && event.target.dataset && event.target.dataset.closeBackup === 'true') {
        closeBackupModal();
      }
    });
    backupModalEl.addEventListener(
      'touchmove',
      function (event) {
        if (backupModalEl.hidden) return;
        const target = event.target;
        if (target && typeof target.closest === 'function' && target.closest('.backup-dialog')) {
          return;
        }
        if (
          target === backupModalEl ||
          (target && target.dataset && target.dataset.closeBackup === 'true')
        ) {
          event.preventDefault();
        }
      },
      { passive: false }
    );
  }
  if (backupExportBtn) {
    backupExportBtn.addEventListener('click', exportBackupJson);
  }
  if (backupFileInputEl) {
    backupFileInputEl.addEventListener('change', handleBackupFileSelect);
  }

  // 一言読書メモ（400msデバウンス自動保存・blur時即時フラッシュ・クリア）
  if (modalNoteInputEl) {
    modalNoteInputEl.addEventListener('input', function () {
      const book =
        state.currentModalIndex >= 0 ? state.modalBooks[state.currentModalIndex] : null;
      if (!book) return;

      const val = modalNoteInputEl.value;
      if (noteClearBtn) noteClearBtn.hidden = val.length === 0;
      if (noteSaveStatusEl) noteSaveStatusEl.textContent = '保存中…';

      state.notePendingBookId = book.id;
      window.clearTimeout(state.noteSaveTimer);
      state.noteSaveTimer = window.setTimeout(function () {
        state.noteSaveTimer = null;
        state.notePendingBookId = null;
        saveNoteForBook(book.id, modalNoteInputEl.value);
        if (noteSaveStatusEl) {
          noteSaveStatusEl.textContent = hasNote(book.id) ? '保存済み' : '';
        }
      }, 400);
    });

    modalNoteInputEl.addEventListener('blur', function () {
      flushPendingNoteSave();
    });
  }

  if (noteClearBtn) {
    noteClearBtn.addEventListener('click', function () {
      const book =
        state.currentModalIndex >= 0 ? state.modalBooks[state.currentModalIndex] : null;
      if (!book || !modalNoteInputEl) return;

      if (state.noteSaveTimer) {
        window.clearTimeout(state.noteSaveTimer);
        state.noteSaveTimer = null;
      }
      state.notePendingBookId = null;
      modalNoteInputEl.value = '';
      noteClearBtn.hidden = true;
      saveNoteForBook(book.id, '');
      if (noteSaveStatusEl) noteSaveStatusEl.textContent = '削除しました';
      modalNoteInputEl.focus({ preventScroll: true });
    });
  }

  window.addEventListener('pagehide', flushPendingNoteSave);

  // テーマ切替（PCヘッダー＆スマホ常時バー共通）
  [themeToggleBtn, mobileThemeBtn].forEach(function (btn) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      const nextTheme = state.theme === 'night' ? 'day' : 'night';
      saveThemePreference(nextTheme);
      applyTheme(nextTheme);
      SoundFX.playLampSwitch();
    });
  });

  // モーダル操作（PC＆スマホ固定アクションバー共通）
  modalCloseBtn.addEventListener('click', closeModal);
  if (mobileModalCloseBtn) mobileModalCloseBtn.addEventListener('click', closeModal);
  modalEl.addEventListener('click', function (event) {
    if (event.target && event.target.dataset && event.target.dataset.closeModal === 'true') {
      closeModal();
    }
  });

  // モーダル暗い背景を直接触ったときだけ背面スクロールを抑止（本文スクロール領域には一切 preventDefault しない）
  modalEl.addEventListener(
    'touchmove',
    function (event) {
      if (modalEl.hidden) {
      const tTag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : '';
      const isField = tTag === 'INPUT' || tTag === 'TEXTAREA' || tTag === 'SELECT';

      // 「/」キーで検索欄へ素早くジャンプ（折りたたみ中なら自動で展開してフォーカス）
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !isField) {
        event.preventDefault();
        if (state.searchCollapsed) {
          setSearchCollapsed(false, true);
        }
        if (searchInputEl && typeof searchInputEl.focus === 'function') {
          searchInputEl.focus();
        }
        return;
      }

      if (event.key === 'Escape') {
        if (window.MURAKAMI_DECOR && window.MURAKAMI_DECOR.isEditMode()) {
          event.preventDefault();
          window.MURAKAMI_DECOR.setEditMode(false);
        } else if (searchInputEl && document.activeElement === searchInputEl) {
          searchInputEl.blur();
        }
      }
      return;
    }
      const target = event.target;
      if (target && typeof target.closest === 'function' && target.closest('.open-book-spread')) {
        return;
      }
      if (
        target === modalEl ||
        (target && target.dataset && target.dataset.closeModal === 'true')
      ) {
        event.preventDefault();
      }
    },
    { passive: false }
  );
  modalPrevBtn.addEventListener('click', function () {
    navigateModal(-1);
  });
  modalNextBtn.addEventListener('click', function () {
    navigateModal(1);
  });
  if (mobileModalPrevBtn) {
    mobileModalPrevBtn.addEventListener('click', function () {
      navigateModal(-1);
    });
  }
  if (mobileModalNextBtn) {
    mobileModalNextBtn.addEventListener('click', function () {
      navigateModal(1);
    });
  }

  // モーダル内の左右スワイプでページめくり（横移動50px以上かつ縦スクロールより横が大きい場合）
  (function bindModalSwipe() {
    if (!openBookShellEl) return;
    let touchStartX = 0;
    let touchStartY = 0;
    let tracking = false;

    openBookShellEl.addEventListener(
      'touchstart',
      function (event) {
        if (modalEl.hidden || !event.touches || event.touches.length !== 1) return;
        const target = event.target;
        if (target && typeof target.closest === 'function' && target.closest('textarea, input')) {
          tracking = false;
          return;
        }
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
        tracking = true;
      },
      { passive: true }
    );

    openBookShellEl.addEventListener(
      'touchend',
      function (event) {
        if (!tracking || modalEl.hidden || !event.changedTouches || event.changedTouches.length !== 1) {
          tracking = false;
          return;
        }
        tracking = false;
        const dx = event.changedTouches[0].clientX - touchStartX;
        const dy = event.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          if (dx < 0) {
            navigateModal(1); // 左スワイプ：次の本
          } else {
            navigateModal(-1); // 右スワイプ：前の本
          }
        }
      },
      { passive: true }
    );

    openBookShellEl.addEventListener(
      'touchcancel',
      function () {
        tracking = false;
      },
      { passive: true }
    );
  })();

  // モバイル用フローティング縦スクロール補助ナビ
  if (fabTopBtn) {
    fabTopBtn.addEventListener('click', function () {
      setFabMenuOpen(false);
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    });
  }

  if (fabEraBtn) {
    fabEraBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      setFabMenuOpen(!state.fabMenuOpen);
    });
  }

  document.addEventListener('click', function (event) {
    if (!state.fabMenuOpen || !mobileFabWrapEl) return;
    if (!mobileFabWrapEl.contains(event.target)) {
      setFabMenuOpen(false);
    }
  });
  stampReadBtn.addEventListener('click', function () {
    toggleReadingStatus('read');
  });
  stampWantBtn.addEventListener('click', function () {
    toggleReadingStatus('want');
  });

  // キーボード操作
  document.addEventListener('keydown', function (event) {
    if (backupModalEl && !backupModalEl.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeBackupModal();
      }
      return;
    }

    if (modalEl.hidden) {
      const tTag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : '';
      const isField = tTag === 'INPUT' || tTag === 'TEXTAREA' || tTag === 'SELECT';

      // 「/」キーで検索欄へ素早くジャンプ（折りたたみ中なら自動で展開してフォーカス）
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !isField) {
        event.preventDefault();
        if (state.searchCollapsed) {
          setSearchCollapsed(false, true);
        }
        if (searchInputEl && typeof searchInputEl.focus === 'function') {
          searchInputEl.focus();
        }
        return;
      }

      if (event.key === 'Escape') {
        if (window.MURAKAMI_DECOR && window.MURAKAMI_DECOR.isEditMode()) {
          event.preventDefault();
          window.MURAKAMI_DECOR.setEditMode(false);
        } else if (searchInputEl && document.activeElement === searchInputEl) {
          searchInputEl.blur();
        }
      }
      return;
    }

    const targetTag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : '';
    const activeTag =
      document.activeElement && document.activeElement.tagName
        ? document.activeElement.tagName.toUpperCase()
        : '';
    const isEditingField =
      targetTag === 'TEXTAREA' ||
      targetTag === 'INPUT' ||
      activeTag === 'TEXTAREA' ||
      activeTag === 'INPUT';

    if (event.key === 'Escape') {
      event.preventDefault();
      flushPendingNoteSave();
      if (isEditingField && document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      } else {
        closeModal();
      }
    } else if (event.key === 'ArrowLeft') {
      if (isEditingField) return;
      event.preventDefault();
      navigateModal(-1);
    } else if (event.key === 'ArrowRight') {
      if (isEditingField) return;
      event.preventDefault();
      navigateModal(1);
    }
  });

  // 横幅が実際に変化したときだけ（端末回転・ウィンドウ幅変更時）再計算し、スマホURLバー開閉での暴発を防止
  window.addEventListener(
    'resize',
    function () {
      const currentWidth = window.innerWidth;
      if (currentWidth === state.lastWindowWidth) return;
      state.lastWindowWidth = currentWidth;

      hideTooltip();
      syncSearchBoxPlacement();
      updateMobileFabVisibility();

      window.clearTimeout(state.resizeTimer);
      state.resizeTimer = window.setTimeout(function () {
        const nowMobile = isMobileViewport();
        const crossedBreakpoint = nowMobile !== state.lastIsMobile;
        state.lastIsMobile = nowMobile;
        if (!nowMobile && state.drawerOpen) setDrawerOpen(false);
        if (state.viewMode !== 'shelf') return;

        const nextWidth = getShelfMetrics().innerWidth;
        if (crossedBreakpoint || Math.abs(nextWidth - state.lastMeasuredWidth) >= 4) {
          renderCurrentView();
        }
      }, 220);
    },
    { passive: true }
  );

  // スクロール監視は requestAnimationFrame でスロットリングしてメインスレッド負荷を抑える
  window.addEventListener(
    'scroll',
    function () {
      if (state.scrollRafPending) return;
      state.scrollRafPending = true;
      window.requestAnimationFrame(function () {
        state.scrollRafPending = false;
        hideTooltip();
        updateMobileFabVisibility();
      });
    },
    { passive: true }
  );

  // アクセシビリティ表示サイズ変更時は本棚の段組みを再計算し、スクロール位置を保持する
  window.addEventListener('bookshelf:a11yChanged', function (event) {
    const detail = event && event.detail ? event.detail : null;
    if (!detail || detail.scaleChanged) {
      const savedY = window.scrollY || window.pageYOffset || 0;
      renderCurrentView();
      restoreScrollInstant(savedY);
    }
  });

  // ==================== 初期描画 ====================
  window.MURAKAMI_FACEOUT = {
    STORAGE_KEY: STORAGE_KEYS.faceOut,
    getIds: function () {
      return Array.from(state.faceOutIds);
    },
    getCount: function () {
      return state.faceOutIds.size;
    },
    isFaceOut: function (bookId) {
      return state.faceOutIds.has(bookId);
    },
    toggle: toggleBookFaceOut,
    clearAll: clearAllFaceOut,
  };

  if (window.MURAKAMI_DECOR) {
    window.MURAKAMI_DECOR.init({
      eras: BOOKSHELF_ERAS,
      rerender: function () {
        const savedY = window.scrollY || window.pageYOffset || 0;
        renderCurrentView();
        restoreScrollInstant(savedY);
      },
      ensureShelfView: function () {
        if (state.viewMode !== 'shelf') {
          state.viewMode = 'shelf';
        }
      },
      isSoundEnabled: function () {
        return state.soundEnabled;
      },
      closeMobileDrawer: function () {
        if (isMobileViewport() && state.drawerOpen) {
          setDrawerOpen(false);
        }
      },
      getFaceOutCount: function () {
        return state.faceOutIds.size;
      },
      clearAllFaceOut: clearAllFaceOut,
    });
  }

  // ヘッダーの画面外通過を軽量な IntersectionObserver で検知し、上部吸着クラス .is-stuck を切り替え
  function initStickyControlBarObserver() {
    if (!controlBarEl) return;
    const headerEl = document.querySelector('.site-header');
    if (!headerEl || typeof window.IntersectionObserver !== 'function') return;

    const stickyObserver = new window.IntersectionObserver(
      function (entries) {
        if (!entries || !entries.length) return;
        const entry = entries[0];
        const rect = entry.boundingClientRect;
        const isStuck = !entry.isIntersecting && (!rect || rect.bottom <= 2);
        controlBarEl.classList.toggle('is-stuck', isStuck);
      },
      {
        root: null,
        threshold: 0,
      }
    );
    stickyObserver.observe(headerEl);
  }

  syncSearchBoxPlacement();
  applyTheme(state.theme);
  syncSoundToggleUI();
  updateSubGenreOptions();
  initStickyControlBarObserver();

  // 前回の開閉状態を初期描画チラつきなしで復元
  if (state.searchCollapsed) {
    document.documentElement.classList.add('is-control-bar-init');
  }
  renderCurrentView();
  if (state.searchCollapsed) {
    window.requestAnimationFrame(function () {
      document.documentElement.classList.remove('is-control-bar-init');
    });
  }
  updateMobileFabVisibility();
})();
