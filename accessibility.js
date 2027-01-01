/**
 * 村上春樹 全著作年表 — 表示サイズ・見やすさ調整（アクセシビリティ設定）
 *
 * - 文字と本棚の大きさ 3段階（normal: 1.0 / large: 1.2 / xlarge: 1.4）※CSS zoom不使用
 * - くっきり表示（高コントラスト：昼夜両対応）
 * - 読みやすいフォント（UDゴシック体切替）
 * - localStorage（murakami_bookshelf_a11y）永続化＆再描画イベント連携
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'murakami_bookshelf_a11y';
  const SCALE_FACTORS = {
    normal: 1,
    large: 1.2,
    xlarge: 1.4,
  };

  const DEFAULT_STATE = {
    fontScale: 'normal',
    highContrast: false,
    readableFont: false,
  };

  let state = loadState();
  let panelOpen = false;
  let desktopBtnEl = null;
  let mobileBtnEl = null;
  let panelEl = null;
  let scaleButtons = [];
  let contrastSwitchEl = null;
  let fontSwitchEl = null;
  let resetBtnEl = null;
  let lastTriggerEl = null;

  // ==================== 状態保存・復元 ====================
  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') {
      return Object.assign({}, DEFAULT_STATE);
    }
    const scale =
      raw.fontScale === 'large' || raw.fontScale === 'xlarge' ? raw.fontScale : 'normal';
    return {
      fontScale: scale,
      highContrast: Boolean(raw.highContrast),
      readableFont: Boolean(raw.readableFont),
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_STATE);
      return sanitizeState(JSON.parse(raw));
    } catch (_e) {
      return Object.assign({}, DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_e) {}
  }

  function isCustomized() {
    return state.fontScale !== 'normal' || state.highContrast || state.readableFont;
  }

  function getBookScale() {
    return SCALE_FACTORS[state.fontScale] || 1;
  }

  // ==================== HTML属性反映・イベント発火 ====================
  function applyAttributesToDocument() {
    const root = document.documentElement;
    root.setAttribute('data-font-scale', state.fontScale);
    root.setAttribute('data-high-contrast', state.highContrast ? 'true' : 'false');
    root.setAttribute('data-readable-font', state.readableFont ? 'true' : 'false');
  }

  function dispatchChange(scaleChanged) {
    window.dispatchEvent(
      new CustomEvent('bookshelf:a11yChanged', {
        detail: {
          fontScale: state.fontScale,
          bookScale: getBookScale(),
          highContrast: state.highContrast,
          readableFont: state.readableFont,
          scaleChanged: Boolean(scaleChanged),
        },
      })
    );
  }

  function updateState(patch) {
    const next = sanitizeState(Object.assign({}, state, patch));
    const scaleChanged = next.fontScale !== state.fontScale;
    const anythingChanged =
      scaleChanged ||
      next.highContrast !== state.highContrast ||
      next.readableFont !== state.readableFont;

    if (!anythingChanged) return;

    state = next;
    applyAttributesToDocument();
    saveState();
    syncUI();
    dispatchChange(scaleChanged);

    if (panelOpen) {
      positionPanel();
    }
  }

  function resetAll() {
    updateState(DEFAULT_STATE);
  }

  // ==================== UI同期 ====================
  function syncTriggerButtons() {
    const customized = isCustomized();
    [desktopBtnEl, mobileBtnEl].forEach(function (btn) {
      if (!btn) return;
      btn.classList.toggle('is-a11y-customized', customized);
      btn.setAttribute('aria-expanded', String(panelOpen));
    });
  }

  function syncUI() {
    syncTriggerButtons();

    for (let i = 0; i < scaleButtons.length; i += 1) {
      const btn = scaleButtons[i];
      const active = btn.dataset.scale === state.fontScale;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    }

    if (contrastSwitchEl) {
      contrastSwitchEl.classList.toggle('is-on', state.highContrast);
      contrastSwitchEl.setAttribute('aria-pressed', String(state.highContrast));
      contrastSwitchEl.textContent = state.highContrast ? 'ON' : 'OFF';
    }

    if (fontSwitchEl) {
      fontSwitchEl.classList.toggle('is-on', state.readableFont);
      fontSwitchEl.setAttribute('aria-pressed', String(state.readableFont));
      fontSwitchEl.textContent = state.readableFont ? 'ON' : 'OFF';
    }

    if (resetBtnEl) {
      resetBtnEl.disabled = !isCustomized();
    }
  }

  // ==================== ポップオーバー／モバイルパネル配置 ====================
  function isMobileViewport() {
    return (window.innerWidth || 1024) <= 768;
  }

  function positionPanel() {
    if (!panelEl || panelEl.hidden) return;
    if (isMobileViewport()) {
      panelEl.style.top = '';
      panelEl.style.left = '';
      panelEl.style.right = '';
      return;
    }

    const anchor =
      (lastTriggerEl && lastTriggerEl.offsetWidth > 0 ? lastTriggerEl : null) ||
      (desktopBtnEl && desktopBtnEl.offsetWidth > 0 ? desktopBtnEl : null) ||
      mobileBtnEl;

    if (!anchor || typeof anchor.getBoundingClientRect !== 'function') return;

    const rect = anchor.getBoundingClientRect();
    const panelW = Math.min(352, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.right - panelW, window.innerWidth - panelW - 12));
    const top = Math.min(Math.max(12, rect.bottom + 8), Math.max(12, window.innerHeight - 360));

    panelEl.style.left = Math.round(left) + 'px';
    panelEl.style.top = Math.round(top) + 'px';
    panelEl.style.right = 'auto';
  }

  function closeOtherPanelsIfOpen() {
    // 環境音パネルが開いていれば閉じる
    const ambientClose = document.getElementById('ambient-panel-close');
    const ambientPanel = document.getElementById('ambient-panel');
    if (ambientPanel && !ambientPanel.hidden && ambientClose) {
      ambientClose.click();
    }
  }

  function openPanel(triggerBtn) {
    if (!panelEl) return;
    closeOtherPanelsIfOpen();
    lastTriggerEl = triggerBtn || desktopBtnEl || mobileBtnEl;
    panelOpen = true;
    panelEl.hidden = false;
    panelEl.setAttribute('aria-hidden', 'false');
    syncUI();
    positionPanel();

    window.requestAnimationFrame(function () {
      if (panelEl && panelOpen) {
        panelEl.classList.add('is-open');
      }
    });
  }

  function closePanel(restoreFocus) {
    if (!panelEl || !panelOpen) return;
    panelOpen = false;
    panelEl.classList.remove('is-open');
    panelEl.hidden = true;
    panelEl.setAttribute('aria-hidden', 'true');
    syncTriggerButtons();

    if (restoreFocus && lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus({ preventScroll: true });
    }
  }

  function togglePanel(triggerBtn) {
    if (panelOpen) {
      closePanel(false);
    } else {
      openPanel(triggerBtn);
    }
  }

  // ==================== DOM構築（入口ボタン＋設定パネル） ====================
  function injectTriggerButtons() {
    // 1. PCヘッダー右上（昼の書斎テーマボタンのすぐ左隣）
    const headerSlot = document.querySelector('.header-theme-slot');
    if (headerSlot && !document.getElementById('a11y-toggle-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'a11y-toggle-btn';
      btn.className = 'a11y-toggle-btn';
      btn.setAttribute('aria-label', '文字サイズ・見やすさ設定');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'a11y-panel');
      btn.title = '文字サイズ・くっきり表示・フォントの調整';
      btn.innerHTML =
        '<span class="a11y-btn-glyph" aria-hidden="true">Aa</span>' +
        '<span class="a11y-btn-label">見やすさ</span>';
      btn.addEventListener('click', function (event) {
        event.stopPropagation();
        togglePanel(btn);
      });
      headerSlot.insertBefore(btn, headerSlot.firstChild);
      desktopBtnEl = btn;
    }

    // 2. スマホ常時表示ユーティリティ行（折りたたみメニューに隠れず直接タップ可能）
    const mobileRow = document.querySelector('.mobile-utility-row');
    if (mobileRow && !document.getElementById('mobile-a11y-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'mobile-a11y-btn';
      btn.className = 'mobile-icon-btn mobile-a11y-btn';
      btn.setAttribute('aria-label', '文字サイズ・見やすさ設定');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', 'a11y-panel');
      btn.innerHTML = '<span class="a11y-btn-glyph" aria-hidden="true">Aa</span>';
      btn.addEventListener('click', function (event) {
        event.stopPropagation();
        togglePanel(btn);
      });
      const ambientBtn = document.getElementById('mobile-ambient-btn');
      if (ambientBtn && ambientBtn.parentNode === mobileRow) {
        mobileRow.insertBefore(btn, ambientBtn);
      } else {
        mobileRow.appendChild(btn);
      }
      mobileBtnEl = btn;
    }
  }

  function buildPanel() {
    if (panelEl) return;

    const panel = document.createElement('section');
    panel.id = 'a11y-panel';
    panel.className = 'a11y-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '文字サイズ・見やすさ設定');
    panel.setAttribute('aria-hidden', 'true');
    panel.hidden = true;

    panel.innerHTML =
      '<div class="a11y-panel-header">' +
      '  <div class="a11y-panel-title-wrap">' +
      '    <span class="a11y-panel-badge" aria-hidden="true">Aa</span>' +
      '    <h2 class="a11y-panel-title">表示サイズ・見やすさ</h2>' +
      '  </div>' +
      '  <button type="button" id="a11y-panel-close-x" class="a11y-close-x" aria-label="設定パネルを閉じる">×</button>' +
      '</div>' +
      '<div class="a11y-section">' +
      '  <p id="a11y-scale-label" class="a11y-section-label">文字と本棚の大きさ</p>' +
      '  <div class="a11y-scale-group" role="radiogroup" aria-labelledby="a11y-scale-label">' +
      '    <button type="button" class="a11y-scale-btn" data-scale="normal" role="radio" aria-checked="true">' +
      '      <span class="a11y-scale-name">標準</span>' +
      '      <span class="a11y-scale-pct">100%</span>' +
      '    </button>' +
      '    <button type="button" class="a11y-scale-btn" data-scale="large" role="radio" aria-checked="false">' +
      '      <span class="a11y-scale-name">大きめ</span>' +
      '      <span class="a11y-scale-pct">120%</span>' +
      '    </button>' +
      '    <button type="button" class="a11y-scale-btn" data-scale="xlarge" role="radio" aria-checked="false">' +
      '      <span class="a11y-scale-name">特大</span>' +
      '      <span class="a11y-scale-pct">140%</span>' +
      '    </button>' +
      '  </div>' +
      '</div>' +
      '<div class="a11y-section a11y-toggle-list">' +
      '  <div class="a11y-toggle-row">' +
      '    <div class="a11y-toggle-copy">' +
      '      <span class="a11y-toggle-title">くっきり表示</span>' +
      '      <span class="a11y-toggle-desc">文字の濃さと枠線を高コントラストにします</span>' +
      '    </div>' +
      '    <button type="button" id="a11y-contrast-switch" class="a11y-switch-btn" aria-pressed="false" aria-label="くっきり表示（高コントラスト）を切り替え">OFF</button>' +
      '  </div>' +
      '  <div class="a11y-toggle-row">' +
      '    <div class="a11y-toggle-copy">' +
      '      <span class="a11y-toggle-title">読みやすいフォント</span>' +
      '      <span class="a11y-toggle-desc">細い明朝体をゴシック体へ切り替えます</span>' +
      '    </div>' +
      '    <button type="button" id="a11y-font-switch" class="a11y-switch-btn" aria-pressed="false" aria-label="読みやすいフォント（ゴシック体）を切り替え">OFF</button>' +
      '  </div>' +
      '</div>' +
      '<div class="a11y-panel-footer">' +
      '  <button type="button" id="a11y-reset-btn" class="a11y-footer-btn a11y-footer-btn--reset">標準に戻す</button>' +
      '  <button type="button" id="a11y-close-btn" class="a11y-footer-btn a11y-footer-btn--close">閉じる</button>' +
      '</div>';

    document.body.appendChild(panel);
    panelEl = panel;

    scaleButtons = Array.from(panel.querySelectorAll('.a11y-scale-btn'));
    scaleButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        updateState({ fontScale: btn.dataset.scale });
      });
    });

    contrastSwitchEl = document.getElementById('a11y-contrast-switch');
    if (contrastSwitchEl) {
      contrastSwitchEl.addEventListener('click', function () {
        updateState({ highContrast: !state.highContrast });
      });
    }

    fontSwitchEl = document.getElementById('a11y-font-switch');
    if (fontSwitchEl) {
      fontSwitchEl.addEventListener('click', function () {
        updateState({ readableFont: !state.readableFont });
      });
    }

    resetBtnEl = document.getElementById('a11y-reset-btn');
    if (resetBtnEl) {
      resetBtnEl.addEventListener('click', resetAll);
    }

    const closeXBtn = document.getElementById('a11y-panel-close-x');
    const closeFooterBtn = document.getElementById('a11y-close-btn');
    if (closeXBtn) {
      closeXBtn.addEventListener('click', function () {
        closePanel(true);
      });
    }
    if (closeFooterBtn) {
      closeFooterBtn.addEventListener('click', function () {
        closePanel(true);
      });
    }

    // パネル外クリック・Escapeキー・横幅変更への応答
    document.addEventListener('click', function (event) {
      if (!panelOpen || !panelEl) return;
      const t = event.target;
      if (panelEl.contains(t)) return;
      if (desktopBtnEl && desktopBtnEl.contains(t)) return;
      if (mobileBtnEl && mobileBtnEl.contains(t)) return;
      closePanel(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && panelOpen) {
        event.preventDefault();
        closePanel(true);
      }
    });

    let lastWidth = window.innerWidth;
    window.addEventListener(
      'resize',
      function () {
        const w = window.innerWidth;
        if (w === lastWidth) return;
        lastWidth = w;
        if (panelOpen) positionPanel();
      },
      { passive: true }
    );
  }

  // ==================== 初期化 ====================
  function init() {
    applyAttributesToDocument();
    injectTriggerButtons();
    buildPanel();
    syncUI();
  }

  // スクリプト読込時点で即座に属性を適用して初期描画チラつきを防止
  applyAttributesToDocument();

  window.MurakamiA11y = {
    STORAGE_KEY: STORAGE_KEY,
    SCALE_FACTORS: SCALE_FACTORS,
    getState: function () {
      return Object.assign({}, state);
    },
    getBookScale: getBookScale,
    setFontScale: function (scale) {
      updateState({ fontScale: scale });
    },
    setHighContrast: function (flag) {
      updateState({ highContrast: Boolean(flag) });
    },
    setReadableFont: function (flag) {
      updateState({ readableFont: Boolean(flag) });
    },
    reset: resetAll,
    openPanel: openPanel,
    closePanel: closePanel,
    togglePanel: togglePanel,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
