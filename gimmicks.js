/**
 * 村上春樹 全著作年表 — 書斎の隠しギミック＆演出
 * 1. 本棚に住み着く「書斎の猫」（4種スポット接地・8ポーズSVG・起き上がり→伸び→歩行→影溶け多段階シーケンス）
 * 2. 夜の書斎だけのシークレット演出「大小ふたつの月」（『1Q84』読後トリガー／ランプ5連タップトリガー）
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'murakami_bookshelf_gimmicks';
  const LAMP_TAP_TARGET = 5;
  const LAMP_TAP_WINDOW_MS = 2500;

  // ==================== 共有設定・テーマ判定 ====================
  function loadCatEnabled() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return true;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.catEnabled === 'boolean' ? parsed.catEnabled : true;
    } catch (_err) {
      return true;
    }
  }

  function isNightTheme() {
    return document.documentElement.getAttribute('data-theme') === 'night';
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  let visibilityObserver = null;
  function observeOffscreenPause(el) {
    if (!el || typeof window.IntersectionObserver !== 'function') return;
    if (!visibilityObserver) {
      visibilityObserver = new window.IntersectionObserver(
        function (entries) {
          for (let i = 0; i < entries.length; i += 1) {
            entries[i].target.classList.toggle('is-offscreen-paused', !entries[i].isIntersecting);
          }
        },
        { rootMargin: '100px 0px' }
      );
    }
    visibilityObserver.observe(el);
  }

  // ==================== 1. 本棚に住み着く「書斎の猫」（8ポーズ・インラインSVG） ====================
  const CAT_SVGS = {
    // 1. 香箱座り・居眠り（呼吸＋極小の z）
    sleep:
      '<svg viewBox="0 0 68 42" class="study-cat-svg study-cat-svg--sleep" aria-hidden="true">' +
      '  <ellipse cx="34" cy="39.8" rx="24" ry="2.2" fill="rgba(10,5,2,0.4)"/>' +
      '  <g class="cat-zzz-group" fill="currentColor">' +
      '    <text class="cat-zzz cat-zzz-1" x="45" y="15" font-size="8.5" font-family="serif">z</text>' +
      '    <text class="cat-zzz cat-zzz-2" x="52" y="9" font-size="7" font-family="serif">z</text>' +
      '  </g>' +
      '  <g class="cat-sleep-body">' +
      '    <path class="cat-fur" d="M12 37.5 C10 24.5, 20 16.5, 35 17.5 C48 18.5, 56 25.5, 56 35.5 C56 39, 48 40, 34 40 C20 40, 13 39.5, 12 37.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1.1"/>' +
      '    <path d="M14 36.5 C22 41, 44 41, 53 37 C57 35.3, 57 32, 52 32" fill="none" stroke="#252124" stroke-width="3.6" stroke-linecap="round"/>' +
      '    <path d="M17 23.5 L15 14.5 L23 19.5 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <path d="M29 22.5 L31 14 L24 19 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <ellipse cx="23" cy="28" rx="9.5" ry="7.6" fill="#201d1f" stroke="#0b090a" stroke-width="1"/>' +
      '    <path d="M17.5 28.3 Q19.6 29.9 21.6 28.3 M24.2 28.3 Q26.2 29.9 28.2 28.3" fill="none" stroke="#b5945b" stroke-width="1.05" stroke-linecap="round" opacity="0.82"/>' +
      '    <path d="M14 29.7 L9 29.3 M14.2 31.5 L9.5 32" stroke="#5e565a" stroke-width="0.75" stroke-linecap="round" opacity="0.75"/>' +
      '  </g>' +
      '</svg>',

    // 2. 座って尻尾ゆらゆら（縁から尻尾を垂らす）
    sit:
      '<svg viewBox="0 0 60 60" class="study-cat-svg study-cat-svg--sit" aria-hidden="true">' +
      '  <ellipse cx="30" cy="57.8" rx="17" ry="2.1" fill="rgba(10,5,2,0.4)"/>' +
      '  <g class="cat-sit-tail">' +
      '    <path d="M40 54.5 C51 54.5, 53 63.5, 48 72 C46 75, 49 78, 46 80" fill="none" stroke="#1a1719" stroke-width="4.2" stroke-linecap="round"/>' +
      '  </g>' +
      '  <path class="cat-fur" d="M18 56.5 C17 44.5, 19 31.5, 24 23.5 C27 19.5, 35 19.5, 38 24.5 C42 32.5, 43 45.5, 41 56.5 Z" fill="#1d1a1c" stroke="#0b090a" stroke-width="1.1"/>' +
      '  <ellipse cx="24.5" cy="56.8" rx="4.2" ry="2.3" fill="#231f22"/>' +
      '  <ellipse cx="34.5" cy="56.8" rx="4.2" ry="2.3" fill="#231f22"/>' +
      '  <g class="cat-head-group">' +
      '    <path d="M21 12.5 L19 3.5 L27 9.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <path d="M39 12.5 L41 3.5 L33 9.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <ellipse cx="30" cy="16" rx="10.8" ry="9" fill="#201d1f" stroke="#0b090a" stroke-width="1.1"/>' +
      '    <g class="cat-blink-eyes cat-amber-eyes">' +
      '      <ellipse cx="25.8" cy="15.8" rx="2.3" ry="1.6" fill="#e5b54f"/>' +
      '      <ellipse cx="34.2" cy="15.8" rx="2.3" ry="1.6" fill="#e5b54f"/>' +
      '      <ellipse cx="25.8" cy="15.8" rx="0.7" ry="1.4" fill="#141112"/>' +
      '      <ellipse cx="34.2" cy="15.8" rx="0.7" ry="1.4" fill="#141112"/>' +
      '    </g>' +
      '    <polygon points="29,18.8 31,18.8 30,20" fill="#825f62"/>' +
      '    <path d="M20 18 L13.5 17.3 M20 19.8 L14 20.3 M40 18 L46.5 17.3 M40 19.8 L46 20.3" stroke="#625a5e" stroke-width="0.75" stroke-linecap="round" opacity="0.75"/>' +
      '  </g>' +
      '</svg>',

    // 3. 伏せ・見下ろし（本の上や書架の上から下を覗き込む）
    loaf:
      '<svg viewBox="0 0 68 44" class="study-cat-svg study-cat-svg--loaf" aria-hidden="true">' +
      '  <ellipse cx="34" cy="41.8" rx="24" ry="2.2" fill="rgba(10,5,2,0.4)"/>' +
      '  <g class="cat-loaf-tail">' +
      '    <path d="M51 35 C58 33, 62 27, 59 22" fill="none" stroke="#1a1719" stroke-width="3.6" stroke-linecap="round"/>' +
      '  </g>' +
      '  <path class="cat-fur" d="M14 39 C13 28, 22 21, 36 21 C49 21, 56 28, 55 39 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1.1"/>' +
      '  <ellipse cx="21" cy="40.2" rx="5.2" ry="2.7" fill="#231f22" stroke="#0b090a" stroke-width="0.9"/>' +
      '  <ellipse cx="32" cy="40.2" rx="5.2" ry="2.7" fill="#231f22" stroke="#0b090a" stroke-width="0.9"/>' +
      '  <g class="cat-alert-head">' +
      '    <path class="cat-ear-left" d="M18 17 L15.5 7.5 L24.5 13 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <path class="cat-ear-right" d="M35 17 L37.5 7.5 L29 13 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <ellipse cx="26.5" cy="21" rx="10.4" ry="8.8" fill="#201d1f" stroke="#0b090a" stroke-width="1.05"/>' +
      '    <g class="cat-blink-eyes cat-amber-eyes">' +
      '      <ellipse cx="22.5" cy="21.4" rx="2.3" ry="1.7" fill="#eab84f"/>' +
      '      <ellipse cx="30.5" cy="21.4" rx="2.3" ry="1.7" fill="#eab84f"/>' +
      '      <ellipse cx="22.5" cy="22" rx="0.75" ry="1.35" fill="#141112"/>' +
      '      <ellipse cx="30.5" cy="22" rx="0.75" ry="1.35" fill="#141112"/>' +
      '    </g>' +
      '    <polygon points="25.5,24.4 27.5,24.4 26.5,25.5" fill="#825f62"/>' +
      '  </g>' +
      '</svg>',

    // 4. 毛づくろい（前足を上げて顔を拭う）
    groom:
      '<svg viewBox="0 0 64 56" class="study-cat-svg study-cat-svg--groom" aria-hidden="true">' +
      '  <ellipse cx="32" cy="53.8" rx="18" ry="2.1" fill="rgba(10,5,2,0.4)"/>' +
      '  <path d="M44 50 C54 49, 57 42, 53 36" fill="none" stroke="#1a1719" stroke-width="3.6" stroke-linecap="round"/>' +
      '  <path class="cat-fur" d="M18 52 C17 40, 21 29, 30 25 C38 23, 45 29, 46 40 C47 46, 46 51, 44 52 Z" fill="#1d1a1c" stroke="#0b090a" stroke-width="1.1"/>' +
      '  <ellipse cx="35.5" cy="52.4" rx="4.5" ry="2.3" fill="#231f22"/>' +
      '  <g class="cat-groom-head">' +
      '    <path d="M21 15 L19 6 L27 11.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <path d="M38 15 L40.5 6 L32.5 11.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <ellipse cx="29.5" cy="18.5" rx="10.4" ry="8.8" fill="#201d1f" stroke="#0b090a" stroke-width="1.05"/>' +
      '    <path d="M24.2 18.2 Q26 19.6 27.8 18.2 M31.2 18.2 Q33 19.6 34.8 18.2" fill="none" stroke="#d8ab54" stroke-width="1.05" stroke-linecap="round"/>' +
      '  </g>' +
      '  <g class="cat-groom-paw">' +
      '    <path d="M22 44 C17 37, 17 28, 22 23" fill="none" stroke="#221e21" stroke-width="4.6" stroke-linecap="round"/>' +
      '    <ellipse cx="22.5" cy="22.2" rx="3.4" ry="2.6" fill="#262225" stroke="#0b090a" stroke-width="0.8"/>' +
      '  </g>' +
      '</svg>',

    // 5. びっくり＆起き上がり
    alert:
      '<svg viewBox="0 0 64 56" class="study-cat-svg study-cat-svg--alert" aria-hidden="true">' +
      '  <ellipse cx="32" cy="53.8" rx="19" ry="2.1" fill="rgba(10,5,2,0.4)"/>' +
      '  <path class="cat-alert-tail" d="M44 48 C53 45, 57 35, 53 24" fill="none" stroke="#1a1719" stroke-width="3.8" stroke-linecap="round"/>' +
      '  <path class="cat-fur" d="M16 52 C16 40, 20 29, 28 25 C34 23, 42 27, 44 36 C46 43, 46 49, 44 52 Z" fill="#1d1a1c" stroke="#0b090a" stroke-width="1.1"/>' +
      '  <ellipse cx="22" cy="52.2" rx="4.5" ry="2.3" fill="#231f22"/>' +
      '  <ellipse cx="31.5" cy="52.2" rx="4.5" ry="2.3" fill="#231f22"/>' +
      '  <g class="cat-alert-head">' +
      '    <path class="cat-ear-left" d="M19 14 L16.5 3.5 L25.5 10 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <path class="cat-ear-right" d="M36.5 13.5 L39 3.5 L30.5 10 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <ellipse cx="27.5" cy="17.5" rx="10.8" ry="9" fill="#201d1f" stroke="#0b090a" stroke-width="1.1"/>' +
      '    <g class="cat-amber-eyes">' +
      '      <ellipse cx="23.2" cy="17" rx="2.6" ry="2.1" fill="#f0be52"/>' +
      '      <ellipse cx="31.8" cy="17" rx="2.6" ry="2.1" fill="#f0be52"/>' +
      '      <ellipse cx="23" cy="17" rx="0.85" ry="1.7" fill="#141112"/>' +
      '      <ellipse cx="31.6" cy="17" rx="0.85" ry="1.7" fill="#141112"/>' +
      '      <circle cx="22.3" cy="16.2" r="0.65" fill="#fff7de"/>' +
      '      <circle cx="30.9" cy="16.2" r="0.65" fill="#fff7de"/>' +
      '    </g>' +
      '    <polygon points="26.5,20 28.5,20 27.5,21.2" fill="#825f62"/>' +
      '  </g>' +
      '</svg>',

    // 6. ぐーっと伸び（前足を前に伸ばしてお尻を高く上げる）
    stretch:
      '<svg viewBox="0 0 80 54" class="study-cat-svg study-cat-svg--stretch" aria-hidden="true">' +
      '  <ellipse cx="42" cy="51.8" rx="30" ry="2.2" fill="rgba(10,5,2,0.4)"/>' +
      '  <g class="cat-stretch-body">' +
      '    <path class="cat-stretch-tail" d="M63 23 C70 15, 72 8, 66 5" fill="none" stroke="#1a1719" stroke-width="3.8" stroke-linecap="round"/>' +
      '    <path class="cat-fur" d="M23 43 C27 40, 35 37, 44 29 C51 23, 59 19, 64 24 C67 28, 67 39, 65 50 L59.5 50 C60 41, 59 35, 55 34 C48 34, 41 42, 31 46 L10 50 C7.5 50.4, 7 47.2, 9.8 46.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1.1" stroke-linejoin="round"/>' +
      '    <path d="M55 35 L53 50.5" stroke="#221e21" stroke-width="4.2" stroke-linecap="round"/>' +
      '    <path d="M25 46 L13 50.2" stroke="#242023" stroke-width="3.8" stroke-linecap="round"/>' +
      '    <path d="M18 33 L15 25 L23 29 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.9" stroke-linejoin="round"/>' +
      '    <path d="M28 32 L28.5 24 L23 29 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.9" stroke-linejoin="round"/>' +
      '    <ellipse cx="22" cy="36.5" rx="8.8" ry="7.4" fill="#201d1f" stroke="#0b090a" stroke-width="1"/>' +
      '    <path d="M17.2 36.2 Q19 37.6 20.8 36.2" fill="none" stroke="#d8ab54" stroke-width="1.05" stroke-linecap="round"/>' +
      '  </g>' +
      '</svg>',

    // 7. トコトコ歩き（右向きデフォルト／左移動時は scaleX(-1)・4本脚が交互に踏み出す）
    walk:
      '<svg viewBox="0 0 78 56" class="study-cat-svg study-cat-svg--walk" aria-hidden="true">' +
      '  <ellipse cx="39" cy="53.8" rx="25" ry="2.2" fill="rgba(10,5,2,0.38)"/>' +
      '  <g class="cat-walk-body">' +
      '    <g class="cat-walk-tail">' +
      '      <path d="M19 29 C11 22, 9 11, 16 7" fill="none" stroke="#1a1719" stroke-width="3.8" stroke-linecap="round"/>' +
      '    </g>' +
      '    <g class="cat-leg cat-leg-br"><path d="M24 38 L22 52" stroke="#151214" stroke-width="4.2" stroke-linecap="round"/></g>' +
      '    <g class="cat-leg cat-leg-fr"><path d="M51 37 L53 52" stroke="#151214" stroke-width="4.1" stroke-linecap="round"/></g>' +
      '    <path class="cat-fur" d="M18 32 C18 25, 27 22, 40 22 C50 22, 57 25, 58 31 C58 37, 51 40, 38 40 C26 40, 18 38, 18 32 Z" fill="#1d1a1c" stroke="#0b090a" stroke-width="1.1"/>' +
      '    <g class="cat-leg cat-leg-bl"><path d="M27 38 L27 52.5" stroke="#231f22" stroke-width="4.4" stroke-linecap="round"/></g>' +
      '    <g class="cat-leg cat-leg-fl"><path d="M54 37 L54 52.5" stroke="#231f22" stroke-width="4.3" stroke-linecap="round"/></g>' +
      '    <g class="cat-walk-head">' +
      '      <path d="M55 17 L54 8.5 L61 13.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '      <path d="M64 17 L66 8.5 L59 13.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '      <ellipse cx="61" cy="21" rx="8.8" ry="7.6" fill="#201d1f" stroke="#0b090a" stroke-width="1"/>' +
      '      <g class="cat-amber-eyes">' +
      '        <ellipse cx="64.6" cy="20.4" rx="2" ry="1.6" fill="#eab84f"/>' +
      '        <ellipse cx="65.1" cy="20.4" rx="0.65" ry="1.35" fill="#141112"/>' +
      '      </g>' +
      '      <path d="M68 22.5 L74 22 M68 24 L73.5 24.5" stroke="#625a5e" stroke-width="0.7" stroke-linecap="round" opacity="0.75"/>' +
      '    </g>' +
      '  </g>' +
      '</svg>',

    // 8. 振り返って影に溶ける（本体と琥珀色の瞳を独立レイヤー化し、夜モードで瞳が一瞬遅れて消える）
    'shadow-vanish':
      '<svg viewBox="0 0 64 58" class="study-cat-svg study-cat-svg--vanish" aria-hidden="true">' +
      '  <g class="cat-shadow-body">' +
      '    <ellipse cx="32" cy="54.8" rx="22" ry="3.2" fill="rgba(8,4,2,0.52)"/>' +
      '    <path d="M44 50 C54 47, 57 38, 52 29" fill="none" stroke="#181517" stroke-width="4" stroke-linecap="round"/>' +
      '    <path d="M16 53 C16 40, 20 29, 28 25 C34 23, 42 27, 44 37 C46 44, 46 50, 44 53 Z" fill="#191618"/>' +
      '    <path d="M19 15 L16.5 4.5 L25.5 11 Z" fill="#191618"/>' +
      '    <path d="M36.5 14.5 L39 4.5 L30.5 11 Z" fill="#191618"/>' +
      '    <ellipse cx="27.5" cy="18.5" rx="10.8" ry="9" fill="#1b181a"/>' +
      '  </g>' +
      '  <g class="cat-shadow-eyes cat-amber-eyes">' +
      '    <ellipse cx="23.2" cy="18" rx="2.5" ry="1.9" fill="#f3c458"/>' +
      '    <ellipse cx="31.8" cy="18" rx="2.5" ry="1.9" fill="#f3c458"/>' +
      '    <ellipse cx="23.2" cy="18" rx="0.75" ry="1.5" fill="#141112"/>' +
      '    <ellipse cx="31.8" cy="18" rx="0.75" ry="1.5" fill="#141112"/>' +
      '  </g>' +
      '</svg>',
  };

  const CAT_WHISPERS = {
    wake: ['ふぁぁ…', 'にゃ…', 'ん…'],
    hop: ['にゃっ', '…！', 'みゃっ'],
    stay: ['ゴロゴロ…', 'にゃ…', 'くぅ…'],
  };

  const StudyCat = (function () {
    let enabled = loadCatEnabled();
    let decorActive = false;
    let isAnimating = false;
    let stayedLastTap = false;
    let currentPose = 'sleep';
    let currentPerch = null;
    let catEl = null;
    let bubbleEl = null;
    let idleTimer = null;
    let bubbleTimer = null;
    let seqTimers = [];
    let cycleCount = 0;
    let audioCtx = null;

    function clearSeqTimers() {
      seqTimers.forEach(function (id) {
        window.clearTimeout(id);
      });
      seqTimers = [];
    }

    function scheduleSeq(fn, ms) {
      const id = window.setTimeout(function () {
        seqTimers = seqTimers.filter(function (x) {
          return x !== id;
        });
        fn();
      }, ms);
      seqTimers.push(id);
      return id;
    }

    function playSoftCatTone(kind) {
      try {
        if (window.localStorage.getItem('murakami_bookshelf_sound_v1') !== 'on') return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        if (kind === 'hop') {
          osc.frequency.setValueAtTime(560, now);
          osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
        } else if (kind === 'wake') {
          osc.frequency.setValueAtTime(490, now);
          osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
          osc.frequency.exponentialRampToValueAtTime(450, now + 0.24);
        } else {
          osc.frequency.setValueAtTime(420, now);
          osc.frequency.exponentialRampToValueAtTime(540, now + 0.08);
          osc.frequency.exponentialRampToValueAtTime(380, now + 0.22);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.02, now + 0.028);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      } catch (_err) {}
    }

    function hasValidRect(r) {
      return Boolean(r && r.width > 0 && r.height > 0);
    }

    function getPlankBottomFallback(isMobile) {
      return isMobile ? 27 : 30;
    }

    /**
     * 4タイプの出現スポットを現在表示中の本棚DOMから自動収集する。
     * メインスレッド負荷を抑えるため、まずビューポート付近の書架・棚段を優先走査し、
     * 候補が少ない場合のみ全体へフォールバックする。
     */
    function scanBookcasesForPerches(bookcases, bookshelf, viewportOnly) {
      const isMobile = window.innerWidth <= 768;
      const minHeadroom = isMobile ? 26 : 38;
      const viewH = window.innerHeight || 844;
      const marginY = 300;
      const maxPerches = viewportOnly ? 26 : 64;
      const perches = [];

      for (let i = 0; i < bookcases.length; i += 1) {
        if (perches.length >= maxPerches) break;
        const bc = bookcases[i];
        const bcId = bc.id || 'bc-' + i;

        if (viewportOnly) {
          const bcRect = bc.getBoundingClientRect();
          if (hasValidRect(bcRect) && (bcRect.bottom < -marginY || bcRect.top > viewH + marginY)) {
            continue;
          }
        }

        // ---------- タイプ3：書架の天板・上枠の縁（bookcase-top） ----------
        const crown = bc.querySelector('.bookcase-crown');
        if (crown) {
          const crownRect = crown.getBoundingClientRect();
          const crownW = hasValidRect(crownRect)
            ? crownRect.width
            : crown.clientWidth || bookshelf.clientWidth || 320;
          const crownH = hasValidRect(crownRect) ? crownRect.height : isMobile ? 38 : 48;
          const plaque = crown.querySelector('.bookcase-era-plaque');
          const plaqueRect = plaque ? plaque.getBoundingClientRect() : null;
          const plaqueW = hasValidRect(plaqueRect)
            ? plaqueRect.width
            : isMobile
              ? 125
              : 195;

          const minX = Math.min(crownW - 50, Math.max(plaqueW + 40, crownW * 0.42));
          const maxX = Math.max(minX, crownW - (isMobile ? 48 : 74));
          const x = Math.round(minX + (maxX - minX) * 0.52);

          perches.push({
            key: bcId + ':bookcase-top',
            type: 'bookcase-top',
            hostEl: crown,
            x: x,
            bottom: Math.max(30, Math.round(crownH - 3)),
            walkMinX: Math.round(Math.max(46, plaqueW + 32)),
            walkMaxX: Math.round(Math.max(60, crownW - 42)),
            preferredPoses: ['loaf', 'sit', 'sleep', 'groom'],
          });
        }

        const rows = bc.querySelectorAll('.shelf-row');
        for (let r = 0; r < rows.length; r += 1) {
          if (perches.length >= maxPerches) break;
          const row = rows[r];
          const booksRow = row.querySelector('.shelf-books');
          if (!booksRow) continue;

          const rowRect = row.getBoundingClientRect();
          if (
            viewportOnly &&
            hasValidRect(rowRect) &&
            (rowRect.bottom < -marginY || rowRect.top > viewH + marginY)
          ) {
            continue;
          }

          const booksRowRect = booksRow.getBoundingClientRect();
          const useRealRects = hasValidRect(rowRect) && hasValidRect(booksRowRect);
          const rowW = useRealRects
            ? booksRowRect.width
            : booksRow.clientWidth || bookshelf.clientWidth - 28 || 320;
          const plankBottom = useRealRects
            ? Math.max(22, Math.round(rowRect.bottom - booksRowRect.bottom - 2))
            : getPlankBottomFallback(isMobile);

          // ---------- タイプ1：本の上（on-book） ----------
          const spines = Array.from(booksRow.querySelectorAll('.book-spine'));
          const eligibleBooks = [];

          spines.forEach(function (sp, idx) {
            const spRect = sp.getBoundingClientRect();
            let spLeft;
            let spRight;
            let spBottomFromRow;
            let headroom;

            if (useRealRects && hasValidRect(spRect)) {
              spLeft = spRect.left - rowRect.left;
              spRight = spRect.right - rowRect.left;
              spBottomFromRow = rowRect.bottom - spRect.top - 2;
              headroom = spRect.top - booksRowRect.top;
            } else {
              const w = parseInt((sp.style && sp.style['--book-w']) || '40', 10) || 40;
              const h = parseInt((sp.style && sp.style['--book-h']) || '200', 10) || 200;
              const shelfH = isMobile ? 196 : 256;
              spLeft = 14 + idx * (w + 4);
              spRight = spLeft + w;
              spBottomFromRow = plankBottom + h - 2;
              headroom = shelfH - h;
            }

            if (headroom >= minHeadroom && spRight - spLeft >= 24) {
              eligibleBooks.push({
                idx: idx,
                el: sp,
                bookId: sp.dataset.bookId || 'b-' + idx,
                left: spLeft,
                right: spRight,
                center: (spLeft + spRight) / 2,
                bottom: Math.round(spBottomFromRow),
              });
            }
          });

          let gStart = 0;
          while (gStart < eligibleBooks.length) {
            let gEnd = gStart;
            while (
              gEnd + 1 < eligibleBooks.length &&
              eligibleBooks[gEnd + 1].idx === eligibleBooks[gEnd].idx + 1 &&
              Math.abs(eligibleBooks[gEnd + 1].bottom - eligibleBooks[gEnd].bottom) <= 16
            ) {
              gEnd += 1;
            }

            const span = eligibleBooks.slice(gStart, gEnd + 1);
            const spanLeft = span[0].left;
            const spanRight = span[span.length - 1].right;
            const spanWidth = spanRight - spanLeft;

            if (spanWidth >= 34) {
              const midItem = span[Math.floor(span.length / 2)];
              perches.push({
                key: bcId + ':on-book:' + r + ':' + midItem.bookId,
                type: 'on-book',
                hostEl: row,
                x: Math.round(midItem.center),
                bottom: midItem.bottom,
                walkMinX: Math.round(spanLeft + 18),
                walkMaxX: Math.round(spanRight - 18),
                bookRun: span,
                preferredPoses: ['sit', 'loaf', 'sleep', 'groom'],
              });
            }

            gStart = gEnd + 1;
          }

          // ---------- タイプ2：棚板の空きスペース（shelf-floor）＆ タイプ4：棚の縁（shelf-edge） ----------
          let usedRight = 14;
          const children = booksRow.children;
          for (let c = 0; c < children.length; c += 1) {
            const ch = children[c];
            if (ch.classList && ch.classList.contains('study-cat')) continue;
            if (ch.classList && ch.classList.contains('shelf-bookend')) continue;
            const cr = ch.getBoundingClientRect();
            if (useRealRects && hasValidRect(cr)) {
              usedRight = Math.max(usedRight, cr.right - rowRect.left);
            } else {
              const cw =
                parseInt((ch.style && (ch.style['--book-w'] || ch.style['--decor-w'])) || '40', 10) ||
                40;
              usedRight += cw + 5;
            }
          }

          const rightLimit = useRealRects
            ? booksRowRect.right - rowRect.left - (isMobile ? 8 : 14)
            : rowW - 14;
          const freeSpace = rightLimit - usedRight;

          if (freeSpace >= (isMobile ? 64 : 78)) {
            const floorX = Math.round(rightLimit - (isMobile ? 28 : 34));
            perches.push({
              key: bcId + ':shelf-floor:' + r,
              type: 'shelf-floor',
              hostEl: row,
              x: floorX,
              bottom: plankBottom,
              walkMinX: Math.round(usedRight + 26),
              walkMaxX: Math.round(rightLimit - 24),
              preferredPoses: ['sleep', 'sit', 'groom', 'loaf'],
            });
          } else if (freeSpace >= (isMobile ? 42 : 50)) {
            perches.push({
              key: bcId + ':shelf-edge:' + r,
              type: 'shelf-edge',
              hostEl: row,
              x: Math.round(usedRight + freeSpace / 2),
              bottom: plankBottom,
              walkMinX: Math.round(usedRight + 20),
              walkMaxX: Math.round(rightLimit - 18),
              preferredPoses: ['sit', 'loaf'],
            });
          }
        }
      }

      return perches;
    }

    function collectSafePerches() {
      const bookshelf = document.getElementById('bookshelf');
      if (!bookshelf || bookshelf.hidden) return [];

      const bookcases = bookshelf.querySelectorAll('.bookcase');
      if (bookcases.length === 0) return [];

      // まずビューポート付近の書架・棚段だけを軽量に走査
      const nearby = scanBookcasesForPerches(bookcases, bookshelf, true);
      if (nearby.length >= 6) return nearby;

      // 該当が少ない場合のみ全体をフォールバック走査
      return scanBookcasesForPerches(bookcases, bookshelf, false);
    }

    function pickNextPerch(perches, avoidKey, preferDifferentType) {
      if (perches.length === 0) return null;
      if (perches.length === 1) return perches[0];

      const withoutSame = avoidKey
        ? perches.filter(function (p) {
            return p.key !== avoidKey;
          })
        : perches;
      const basePool = withoutSame.length > 0 ? withoutSame : perches;

      // 4タイプの出現スポットをバランスよく巡回させる（本の上・棚板・天板・縁）
      const byType = {
        'on-book': [],
        'shelf-floor': [],
        'bookcase-top': [],
        'shelf-edge': [],
      };
      basePool.forEach(function (p) {
        if (byType[p.type]) byType[p.type].push(p);
      });

      let availableTypes = Object.keys(byType).filter(function (t) {
        return byType[t].length > 0;
      });
      if (preferDifferentType && currentPerch && availableTypes.length > 1) {
        const altTypes = availableTypes.filter(function (t) {
          return t !== currentPerch.type;
        });
        if (altTypes.length > 0) availableTypes = altTypes;
      }

      const chosenType = availableTypes[Math.floor(Math.random() * availableTypes.length)];
      const pool = byType[chosenType];
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function pickIdlePoseForPerch(perch, avoidPose) {
      const list = (perch && perch.preferredPoses) || ['sleep', 'sit', 'loaf', 'groom'];
      const filtered = avoidPose
        ? list.filter(function (p) {
            return p !== avoidPose;
          })
        : list;
      const pool = filtered.length > 0 ? filtered : list;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function showCatBubble(text, durationMs) {
      if (!bubbleEl) return;
      bubbleEl.textContent = text;
      bubbleEl.classList.add('is-visible');
      window.clearTimeout(bubbleTimer);
      bubbleTimer = window.setTimeout(function () {
        if (bubbleEl) bubbleEl.classList.remove('is-visible');
      }, durationMs || 1500);
    }

    function applyPose(pose, facingLeft) {
      currentPose = pose;
      if (!catEl) return;
      catEl.dataset.pose = pose;
      catEl.classList.remove(
        'study-cat--sleep',
        'study-cat--sit',
        'study-cat--loaf',
        'study-cat--groom',
        'study-cat--alert',
        'study-cat--stretch',
        'study-cat--walk',
        'study-cat--shadow-vanish'
      );
      catEl.classList.add('study-cat--' + pose);
      if (typeof facingLeft === 'boolean') {
        catEl.classList.toggle('is-facing-left', facingLeft);
      }

      const btn = catEl.querySelector('.study-cat-btn');
      if (btn) {
        btn.innerHTML = CAT_SVGS[pose] || CAT_SVGS.sit;
        btn.setAttribute(
          'aria-label',
          pose === 'sleep'
            ? '書斎の猫（居眠り中・タップで起き上がる）'
            : '書斎の猫（タップで反応・本棚を歩いて移動）'
        );
      }
    }

    function removeCatFromDOM() {
      clearSeqTimers();
      window.clearTimeout(idleTimer);
      idleTimer = null;
      window.clearTimeout(bubbleTimer);
      bubbleTimer = null;
      isAnimating = false;
      if (catEl && catEl.parentNode) {
        catEl.parentNode.removeChild(catEl);
      }
      catEl = null;
      bubbleEl = null;
    }

    function computeWalkDestination(perch, currentX) {
      const minX = perch.walkMinX;
      const maxX = perch.walkMaxX;
      const distRight = Math.max(0, maxX - currentX);
      const distLeft = Math.max(0, currentX - minX);

      // 移動可能な距離が大きい方向を優先（45〜110px）
      let dir = distRight >= distLeft ? 1 : -1;
      let avail = dir > 0 ? distRight : distLeft;

      if (avail < 18) {
        // 歩ける余白が狭いスポットでも少しだけ身をずらす
        const smallDist = Math.max(12, Math.min(28, avail || 16));
        const nextX = Math.round(currentX + dir * smallDist);
        return {
          x: nextX,
          bottom: resolveBottomAtX(perch, nextX),
          facingLeft: dir < 0,
          distance: smallDist,
        };
      }

      const step = Math.round(Math.min(avail, Math.max(45, Math.min(110, avail * 0.82))));
      const destX = Math.round(currentX + dir * step);
      return {
        x: destX,
        bottom: resolveBottomAtX(perch, destX),
        facingLeft: dir < 0,
        distance: step,
      };
    }

    function resolveBottomAtX(perch, x) {
      if (perch.type === 'on-book' && Array.isArray(perch.bookRun) && perch.bookRun.length > 0) {
        let closest = perch.bookRun[0];
        let bestDist = Math.abs(x - closest.center);
        for (let i = 1; i < perch.bookRun.length; i += 1) {
          const d = Math.abs(x - perch.bookRun[i].center);
          if (d < bestDist) {
            bestDist = d;
            closest = perch.bookRun[i];
          }
        }
        return closest.bottom;
      }
      return perch.bottom;
    }

    function moveCatSmoothly(dest, durationMs) {
      if (!catEl) return;
      catEl.style.setProperty('--cat-walk-ms', durationMs + 'ms');
      catEl.classList.add('is-cat-walking-move');
      catEl.style.left = dest.x + 'px';
      catEl.style.bottom = dest.bottom + 'px';
      if (currentPerch) {
        currentPerch.x = dest.x;
        currentPerch.bottom = dest.bottom;
      }
    }

    function finishShadowVanishAndRelocate(avoidKey) {
      if (!enabled) {
        isAnimating = false;
        return;
      }

      applyPose('shadow-vanish', false);
      if (catEl) {
        catEl.classList.remove('is-cat-walking-move', 'is-cat-hopping');
        catEl.classList.add('is-cat-vanishing');
      }

      const vanishMs = prefersReducedMotion() ? 120 : 720;
      const pauseMs = prefersReducedMotion() ? 80 : 650 + Math.floor(Math.random() * 550);

      scheduleSeq(function () {
        if (catEl && catEl.parentNode) {
          catEl.parentNode.removeChild(catEl);
        }
        catEl = null;
        bubbleEl = null;

        scheduleSeq(function () {
          isAnimating = false;
          if (!enabled) return;
          const freshPerches = collectSafePerches();
          const nextPerch = pickNextPerch(freshPerches, avoidKey, true);
          if (nextPerch) {
            mountAtPerch(nextPerch, pickIdlePoseForPerch(nextPerch), true);
          }
        }, pauseMs);
      }, vanishMs);
    }

    /**
     * パターンA：起き上がり → ぐーっと伸び → トコトコ歩く → 振り返って影に消える → 別棚へ再出現
     */
    function runPatternA(perch) {
      const wakeMsg = CAT_WHISPERS.wake[Math.floor(Math.random() * CAT_WHISPERS.wake.length)];
      playSoftCatTone('wake');
      showCatBubble(wakeMsg, 1300);

      if (currentPose === 'sleep' || currentPose === 'loaf') {
        applyPose('alert', false);
      }

      if (prefersReducedMotion()) {
        scheduleSeq(function () {
          finishShadowVanishAndRelocate(perch.key);
        }, 250);
        return;
      }

      // 0.35s：ぐーっと伸び
      scheduleSeq(function () {
        if (!catEl) return;
        applyPose('stretch', false);
      }, 350);

      // 1.0s：安全な方向へトコトコ歩行
      scheduleSeq(function () {
        if (!catEl) return;
        const dest = computeWalkDestination(perch, perch.x);
        const walkMs = Math.round(Math.max(850, Math.min(1350, dest.distance * 13)));
        applyPose('walk', dest.facingLeft);
        moveCatSmoothly(dest, walkMs);

        // 歩行完了後：一瞬だけ立ち止まって振り返り → 影溶け
        scheduleSeq(function () {
          if (!catEl) return;
          catEl.classList.remove('is-cat-walking-move');
          applyPose('alert', false);

          scheduleSeq(function () {
            finishShadowVanishAndRelocate(perch.key);
          }, 260);
        }, walkMs + 40);
      }, 1000);
    }

    /**
     * パターンB：びっくり小跳ね → 早足でトコトコ歩行 → 影に消える → 別棚へ再出現
     */
    function runPatternB(perch) {
      const hopMsg = CAT_WHISPERS.hop[Math.floor(Math.random() * CAT_WHISPERS.hop.length)];
      playSoftCatTone('hop');
      showCatBubble(hopMsg, 1100);
      applyPose('alert', false);

      if (prefersReducedMotion()) {
        scheduleSeq(function () {
          finishShadowVanishAndRelocate(perch.key);
        }, 220);
        return;
      }

      if (catEl) {
        catEl.classList.remove('is-cat-hopping');
        void catEl.offsetWidth;
        catEl.classList.add('is-cat-hopping');
      }

      scheduleSeq(function () {
        if (!catEl) return;
        catEl.classList.remove('is-cat-hopping');
        const dest = computeWalkDestination(perch, perch.x);
        const walkMs = Math.round(Math.max(750, Math.min(1100, dest.distance * 10.5)));
        applyPose('walk', dest.facingLeft);
        moveCatSmoothly(dest, walkMs);

        scheduleSeq(function () {
          if (!catEl) return;
          catEl.classList.remove('is-cat-walking-move');
          finishShadowVanishAndRelocate(perch.key);
        }, walkMs + 40);
      }, 380);
    }

    /**
     * パターンC：気まぐれにその場へ居座る（伸び or 毛づくろい＋ゴロゴロ…）
     */
    function runPatternC(perch) {
      const msg = CAT_WHISPERS.stay[Math.floor(Math.random() * CAT_WHISPERS.stay.length)];
      playSoftCatTone('stay');
      showCatBubble(msg, 1600);
      stayedLastTap = true;

      const stayPose = Math.random() < 0.5 ? 'stretch' : 'groom';
      applyPose(stayPose, false);

      scheduleSeq(function () {
        isAnimating = false;
        if (!catEl || !enabled) return;
        applyPose(pickIdlePoseForPerch(perch, stayPose), false);
        scheduleNextIdleBehavior();
      }, prefersReducedMotion() ? 200 : 1200);
    }

    function handleCatTap(event) {
      if (event) event.stopPropagation();
      if (!enabled || decorActive || !catEl || !currentPerch || isAnimating) return;

      window.clearTimeout(idleTimer);
      idleTimer = null;
      isAnimating = true;

      // 30%の確率でパターンC（居座り）。ただし連続居座りはせず2回目タップで確実に移動させる
      const roll = Math.random();
      if (!stayedLastTap && roll < 0.3) {
        runPatternC(currentPerch);
      } else {
        stayedLastTap = false;
        if (roll < 0.68 || currentPose === 'sleep') {
          runPatternA(currentPerch);
        } else {
          runPatternB(currentPerch);
        }
      }
    }

    function scheduleNextIdleBehavior() {
      window.clearTimeout(idleTimer);
      idleTimer = null;
      if (!enabled || (typeof document !== 'undefined' && document.hidden)) return;

      const delay = 22000 + Math.floor(Math.random() * 14000);
      idleTimer = window.setTimeout(function () {
        if (!enabled || decorActive || isAnimating || !catEl || !currentPerch) {
          scheduleNextIdleBehavior();
          return;
        }
        if (typeof document !== 'undefined' && document.hidden) return;

        cycleCount += 1;
        // 60〜90秒に1回ほど自発的にトコトコ歩いて別棚へ引っ越す
        if (cycleCount % 3 === 0) {
          isAnimating = true;
          runPatternA(currentPerch);
        } else {
          applyPose(pickIdlePoseForPerch(currentPerch, currentPose), false);
          scheduleNextIdleBehavior();
        }
      }, delay);
    }

    function mountAtPerch(perch, pose, animateAppear) {
      removeCatFromDOM();
      if (!enabled || !perch || !perch.hostEl) return;

      currentPerch = Object.assign({}, perch);
      stayedLastTap = false;

      const wrap = document.createElement('div');
      wrap.id = 'study-resident-cat';
      wrap.className =
        'study-cat study-cat--perch-' +
        perch.type +
        (decorActive ? ' is-cat-suppressed' : '') +
        (animateAppear ? ' is-cat-appearing' : '');
      wrap.dataset.perchKey = perch.key;
      wrap.dataset.perchType = perch.type;
      wrap.style.left = perch.x + 'px';
      wrap.style.bottom = perch.bottom + 'px';

      const bubble = document.createElement('span');
      bubble.className = 'study-cat-bubble';
      bubble.setAttribute('aria-hidden', 'true');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'study-cat-btn';
      btn.addEventListener('click', handleCatTap);

      wrap.appendChild(bubble);
      wrap.appendChild(btn);

      perch.hostEl.appendChild(wrap);
      catEl = wrap;
      bubbleEl = bubble;
      observeOffscreenPause(wrap);
      applyPose(pose || pickIdlePoseForPerch(perch), false);

      if (animateAppear) {
        scheduleSeq(function () {
          if (catEl === wrap) wrap.classList.remove('is-cat-appearing');
        }, 620);
      }

      scheduleNextIdleBehavior();
    }

    function refreshAfterBookshelfRender() {
      if (!enabled) {
        removeCatFromDOM();
        return;
      }
      const perches = collectSafePerches();
      if (perches.length === 0) {
        removeCatFromDOM();
        return;
      }

      const same =
        currentPerch &&
        perches.find(function (p) {
          return p.key === currentPerch.key;
        });

      const target = same || pickNextPerch(perches, '', false);
      const keepPose =
        same && ['sleep', 'sit', 'loaf', 'groom'].indexOf(currentPose) !== -1
          ? currentPose
          : pickIdlePoseForPerch(target);
      mountAtPerch(target, keepPose, !same);
    }

    function setEnabled(flag) {
      enabled = Boolean(flag);
      if (enabled) {
        refreshAfterBookshelfRender();
      } else {
        removeCatFromDOM();
      }
    }

    function setDecorModeActive(active) {
      decorActive = Boolean(active);
      if (decorActive && isAnimating) {
        clearSeqTimers();
        isAnimating = false;
      }
      if (catEl) {
        catEl.classList.toggle('is-cat-suppressed', decorActive);
      }
    }

    function handleVisibilityChange() {
      if (typeof document === 'undefined') return;
      if (document.hidden) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      } else if (enabled && catEl && !isAnimating) {
        scheduleNextIdleBehavior();
      }
    }

    return {
      refresh: refreshAfterBookshelfRender,
      setEnabled: setEnabled,
      setDecorModeActive: setDecorModeActive,
      handleVisibilityChange: handleVisibilityChange,
      collectSafePerches: collectSafePerches,
      isEnabled: function () {
        return enabled;
      },
      isAnimating: function () {
        return isAnimating;
      },
      getCurrentPose: function () {
        return currentPose;
      },
      getCurrentPerch: function () {
        return currentPerch ? Object.assign({}, currentPerch) : null;
      },
      getCurrentPerchKey: function () {
        return currentPerch ? currentPerch.key : '';
      },
      triggerPattern: function (pattern) {
        if (!enabled || decorActive || !catEl || !currentPerch || isAnimating) return false;
        window.clearTimeout(idleTimer);
        isAnimating = true;
        if (pattern === 'A') runPatternA(currentPerch);
        else if (pattern === 'B') runPatternB(currentPerch);
        else runPatternC(currentPerch);
        return true;
      },
    };
  })();

  // ==================== 2. 夜の書斎だけのシークレット演出「大小ふたつの月」 ====================
  const TwinMoons = (function () {
    let active = false;
    let moonsEl = null;
    let toastEl = null;
    let lampTriggerEl = null;
    let toastTimer = null;
    let lampTapTimes = [];

    const MOONS_SVG =
      '<svg viewBox="0 0 156 108" class="twin-moons-svg" aria-hidden="true">' +
      '  <defs>' +
      '    <radialGradient id="bigMoonGrad" cx="38%" cy="35%" r="68%">' +
      '      <stop offset="0%" stop-color="#fdfae7"/>' +
      '      <stop offset="68%" stop-color="#ebe5c8"/>' +
      '      <stop offset="100%" stop-color="#cbc7b2"/>' +
      '    </radialGradient>' +
      '    <radialGradient id="bigMoonHalo" cx="50%" cy="50%" r="50%">' +
      '      <stop offset="0%" stop-color="rgba(246,240,210,0.34)"/>' +
      '      <stop offset="55%" stop-color="rgba(220,224,208,0.1)"/>' +
      '      <stop offset="100%" stop-color="rgba(220,224,208,0)"/>' +
      '    </radialGradient>' +
      '    <radialGradient id="smallMoonGrad" cx="38%" cy="36%" r="68%">' +
      '      <stop offset="0%" stop-color="#b7cfb0"/>' +
      '      <stop offset="62%" stop-color="#87a680"/>' +
      '      <stop offset="100%" stop-color="#5d795a"/>' +
      '    </radialGradient>' +
      '    <radialGradient id="smallMoonHalo" cx="50%" cy="50%" r="50%">' +
      '      <stop offset="0%" stop-color="rgba(148,188,142,0.32)"/>' +
      '      <stop offset="60%" stop-color="rgba(126,166,120,0.08)"/>' +
      '      <stop offset="100%" stop-color="rgba(126,166,120,0)"/>' +
      '    </radialGradient>' +
      '  </defs>' +
      '  <circle class="moon-star moon-star-1" cx="18" cy="24" r="1.2" fill="#f3ebd2"/>' +
      '  <circle class="moon-star moon-star-2" cx="136" cy="20" r="1.05" fill="#e8eedf"/>' +
      '  <circle class="moon-star moon-star-3" cx="122" cy="76" r="1.15" fill="#f2ead0"/>' +
      '  <circle cx="58" cy="54" r="44" fill="url(#bigMoonHalo)"/>' +
      '  <circle cx="58" cy="54" r="23" fill="url(#bigMoonGrad)"/>' +
      '  <circle cx="51" cy="48" r="4.8" fill="rgba(148,142,122,0.16)"/>' +
      '  <circle cx="64" cy="60" r="6.2" fill="rgba(138,134,116,0.14)"/>' +
      '  <circle cx="65" cy="44" r="3.1" fill="rgba(142,138,120,0.13)"/>' +
      '  <circle cx="96" cy="40" r="22" fill="url(#smallMoonHalo)"/>' +
      '  <path class="small-green-moon" d="M96 30.8 C101.6 30.4, 105.6 34.4, 105.1 39.8 C104.6 45.2, 100.3 49.4, 94.8 49 C89.5 48.6, 86.2 44.3, 86.8 39.1 C87.4 33.9, 90.8 31.1, 96 30.8 Z" fill="url(#smallMoonGrad)"/>' +
      '  <ellipse cx="93.5" cy="38.2" rx="2.4" ry="1.8" fill="rgba(68,92,66,0.22)"/>' +
      '  <circle cx="99.2" cy="42.5" r="1.7" fill="rgba(62,86,60,0.2)"/>' +
      '</svg>';

    function ensureElements() {
      const headerEl = document.querySelector('.site-header');
      if (headerEl && !moonsEl) {
        moonsEl = document.createElement('div');
        moonsEl.id = 'secret-twin-moons';
        moonsEl.className = 'secret-twin-moons';
        moonsEl.setAttribute('aria-hidden', 'true');
        moonsEl.innerHTML = MOONS_SVG;
        headerEl.insertBefore(moonsEl, headerEl.firstChild);
        observeOffscreenPause(moonsEl);
      }

      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.id = 'gimmick-moon-toast';
        toastEl.className = 'gimmick-moon-toast';
        toastEl.setAttribute('role', 'status');
        toastEl.setAttribute('aria-live', 'polite');
        toastEl.setAttribute('aria-hidden', 'true');
        document.body.appendChild(toastEl);
      }

      const lampEl = document.querySelector('.night-pendant-lamp');
      if (lampEl && !lampTriggerEl) {
        lampTriggerEl = document.createElement('button');
        lampTriggerEl.type = 'button';
        lampTriggerEl.id = 'lamp-secret-trigger';
        lampTriggerEl.className = 'lamp-secret-trigger';
        lampTriggerEl.setAttribute('tabindex', '-1');
        lampTriggerEl.setAttribute('aria-hidden', 'true');
        lampTriggerEl.addEventListener('click', handleLampTap);
        lampEl.appendChild(lampTriggerEl);
      }
    }

    function showMoonToast(text) {
      ensureElements();
      if (!toastEl) return;
      toastEl.textContent = text;
      toastEl.classList.add('is-visible');
      toastEl.setAttribute('aria-hidden', 'false');

      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () {
        if (toastEl) {
          toastEl.classList.remove('is-visible');
          toastEl.setAttribute('aria-hidden', 'true');
        }
      }, 3000);
    }

    function activate(showWhisper) {
      if (!isNightTheme()) return false;
      ensureElements();
      const wasActive = active;
      active = true;
      if (moonsEl) {
        moonsEl.classList.add('is-moons-visible');
      }
      if (!wasActive && showWhisper !== false) {
        showMoonToast('空を見上げると、月がふたつ浮かんでいた。');
      }
      window.dispatchEvent(new CustomEvent('bookshelf:secretDiscovered', { detail: { id: 'two-moons' } }));
      return true;
    }

    function deactivate() {
      active = false;
      lampTapTimes = [];
      if (moonsEl) {
        moonsEl.classList.remove('is-moons-visible');
      }
      if (toastEl) {
        window.clearTimeout(toastTimer);
        toastEl.classList.remove('is-visible');
        toastEl.setAttribute('aria-hidden', 'true');
      }
    }

    function handleLampTap(event) {
      if (event) event.stopPropagation();
      if (!isNightTheme()) return;

      const now = Date.now();
      lampTapTimes = lampTapTimes.filter(function (ts) {
        return now - ts <= LAMP_TAP_WINDOW_MS;
      });
      lampTapTimes.push(now);

      if (lampTapTimes.length >= LAMP_TAP_TARGET) {
        lampTapTimes = [];
        if (active) {
          deactivate();
        } else {
          activate(true);
        }
      }
    }

    function handleModalClosed(event) {
      if (!isNightTheme()) return;
      const book = event && event.detail ? event.detail.book : null;
      if (!book || !book.title) return;
      if (/1Q84/i.test(String(book.title))) {
        window.setTimeout(function () {
          if (isNightTheme()) {
            activate(true);
          }
        }, 320);
      }
    }

    function handleThemeChanged(event) {
      const theme = event && event.detail ? event.detail.theme : '';
      if (theme !== 'night') {
        deactivate();
      }
    }

    function init() {
      ensureElements();
      window.addEventListener('bookshelf:modalClosed', handleModalClosed);
      window.addEventListener('bookshelf:themeChanged', handleThemeChanged);
    }

    return {
      init: init,
      activate: activate,
      deactivate: deactivate,
      isActive: function () {
        return active;
      },
    };
  })();

  // ==================== 初期化・疎結合イベント購読 ====================
  function init() {
    TwinMoons.init();

    window.addEventListener('bookshelf:rendered', function () {
      StudyCat.refresh();
    });

    window.addEventListener('bookshelf:decorModeChanged', function (event) {
      const active = Boolean(event && event.detail && event.detail.active);
      StudyCat.setDecorModeActive(active);
    });

    window.addEventListener('gimmicks:catSettingChanged', function (event) {
      const enabled = Boolean(event && event.detail && event.detail.enabled);
      StudyCat.setEnabled(enabled);
    });

    document.addEventListener('visibilitychange', function () {
      document.documentElement.classList.toggle('is-page-hidden', Boolean(document.hidden));
      StudyCat.handleVisibilityChange();
    });

    // 横幅が実際に変わったときだけ再計測（スマホURLバー開閉のresize暴発を防止）
    let lastWindowWidth = window.innerWidth;
    let catResizeTimer = null;
    window.addEventListener(
      'resize',
      function () {
        const nextWidth = window.innerWidth;
        if (nextWidth === lastWindowWidth) return;
        lastWindowWidth = nextWidth;

        window.clearTimeout(catResizeTimer);
        catResizeTimer = window.setTimeout(function () {
          if (!StudyCat.isAnimating()) {
            StudyCat.refresh();
          }
        }, 240);
      },
      { passive: true }
    );

    StudyCat.refresh();
  }

  window.MURAKAMI_GIMMICKS = {
    cat: StudyCat,
    moons: TwinMoons,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
