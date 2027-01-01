/**
 * 村上春樹 全著作年表 — 書斎の小物 シークレット・ペアリング機能（全11種類）
 *
 * 【本 × 小物】8種類:
 * 1. sheep-star       : 羊の置物 × 『羊をめぐる冒険』
 * 2. whiskey-islay    : ウイスキーグラス × 『ウィスキー／ウイスキー』
 * 3. windup-chronicle : ぜんまい鳥の置物 × 『ねじまき鳥クロニクル』
 * 4. bell-commendatore: 真鍮の小さな鈴 × 『騎士団長殺し』
 * 5. unicorn-dream    : 白磁の一角獣 × 『世界の終りとハードボイルド・ワンダーランド』／『街とその不確かな壁』
 * 6. cassette-memory  : カセットテープ × 『ノルウェイの森』／『国境の南、太陽の西』／『スプートニクの恋人』／『海辺のカフカ』
 * 7. jazz-session     : LPレコード／ミニ蓄音機 × 『ポートレイト・イン・ジャズ』／『ジャズ』／『小澤征爾』／『意味がなければスイングはない』
 * 8. hourglass-time   : 真鍮の砂時計 × 『1Q84』／『アフターダーク』
 *
 * 【小物 × 小物】3種類:
 * 9.  typewriter-coffee: タイプライター × ブレンドコーヒー
 * 10. coffee-donut     : ブレンドコーヒー × 小皿のドーナツ
 * 11. cat-jazz         : 黒猫（ピーター） × LPレコード／ミニ蓄音機
 *
 * パフォーマンス設計:
 * - bookshelf:rendered 時のみ判定（配置済み小物が0個なら即座に終了）
 * - 常駐アニメは transform / opacity のみ、既存 IntersectionObserver (.is-offscreen-paused) で画面外停止
 * - Web Audio ノードは再生後に必ず stop/disconnect し、無音時は AudioContext を自動 suspend
 */
(function () {
  'use strict';

  const SOUND_STORAGE_KEY = 'murakami_bookshelf_sound_v1';

  // ==================== 全11種類のペアリング定義（優先度順：本×小物 → 小物×小物） ====================
  const PAIRINGS = [
    {
      id: 'sheep-star',
      kind: 'book-decor',
      decorIds: ['sheep'],
      bookKeywords: ['羊をめぐる冒険'],
      message: '背中の星形の斑紋が、静かに灯った。',
    },
    {
      id: 'whiskey-islay',
      kind: 'book-decor',
      decorIds: ['whiskey'],
      bookKeywords: ['ウィスキー', 'ウイスキー'],
      message: 'アイラ島の潮風の匂いがする。',
    },
    {
      id: 'windup-chronicle',
      kind: 'book-decor',
      decorIds: ['windup-bird'],
      bookKeywords: ['ねじまき鳥クロニクル'],
      message: '世界のねじが、ほんの少し巻かれたようだ。',
    },
    {
      id: 'bell-commendatore',
      kind: 'book-decor',
      decorIds: ['brass-bell'],
      bookKeywords: ['騎士団長殺し'],
      message: 'どこかで、小さな鈴の音が応えた。',
    },
    {
      id: 'unicorn-dream',
      kind: 'book-decor',
      decorIds: ['unicorn-statue'],
      bookKeywords: ['世界の終りとハードボイルド・ワンダーランド', '街とその不確かな壁'],
      message: '古い夢の気配が、棚のあいだに漂っている。',
    },
    {
      id: 'cassette-memory',
      kind: 'book-decor',
      decorIds: ['cassette-tape'],
      bookKeywords: ['ノルウェイの森', '国境の南、太陽の西', 'スプートニクの恋人', '海辺のカフカ'],
      message: '懐かしいメロディが、遠くから流れてくる。',
    },
    {
      id: 'jazz-session',
      kind: 'book-decor',
      decorIds: ['jazz-lp', 'lp-record', 'gramophone'],
      bookKeywords: ['ポートレイト・イン・ジャズ', 'ジャズ', '小澤征爾', '意味がなければスイングはない'],
      message: '静かなベースラインが書斎に満ちていく。',
    },
    {
      id: 'hourglass-time',
      kind: 'book-decor',
      decorIds: ['hourglass'],
      bookKeywords: ['1Q84', 'アフターダーク'],
      message: 'ここでは、時間の流れが少しだけ違っている。',
    },
    {
      id: 'typewriter-coffee',
      kind: 'decor-decor',
      groupA: ['typewriter'],
      groupB: ['coffee'],
      message: '深夜の書斎で、新しい物語が打たれている。',
    },
    {
      id: 'coffee-donut',
      kind: 'decor-decor',
      groupA: ['coffee'],
      groupB: ['donut-plate'],
      message: 'コーヒーとドーナツ。完璧な午後の組み合わせだ。',
    },
    {
      id: 'cat-jazz',
      kind: 'decor-decor',
      groupA: ['black-cat'],
      groupB: ['jazz-lp', 'lp-record', 'gramophone'],
      message: 'ピーター・キャットの夜が、静かにはじまる。',
    },
  ];

  const PAIRING_MAP = new Map();
  PAIRINGS.forEach(function (p) {
    PAIRING_MAP.set(p.id, p);
  });

  // ==================== 状態 ====================
  let bookTitleMap = null;
  let activePairMap = new Map(); // instanceId -> pairId
  let pendingUserAction = null; // { action: 'add'|'relocate', instanceId, itemId }
  let pairToastEl = null;
  let pairToastTimer = null;

  let audioCtx = null;
  let activeAudioVoices = 0;
  let audioSuspendTimer = null;

  // ==================== ヘルパー ====================
  function ensureBookTitleMap() {
    if (bookTitleMap && bookTitleMap.size > 0) return bookTitleMap;
    bookTitleMap = new Map();
    const list = window.MURAKAMI_BOOKS || [];
    for (let i = 0; i < list.length; i += 1) {
      const b = list[i];
      if (b && b.id && typeof b.title === 'string') {
        bookTitleMap.set(b.id, b.title);
      }
    }
    return bookTitleMap;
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

  function titleMatchesKeywords(title, keywords) {
    if (!title || !keywords) return false;
    for (let i = 0; i < keywords.length; i += 1) {
      if (title.indexOf(keywords[i]) !== -1) return true;
    }
    return false;
  }

  function matchesDecorItem(itemId, allowedList) {
    return Boolean(itemId && allowedList && allowedList.indexOf(itemId) !== -1);
  }

  // ==================== Web Audio API 専用効果音（11種・ノード完全破棄＋自動 suspend） ====================
  function acquireAudioContext() {
    if (!isSoundEnabled() || document.hidden) return null;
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

  function scheduleCleanup(nodes, durationMs) {
    activeAudioVoices += 1;
    let cleaned = false;
    window.setTimeout(function () {
      if (cleaned) return;
      cleaned = true;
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
      activeAudioVoices = Math.max(0, activeAudioVoices - 1);
      if (activeAudioVoices === 0 && audioCtx && audioCtx.state === 'running') {
        if (audioSuspendTimer) window.clearTimeout(audioSuspendTimer);
        audioSuspendTimer = window.setTimeout(function () {
          audioSuspendTimer = null;
          if (
            activeAudioVoices === 0 &&
            audioCtx &&
            audioCtx.state === 'running' &&
            typeof audioCtx.suspend === 'function'
          ) {
            audioCtx.suspend().catch(function () {});
          }
        }, 320);
      }
    }, durationMs);
  }

  function playPairingSound(pairId) {
    const ctx = acquireAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.015;
    const nodes = [];

    try {
      if (pairId === 'sheep-star') {
        // 澄んだ小さな高音の煌めき（柔らかなサイン波2音和音）
        [
          { freq: 1760, delay: 0, amp: 0.042, dur: 0.68 },
          { freq: 2217.5, delay: 0.09, amp: 0.036, dur: 0.85 },
        ].forEach(function (n) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(n.freq, now + n.delay);
          gain.gain.setValueAtTime(0.0001, now + n.delay);
          gain.gain.linearRampToValueAtTime(n.amp, now + n.delay + 0.016);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.delay);
          osc.stop(now + n.delay + n.dur + 0.04);
          nodes.push(osc, gain);
        });
        scheduleCleanup(nodes, 1050);
      } else if (pairId === 'whiskey-islay') {
        // 氷がグラスに当たる「カラン……」音
        [
          { freq: 2480, delay: 0, amp: 0.036, dur: 0.24 },
          { freq: 3680, delay: 0.004, amp: 0.022, dur: 0.18 },
          { freq: 2920, delay: 0.09, amp: 0.03, dur: 0.3 },
          { freq: 4460, delay: 0.095, amp: 0.016, dur: 0.22 },
        ].forEach(function (n) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(n.freq, now + n.delay);
          gain.gain.setValueAtTime(0.0001, now + n.delay);
          gain.gain.linearRampToValueAtTime(n.amp, now + n.delay + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.delay);
          osc.stop(now + n.delay + n.dur + 0.03);
          nodes.push(osc, gain);
        });
        scheduleCleanup(nodes, 520);
      } else if (pairId === 'windup-chronicle') {
        // 小さく乾いた「ギィ…」というぜんまい音
        const dur = 0.38;
        const sr = ctx.sampleRate || 44100;
        const len = Math.max(1, Math.floor(sr * (dur + 0.06)));
        const buf = ctx.createBuffer(1, len, sr);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) ch[i] = Math.random() * 2 - 1;

        const src = ctx.createBufferSource();
        src.buffer = buf;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.setValueAtTime(6.8, now);
        bp.frequency.setValueAtTime(2150, now);
        bp.frequency.exponentialRampToValueAtTime(2950, now + dur * 0.65);
        bp.frequency.exponentialRampToValueAtTime(2400, now + dur);

        const am = ctx.createGain();
        am.gain.setValueAtTime(0.55, now);
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(29, now);
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0.45, now);
        lfo.connect(depth);
        depth.connect(am.gain);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.08, now + 0.03);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(bp);
        bp.connect(am);
        am.connect(env);
        env.connect(ctx.destination);

        src.start(now);
        src.stop(now + dur + 0.04);
        lfo.start(now);
        lfo.stop(now + dur + 0.04);
        nodes.push(src, bp, am, lfo, depth, env);
        scheduleCleanup(nodes, 560);
      } else if (pairId === 'bell-commendatore') {
        // 澄んだ小さな鈴の音「チリン…」1回
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(4800, now);
        lpf.connect(ctx.destination);
        nodes.push(lpf);

        [
          { freq: 2560, amp: 0.052, dur: 1.25 },
          { freq: 2560 * 2.76, amp: 0.018, dur: 0.8 },
          { freq: 2560 * 1.503, amp: 0.014, dur: 0.98 },
        ].forEach(function (p) {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(Math.min(p.freq, 12000), now);
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(p.amp, now + 0.006);
          env.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
          osc.connect(env);
          env.connect(lpf);
          osc.start(now);
          osc.stop(now + p.dur + 0.04);
          nodes.push(osc, env);
        });
        scheduleCleanup(nodes, 1400);
      } else if (pairId === 'unicorn-dream') {
        // 柔らかく澄んだガラスハープ風の1音
        [
          { freq: 1568, amp: 0.044, dur: 1.3 },
          { freq: 3136, amp: 0.014, dur: 0.95 },
        ].forEach(function (p) {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(p.freq, now);
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(p.amp, now + 0.045);
          env.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
          osc.connect(env);
          env.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + p.dur + 0.04);
          nodes.push(osc, env);
        });
        scheduleCleanup(nodes, 1450);
      } else if (pairId === 'cassette-memory') {
        // カセットデッキの小さな「カチャッ」という軽いメカニカル音
        [
          { offset: 0, freqA: 980, freqB: 320, dur: 0.032, amp: 0.045 },
          { offset: 0.072, freqA: 1420, freqB: 540, dur: 0.042, amp: 0.05 },
        ].forEach(function (c) {
          const osc = ctx.createOscillator();
          const bp = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(c.freqA, now + c.offset);
          osc.frequency.exponentialRampToValueAtTime(c.freqB, now + c.offset + c.dur);
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1100, now + c.offset);
          bp.Q.setValueAtTime(1.4, now + c.offset);
          gain.gain.setValueAtTime(0.0001, now + c.offset);
          gain.gain.linearRampToValueAtTime(c.amp, now + c.offset + 0.003);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + c.offset + c.dur);
          osc.connect(bp);
          bp.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + c.offset);
          osc.stop(now + c.offset + c.dur + 0.02);
          nodes.push(osc, bp, gain);
        });
        scheduleCleanup(nodes, 260);
      } else if (pairId === 'jazz-session') {
        // 温かみのあるウッドベース風の低い柔らかな2音
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(340, now);
        lpf.connect(ctx.destination);
        nodes.push(lpf);

        [
          { offset: 0, freq: 73.4, dur: 0.42, amp: 0.13 }, // D2
          { offset: 0.24, freq: 110.0, dur: 0.62, amp: 0.12 }, // A2
        ].forEach(function (b) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(b.freq * 1.03, now + b.offset);
          osc.frequency.exponentialRampToValueAtTime(b.freq, now + b.offset + 0.04);
          gain.gain.setValueAtTime(0.0001, now + b.offset);
          gain.gain.linearRampToValueAtTime(b.amp, now + b.offset + 0.014);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + b.offset + b.dur);
          osc.connect(gain);
          gain.connect(lpf);
          osc.start(now + b.offset);
          osc.stop(now + b.offset + b.dur + 0.04);
          nodes.push(osc, gain);
        });
        scheduleCleanup(nodes, 1020);
      } else if (pairId === 'hourglass-time') {
        // ごく微かな「サラ…」という砂の気配
        const dur = 0.46;
        const sr = ctx.sampleRate || 44100;
        const len = Math.max(1, Math.floor(sr * (dur + 0.05)));
        const buf = ctx.createBuffer(1, len, sr);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) ch[i] = Math.random() * 2 - 1;

        const src = ctx.createBufferSource();
        src.buffer = buf;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(5200, now);
        bp.Q.setValueAtTime(1.8, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.042, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + dur + 0.03);
        nodes.push(src, bp, gain);
        scheduleCleanup(nodes, 620);
      } else if (pairId === 'typewriter-coffee') {
        // 「カタカタ……チーン」タイプライター打鍵＋改行ベル
        [0, 0.075, 0.145].forEach(function (offset) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(880, now + offset);
          osc.frequency.exponentialRampToValueAtTime(220, now + offset + 0.022);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.linearRampToValueAtTime(0.024, now + offset + 0.003);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.026);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.032);
          nodes.push(osc, gain);
        });
        // 改行ベル「チーン」
        const bellOsc = ctx.createOscillator();
        const bellGain = ctx.createGain();
        bellOsc.type = 'sine';
        bellOsc.frequency.setValueAtTime(2093, now + 0.25);
        bellGain.gain.setValueAtTime(0.0001, now + 0.25);
        bellGain.gain.linearRampToValueAtTime(0.044, now + 0.256);
        bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
        bellOsc.connect(bellGain);
        bellGain.connect(ctx.destination);
        bellOsc.start(now + 0.25);
        bellOsc.stop(now + 0.96);
        nodes.push(bellOsc, bellGain);
        scheduleCleanup(nodes, 1100);
      } else if (pairId === 'coffee-donut') {
        // 陶器のカップをそっと置く柔らかい「コトッ」音
        const osc1 = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g1 = ctx.createGain();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(420, now);
        osc1.frequency.exponentialRampToValueAtTime(210, now + 0.055);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(640, now);
        bp.Q.setValueAtTime(1.6, now);
        g1.gain.setValueAtTime(0.0001, now);
        g1.gain.linearRampToValueAtTime(0.06, now + 0.004);
        g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
        osc1.connect(bp);
        bp.connect(g1);
        g1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.08);
        nodes.push(osc1, bp, g1);

        const osc2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1680, now + 0.006);
        g2.gain.setValueAtTime(0.0001, now + 0.006);
        g2.gain.linearRampToValueAtTime(0.018, now + 0.011);
        g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc2.connect(g2);
        g2.connect(ctx.destination);
        osc2.start(now + 0.006);
        osc2.stop(now + 0.16);
        nodes.push(osc2, g2);
        scheduleCleanup(nodes, 300);
      } else if (pairId === 'cat-jazz') {
        // 柔らかなジャズコード風の極小和音（Cmaj7 ロール）
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(1350, now);
        lpf.connect(ctx.destination);
        nodes.push(lpf);

        [261.63, 329.63, 392.0, 493.88].forEach(function (freq, idx) {
          const t0 = now + idx * 0.032;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t0);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.028, t0 + 0.022);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
          osc.connect(gain);
          gain.connect(lpf);
          osc.start(t0);
          osc.stop(t0 + 0.9);
          nodes.push(osc, gain);
        });
        scheduleCleanup(nodes, 1150);
      }
    } catch (_e) {
      scheduleCleanup(nodes, 50);
    }
  }

  // ==================== 成立時の控えめな明朝体トースト（3.0秒表示してDOM削除） ====================
  function removePairToast() {
    window.clearTimeout(pairToastTimer);
    pairToastTimer = null;
    if (pairToastEl && pairToastEl.parentNode) {
      pairToastEl.parentNode.removeChild(pairToastEl);
    }
    pairToastEl = null;
  }

  function showPairFormedToast(message) {
    removePairToast();
    if (!message || document.hidden) return;

    const toast = document.createElement('div');
    toast.className = 'decor-pair-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = message;
    document.body.appendChild(toast);
    pairToastEl = toast;

    pairToastTimer = window.setTimeout(function () {
      removePairToast();
    }, 3100);
  }

  // ==================== 隣接ペアリング判定エンジン ====================
  function getNodeDescriptor(el, titles) {
    if (!el || !el.classList) return null;
    if (el.classList.contains('book-spine')) {
      const bookId = el.dataset.bookId || '';
      return { type: 'book', bookId: bookId, title: titles.get(bookId) || '' };
    }
    if (el.classList.contains('shelf-decor')) {
      return {
        type: 'decor',
        instanceId: el.dataset.instanceId || '',
        itemId: el.dataset.itemId || '',
      };
    }
    return null;
  }

  function findBestPairingForDecor(decorItemId, neighbors) {
    for (let p = 0; p < PAIRINGS.length; p += 1) {
      const rule = PAIRINGS[p];
      if (rule.kind === 'book-decor') {
        if (!matchesDecorItem(decorItemId, rule.decorIds)) continue;
        for (let n = 0; n < neighbors.length; n += 1) {
          const nb = neighbors[n];
          if (nb && nb.type === 'book' && titleMatchesKeywords(nb.title, rule.bookKeywords)) {
            return rule;
          }
        }
      } else if (rule.kind === 'decor-decor') {
        const isInA = matchesDecorItem(decorItemId, rule.groupA);
        const isInB = matchesDecorItem(decorItemId, rule.groupB);
        if (!isInA && !isInB) continue;

        for (let n = 0; n < neighbors.length; n += 1) {
          const nb = neighbors[n];
          if (!nb || nb.type !== 'decor') continue;
          if (isInA && matchesDecorItem(nb.itemId, rule.groupB)) return rule;
          if (isInB && matchesDecorItem(nb.itemId, rule.groupA)) return rule;
        }
      }
    }
    return null;
  }

  function evaluatePairings() {
    const userAction = pendingUserAction;
    pendingUserAction = null;

    const bookshelfEl = document.getElementById('bookshelf');
    if (!bookshelfEl || bookshelfEl.hidden) {
      activePairMap = new Map();
      return;
    }

    // 配置済み小物が0個なら即座にリターン（通常時負荷ゼロ）
    const allDecorEls = bookshelfEl.querySelectorAll('.shelf-decor');
    if (allDecorEls.length === 0) {
      activePairMap = new Map();
      return;
    }

    const titles = ensureBookTitleMap();
    const placementMap = new Map();
    if (window.MURAKAMI_DECOR && typeof window.MURAKAMI_DECOR.getPlacements === 'function') {
      window.MURAKAMI_DECOR.getPlacements().forEach(function (p) {
        placementMap.set(p.instanceId, p);
      });
    }

    const nextPairMap = new Map();
    const nextElemByInstance = new Map();

    const bookcases = bookshelfEl.querySelectorAll('.bookcase');
    for (let b = 0; b < bookcases.length; b += 1) {
      const shelfContainers = bookcases[b].querySelectorAll('.shelf-books');
      const rowLists = [];

      for (let s = 0; s < shelfContainers.length; s += 1) {
        const children = shelfContainers[s].children;
        const ordered = [];
        for (let c = 0; c < children.length; c += 1) {
          const el = children[c];
          if (el.classList && (el.classList.contains('book-spine') || el.classList.contains('shelf-decor'))) {
            ordered.push(el);
          }
        }
        rowLists.push(ordered);
      }

      for (let r = 0; r < rowLists.length; r += 1) {
        const ordered = rowLists[r];
        const prevRow = r > 0 ? rowLists[r - 1] : null;
        const nextRow = r < rowLists.length - 1 ? rowLists[r + 1] : null;

        for (let i = 0; i < ordered.length; i += 1) {
          const el = ordered[i];
          if (!el.classList.contains('shelf-decor')) continue;

          const instanceId = el.dataset.instanceId || '';
          const itemId = el.dataset.itemId || '';
          const placement = placementMap.get(instanceId);
          const neighbors = [];

          // 同一段内の直左・直右を最優先で参照
          if (i > 0) {
            neighbors.push(getNodeDescriptor(ordered[i - 1], titles));
          } else if (prevRow && prevRow.length > 0 && placement) {
            // 棚幅の折り返しにより次段先頭へ回った場合でも、明示的に直前の本/同位置小物の直後へ置いたなら隣接とみなす
            const prevEdgeEl = prevRow[prevRow.length - 1];
            const prevDesc = getNodeDescriptor(prevEdgeEl, titles);
            if (prevDesc && prevDesc.type === 'book' && placement.position === 'after:' + prevDesc.bookId) {
              neighbors.push(prevDesc);
            } else if (prevDesc && prevDesc.type === 'decor') {
              const prevPlacement = placementMap.get(prevDesc.instanceId);
              if (prevPlacement && prevPlacement.position === placement.position) {
                neighbors.push(prevDesc);
              }
            }
          }

          if (i < ordered.length - 1) {
            neighbors.push(getNodeDescriptor(ordered[i + 1], titles));
          } else if (nextRow && nextRow.length > 0 && placement) {
            const nextEdgeEl = nextRow[0];
            const nextDesc = getNodeDescriptor(nextEdgeEl, titles);
            if (nextDesc && nextDesc.type === 'book' && placement.position === 'before:' + nextDesc.bookId) {
              neighbors.push(nextDesc);
            } else if (nextDesc && nextDesc.type === 'decor') {
              const nextPlacement = placementMap.get(nextDesc.instanceId);
              if (nextPlacement && nextPlacement.position === placement.position) {
                neighbors.push(nextDesc);
              }
            }
          }

          const matched = findBestPairingForDecor(itemId, neighbors);
          if (matched) {
            el.classList.add('is-paired');
            el.dataset.pairId = matched.id;
            if (instanceId) {
              nextPairMap.set(instanceId, matched.id);
              nextElemByInstance.set(instanceId, el);
            }
          } else {
            el.classList.remove('is-paired', 'is-pair-triggered');
            el.removeAttribute('data-pair-id');
          }
        }
      }
    }

    // ユーザーがドラッグ配置・移動した瞬間だけ「新規成立」を検知して微光＋音＋一言トーストを発動
    if (userAction && (userAction.action === 'add' || userAction.action === 'relocate')) {
      const newlyFormed = [];
      nextPairMap.forEach(function (pairId, instId) {
        if (activePairMap.get(instId) !== pairId) {
          newlyFormed.push({ instanceId: instId, pairId: pairId });
        }
      });

      if (newlyFormed.length > 0) {
        // ドロップした本人を最優先の代表にして、1回のドロップで音が二重鳴りしないようにする
        let primary = newlyFormed.find(function (item) {
          return item.instanceId === userAction.instanceId;
        });
        if (!primary) primary = newlyFormed[0];

        const primaryRule = PAIRING_MAP.get(primary.pairId);
        // 同じペアに属する新規成立小物をふわりと光らせる（約950ms）
        newlyFormed.forEach(function (entry) {
          if (entry.pairId !== primary.pairId) return;
          const el = nextElemByInstance.get(entry.instanceId);
          if (!el) return;
          el.classList.add('is-pair-triggered');
          window.setTimeout(function () {
            el.classList.remove('is-pair-triggered');
          }, 950);
        });

        if (primaryRule) {
          playPairingSound(primaryRule.id);
          showPairFormedToast(primaryRule.message);
        }
        // 新規成立したペアリングを探索ノートへ通知
        const notifiedIds = new Set();
        newlyFormed.forEach(function (entry) {
          if (notifiedIds.has(entry.pairId)) return;
          notifiedIds.add(entry.pairId);
          window.dispatchEvent(
            new CustomEvent('bookshelf:secretDiscovered', { detail: { id: entry.pairId } })
          );
        });
      }
    }

    activePairMap = nextPairMap;
  }

  // ==================== 通常モードの特別タップリアクション ====================
  function handleDecorTap(wrapEl, _item, showDecorToast) {
    if (!wrapEl || !wrapEl.classList.contains('is-paired')) return false;
    const pairId = wrapEl.dataset.pairId || '';
    const rule = PAIRING_MAP.get(pairId);
    if (!rule) return false;

    playPairingSound(rule.id);
    window.dispatchEvent(
      new CustomEvent('bookshelf:secretDiscovered', { detail: { id: rule.id } })
    );
    if (typeof showDecorToast === 'function') {
      showDecorToast(rule.message, wrapEl);
    } else {
      showPairFormedToast(rule.message);
    }
    return true;
  }

  // ==================== 初期化＆イベント連携 ====================
  function init() {
    window.addEventListener('decor:beforePlacementRender', function (event) {
      pendingUserAction = event && event.detail ? event.detail : null;
    });

    window.addEventListener('bookshelf:rendered', evaluatePairings);

    // すでに初回レンダリングが終わっていれば静かに初期状態だけ適用（音・トーストなし）
    evaluatePairings();
  }

  window.MURAKAMI_DECOR_PAIRINGS = {
    PAIRINGS: PAIRINGS,
    evaluate: evaluatePairings,
    handleDecorTap: handleDecorTap,
    playPairingSound: playPairingSound,
    getActivePairings: function () {
      const out = {};
      activePairMap.forEach(function (pairId, instId) {
        out[instId] = pairId;
      });
      return out;
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
