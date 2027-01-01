/**
 * 村上春樹 全著作年表 — 書斎の隠しギミック＆演出
 * 1. 本棚に住み着く「書斎の猫」（居眠り・尻尾揺らし・耳ピクの3ポーズ、タップ反応＆別棚移動、ON/OFF保存）
 * 2. 夜の書斎だけのシークレット演出「大小ふたつの月」（『1Q84』読後トリガー／ランプ5連タップトリガー）
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'murakami_bookshelf_gimmicks';
  const LAMP_TAP_TARGET = 5;
  const LAMP_TAP_WINDOW_MS = 2500;

  // ==================== 共有設定読み込み ====================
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

  // ==================== 1. 本棚に住み着く「書斎の猫」 ====================
  const CAT_SVGS = {
    // ポーズ1：丸くなって居眠り（呼吸＋極小の z）
    sleep:
      '<svg viewBox="0 0 68 44" class="study-cat-svg study-cat-svg--sleep" aria-hidden="true">' +
      '  <ellipse cx="34" cy="41.5" rx="24" ry="2.2" fill="rgba(10,5,2,0.38)"/>' +
      '  <g class="cat-zzz-group" fill="currentColor">' +
      '    <text class="cat-zzz cat-zzz-1" x="45" y="16" font-size="8.5" font-family="serif">z</text>' +
      '    <text class="cat-zzz cat-zzz-2" x="52" y="10" font-size="7" font-family="serif">z</text>' +
      '  </g>' +
      '  <g class="cat-sleep-body">' +
      '    <path d="M12 39 C10 26, 20 18, 35 19 C48 20, 56 27, 56 37 C56 40.5, 48 41.5, 34 41.5 C20 41.5, 13 41, 12 39 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1.1"/>' +
      '    <path d="M14 38 C22 42.5, 44 42.5, 53 38.5 C57 36.8, 57 33.5, 52 33.5" fill="none" stroke="#252124" stroke-width="3.6" stroke-linecap="round"/>' +
      '    <path d="M17 25 L15 16 L23 21 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <path d="M29 24 L31 15.5 L24 20.5 Z" fill="#1b181a" stroke="#0b090a" stroke-width="0.95" stroke-linejoin="round"/>' +
      '    <ellipse cx="23" cy="29.5" rx="9.5" ry="7.6" fill="#201d1f" stroke="#0b090a" stroke-width="1"/>' +
      '    <path d="M17.5 29.8 Q19.6 31.4 21.6 29.8 M24.2 29.8 Q26.2 31.4 28.2 29.8" fill="none" stroke="#b5945b" stroke-width="1.05" stroke-linecap="round" opacity="0.8"/>' +
      '    <path d="M14 31.2 L9 30.8 M14.2 33 L9.5 33.5" stroke="#5e565a" stroke-width="0.75" stroke-linecap="round" opacity="0.75"/>' +
      '  </g>' +
      '</svg>',

    // ポーズ2：座って尻尾を棚の縁から垂らして揺らす
    sit:
      '<svg viewBox="0 0 60 64" class="study-cat-svg study-cat-svg--sit" aria-hidden="true">' +
      '  <ellipse cx="30" cy="61.6" rx="17" ry="2.1" fill="rgba(10,5,2,0.4)"/>' +
      '  <g class="cat-sit-tail">' +
      '    <path d="M40 58 C51 58, 53 67, 48 75 C46 78, 49 81, 46 83" fill="none" stroke="#1a1719" stroke-width="4.2" stroke-linecap="round"/>' +
      '  </g>' +
      '  <path d="M18 60 C17 48, 19 35, 24 27 C27 23, 35 23, 38 28 C42 36, 43 49, 41 60 Z" fill="#1d1a1c" stroke="#0b090a" stroke-width="1.1"/>' +
      '  <ellipse cx="24.5" cy="60.2" rx="4.2" ry="2.3" fill="#231f22"/>' +
      '  <ellipse cx="34.5" cy="60.2" rx="4.2" ry="2.3" fill="#231f22"/>' +
      '  <g class="cat-head-group">' +
      '    <path d="M21 15 L19 5.5 L27 11.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <path d="M39 15 L41 5.5 L33 11.5 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <ellipse cx="30" cy="18.5" rx="10.8" ry="9.2" fill="#201d1f" stroke="#0b090a" stroke-width="1.1"/>' +
      '    <g class="cat-blink-eyes">' +
      '      <ellipse cx="25.8" cy="18.2" rx="2.3" ry="1.6" fill="#e5b54f"/>' +
      '      <ellipse cx="34.2" cy="18.2" rx="2.3" ry="1.6" fill="#e5b54f"/>' +
      '      <ellipse cx="25.8" cy="18.2" rx="0.7" ry="1.4" fill="#141112"/>' +
      '      <ellipse cx="34.2" cy="18.2" rx="0.7" ry="1.4" fill="#141112"/>' +
      '    </g>' +
      '    <polygon points="29,21.2 31,21.2 30,22.5" fill="#825f62"/>' +
      '    <path d="M20 20.5 L13.5 19.8 M20 22.3 L14 22.8 M40 20.5 L46.5 19.8 M40 22.3 L46 22.8" stroke="#625a5e" stroke-width="0.75" stroke-linecap="round" opacity="0.75"/>' +
      '  </g>' +
      '</svg>',

    // ポーズ3：耳をピクッと動かして辺りを見る
    alert:
      '<svg viewBox="0 0 64 58" class="study-cat-svg study-cat-svg--alert" aria-hidden="true">' +
      '  <ellipse cx="32" cy="55.8" rx="19" ry="2.1" fill="rgba(10,5,2,0.4)"/>' +
      '  <path d="M44 52 C53 50, 56 42, 52 36" fill="none" stroke="#1a1719" stroke-width="3.8" stroke-linecap="round"/>' +
      '  <path d="M16 54 C16 42, 20 31, 28 27 C34 25, 42 29, 44 38 C46 45, 46 51, 44 54 Z" fill="#1d1a1c" stroke="#0b090a" stroke-width="1.1"/>' +
      '  <ellipse cx="22" cy="54.2" rx="4.5" ry="2.3" fill="#231f22"/>' +
      '  <ellipse cx="31.5" cy="54.2" rx="4.5" ry="2.3" fill="#231f22"/>' +
      '  <g class="cat-alert-head">' +
      '    <path class="cat-ear-left" d="M19 16 L16.5 5.5 L25.5 12 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <path class="cat-ear-right" d="M36.5 15.5 L39 5.5 L30.5 12 Z" fill="#1c191b" stroke="#0b090a" stroke-width="1" stroke-linejoin="round"/>' +
      '    <ellipse cx="27.5" cy="19.5" rx="10.8" ry="9" fill="#201d1f" stroke="#0b090a" stroke-width="1.1"/>' +
      '    <g class="cat-blink-eyes">' +
      '      <ellipse cx="23.2" cy="19" rx="2.4" ry="1.8" fill="#ebb950"/>' +
      '      <ellipse cx="31.8" cy="19" rx="2.4" ry="1.8" fill="#ebb950"/>' +
      '      <ellipse cx="22.8" cy="19" rx="0.8" ry="1.5" fill="#141112"/>' +
      '      <ellipse cx="31.4" cy="19" rx="0.8" ry="1.5" fill="#141112"/>' +
      '      <circle cx="22.3" cy="18.4" r="0.55" fill="#fff7de"/>' +
      '      <circle cx="30.9" cy="18.4" r="0.55" fill="#fff7de"/>' +
      '    </g>' +
      '    <polygon points="26.5,22 28.5,22 27.5,23.2" fill="#825f62"/>' +
      '  </g>' +
      '</svg>',
  };

  const CAT_WHISPERS = {
    wake: ['ふぁあ…', 'にゃ…', 'ん…'],
    pet: ['ゴロゴロ…', 'にゃ…', 'くぅ…', 'みゃあ…'],
  };

  const StudyCat = (function () {
    let enabled = loadCatEnabled();
    let decorActive = false;
    let currentPose = 'sleep';
    let currentPerchKey = '';
    let catEl = null;
    let bubbleEl = null;
    let idleTimer = null;
    let bubbleTimer = null;
    let lastTapTime = 0;
    let cycleCount = 0;
    let audioCtx = null;

    function playSoftCatTone(isWake) {
      // サイト効果音がONのときだけ極小の柔らかい鳴き声風トーンを鳴らす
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
        if (isWake) {
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
          osc.frequency.exponentialRampToValueAtTime(480, now + 0.22);
        } else {
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(590, now + 0.07);
          osc.frequency.exponentialRampToValueAtTime(410, now + 0.19);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.022, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      } catch (_err) {}
    }

    function measureRowUsedWidth(booksRow) {
      let total = 0;
      const children = booksRow.children;
      for (let i = 0; i < children.length; i += 1) {
        const ch = children[i];
        if (ch.classList && ch.classList.contains('study-cat')) continue;
        const styleW =
          (ch.style && (ch.style['--book-w'] || ch.style['--decor-w'])) || '';
        const parsed = parseInt(styleW, 10);
        const w = Number.isFinite(parsed) && parsed > 0 ? parsed : ch.offsetWidth || 38;
        total += w + 5;
      }
      return total;
    }

    function collectSafePerches() {
      const bookshelf = document.getElementById('bookshelf');
      if (!bookshelf || bookshelf.hidden) return [];

      const perches = [];
      const bookcases = bookshelf.querySelectorAll('.bookcase');

      for (let i = 0; i < bookcases.length; i += 1) {
        const bc = bookcases[i];
        const bcId = bc.id || 'bc-' + i;

        // 候補1：棚板右端の空きスペース（本や配置済み小物と重ならない74px以上の余白）
        const rows = bc.querySelectorAll('.shelf-row');
        for (let r = 0; r < rows.length; r += 1) {
          const row = rows[r];
          const booksRow = row.querySelector('.shelf-books');
          if (!booksRow) continue;

          const availableW = booksRow.clientWidth || bookshelf.clientWidth - 50 || 320;
          const usedW = measureRowUsedWidth(booksRow);
          const remaining = availableW - usedW;

          if (remaining >= 76) {
            perches.push({
              key: bcId + ':plank:' + r,
              hostEl: row,
              type: 'plank',
            });
          }
        }

        // 候補2：書架ヘッダーの上端（棚の上の縁）— スマホ幅でも重ならない安全スポット
        const crown = bc.querySelector('.bookcase-crown');
        if (crown) {
          perches.push({
            key: bcId + ':crown',
            hostEl: crown,
            type: 'crown',
          });
        }
      }

      return perches;
    }

    function pickPerch(perches, avoidKey) {
      if (perches.length === 0) return null;
      if (perches.length === 1) return perches[0];

      const filtered = avoidKey
        ? perches.filter(function (p) {
            return p.key !== avoidKey;
          })
        : perches;
      const pool = filtered.length > 0 ? filtered : perches;

      // 棚板の空きスペースがあれば少し優先的に選ぶ（70%の確率で棚板右端、なければ上端）
      const plankPool = pool.filter(function (p) {
        return p.type === 'plank';
      });
      const chosenPool = plankPool.length > 0 && Math.random() < 0.7 ? plankPool : pool;
      return chosenPool[Math.floor(Math.random() * chosenPool.length)];
    }

    function pickRandomPose(avoidPose) {
      const poses = ['sleep', 'sit', 'alert'];
      const candidates = avoidPose
        ? poses.filter(function (p) {
            return p !== avoidPose;
          })
        : poses;
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    function showCatBubble(text) {
      if (!bubbleEl) return;
      bubbleEl.textContent = text;
      bubbleEl.classList.add('is-visible');
      window.clearTimeout(bubbleTimer);
      bubbleTimer = window.setTimeout(function () {
        if (bubbleEl) bubbleEl.classList.remove('is-visible');
      }, 1500);
    }

    function applyPoseToElement(pose) {
      currentPose = pose;
      if (!catEl) return;
      catEl.dataset.pose = pose;
      catEl.classList.remove('study-cat--sleep', 'study-cat--sit', 'study-cat--alert');
      catEl.classList.add('study-cat--' + pose);

      const btn = catEl.querySelector('.study-cat-btn');
      if (btn) {
        btn.innerHTML = CAT_SVGS[pose] || CAT_SVGS.sit;
        btn.setAttribute(
          'aria-label',
          pose === 'sleep'
            ? '書斎の猫（居眠り中・タップで起きる）'
            : '書斎の猫（タップで反応・別の棚へ移動）'
        );
      }
    }

    function removeCatFromDOM() {
      window.clearTimeout(idleTimer);
      idleTimer = null;
      window.clearTimeout(bubbleTimer);
      bubbleTimer = null;
      if (catEl && catEl.parentNode) {
        catEl.parentNode.removeChild(catEl);
      }
      catEl = null;
      bubbleEl = null;
    }

    function scheduleNextIdleBehavior() {
      window.clearTimeout(idleTimer);
      if (!enabled) return;

      const delay = 20000 + Math.floor(Math.random() * 14000);
      idleTimer = window.setTimeout(function () {
        if (!enabled || decorActive || !catEl) {
          scheduleNextIdleBehavior();
          return;
        }
        cycleCount += 1;
        if (cycleCount % 3 === 0) {
          relocateCat(true);
        } else {
          applyPoseToElement(pickRandomPose(currentPose));
          scheduleNextIdleBehavior();
        }
      }, delay);
    }

    function mountAtPerch(perch, pose, animateAppear) {
      removeCatFromDOM();
      if (!enabled || !perch || !perch.hostEl) return;

      currentPerchKey = perch.key;
      const wrap = document.createElement('div');
      wrap.id = 'study-resident-cat';
      wrap.className =
        'study-cat study-cat--perch-' +
        perch.type +
        (decorActive ? ' is-cat-suppressed' : '') +
        (animateAppear ? ' is-cat-appearing' : '');
      wrap.dataset.perchKey = perch.key;
      wrap.dataset.perchType = perch.type;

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
      applyPoseToElement(pose || pickRandomPose());

      if (animateAppear) {
        window.setTimeout(function () {
          if (catEl === wrap) wrap.classList.remove('is-cat-appearing');
        }, 480);
      }

      scheduleNextIdleBehavior();
    }

    function relocateCat(silent) {
      if (!enabled) return;
      const perches = collectSafePerches();
      if (perches.length === 0) {
        removeCatFromDOM();
        return;
      }

      const nextPerch = pickPerch(perches, currentPerchKey);
      if (!nextPerch) return;

      if (catEl) {
        const oldEl = catEl;
        oldEl.classList.add('is-cat-vanishing');
        window.setTimeout(function () {
          if (!enabled) return;
          const freshPerches = collectSafePerches();
          const target =
            freshPerches.find(function (p) {
              return p.key === nextPerch.key;
            }) || pickPerch(freshPerches, currentPerchKey);
          mountAtPerch(target, pickRandomPose(), true);
          if (!silent) {
            showCatBubble('…');
          }
        }, 300);
      } else {
        mountAtPerch(nextPerch, pickRandomPose(), true);
      }
    }

    function handleCatTap(event) {
      if (event) event.stopPropagation();
      if (!enabled || decorActive || !catEl) return;

      const now = Date.now();
      const isQuickSecondTap = now - lastTapTime < 4500;
      lastTapTime = now;

      if (currentPose === 'sleep') {
        playSoftCatTone(true);
        applyPoseToElement(Math.random() < 0.5 ? 'alert' : 'sit');
        catEl.classList.remove('is-cat-stretching');
        void catEl.offsetWidth;
        catEl.classList.add('is-cat-stretching');
        const msg = CAT_WHISPERS.wake[Math.floor(Math.random() * CAT_WHISPERS.wake.length)];
        showCatBubble(msg);
        window.setTimeout(function () {
          if (catEl) catEl.classList.remove('is-cat-stretching');
        }, 650);
        return;
      }

      // 起きているときに再タップ（または気まぐれ）で別の棚へ影のように移動
      if (isQuickSecondTap || Math.random() < 0.5) {
        playSoftCatTone(false);
        relocateCat(false);
      } else {
        playSoftCatTone(false);
        catEl.classList.remove('is-cat-stretching');
        void catEl.offsetWidth;
        catEl.classList.add('is-cat-stretching');
        const msg = CAT_WHISPERS.pet[Math.floor(Math.random() * CAT_WHISPERS.pet.length)];
        showCatBubble(msg);
        window.setTimeout(function () {
          if (catEl) catEl.classList.remove('is-cat-stretching');
        }, 650);
      }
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

      // 以前と同じ場所が残っていれば維持、なければ新しい空きスペースへ
      const same = perches.find(function (p) {
        return p.key === currentPerchKey;
      });
      mountAtPerch(same || pickPerch(perches, ''), currentPose || 'sleep', !same);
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
      if (catEl) {
        catEl.classList.toggle('is-cat-suppressed', decorActive);
      }
    }

    return {
      refresh: refreshAfterBookshelfRender,
      setEnabled: setEnabled,
      setDecorModeActive: setDecorModeActive,
      relocate: function () {
        relocateCat(false);
      },
      isEnabled: function () {
        return enabled;
      },
      getCurrentPose: function () {
        return currentPose;
      },
      getCurrentPerchKey: function () {
        return currentPerchKey;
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

    // script.js が先に描画を済ませていても初回配置を確実に実行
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
