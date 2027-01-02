/**
 * 村上春樹 全著作年表 — 書斎の小物（Decor）
 * Pointer Events ベースのホールド＆ドラッグ配置・移動、リアルタイム隙間インジケーター、
 * オートスクロール、画面右側のゴミ箱ドロップ消去、短タップ反転、通常モード演出を実装。
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'murakami_bookshelf_decor';
  const TRAY_HOLD_MS = 200;
  const SHELF_HOLD_MS = 150;
  const MOVE_CANCEL_PX = 8;

  // ==================== 10種類の書斎の小物カタログ（インラインSVG） ====================
  const DECOR_CATALOG = [
    {
      id: 'coffee',
      name: 'ブレンドコーヒー',
      width: 66,
      height: 70,
      actionType: 'steam',
      caption: '挽きたての深煎りブレンド。湯気が立ち上る…',
      svg:
        '<svg viewBox="0 0 66 70" class="decor-svg decor-svg--coffee" aria-hidden="true">' +
        '  <g class="decor-steam-group" fill="none" stroke-linecap="round">' +
        '    <path class="decor-steam decor-steam-1" d="M23 26 C20 20, 26 15, 22 9" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>' +
        '    <path class="decor-steam decor-steam-2" d="M31 24 C35 17, 28 12, 33 5" stroke="currentColor" stroke-width="1.8" opacity="0.65"/>' +
        '    <path class="decor-steam decor-steam-3" d="M39 26 C37 21, 42 16, 39 11" stroke="currentColor" stroke-width="1.5" opacity="0.5"/>' +
        '  </g>' +
        '  <ellipse cx="32" cy="67.5" rx="25" ry="2.5" fill="rgba(18,10,5,0.36)"/>' +
        '  <path d="M8 61 Q32 66.5 56 61 L52 65.5 Q32 69 12 65.5 Z" fill="#d9ceb9" stroke="#6f5a44" stroke-width="1.2"/>' +
        '  <ellipse cx="32" cy="61" rx="24" ry="3.2" fill="#efe6d6" stroke="#7c664e" stroke-width="1.1"/>' +
        '  <path d="M47 38 C56 38, 57 52, 46 53" fill="none" stroke="#e8decb" stroke-width="4.2" stroke-linecap="round"/>' +
        '  <path d="M47 38 C56 38, 57 52, 46 53" fill="none" stroke="#7a634b" stroke-width="1.1" stroke-linecap="round"/>' +
        '  <path d="M16 33 L48 33 L45 57 C44.4 60.5 39 62.5 32 62.5 C25 62.5 19.6 60.5 19 57 Z" fill="#ede4d3" stroke="#6e5741" stroke-width="1.3"/>' +
        '  <path d="M17.5 39.5 Q32 42 46.5 39.5" fill="none" stroke="#a67c46" stroke-width="1.3" opacity="0.8"/>' +
        '  <path d="M18.2 42.2 Q32 44.5 45.8 42.2" fill="none" stroke="#a67c46" stroke-width="0.8" opacity="0.65"/>' +
        '  <ellipse cx="32" cy="33" rx="16" ry="3.6" fill="#f6efe2" stroke="#6e5741" stroke-width="1.2"/>' +
        '  <ellipse cx="32" cy="33.4" rx="13.2" ry="2.4" fill="#3a2013"/>' +
        '  <path d="M24 33.4 Q31 32 39 33.4" fill="none" stroke="#7b4a2b" stroke-width="1" opacity="0.65"/>' +
        '  <path d="M22 45 L23 56" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.45"/>' +
        '</svg>',
    },
    {
      id: 'black-cat',
      name: '黒猫（ピーター）',
      width: 72,
      height: 98,
      actionType: 'purr',
      caption: 'ピーター・キャットの気配…',
      svg:
        '<svg viewBox="0 0 72 98" class="decor-svg decor-svg--cat" aria-hidden="true">' +
        '  <ellipse cx="37" cy="95.5" rx="22" ry="2.5" fill="rgba(12,7,3,0.4)"/>' +
        '  <g class="decor-cat-tail">' +
        '    <path d="M22 86 C9 86, 6 70, 12 60 C15 55, 11 49, 15 45" fill="none" stroke="#1b1819" stroke-width="5.2" stroke-linecap="round"/>' +
        '    <path d="M22 86 C9 86, 6 70, 12 60 C15 55, 11 49, 15 45" fill="none" stroke="#3b3538" stroke-width="1.1" stroke-linecap="round" opacity="0.45"/>' +
        '  </g>' +
        '  <path d="M21 94 C19 78, 22 57, 29 45 C33 38, 45 38, 49 46 C55 58, 56 79, 53 94 Z" fill="#1e1b1d" stroke="#0d0b0c" stroke-width="1.2"/>' +
        '  <path d="M29 94 C29 82, 32 71, 35 67 M45 94 C45 82, 42 71, 39 67" stroke="#393337" stroke-width="1.2" stroke-linecap="round" opacity="0.65"/>' +
        '  <ellipse cx="31.5" cy="94" rx="5.5" ry="3.2" fill="#231f22" stroke="#0e0c0d" stroke-width="1"/>' +
        '  <ellipse cx="43.5" cy="94" rx="5.5" ry="3.2" fill="#231f22" stroke="#0e0c0d" stroke-width="1"/>' +
        '  <g class="decor-cat-head">' +
        '    <path d="M26 26 L23 11 L34 20 Z" fill="#1d1a1c" stroke="#0d0b0c" stroke-width="1.1" stroke-linejoin="round"/>' +
        '    <path d="M25.5 23 L24.5 14.5 L31 20 Z" fill="#463136" opacity="0.65"/>' +
        '    <path d="M50 26 L53 11 L42 20 Z" fill="#1d1a1c" stroke="#0d0b0c" stroke-width="1.1" stroke-linejoin="round"/>' +
        '    <path d="M50.5 23 L51.5 14.5 L45 20 Z" fill="#463136" opacity="0.65"/>' +
        '    <ellipse cx="38" cy="31" rx="14.5" ry="12.5" fill="#1f1c1e" stroke="#0d0b0c" stroke-width="1.2"/>' +
        '    <path d="M26 42 Q38 46.5 50 42" fill="none" stroke="#8f2930" stroke-width="2.6" stroke-linecap="round"/>' +
        '    <circle cx="38" cy="46.2" r="2.6" fill="#d8b268" stroke="#6c4d1f" stroke-width="0.9"/>' +
        '    <g class="decor-cat-eyes">' +
        '      <ellipse cx="32.5" cy="30" rx="3.1" ry="2.2" fill="#dfae4c"/>' +
        '      <ellipse cx="43.5" cy="30" rx="3.1" ry="2.2" fill="#dfae4c"/>' +
        '      <ellipse cx="32.5" cy="30" rx="0.95" ry="1.9" fill="#141112"/>' +
        '      <ellipse cx="43.5" cy="30" rx="0.95" ry="1.9" fill="#141112"/>' +
        '      <circle cx="31.5" cy="29.2" r="0.65" fill="#fff7df"/>' +
        '      <circle cx="42.5" cy="29.2" r="0.65" fill="#fff7df"/>' +
        '    </g>' +
        '    <polygon points="36.6,34.4 39.4,34.4 38,36.2" fill="#8b6568"/>' +
        '    <path d="M35.4 37.2 Q38 38.6 40.6 37.2" fill="none" stroke="#5b5055" stroke-width="0.95" stroke-linecap="round"/>' +
        '    <path d="M24 33 L15 31.5 M24 35.5 L15.5 36.2 M52 33 L61 31.5 M52 35.5 L60.5 36.2" stroke="#665e62" stroke-width="0.85" stroke-linecap="round" opacity="0.8"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'jazz-lp',
      name: 'LPレコード（ジャズ）',
      width: 86,
      height: 118,
      actionType: 'spin',
      caption: 'ジャズの古いLP。盤面が静かに回る ♪',
      svg:
        '<svg viewBox="0 0 86 118" class="decor-svg decor-svg--lp" aria-hidden="true">' +
        '  <ellipse cx="42" cy="115.8" rx="34" ry="2.2" fill="rgba(16,9,4,0.36)"/>' +
        '  <text class="decor-lp-note" x="62" y="28" font-size="14" font-family="serif" fill="#e2bc72" opacity="0">♪</text>' +
        '  <g class="decor-lp-disc">' +
        '    <circle cx="53" cy="68" r="29" fill="#181718" stroke="#0c0b0c" stroke-width="1.2"/>' +
        '    <circle cx="53" cy="68" r="24" fill="none" stroke="#312f31" stroke-width="0.8"/>' +
        '    <circle cx="53" cy="68" r="19" fill="none" stroke="#2c2a2c" stroke-width="0.8"/>' +
        '    <circle cx="53" cy="68" r="14.5" fill="none" stroke="#373437" stroke-width="0.7"/>' +
        '    <path d="M35 50 A25 25 0 0 1 70 50" fill="none" stroke="rgba(255,244,218,0.16)" stroke-width="3"/>' +
        '    <circle cx="53" cy="68" r="10.5" fill="#b44b2c" stroke="#d8b572" stroke-width="0.9"/>' +
        '    <circle cx="53" cy="68" r="2.2" fill="#efe6d3"/>' +
        '  </g>' +
        '  <g transform="rotate(-3 33 114)">' +
        '    <rect x="6" y="20" width="56" height="94" rx="1.8" fill="#1e3547" stroke="#11202c" stroke-width="1.3"/>' +
        '    <rect x="9" y="23" width="50" height="88" fill="none" stroke="rgba(229,205,155,0.42)" stroke-width="0.9"/>' +
        '    <rect x="6" y="20" width="56" height="22" fill="#142533"/>' +
        '    <line x1="12" y1="29" x2="46" y2="29" stroke="#e4c88b" stroke-width="2.2" stroke-linecap="round"/>' +
        '    <line x1="12" y1="35" x2="34" y2="35" stroke="#c2a266" stroke-width="1.3" stroke-linecap="round"/>' +
        '    <circle cx="34" cy="70" r="17" fill="#c9863a" opacity="0.9"/>' +
        '    <circle cx="42" cy="78" r="12" fill="#2d576e" opacity="0.88"/>' +
        '    <path d="M16 96 L52 96" stroke="#e4c88b" stroke-width="1.1" opacity="0.7"/>' +
        '    <path d="M16 101 L42 101" stroke="#e4c88b" stroke-width="0.9" opacity="0.5"/>' +
        '    <path d="M8 20 L8 114" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'whiskey',
      name: 'ウイスキーグラス',
      width: 56,
      height: 68,
      actionType: 'clink',
      caption: 'シングルモルトの氷がキラッと光る',
      svg:
        '<svg viewBox="0 0 56 68" class="decor-svg decor-svg--whiskey" aria-hidden="true">' +
        '  <ellipse cx="28" cy="65.6" rx="19" ry="2.2" fill="rgba(16,9,4,0.36)"/>' +
        '  <g class="decor-whiskey-glass">' +
        '    <path d="M11 18 L45 18 L42 62 C41.6 64 36 65.5 28 65.5 C20 65.5 14.4 64 14 62 Z" fill="rgba(238,243,246,0.28)" stroke="#8c8376" stroke-width="1.3"/>' +
        '    <path class="decor-whiskey-amber" d="M13 36 L43 36 L41.2 55 C40.8 57 35 58.2 28 58.2 C21 58.2 15.2 57 14.8 55 Z" fill="#b7661e" opacity="0.88"/>' +
        '    <ellipse cx="28" cy="36" rx="15" ry="2.5" fill="#d98c36" opacity="0.92"/>' +
        '    <g class="decor-ice-cube">' +
        '      <polygon points="20,30 33,28 38,35 35,47 22,48 17,40" fill="rgba(247,252,255,0.68)" stroke="rgba(255,255,255,0.9)" stroke-width="1"/>' +
        '      <polyline points="20,30 25,38 38,35" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="0.9"/>' +
        '      <line x1="25" y1="38" x2="22" y2="48" stroke="rgba(255,255,255,0.6)" stroke-width="0.9"/>' +
        '    </g>' +
        '    <path class="decor-ice-sparkle" d="M35 24 L36 27.5 L39.5 28.5 L36 29.5 L35 33 L34 29.5 L30.5 28.5 L34 27.5 Z" fill="#fff8de" opacity="0"/>' +
        '    <path d="M14.6 55.2 L41.4 55.2 L41 61.5 C40.6 63.3 35 64.6 28 64.6 C21 64.6 15.4 63.3 15 61.5 Z" fill="rgba(255,248,236,0.46)" stroke="rgba(165,148,125,0.45)" stroke-width="0.9"/>' +
        '    <ellipse cx="28" cy="18" rx="17" ry="2.7" fill="rgba(255,255,255,0.22)" stroke="#9a9081" stroke-width="1.2"/>' +
        '    <path d="M16 23 L17.5 53" stroke="rgba(255,255,255,0.58)" stroke-width="2" stroke-linecap="round"/>' +
        '    <path d="M40 23 L38.8 49" stroke="rgba(255,255,255,0.25)" stroke-width="1.1" stroke-linecap="round"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'sheep',
      name: '羊の置物',
      width: 78,
      height: 76,
      actionType: 'glow',
      caption: '背中に星形の斑紋がある',
      svg:
        '<svg viewBox="0 0 78 76" class="decor-svg decor-svg--sheep" aria-hidden="true">' +
        '  <ellipse cx="39" cy="73.6" rx="28" ry="2.4" fill="rgba(16,9,4,0.36)"/>' +
        '  <g class="decor-sheep-body">' +
        '    <rect x="24" y="55" width="4.8" height="17.5" rx="2" fill="#5e4028" stroke="#362213" stroke-width="1.1"/>' +
        '    <rect x="33" y="56" width="4.5" height="16.5" rx="2" fill="#4f3520" stroke="#362213" stroke-width="1.1"/>' +
        '    <rect x="49" y="56" width="4.6" height="16.5" rx="2" fill="#4f3520" stroke="#362213" stroke-width="1.1"/>' +
        '    <rect x="57" y="55" width="4.8" height="17.5" rx="2" fill="#5e4028" stroke="#362213" stroke-width="1.1"/>' +
        '    <path d="M23 56 C16 54, 15 43, 21 38 C21 30, 30 25, 39 27 C45 23, 55 24, 59 31 C66 33, 68 42, 64 49 C64 56, 56 60, 48 59 C42 62, 30 61, 23 56 Z" fill="#dfd0b4" stroke="#6f5336" stroke-width="1.35"/>' +
        '    <path d="M27 42 Q33 38 38 42 M46 46 Q52 43 58 47 M32 51 Q39 54 45 50" fill="none" stroke="#b9a07b" stroke-width="1.1" stroke-linecap="round"/>' +
        '    <circle cx="65.5" cy="43" r="4" fill="#d7c5a4" stroke="#6f5336" stroke-width="1.1"/>' +
        '    <polygon class="decor-sheep-star" points="43,31.5 44.7,35.6 49.2,35.9 45.7,38.7 46.8,43.1 43,40.7 39.2,43.1 40.3,38.7 36.8,35.9 41.3,35.6" fill="#9c6a28" stroke="#613e14" stroke-width="0.9"/>' +
        '    <path d="M12 37 C10 34, 13 30, 17 31 L22 33" fill="#5e4028" stroke="#362213" stroke-width="1"/>' +
        '    <ellipse cx="17.5" cy="40.5" rx="9.5" ry="7.4" transform="rotate(-14 17.5 40.5)" fill="#6b492e" stroke="#362213" stroke-width="1.2"/>' +
        '    <path d="M16 32 C19 29, 24 30, 25 34 C22 35.5, 18 35.5, 16 32 Z" fill="#e5d7bd" stroke="#6f5336" stroke-width="1"/>' +
        '    <circle cx="14.5" cy="39" r="1.25" fill="#f7efe0"/>' +
        '    <circle cx="14.5" cy="39" r="0.65" fill="#1a120b"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'plant',
      name: '観葉植物',
      width: 76,
      height: 108,
      actionType: 'sway',
      caption: '書斎の窓辺にそよ風が抜ける',
      svg:
        '<svg viewBox="0 0 76 108" class="decor-svg decor-svg--plant" aria-hidden="true">' +
        '  <ellipse cx="38" cy="105.6" rx="22" ry="2.4" fill="rgba(16,9,4,0.36)"/>' +
        '  <g class="decor-plant-leaves">' +
        '    <path d="M36 74 Q32 54 20 40" fill="none" stroke="#34563a" stroke-width="2.4" stroke-linecap="round"/>' +
        '    <path d="M38 74 Q39 46 39 24" fill="none" stroke="#2d4c33" stroke-width="2.6" stroke-linecap="round"/>' +
        '    <path d="M40 74 Q46 53 58 41" fill="none" stroke="#34563a" stroke-width="2.4" stroke-linecap="round"/>' +
        '    <path d="M20 42 C8 40, 6 24, 17 20 C24 18, 30 25, 29 33 L23 32 L28 38 C26 42, 23 43, 20 42 Z" fill="#466e4c" stroke="#26402b" stroke-width="1.15"/>' +
        '    <path d="M16 26 L23 37" stroke="#759e77" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>' +
        '    <path d="M39 10 C49 12, 54 24, 49 34 L43 31 L47 39 C44 45, 34 45, 31 39 L35 31 L29 34 C24 24, 29 12, 39 10 Z" fill="#3a6140" stroke="#213825" stroke-width="1.2"/>' +
        '    <path d="M39 15 L39 41" stroke="#6f9c73" stroke-width="1.05" stroke-linecap="round" opacity="0.75"/>' +
        '    <path d="M56 44 C68 42, 70 27, 59 23 C52 21, 46 28, 47 36 L53 35 L48 41 C50 44, 53 45, 56 44 Z" fill="#4f7a54" stroke="#26402b" stroke-width="1.15"/>' +
        '    <path d="M60 28 L53 39" stroke="#7fa881" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>' +
        '    <path d="M27 56 C19 56, 17 65, 25 67 C30 68, 34 64, 33 59 Z" fill="#59835b" stroke="#29432d" stroke-width="1"/>' +
        '    <path d="M49 58 C57 57, 60 65, 52 68 C47 69, 43 65, 44 60 Z" fill="#426947" stroke="#29432d" stroke-width="1"/>' +
        '  </g>' +
        '  <ellipse cx="38" cy="74.5" rx="18" ry="3.2" fill="#3c2a1e"/>' +
        '  <path d="M20 75 L56 75 L51.5 103.5 C51.2 105 45.5 106 38 106 C30.5 106 24.8 105 24.5 103.5 Z" fill="#aa5b3e" stroke="#693421" stroke-width="1.3"/>' +
        '  <rect x="17" y="70" width="42" height="7" rx="2.2" fill="#bb694a" stroke="#693421" stroke-width="1.3"/>' +
        '  <path d="M23 81 L26 99" stroke="rgba(255,226,204,0.28)" stroke-width="2" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'typewriter',
      name: 'タイプライター',
      width: 96,
      height: 86,
      actionType: 'type',
      caption: 'カタカタと軽やかな打鍵音…',
      svg:
        '<svg viewBox="0 0 96 86" class="decor-svg decor-svg--typewriter" aria-hidden="true">' +
        '  <ellipse cx="48" cy="83.6" rx="41" ry="2.4" fill="rgba(12,7,3,0.4)"/>' +
        '  <g class="decor-tw-carriage">' +
        '    <g class="decor-tw-paper">' +
        '      <polygon points="29,12 67,12 65,42 31,42" fill="#f3ebd9" stroke="#85735d" stroke-width="1.15"/>' +
        '      <line x1="35" y1="20" x2="60" y2="20" stroke="#6c5c4a" stroke-width="1.1" opacity="0.72"/>' +
        '      <line x1="35" y1="25" x2="57" y2="25" stroke="#6c5c4a" stroke-width="1.1" opacity="0.72"/>' +
        '      <line x1="35" y1="30" x2="51" y2="30" stroke="#6c5c4a" stroke-width="1.1" opacity="0.65"/>' +
        '    </g>' +
        '    <path d="M18 35 L11 26 L16 25" fill="none" stroke="#c8a15d" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
        '    <rect x="16" y="34" width="64" height="10" rx="4.5" fill="#2c2827" stroke="#110f0f" stroke-width="1.2"/>' +
        '    <rect x="11" y="35.5" width="5.5" height="7" rx="1.6" fill="#c9a35f" stroke="#6a4e21" stroke-width="1"/>' +
        '    <rect x="79.5" y="35.5" width="5.5" height="7" rx="1.6" fill="#c9a35f" stroke="#6a4e21" stroke-width="1"/>' +
        '    <line x1="22" y1="37" x2="74" y2="37" stroke="rgba(255,244,218,0.22)" stroke-width="1.1"/>' +
        '  </g>' +
        '  <path d="M15 44 L81 44 L87 64 L85 81 C85 82.6 83.4 83.5 81.5 83.5 L14.5 83.5 C12.6 83.5 11 82.6 11 81 L9 64 Z" fill="#252221" stroke="#0d0b0b" stroke-width="1.35"/>' +
        '  <rect x="24" y="47" width="48" height="4.5" rx="1.5" fill="#3a3330" stroke="#c69f5b" stroke-width="0.8"/>' +
        '  <path d="M14 60 L82 60 L84 79 L12 79 Z" fill="#181616" stroke="#3c342f" stroke-width="1"/>' +
        '  <g fill="#ede3ce" stroke="#b99352" stroke-width="0.85">' +
        '    <circle cx="21" cy="64.5" r="2.7"/><circle cx="29" cy="64.5" r="2.7"/><circle cx="37" cy="64.5" r="2.7"/><circle cx="45" cy="64.5" r="2.7"/><circle cx="53" cy="64.5" r="2.7"/><circle cx="61" cy="64.5" r="2.7"/><circle cx="69" cy="64.5" r="2.7"/><circle cx="76.5" cy="64.5" r="2.7"/>' +
        '    <circle cx="24" cy="71" r="2.7"/><circle cx="32" cy="71" r="2.7"/><circle cx="40" cy="71" r="2.7"/><circle cx="48" cy="71" r="2.7"/><circle cx="56" cy="71" r="2.7"/><circle cx="64" cy="71" r="2.7"/><circle cx="72" cy="71" r="2.7"/>' +
        '  </g>' +
        '  <rect x="31" y="75.2" width="34" height="2.8" rx="1.3" fill="#c9a35f"/>' +
        '</svg>',
    },
    {
      id: 'hourglass',
      name: '真鍮の砂時計',
      width: 54,
      height: 90,
      actionType: 'flip',
      caption: '静かに砂がこぼれ落ちる',
      svg:
        '<svg viewBox="0 0 54 90" class="decor-svg decor-svg--hourglass" aria-hidden="true">' +
        '  <ellipse cx="27" cy="87.8" rx="18" ry="2.2" fill="rgba(16,9,4,0.36)"/>' +
        '  <g class="decor-hg-body">' +
        '    <rect class="decor-brass-part" x="11" y="10" width="32" height="5.5" rx="2" fill="#cfa762" stroke="#6f5020" stroke-width="1.2"/>' +
        '    <rect class="decor-brass-part" x="11" y="81.5" width="32" height="5.5" rx="2" fill="#cfa762" stroke="#6f5020" stroke-width="1.2"/>' +
        '    <rect class="decor-brass-part" x="14" y="15.5" width="2.6" height="66" fill="#be944e" stroke="#6f5020" stroke-width="0.9"/>' +
        '    <rect class="decor-brass-part" x="37.4" y="15.5" width="2.6" height="66" fill="#be944e" stroke="#6f5020" stroke-width="0.9"/>' +
        '    <path d="M18 15.5 L36 15.5 C36 30, 29.5 41, 28.5 48.5 C29.5 56, 36 67, 36 81.5 L18 81.5 C18 67, 24.5 56, 25.5 48.5 C24.5 41, 18 30, 18 15.5 Z" fill="rgba(244,248,250,0.34)" stroke="#8b7d68" stroke-width="1.15"/>' +
        '    <path d="M20.5 31 C24 32.5, 30 32.5, 33.5 31 C31.5 38, 28.6 43, 27 47.5 C25.4 43, 22.5 38, 20.5 31 Z" fill="#dfc48e"/>' +
        '    <line class="decor-hg-stream" x1="27" y1="48" x2="27" y2="75" stroke="#e4cb96" stroke-width="1.3" stroke-dasharray="2 2"/>' +
        '    <path d="M19.2 81 C20.5 72, 24.5 67, 27 65.5 C29.5 67, 33.5 72, 34.8 81 Z" fill="#dfc48e"/>' +
        '    <path d="M20.5 22 Q22 33 25 43 M21 75 Q22 65 25 54" fill="none" stroke="rgba(255,255,255,0.58)" stroke-width="1.2" stroke-linecap="round"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'stacked-books',
      name: '洋書＆丸眼鏡',
      width: 92,
      height: 76,
      actionType: 'glint',
      caption: '読みかけの洋書と丸眼鏡',
      svg:
        '<svg viewBox="0 0 92 76" class="decor-svg decor-svg--stacked" aria-hidden="true">' +
        '  <ellipse cx="46" cy="73.8" rx="40" ry="2.2" fill="rgba(16,9,4,0.36)"/>' +
        '  <rect x="8" y="57" width="76" height="16" rx="2.5" fill="#2c443c" stroke="#16241f" stroke-width="1.25"/>' +
        '  <rect x="14" y="59.2" width="64" height="11.6" fill="none" stroke="#cfb070" stroke-width="0.9" opacity="0.72"/>' +
        '  <line x1="22" y1="57" x2="22" y2="73" stroke="#cfb070" stroke-width="1.5"/>' +
        '  <line x1="70" y1="57" x2="70" y2="73" stroke="#cfb070" stroke-width="1.5"/>' +
        '  <rect x="13" y="42" width="68" height="15" rx="2.2" fill="#6f2d2c" stroke="#3c1515" stroke-width="1.25"/>' +
        '  <rect x="17" y="44.2" width="60" height="10.6" fill="#eee4cf" opacity="0.12"/>' +
        '  <line x1="26" y1="42" x2="26" y2="57" stroke="#d8b572" stroke-width="1.3"/>' +
        '  <line x1="65" y1="42" x2="65" y2="57" stroke="#d8b572" stroke-width="1.3"/>' +
        '  <path d="M56 56 L56 67 L59 64.5 L62 67 L62 56 Z" fill="#a82a34"/>' +
        '  <rect x="19" y="29" width="56" height="13" rx="2" fill="#2f3f54" stroke="#172230" stroke-width="1.2"/>' +
        '  <line x1="27" y1="35.5" x2="67" y2="35.5" stroke="#d7b878" stroke-width="1.1" opacity="0.8"/>' +
        '  <g class="decor-glasses">' +
        '    <path d="M26 25 Q46 15 66 25" fill="none" stroke="#b9904c" stroke-width="1.5" stroke-linecap="round"/>' +
        '    <circle cx="35" cy="24" r="8.2" fill="rgba(240,247,252,0.34)" stroke="#c59b52" stroke-width="1.75"/>' +
        '    <circle cx="57" cy="24" r="8.2" fill="rgba(240,247,252,0.34)" stroke="#c59b52" stroke-width="1.75"/>' +
        '    <path d="M43.2 23.6 Q46 21.4 48.8 23.6" fill="none" stroke="#c59b52" stroke-width="1.7" stroke-linecap="round"/>' +
        '    <path class="decor-glasses-glint" d="M31 20.5 L35.5 25 M53 20.5 L57.5 25" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'gramophone',
      name: 'ミニ蓄音機',
      width: 82,
      height: 106,
      actionType: 'play',
      caption: '古い蓄音機からジャズの調べが流れる ♪',
      svg:
        '<svg viewBox="0 0 82 106" class="decor-svg decor-svg--gramophone" aria-hidden="true">' +
        '  <ellipse cx="40" cy="103.6" rx="28" ry="2.4" fill="rgba(16,9,4,0.38)"/>' +
        '  <g class="decor-gramo-notes" fill="#e2bc72" opacity="0">' +
        '    <text x="58" y="22" font-size="13" font-family="serif">♪</text>' +
        '    <text x="68" y="13" font-size="10" font-family="serif">♫</text>' +
        '  </g>' +
        '  <g class="decor-gramo-horn">' +
        '    <path class="decor-brass-part" d="M21 71 C16 61, 18 46, 30 37 L54 14 C64 20, 68 34, 62 48 L36 49 C29 53, 27 62, 27 71 Z" fill="#cfa459" stroke="#6c4d1e" stroke-width="1.3" stroke-linejoin="round"/>' +
        '    <ellipse cx="58" cy="31" rx="7.5" ry="18.5" transform="rotate(-18 58 31)" fill="#8c6327" stroke="#6c4d1e" stroke-width="1.2"/>' +
        '    <ellipse cx="57" cy="31.5" rx="4.5" ry="12" transform="rotate(-18 57 31.5)" fill="#4d3210"/>' +
        '    <path d="M31 40 L51 22" stroke="rgba(255,244,205,0.48)" stroke-width="1.8" stroke-linecap="round"/>' +
        '  </g>' +
        '  <path d="M23 71 L38 71 L43 74.5" fill="none" stroke="#c79e54" stroke-width="2.1" stroke-linecap="round"/>' +
        '  <ellipse class="decor-gramo-disc" cx="42" cy="75.5" rx="19" ry="3.2" fill="#1d1b1c" stroke="#0c0b0c" stroke-width="1.1"/>' +
        '  <ellipse cx="42" cy="75.5" rx="6" ry="1.2" fill="#ad3d2a"/>' +
        '  <path d="M18 78 L66 78 L68 100 C68 102 66.5 103.2 64.5 103.2 L19.5 103.2 C17.5 103.2 16 102 16 100 Z" fill="#5e3820" stroke="#2c170b" stroke-width="1.35"/>' +
        '  <rect x="22" y="83" width="40" height="14.5" rx="1.5" fill="#4c2c18" stroke="#9e743c" stroke-width="0.9"/>' +
        '  <path d="M67 89 L75 89 L75 84" fill="none" stroke="#c9a259" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
        '  <circle cx="75" cy="83" r="2.2" fill="#3a2112" stroke="#c9a259" stroke-width="1"/>' +
        '</svg>',
    },
    {
      id: 'windup-bird',
      name: 'ぜんまい鳥の置物',
      width: 72,
      height: 76,
      actionType: 'wind',
      caption: 'どこかでぜんまいを巻く音がする',
      svg:
        '<svg viewBox="0 0 72 76" class="decor-svg decor-svg--windup-bird" aria-hidden="true">' +
        '  <ellipse cx="36" cy="73.6" rx="23" ry="2.3" fill="rgba(14,8,4,0.38)"/>' +
        '  <g class="decor-windup-body">' +
        '    <g class="decor-windup-key">' +
        '      <line class="decor-brass-part" x1="33" y1="27" x2="29" y2="17" stroke="#c89e52" stroke-width="2.2" stroke-linecap="round"/>' +
        '      <circle class="decor-brass-part" cx="25.5" cy="14.5" r="4.2" fill="none" stroke="#cfa559" stroke-width="2"/>' +
        '      <circle class="decor-brass-part" cx="32.5" cy="13" r="4.2" fill="none" stroke="#cfa559" stroke-width="2"/>' +
        '      <circle cx="29" cy="16" r="1.4" fill="#9a722d"/>' +
        '    </g>' +
        '    <path d="M16 51 L6 43 L11 55 L19 56 Z" fill="#1e344b" stroke="#101d2b" stroke-width="1.2" stroke-linejoin="round"/>' +
        '    <path d="M29 58 L27 70 M32 70 L23 70 M41 58 L43 70 M47 70 L39 70" stroke="#7d5c2b" stroke-width="1.8" stroke-linecap="round"/>' +
        '    <path d="M17 48 C17 34, 29 25, 43 26 C50 26.5, 56 31, 58 37 C60 44, 57 54, 48 58 C38 62, 23 60, 17 48 Z" fill="#2b4866" stroke="#132333" stroke-width="1.35"/>' +
        '    <path d="M25 46 C31 39, 41 38, 48 44 C44 51, 33 53, 25 46 Z" fill="#20374f" stroke="#142536" stroke-width="1.05"/>' +
        '    <path d="M26 35 Q36 29 47 32" fill="none" stroke="rgba(222,238,252,0.34)" stroke-width="1.6" stroke-linecap="round"/>' +
        '    <circle cx="52" cy="30" r="8.6" fill="#2f4f70" stroke="#132333" stroke-width="1.3"/>' +
        '    <polygon points="59.5,28.5 67,31.2 59.5,33.6" fill="#c79b4b" stroke="#6c4d1d" stroke-width="1" stroke-linejoin="round"/>' +
        '    <circle cx="54.2" cy="28.6" r="1.45" fill="#f6efe0"/>' +
        '    <circle cx="54.4" cy="28.6" r="0.7" fill="#121820"/>' +
        '    <path d="M20 70.5 H52 C53 70.5 53.6 71.2 53.6 72.2 C53.6 73 53 73.6 52 73.6 H20 C19 73.6 18.4 73 18.4 72.2 C18.4 71.2 19 70.5 20 70.5 Z" fill="#4f3320" stroke="#24140b" stroke-width="1.1"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'brass-bell',
      name: '真鍮の小さな鈴',
      width: 56,
      height: 72,
      actionType: 'ring',
      caption: '静かな夜ほど、よく響く',
      svg:
        '<svg viewBox="0 0 56 72" class="decor-svg decor-svg--brass-bell" aria-hidden="true">' +
        '  <ellipse cx="28" cy="69.5" rx="20" ry="2.3" fill="rgba(16,9,4,0.38)"/>' +
        '  <rect x="9" y="64" width="38" height="5" rx="2" fill="#4c2e1c" stroke="#231309" stroke-width="1.2"/>' +
        '  <g class="decor-bell-body">' +
        '    <circle cx="28" cy="12" r="4.2" fill="#5b3720" stroke="#2a160b" stroke-width="1.15"/>' +
        '    <path d="M25.6 15.5 L30.4 15.5 L29.6 29.5 L26.4 29.5 Z" fill="#6b4227" stroke="#2a160b" stroke-width="1.15"/>' +
        '    <rect class="decor-brass-part" x="24" y="29" width="8" height="3.2" rx="1.4" fill="#d5ae65" stroke="#6c4d1e" stroke-width="1"/>' +
        '    <path class="decor-brass-part" d="M28 32 C19 32, 16.5 41, 15 51 L11.5 60.5 C11.1 61.8 12.2 63 13.6 63 L42.4 63 C43.8 63 44.9 61.8 44.5 60.5 L41 51 C39.5 41, 37 32, 28 32 Z" fill="#cfa558" stroke="#6a4b1d" stroke-width="1.35" stroke-linejoin="round"/>' +
        '    <ellipse cx="28" cy="62.2" rx="14.5" ry="2.1" fill="#8b6224" stroke="#5d3f14" stroke-width="0.9"/>' +
        '    <circle class="decor-bell-clapper" cx="28" cy="63.4" r="2.7" fill="#b8893b" stroke="#5d3f14" stroke-width="0.9"/>' +
        '    <path class="decor-bell-sheen" d="M21 38 C19.5 44, 18.5 51, 16.8 57" fill="none" stroke="rgba(255,248,218,0.68)" stroke-width="2.1" stroke-linecap="round"/>' +
        '    <path d="M14.2 57.5 Q28 60 41.8 57.5" fill="none" stroke="#8f6626" stroke-width="1" opacity="0.7"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'unicorn-statue',
      name: '白磁の一角獣',
      width: 68,
      height: 92,
      actionType: 'shimmer',
      caption: '古い夢を覚えているようだ',
      svg:
        '<svg viewBox="0 0 68 92" class="decor-svg decor-svg--unicorn" aria-hidden="true">' +
        '  <ellipse cx="34" cy="89.5" rx="24" ry="2.3" fill="rgba(16,9,4,0.36)"/>' +
        '  <g class="decor-unicorn-body">' +
        '    <path d="M13 83.5 C13 81.5 22 80 34 80 C46 80 55 81.5 55 83.5 L53.5 87.5 C53.5 88.8 45 89.8 34 89.8 C23 89.8 14.5 88.8 14.5 87.5 Z" fill="#e6dece" stroke="#8b7d68" stroke-width="1.2"/>' +
        '    <path d="M17 61 C12 63, 10 70, 14 76 C12 73, 14 68, 18 67 Z" fill="#e8e0d0" stroke="#948671" stroke-width="1"/>' +
        '    <path d="M23 63 L21.5 82 M29 64 L29 82 M42 63 L43.5 82 M48 61 L51 82" stroke="#dcd3c2" stroke-width="3.4" stroke-linecap="round"/>' +
        '    <path d="M23 63 L21.5 82 M29 64 L29 82 M42 63 L43.5 82 M48 61 L51 82" stroke="#8d7f6a" stroke-width="1" stroke-linecap="round"/>' +
        '    <path d="M18 57 C18 48, 28 45, 39 46 C43 38, 43 29, 46 23 C48 20, 52 19, 55 21 L60 27 C61 28.5 59.5 31 57 31.2 L51.5 30.8 C51 37, 52 46, 51 56 C50.5 63, 45 66, 36 66 C26 66, 18 64, 18 57 Z" fill="#f5efe3" stroke="#8b7d68" stroke-width="1.3" stroke-linejoin="round"/>' +
        '    <path d="M44 25 C40 28, 39 34, 41 40 C38 38, 36 33, 39 27 C40.5 24, 43 23, 44 25 Z" fill="#e5dcc9" stroke="#948671" stroke-width="0.95"/>' +
        '    <polygon class="decor-unicorn-horn" points="51.2,20.2 61.5,7.5 54.4,22" fill="#e5c884" stroke="#8d6c31" stroke-width="0.95" stroke-linejoin="round"/>' +
        '    <circle cx="52.2" cy="24.5" r="1.05" fill="#5e5143"/>' +
        '    <path class="decor-unicorn-glint" d="M24 53 Q34 49 44 52 M46 31 Q47 38 46.5 45" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'cassette-tape',
      name: 'カセットテープ',
      width: 66,
      height: 82,
      actionType: 'reel',
      caption: 'A面にはお気に入りの曲が入っている',
      svg:
        '<svg viewBox="0 0 66 82" class="decor-svg decor-svg--cassette" aria-hidden="true">' +
        '  <ellipse cx="33" cy="79.6" rx="24" ry="2.2" fill="rgba(14,8,4,0.38)"/>' +
        '  <g class="decor-cassette-shell" transform="rotate(-3 33 78)">' +
        '    <rect x="10" y="10" width="46" height="68" rx="4" fill="#272527" stroke="#100f10" stroke-width="1.35"/>' +
        '    <rect x="14" y="14" width="38" height="50" rx="2" fill="#efe4cc" stroke="#9b8a6f" stroke-width="0.95"/>' +
        '    <rect x="14" y="14" width="38" height="9" rx="1.2" fill="#9a3a2f"/>' +
        '    <line x1="18" y1="18.5" x2="36" y2="18.5" stroke="#f5ebd7" stroke-width="1.4" stroke-linecap="round"/>' +
        '    <text x="43" y="21" font-size="6.5" font-family="serif" fill="#f5ebd7">A</text>' +
        '    <rect x="19" y="28" width="28" height="31" rx="3" fill="#1d1b1d" stroke="#5c544b" stroke-width="1"/>' +
        '    <g class="decor-tape-reel decor-tape-reel-1">' +
        '      <circle cx="33" cy="36.5" r="5.5" fill="#e6dcc6" stroke="#453f3b" stroke-width="1"/>' +
        '      <line x1="33" y1="32" x2="33" y2="41" stroke="#302b28" stroke-width="1.1"/>' +
        '      <line x1="28.5" y1="36.5" x2="37.5" y2="36.5" stroke="#302b28" stroke-width="1.1"/>' +
        '      <circle cx="33" cy="36.5" r="1.8" fill="#1d1b1d"/>' +
        '    </g>' +
        '    <g class="decor-tape-reel decor-tape-reel-2">' +
        '      <circle cx="33" cy="51.5" r="5.5" fill="#e6dcc6" stroke="#453f3b" stroke-width="1"/>' +
        '      <line x1="33" y1="47" x2="33" y2="56" stroke="#302b28" stroke-width="1.1"/>' +
        '      <line x1="28.5" y1="51.5" x2="37.5" y2="51.5" stroke="#302b28" stroke-width="1.1"/>' +
        '      <circle cx="33" cy="51.5" r="1.8" fill="#1d1b1d"/>' +
        '    </g>' +
        '    <polygon points="18,78 22,68 44,68 48,78" fill="#363235" stroke="#141214" stroke-width="1"/>' +
        '    <circle cx="25" cy="73.5" r="1.6" fill="#161416"/>' +
        '    <circle cx="41" cy="73.5" r="1.6" fill="#161416"/>' +
        '  </g>' +
        '</svg>',
    },
    {
      id: 'donut-plate',
      name: '小皿のドーナツ',
      width: 72,
      height: 58,
      actionType: 'hop',
      caption: '揚げたての甘い香りがする',
      svg:
        '<svg viewBox="0 0 72 58" class="decor-svg decor-svg--donut" aria-hidden="true">' +
        '  <ellipse cx="36" cy="55.6" rx="28" ry="2.2" fill="rgba(16,9,4,0.36)"/>' +
        '  <path d="M8 47 Q36 54 64 47 L59 53 Q36 57.5 13 53 Z" fill="#cfc5b4" stroke="#6f604e" stroke-width="1.2"/>' +
        '  <ellipse cx="36" cy="47" rx="28" ry="4.4" fill="#ece4d6" stroke="#7c6c58" stroke-width="1.15"/>' +
        '  <ellipse cx="36" cy="47" rx="22" ry="2.7" fill="none" stroke="#5b707d" stroke-width="0.9" opacity="0.68"/>' +
        '  <g class="decor-donuts">' +
        '    <ellipse cx="43" cy="39.5" rx="14.5" ry="7.4" fill="#b47233" stroke="#6c3e16" stroke-width="1.2"/>' +
        '    <ellipse cx="43" cy="38.2" rx="13" ry="5.4" fill="#c98842"/>' +
        '    <ellipse cx="43" cy="38.2" rx="4.4" ry="1.9" fill="#ece4d6" stroke="#7a481c" stroke-width="0.95"/>' +
        '    <path d="M34 36.2 Q43 33.4 51.5 36.5" fill="none" stroke="rgba(255,238,205,0.48)" stroke-width="1.5" stroke-linecap="round"/>' +
        '    <ellipse cx="29.5" cy="42.5" rx="14.5" ry="7.4" fill="#bd7936" stroke="#6c3e16" stroke-width="1.2"/>' +
        '    <ellipse cx="29.5" cy="41.2" rx="13" ry="5.4" fill="#d4944c"/>' +
        '    <ellipse cx="29.5" cy="41.2" rx="4.4" ry="1.9" fill="#ece4d6" stroke="#7a481c" stroke-width="0.95"/>' +
        '    <path d="M20.5 39.2 Q29.5 36.4 38 39.5" fill="none" stroke="rgba(255,240,210,0.52)" stroke-width="1.5" stroke-linecap="round"/>' +
        '  </g>' +
        '</svg>',
    },
  ];

  const TRASH_SVG =
    '<svg viewBox="0 0 36 40" class="decor-trash-svg" aria-hidden="true">' +
    '  <g class="decor-trash-lid">' +
    '    <path d="M13 8 V5.5 C13 4.4 13.9 3.5 15 3.5 H21 C22.1 3.5 23 4.4 23 5.5 V8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '    <rect x="5" y="8" width="26" height="3.6" rx="1.8" fill="currentColor"/>' +
    '  </g>' +
    '  <path d="M8.5 13.5 H27.5 L25.6 34.2 C25.4 36 23.9 37.2 22.1 37.2 H13.9 C12.1 37.2 10.6 36 10.4 34.2 Z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>' +
    '  <line x1="14.2" y1="18.5" x2="14.8" y2="32.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '  <line x1="18" y1="18.5" x2="18" y2="32.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '  <line x1="21.8" y1="18.5" x2="21.2" y2="32.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>';

  const CATALOG_MAP = new Map();
  DECOR_CATALOG.forEach(function (item) {
    CATALOG_MAP.set(item.id, item);
  });

  // 初回訪問時のみ並べる控えめな書斎コーディネート（全削除した場合は [] が保存され空を維持）
  const DEFAULT_DECOR_PRESET = [
    { instanceId: 'decor-default-1', itemId: 'black-cat', era: '1970-1980年代', position: 'end', flipped: false },
    { instanceId: 'decor-default-2', itemId: 'jazz-lp', era: '1990年代', position: 'end', flipped: false },
    { instanceId: 'decor-default-3', itemId: 'sheep', era: '2000年代', position: 'end', flipped: false },
    { instanceId: 'decor-default-4', itemId: 'coffee', era: '2020年代', position: 'end', flipped: false },
  ];

  // ==================== 状態・フック ====================
  let hooks = {
    eras: [],
    rerender: function () {},
    ensureShelfView: function () {},
    isSoundEnabled: function () { return false; },
    closeMobileDrawer: function () {},
  };

  let placements = [];
  let editMode = false;
  let justPlacedInstanceId = null;
  let instanceCounter = 1;
  let toastTimer = null;
  let audioCtx = null;
  let suppressClickUntil = 0;

  // Pointer Events ドラッグ状態
  const drag = {
    phase: 'idle', // 'idle' | 'pending' | 'dragging'
    source: null, // 'tray' | 'shelf'
    pointerId: null,
    pointerType: 'mouse',
    itemId: null,
    instanceId: null,
    flipped: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    holdTimer: null,
    originEl: null,
    overTrash: false,
    targetCandidate: null,
    highlightedRowEl: null,
    autoScrollRaf: 0,
  };

  // 動的生成UI参照
  let trayEl = null;
  let trayCountEl = null;
  let resetFaceOutBtnEl = null;
  let trayPaletteEl = null;
  let trashZoneEl = null;
  let trashLabelEl = null;
  let ghostEl = null;
  let dropIndicatorEl = null;
  let toastEl = null;
  let toggleBtnEl = null;
  let dragListenersMode = 'none'; // 'none' | 'pending' | 'active'
  let decorObserver = null;

  function observeDecorVisibility(el) {
    if (!el || typeof window.IntersectionObserver !== 'function') return;
    if (!decorObserver) {
      decorObserver = new window.IntersectionObserver(
        function (entries) {
          for (let i = 0; i < entries.length; i += 1) {
            entries[i].target.classList.toggle('is-offscreen-paused', !entries[i].isIntersecting);
          }
        },
        { rootMargin: '80px 0px' }
      );
    }
    decorObserver.observe(el);
  }

  function detachDragListeners() {
    if (dragListenersMode === 'none') return;
    window.removeEventListener('pointermove', handleGlobalPointerMove);
    window.removeEventListener('pointerup', handleGlobalPointerUp);
    window.removeEventListener('pointercancel', handleGlobalPointerCancel);
    if (dragListenersMode === 'active') {
      window.removeEventListener('touchmove', handleGlobalTouchMove);
    }
    dragListenersMode = 'none';
  }

  function attachPendingDragListeners() {
    detachDragListeners();
    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: true });
    window.addEventListener('pointerup', handleGlobalPointerUp, { passive: true });
    window.addEventListener('pointercancel', handleGlobalPointerCancel, { passive: true });
    dragListenersMode = 'pending';
  }

  function upgradeDragListenersToActive() {
    if (dragListenersMode === 'active') return;
    detachDragListeners();
    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: false });
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('pointercancel', handleGlobalPointerCancel);
    window.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
    dragListenersMode = 'active';
  }

  // ==================== localStorage 読み書き・検証（後方互換対応） ====================
  function isValidPosition(pos) {
    return (
      typeof pos === 'string' &&
      (pos === 'start' ||
        pos === 'end' ||
        pos.indexOf('before:') === 0 ||
        pos.indexOf('after:') === 0)
    );
  }

  function sanitizePlacements(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seenIds = new Set();
    const valid = [];

    rawList.forEach(function (entry, idx) {
      if (!entry || typeof entry !== 'object') return;
      if (!CATALOG_MAP.has(entry.itemId)) return;
      if (typeof entry.era !== 'string' || !entry.era) return;

      const pos = isValidPosition(entry.position) ? entry.position : 'end';
      let instId =
        typeof entry.instanceId === 'string' && entry.instanceId.trim()
          ? entry.instanceId.trim()
          : 'decor-' + Date.now() + '-' + (idx + 1);
      while (seenIds.has(instId)) {
        instId = instId + '-' + (instanceCounter++);
      }
      seenIds.add(instId);

      valid.push({
        instanceId: instId,
        itemId: entry.itemId,
        era: entry.era,
        position: pos,
        flipped: Boolean(entry.flipped),
      });
    });

    return valid;
  }

  function loadPlacements() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        return DEFAULT_DECOR_PRESET.map(function (p) {
          return Object.assign({}, p);
        });
      }
      return sanitizePlacements(JSON.parse(raw));
    } catch (_err) {
      return DEFAULT_DECOR_PRESET.map(function (p) {
        return Object.assign({}, p);
      });
    }
  }

  function savePlacements() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(placements));
    } catch (_err) {
      // ストレージ制限環境では黙って続行
    }
  }

  function generateInstanceId() {
    const id = 'decor-' + Date.now() + '-' + instanceCounter;
    instanceCounter += 1;
    return id;
  }

  // ==================== ささやかな書斎効果音（Web Audio API） ====================
  function getAudioContext() {
    if (!hooks.isSoundEnabled()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playWoodCeramicKnock(ctx, now, pitch) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch || 360, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.055);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(720, now);
    filter.Q.setValueAtTime(1.5, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.048, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  function playDecorSound(actionType) {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      if (actionType === 'pickup') {
        // ホールド発動時の小さな「ポッ」
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.055);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.038, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.07);
      } else if (actionType === 'trash') {
        // ゴミ箱消去時の軽い「スッ」
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(390, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.04, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      } else if (actionType === 'place') {
        playWoodCeramicKnock(ctx, now, 340);
      } else if (actionType === 'clink') {
        [1760, 2340].forEach(function (freq, i) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.045);
          gain.gain.setValueAtTime(0.0001, now + i * 0.045);
          gain.gain.linearRampToValueAtTime(0.03, now + i * 0.045 + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.16);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.045);
          osc.stop(now + i * 0.045 + 0.17);
        });
      } else if (actionType === 'spin' || actionType === 'play') {
        [330, 415.3, 493.9, 622.3].forEach(function (freq, i) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.04);
          gain.gain.setValueAtTime(0.0001, now + i * 0.04);
          gain.gain.linearRampToValueAtTime(0.02, now + i * 0.04 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.32);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.04);
          osc.stop(now + i * 0.04 + 0.35);
        });
      } else if (actionType === 'type') {
        [0, 0.065, 0.13].forEach(function (offset) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(860, now + offset);
          osc.frequency.exponentialRampToValueAtTime(220, now + offset + 0.024);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.linearRampToValueAtTime(0.022, now + offset + 0.003);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.028);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.032);
        });
      } else if (actionType === 'ring') {
        [2480, 3720].forEach(function (freq, i) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(i === 0 ? 0.028 : 0.012, now + 0.005);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.45);
        });
      } else if (actionType === 'wind' || actionType === 'reel') {
        [0, 0.055, 0.11].forEach(function (offset, idx) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(actionType === 'wind' ? 1180 + idx * 140 : 620 + idx * 60, now + offset);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.linearRampToValueAtTime(0.02, now + offset + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.036);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.04);
        });
      } else if (actionType === 'shimmer') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1568, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.024, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.48);
      } else {
        playWoodCeramicKnock(ctx, now, actionType === 'steam' || actionType === 'hop' ? 480 : 390);
      }
    } catch (_err) {
      // 無視
    }
  }

  // ==================== フローティング吹き出し（ツールチップ／トースト） ====================
  function ensureToastElement() {
    if (toastEl) return toastEl;
    toastEl = document.createElement('div');
    toastEl.id = 'decor-toast';
    toastEl.className = 'decor-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    toastEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(toastEl);
    return toastEl;
  }

  function showToast(text, anchorEl) {
    const el = ensureToastElement();
    el.textContent = text;
    el.classList.add('is-visible');
    el.setAttribute('aria-hidden', 'false');

    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
      const rect = anchorEl.getBoundingClientRect();
      el.style.left = '0px';
      el.style.top = '0px';
      const tipRect = el.getBoundingClientRect();
      const margin = 12;
      const centerX = rect.left + rect.width / 2;
      const left = Math.min(
        Math.max(margin, centerX - tipRect.width / 2),
        Math.max(margin, window.innerWidth - tipRect.width - margin)
      );
      const top = Math.max(12, rect.top - tipRect.height - 12);
      el.style.left = Math.round(left) + 'px';
      el.style.top = Math.round(top) + 'px';
      el.classList.remove('is-fixed-bottom');
    } else {
      el.style.left = '';
      el.style.top = '';
      el.classList.add('is-fixed-bottom');
    }

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      hideToast();
    }, 2300);
  }

  function hideToast() {
    if (!toastEl) return;
    toastEl.classList.remove('is-visible');
    toastEl.setAttribute('aria-hidden', 'true');
  }

  // ==================== 配置操作API ====================
  function markJustPlaced(instanceId) {
    justPlacedInstanceId = instanceId;
    window.setTimeout(function () {
      if (justPlacedInstanceId === instanceId) {
        justPlacedInstanceId = null;
      }
    }, 550);
  }

  function notifyBeforePlacementRender(detail) {
    window.dispatchEvent(new CustomEvent('decor:beforePlacementRender', { detail: detail || {} }));
  }

  function notifyPlacementChanged(detail) {
    window.dispatchEvent(new CustomEvent('decor:placementChanged', { detail: detail || {} }));
  }

  function addPlacement(itemId, era, position) {
    if (!CATALOG_MAP.has(itemId) || !era) return null;
    const item = CATALOG_MAP.get(itemId);
    const entry = {
      instanceId: generateInstanceId(),
      itemId: itemId,
      era: era,
      position: isValidPosition(position) ? position : 'end',
      flipped: false,
    };
    const detail = { action: 'add', instanceId: entry.instanceId, itemId: entry.itemId };
    placements.push(entry);
    markJustPlaced(entry.instanceId);
    savePlacements();
    playDecorSound('place');
    syncTrayUI();
    notifyBeforePlacementRender(detail);
    hooks.rerender();
    notifyPlacementChanged(detail);
    return { placement: entry, item: item };
  }

  function relocatePlacement(instanceId, nextEra, nextPosition) {
    const idx = placements.findIndex(function (p) {
      return p.instanceId === instanceId;
    });
    if (idx === -1 || !nextEra) return false;

    const target = placements[idx];
    target.era = nextEra;
    target.position = isValidPosition(nextPosition) ? nextPosition : 'end';

    // 同じ位置へ移動した際も最新ドロップとして末尾順にする
    placements.splice(idx, 1);
    placements.push(target);

    const detail = { action: 'relocate', instanceId: instanceId, itemId: target.itemId };
    markJustPlaced(instanceId);
    savePlacements();
    playDecorSound('place');
    syncTrayUI();
    notifyBeforePlacementRender(detail);
    hooks.rerender();
    notifyPlacementChanged(detail);
    return true;
  }

  function toggleFlip(instanceId) {
    const target = placements.find(function (p) {
      return p.instanceId === instanceId;
    });
    if (!target) return false;
    target.flipped = !target.flipped;
    savePlacements();
    playDecorSound('place');
    hooks.rerender();
    return true;
  }

  function removePlacement(instanceId, silent) {
    const prevLen = placements.length;
    const removed = placements.find(function (p) {
      return p.instanceId === instanceId;
    });
    placements = placements.filter(function (p) {
      return p.instanceId !== instanceId;
    });
    if (placements.length === prevLen) return false;
    savePlacements();
    if (!silent) playDecorSound('trash');
    syncTrayUI();
    hooks.rerender();
    notifyPlacementChanged({ action: 'remove', instanceId: instanceId });
    return removed || true;
  }

  function resetToDefault() {
    placements = DEFAULT_DECOR_PRESET.map(function (p) {
      return Object.assign({}, p, { instanceId: generateInstanceId() });
    });
    savePlacements();
    playDecorSound('place');
    syncTrayUI();
    hooks.rerender();
    notifyPlacementChanged({ action: 'reset' });
    showToast('書斎のおすすめ配置に戻しました。');
  }

  function clearAll() {
    placements = [];
    savePlacements();
    playDecorSound('trash');
    syncTrayUI();
    hooks.rerender();
    notifyPlacementChanged({ action: 'clear' });
    showToast('書架の小物をすべて片付けました。');
  }

  // JSONバックアップ復元用API
  function replacePlacements(nextList) {
    placements = sanitizePlacements(nextList);
    savePlacements();
    syncTrayUI();
  }

  function mergePlacements(incomingList) {
    const sanitized = sanitizePlacements(incomingList);
    const byId = new Map();
    const order = [];

    placements.forEach(function (p) {
      byId.set(p.instanceId, p);
      order.push(p.instanceId);
    });
    sanitized.forEach(function (p) {
      if (!byId.has(p.instanceId)) {
        order.push(p.instanceId);
      }
      byId.set(p.instanceId, p);
    });

    placements = order.map(function (id) {
      return byId.get(id);
    });
    savePlacements();
    syncTrayUI();
  }

  // ==================== 棚への差し込み（start / before / after / end） ====================
  function getScaledDimensions(item, isMobile) {
    const scale = isMobile ? 0.78 : 1;
    return {
      width: Math.max(36, Math.round(item.width * scale)),
      height: Math.max(46, Math.round(item.height * scale)),
    };
  }

  function toDecorEntry(placement, isMobile) {
    const item = CATALOG_MAP.get(placement.itemId);
    const dims = getScaledDimensions(item, isMobile);
    return {
      type: 'decor',
      placement: placement,
      item: item,
      width: dims.width,
      height: dims.height,
    };
  }

  function buildShelfEntriesForEra(eraId, bookEntries, isMobile) {
    if (!eraId) return bookEntries;

    const eraPlacements = placements.filter(function (p) {
      return p.era === eraId && CATALOG_MAP.has(p.itemId);
    });

    const startItems = [];
    const beforeMap = new Map();
    const afterMap = new Map();
    const endItems = [];

    eraPlacements.forEach(function (p) {
      if (p.position === 'start') {
        startItems.push(p);
      } else if (p.position && p.position.indexOf('before:') === 0) {
        const bookId = p.position.slice(7);
        if (!beforeMap.has(bookId)) beforeMap.set(bookId, []);
        beforeMap.get(bookId).push(p);
      } else if (p.position && p.position.indexOf('after:') === 0) {
        const bookId = p.position.slice(6);
        if (!afterMap.has(bookId)) afterMap.set(bookId, []);
        afterMap.get(bookId).push(p);
      } else {
        endItems.push(p);
      }
    });

    const combined = [];

    startItems.forEach(function (p) {
      combined.push(toDecorEntry(p, isMobile));
    });

    bookEntries.forEach(function (bookEntry) {
      const beforeList = beforeMap.get(bookEntry.book.id);
      if (beforeList && beforeList.length > 0) {
        beforeList.forEach(function (p) {
          combined.push(toDecorEntry(p, isMobile));
        });
      }

      combined.push(bookEntry);

      const afterList = afterMap.get(bookEntry.book.id);
      if (afterList && afterList.length > 0) {
        afterList.forEach(function (p) {
          combined.push(toDecorEntry(p, isMobile));
        });
      }
    });

    endItems.forEach(function (p) {
      combined.push(toDecorEntry(p, isMobile));
    });

    return combined;
  }

  // ==================== 通常モードのタップ演出 ====================
  function triggerDecorAction(wrapEl, item) {
    if (!wrapEl || !item) return;
    wrapEl.classList.remove('is-acting', 'is-pair-acting');
    void wrapEl.offsetWidth;
    wrapEl.classList.add('is-acting');

    if (item.actionType === 'flip') {
      wrapEl.classList.toggle('is-hourglass-inverted');
    }

    const handledByPairing =
      window.MURAKAMI_DECOR_PAIRINGS &&
      typeof window.MURAKAMI_DECOR_PAIRINGS.handleDecorTap === 'function' &&
      window.MURAKAMI_DECOR_PAIRINGS.handleDecorTap(wrapEl, item, showToast);

    if (handledByPairing) {
      wrapEl.classList.add('is-pair-acting');
    } else {
      playDecorSound(item.actionType);
      showToast(item.caption, wrapEl);
    }

    window.clearTimeout(wrapEl._decorActTimer);
    wrapEl._decorActTimer = window.setTimeout(function () {
      wrapEl.classList.remove('is-acting', 'is-pair-acting');
    }, 1350);
  }

  // ==================== Pointer Events カスタムドラッグ＆ドロップ ====================
  function ensureOverlayElements() {
    if (!ghostEl) {
      ghostEl = document.createElement('div');
      ghostEl.id = 'decor-drag-ghost';
      ghostEl.className = 'decor-drag-ghost';
      ghostEl.setAttribute('aria-hidden', 'true');
      ghostEl.hidden = true;
      document.body.appendChild(ghostEl);
    }

    if (!dropIndicatorEl) {
      dropIndicatorEl = document.createElement('div');
      dropIndicatorEl.id = 'decor-drop-indicator';
      dropIndicatorEl.className = 'decor-drop-indicator';
      dropIndicatorEl.setAttribute('aria-hidden', 'true');
      dropIndicatorEl.hidden = true;
      document.body.appendChild(dropIndicatorEl);
    }

    if (!trashZoneEl) {
      trashZoneEl = document.createElement('div');
      trashZoneEl.id = 'decor-trash-zone';
      trashZoneEl.className = 'decor-trash-zone';
      trashZoneEl.setAttribute('aria-hidden', 'true');
      trashZoneEl.hidden = true;

      const iconWrap = document.createElement('span');
      iconWrap.className = 'decor-trash-icon';
      iconWrap.innerHTML = TRASH_SVG;

      trashLabelEl = document.createElement('span');
      trashLabelEl.className = 'decor-trash-label';
      trashLabelEl.textContent = '削除';

      trashZoneEl.appendChild(iconWrap);
      trashZoneEl.appendChild(trashLabelEl);
      document.body.appendChild(trashZoneEl);
    }
  }

  function updateGhostPosition() {
    if (!ghostEl || drag.phase !== 'dragging') return;
    const yOffset = drag.pointerType === 'touch' ? 40 : 12;
    ghostEl.style.left = Math.round(drag.curX) + 'px';
    ghostEl.style.top = Math.round(drag.curY - yOffset) + 'px';
  }

  function clearRowHighlight() {
    if (drag.highlightedRowEl) {
      drag.highlightedRowEl.classList.remove('is-drop-row');
      drag.highlightedRowEl = null;
    }
  }

  function isPointOverTrash(x, y) {
    if (!trashZoneEl || trashZoneEl.hidden) return false;
    const rect = trashZoneEl.getBoundingClientRect();
    const pad = 14;
    return (
      x >= rect.left - pad &&
      x <= rect.right + pad &&
      y >= rect.top - pad &&
      y <= rect.bottom + pad
    );
  }

  function findNearestDropCandidate(clientX, clientY) {
    const bookshelfEl = document.getElementById('bookshelf');
    if (!bookshelfEl || bookshelfEl.hidden) return null;

    // トレイ上を覆っている場合は棚への誤ドロップを防ぐ
    if (trayEl && !trayEl.hidden) {
      const trayRect = trayEl.getBoundingClientRect();
      if (clientY >= trayRect.top - 4) return null;
    }

    const probeX = clientX;
    const probeY = drag.pointerType === 'touch' ? clientY - 34 : clientY;

    const bookcases = bookshelfEl.querySelectorAll('.bookcase');
    let bestRow = null;
    let bestEra = null;
    let bestRowIndex = 0;
    let bestTotalRows = 1;
    let bestVertDist = Infinity;

    for (let i = 0; i < bookcases.length; i += 1) {
      const bc = bookcases[i];
      const era = bc.dataset.era;
      if (!era) continue;

      const bcRect = bc.getBoundingClientRect();
      if (probeX < bcRect.left - 36 || probeX > bcRect.right + 36) continue;
      if (bcRect.bottom < -40 || bcRect.top > window.innerHeight + 40) continue;

      const rows = bc.querySelectorAll('.shelf-row');
      for (let r = 0; r < rows.length; r += 1) {
        const rowEl = rows[r];
        const rRect = rowEl.getBoundingClientRect();
        let vDist = 0;
        if (probeY < rRect.top) vDist = rRect.top - probeY;
        else if (probeY > rRect.bottom) vDist = probeY - rRect.bottom;

        if (vDist < bestVertDist && vDist <= 56) {
          bestVertDist = vDist;
          bestRow = rowEl;
          bestEra = era;
          bestRowIndex = Number(rowEl.dataset.rowIndex || r);
          bestTotalRows = Number(rowEl.dataset.totalRows || rows.length);
        }
      }
    }

    if (!bestRow || !bestEra) return null;

    const booksRow = bestRow.querySelector('.shelf-books');
    if (!booksRow) return null;

    const booksRowRect = booksRow.getBoundingClientRect();
    const rowSpines = Array.from(booksRow.querySelectorAll('.book-spine'));
    const isFirstRow = bestRowIndex === 0;
    const isLastRow = bestRowIndex === bestTotalRows - 1;

    const candidates = [];

    if (rowSpines.length > 0) {
      // 段の左端（最初の本の前）
      const firstRect = rowSpines[0].getBoundingClientRect();
      candidates.push({
        era: bestEra,
        position: isFirstRow ? 'start' : 'before:' + rowSpines[0].dataset.bookId,
        x: firstRect.left - 2,
      });

      // 本と本の隙間
      for (let k = 0; k < rowSpines.length - 1; k += 1) {
        const rectA = rowSpines[k].getBoundingClientRect();
        const rectB = rowSpines[k + 1].getBoundingClientRect();
        candidates.push({
          era: bestEra,
          position: 'after:' + rowSpines[k].dataset.bookId,
          x: (rectA.right + rectB.left) / 2,
        });
      }

      // 段の右端（最終段なら 'end'、途中段ならその段の最後の本の直後）
      const lastSpine = rowSpines[rowSpines.length - 1];
      let rightEdgeX = lastSpine.getBoundingClientRect().right + 3;
      if (isLastRow) {
        const children = booksRow.children;
        for (let c = children.length - 1; c >= 0; c -= 1) {
          const ch = children[c];
          if (ch.classList && ch.classList.contains('is-drag-origin')) continue;
          if (ch.classList && ch.classList.contains('shelf-bookend')) continue;
          rightEdgeX = Math.max(rightEdgeX, ch.getBoundingClientRect().right + 3);
          break;
        }
      }
      candidates.push({
        era: bestEra,
        position: isLastRow ? 'end' : 'after:' + lastSpine.dataset.bookId,
        x: rightEdgeX,
      });
    } else {
      // 小物だけの段
      candidates.push({
        era: bestEra,
        position: 'end',
        x: Math.min(booksRowRect.right - 10, Math.max(booksRowRect.left + 12, probeX)),
      });
    }

    let bestCand = candidates[0];
    let bestDx = Math.abs(probeX - bestCand.x);
    for (let j = 1; j < candidates.length; j += 1) {
      const dx = Math.abs(probeX - candidates[j].x);
      if (dx < bestDx) {
        bestDx = dx;
        bestCand = candidates[j];
      }
    }

    const indicatorHeight = Math.max(66, Math.min(185, booksRowRect.height - 10));
    const indicatorTop = booksRowRect.bottom - indicatorHeight - 2;

    return {
      era: bestCand.era,
      position: bestCand.position,
      x: bestCand.x,
      top: indicatorTop,
      height: indicatorHeight,
      rowEl: bestRow,
    };
  }

  function updateDropTarget() {
    if (drag.phase !== 'dragging') return;

    const probeY = drag.pointerType === 'touch' ? drag.curY - 26 : drag.curY;
    const overTrash =
      isPointOverTrash(drag.curX, drag.curY) || isPointOverTrash(drag.curX, probeY);

    drag.overTrash = overTrash;

    if (trashZoneEl) {
      trashZoneEl.classList.toggle('is-over-trash', overTrash);
    }
    if (ghostEl) {
      ghostEl.classList.toggle('is-over-trash', overTrash);
    }

    if (overTrash) {
      drag.targetCandidate = null;
      clearRowHighlight();
      if (dropIndicatorEl) dropIndicatorEl.hidden = true;
      return;
    }

    const candidate = findNearestDropCandidate(drag.curX, drag.curY);
    drag.targetCandidate = candidate;

    if (!candidate) {
      clearRowHighlight();
      if (dropIndicatorEl) dropIndicatorEl.hidden = true;
      return;
    }

    if (drag.highlightedRowEl !== candidate.rowEl) {
      clearRowHighlight();
      candidate.rowEl.classList.add('is-drop-row');
      drag.highlightedRowEl = candidate.rowEl;
    }

    if (dropIndicatorEl) {
      dropIndicatorEl.style.left = Math.round(candidate.x) + 'px';
      dropIndicatorEl.style.top = Math.round(candidate.top) + 'px';
      dropIndicatorEl.style.height = Math.round(candidate.height) + 'px';
      dropIndicatorEl.hidden = false;
    }
  }

  function runAutoScrollStep() {
    if (drag.phase !== 'dragging') {
      drag.autoScrollRaf = 0;
      return;
    }

    const topEdge = 82;
    const trayTop =
      trayEl && !trayEl.hidden ? trayEl.getBoundingClientRect().top : window.innerHeight;
    const bottomHotStart = trayTop - 72;
    let deltaY = 0;

    if (drag.curY < topEdge) {
      const ratio = Math.min(1, (topEdge - drag.curY) / topEdge);
      deltaY = -Math.max(2, Math.round(ratio * 14));
    } else if (drag.curY > bottomHotStart && drag.curY < trayTop + 18) {
      const ratio = Math.min(1, (drag.curY - bottomHotStart) / 72);
      deltaY = Math.max(2, Math.round(ratio * 14));
    }

    if (deltaY !== 0 && typeof window.scrollBy === 'function') {
      const beforeY = window.scrollY || window.pageYOffset || 0;
      window.scrollBy(0, deltaY);
      const afterY = window.scrollY || window.pageYOffset || 0;
      if (afterY !== beforeY) {
        updateDropTarget();
      }
    }

    drag.autoScrollRaf = window.requestAnimationFrame(runAutoScrollStep);
  }

  function beginDrag() {
    if (drag.phase !== 'pending') return;
    const item = CATALOG_MAP.get(drag.itemId);
    if (!item) {
      resetDragState();
      return;
    }

    drag.phase = 'dragging';
    suppressClickUntil = Date.now() + 450;
    upgradeDragListenersToActive();

    ensureOverlayElements();
    playDecorSound('pickup');

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(14);
      } catch (_err) {}
    }

    document.body.classList.add('is-decor-dragging');
    document.body.classList.add(
      drag.source === 'shelf' ? 'is-decor-dragging-from-shelf' : 'is-decor-dragging-from-tray'
    );

    if (drag.originEl) {
      drag.originEl.classList.add('is-drag-origin');
      if (drag.source === 'tray') {
        drag.originEl.classList.add('is-hold-pop');
      }
    }

    if (trashLabelEl) {
      trashLabelEl.textContent = drag.source === 'shelf' ? '削除' : '中止';
    }

    const isMobile = window.innerWidth <= 768;
    const dims = getScaledDimensions(item, isMobile);
    ghostEl.innerHTML = item.svg;
    ghostEl.style.width = dims.width + 'px';
    ghostEl.style.height = dims.height + 'px';
    ghostEl.classList.toggle('is-flipped', drag.flipped);
    ghostEl.classList.remove('is-over-trash');
    ghostEl.hidden = false;

    updateGhostPosition();
    updateDropTarget();

    if (!drag.autoScrollRaf) {
      drag.autoScrollRaf = window.requestAnimationFrame(runAutoScrollStep);
    }
  }

  function resetDragState() {
    detachDragListeners();
    window.clearTimeout(drag.holdTimer);
    drag.holdTimer = null;

    if (drag.autoScrollRaf && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(drag.autoScrollRaf);
    }
    drag.autoScrollRaf = 0;

    clearRowHighlight();

    if (drag.originEl) {
      drag.originEl.classList.remove('is-drag-origin', 'is-hold-pop');
    }
    if (ghostEl) {
      ghostEl.hidden = true;
      ghostEl.classList.remove('is-over-trash', 'is-flipped');
    }
    if (dropIndicatorEl) {
      dropIndicatorEl.hidden = true;
    }
    if (trashZoneEl) {
      trashZoneEl.classList.remove('is-over-trash');
    }
    if (trashLabelEl) {
      trashLabelEl.textContent = '削除';
    }

    document.body.classList.remove(
      'is-decor-dragging',
      'is-decor-dragging-from-shelf',
      'is-decor-dragging-from-tray'
    );

    drag.phase = 'idle';
    drag.source = null;
    drag.pointerId = null;
    drag.itemId = null;
    drag.instanceId = null;
    drag.flipped = false;
    drag.originEl = null;
    drag.overTrash = false;
    drag.targetCandidate = null;
  }

  function startPendingDrag(opts) {
    resetDragState();

    drag.phase = 'pending';
    drag.source = opts.source;
    drag.pointerId = opts.pointerId;
    drag.pointerType = opts.pointerType || 'mouse';
    drag.itemId = opts.itemId;
    drag.instanceId = opts.instanceId || null;
    drag.flipped = Boolean(opts.flipped);
    drag.startX = opts.clientX;
    drag.startY = opts.clientY;
    drag.curX = opts.clientX;
    drag.curY = opts.clientY;
    drag.originEl = opts.originEl || null;
    attachPendingDragListeners();

    const holdDelay = opts.source === 'tray' ? TRAY_HOLD_MS : SHELF_HOLD_MS;
    drag.holdTimer = window.setTimeout(function () {
      drag.holdTimer = null;
      beginDrag();
    }, holdDelay);
  }

  function handleGlobalPointerMove(event) {
    if (drag.phase === 'idle') return;
    if (drag.pointerId !== null && event.pointerId !== undefined && event.pointerId !== drag.pointerId) {
      return;
    }

    drag.curX = event.clientX;
    drag.curY = event.clientY;
    const dx = drag.curX - drag.startX;
    const dy = drag.curY - drag.startY;
    const dist = Math.hypot(dx, dy);

    if (drag.phase === 'pending') {
      if (drag.source === 'tray') {
        // トレイ上でホールド完了前に動いた場合は横スクロールを優先してキャンセル
        if (dist > MOVE_CANCEL_PX) {
          resetDragState();
        }
      } else if (drag.source === 'shelf') {
        if (dist > MOVE_CANCEL_PX) {
          if (drag.pointerType === 'mouse') {
            // マウスでは8px以上ドラッグしたら即移動開始
            window.clearTimeout(drag.holdTimer);
            drag.holdTimer = null;
            beginDrag();
          } else {
            // タッチでは150ms未満の大きな縦移動はページスクロールを優先してキャンセル
            resetDragState();
          }
        }
      }
      return;
    }

    if (drag.phase === 'dragging') {
      if (event.cancelable) event.preventDefault();
      updateGhostPosition();
      updateDropTarget();
    }
  }

  function handleGlobalPointerUp(event) {
    if (drag.phase === 'idle') return;
    if (drag.pointerId !== null && event.pointerId !== undefined && event.pointerId !== drag.pointerId) {
      return;
    }

    // 待機中のまま離された＝短いタップ
    if (drag.phase === 'pending') {
      const src = drag.source;
      const instId = drag.instanceId;
      const itemId = drag.itemId;
      const origin = drag.originEl;
      resetDragState();

      if (src === 'shelf' && instId) {
        suppressClickUntil = Date.now() + 260;
        toggleFlip(instId);
        const item = CATALOG_MAP.get(itemId);
        if (item) showToast('「' + item.name + '」を左右反転しました');
      } else if (src === 'tray' && itemId) {
        const item = CATALOG_MAP.get(itemId);
        if (item) {
          showToast('「' + item.name + '」を長押ししたまま本棚へドラッグしてください', origin);
        }
      }
      return;
    }

    // ドラッグ完了（ドロップ処理）
    if (drag.phase === 'dragging') {
      drag.curX = event.clientX;
      drag.curY = event.clientY;
      updateDropTarget();

      const src = drag.source;
      const itemId = drag.itemId;
      const instId = drag.instanceId;
      const overTrash = drag.overTrash;
      const candidate = drag.targetCandidate;
      const item = CATALOG_MAP.get(itemId);

      resetDragState();
      suppressClickUntil = Date.now() + 280;

      if (overTrash) {
        if (src === 'shelf' && instId) {
          removePlacement(instId, false);
          if (trashZoneEl) {
            trashZoneEl.classList.remove('is-trashed');
            void trashZoneEl.offsetWidth;
            trashZoneEl.classList.add('is-trashed');
            window.setTimeout(function () {
              if (trashZoneEl) trashZoneEl.classList.remove('is-trashed');
            }, 420);
          }
          if (item) showToast('「' + item.name + '」を片付けました');
        }
        return;
      }

      if (!candidate) return;

      if (src === 'tray' && itemId) {
        addPlacement(itemId, candidate.era, candidate.position);
      } else if (src === 'shelf' && instId) {
        relocatePlacement(instId, candidate.era, candidate.position);
      }
    }
  }

  function handleGlobalPointerCancel(event) {
    if (drag.phase === 'idle') return;
    if (drag.pointerId !== null && event.pointerId !== undefined && event.pointerId !== drag.pointerId) {
      return;
    }
    resetDragState();
  }

  // モバイルブラウザでのドラッグ中の画面スクロール巻き込みを完全防止
  function handleGlobalTouchMove(event) {
    if (drag.phase === 'dragging' && event.cancelable) {
      event.preventDefault();
    }
  }

  // ==================== 小物DOM生成 ====================
  function createDecorElement(entry) {
    const placement = entry.placement;
    const item = entry.item;
    const isJustPlaced = justPlacedInstanceId === placement.instanceId;

    const wrap = document.createElement('div');
    wrap.className =
      'shelf-decor decor-action--' +
      item.actionType +
      (placement.flipped ? ' is-flipped' : '') +
      (editMode ? ' is-editing' : '') +
      (isJustPlaced ? ' is-just-placed' : '');
    wrap.dataset.instanceId = placement.instanceId;
    wrap.dataset.itemId = item.id;
    wrap.dataset.actionType = item.actionType;
    wrap.style.setProperty('--decor-w', entry.width + 'px');
    wrap.style.setProperty('--decor-h', entry.height + 'px');

    const bodyBtn = document.createElement('button');
    bodyBtn.type = 'button';
    bodyBtn.className = 'shelf-decor-body';
    bodyBtn.setAttribute(
      'aria-label',
      editMode
        ? item.name + '（短くタップで左右反転／長押しドラッグで移動・ゴミ箱へ削除）'
        : item.name + '：' + item.caption
    );
    bodyBtn.title = editMode
      ? item.name + '（ドラッグで移動・短タップで反転）'
      : item.name;
    bodyBtn.innerHTML = item.svg;

    // 模様替えモード：Pointer Events でホールドドラッグ＆短タップ反転
    bodyBtn.addEventListener('pointerdown', function (event) {
      if (!editMode) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      startPendingDrag({
        source: 'shelf',
        pointerId: event.pointerId,
        pointerType: event.pointerType || 'mouse',
        itemId: item.id,
        instanceId: placement.instanceId,
        flipped: placement.flipped,
        clientX: event.clientX,
        clientY: event.clientY,
        originEl: wrap,
      });
    });

    // 通常モード：タップ・クリック演出（キーボード操作含む）
    bodyBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      if (Date.now() < suppressClickUntil) return;
      if (editMode) {
        // キーボード Enter/Space 等のクリック時は反転
        toggleFlip(placement.instanceId);
      } else {
        triggerDecorAction(wrap, item);
      }
    });

    // 長押しコンテキストメニュー（スマホ）の誤出現防止
    bodyBtn.addEventListener('contextmenu', function (event) {
      if (editMode) event.preventDefault();
    });

    wrap.appendChild(bodyBtn);
    observeDecorVisibility(wrap);
    return wrap;
  }

  // ==================== コンパクトな模様替えトレイUI（年代ボタン廃止） ====================
  function syncTrayUI() {
    if (toggleBtnEl) {
      toggleBtnEl.classList.toggle('is-decor-active', editMode);
      toggleBtnEl.setAttribute('aria-pressed', String(editMode));
    }

    document.body.classList.toggle('is-decor-mode', editMode);

    if (trayEl) {
      trayEl.hidden = !editMode;
      trayEl.setAttribute('aria-hidden', String(!editMode));
    }

    if (trashZoneEl) {
      trashZoneEl.hidden = !editMode;
      trashZoneEl.setAttribute('aria-hidden', String(!editMode));
    }

    if (trayCountEl) {
      const faceOutCount =
        typeof hooks.getFaceOutCount === 'function' ? Number(hooks.getFaceOutCount()) || 0 : 0;
      trayCountEl.textContent =
        '配置中：' + placements.length + '個' + (faceOutCount > 0 ? ' ／ 表紙飾り：' + faceOutCount + '冊' : '');
    }

    if (resetFaceOutBtnEl) {
      const faceOutCount =
        typeof hooks.getFaceOutCount === 'function' ? Number(hooks.getFaceOutCount()) || 0 : 0;
      resetFaceOutBtnEl.hidden = faceOutCount === 0;
      resetFaceOutBtnEl.textContent =
        faceOutCount > 0 ? '表紙をすべて戻す (' + faceOutCount + ')' : '表紙をすべて戻す';
    }
  }

  function buildTrayUI() {
    if (trayEl) return;
    ensureOverlayElements();

    trayEl = document.createElement('aside');
    trayEl.id = 'decor-tray';
    trayEl.className = 'decor-tray';
    trayEl.setAttribute('aria-label', '書斎の小物トレイ');
    trayEl.setAttribute('aria-hidden', 'true');
    trayEl.hidden = true;

    const inner = document.createElement('div');
    inner.className = 'decor-tray-inner';

    // 上段ヘッダー：タイトル・件数・操作ボタン
    const header = document.createElement('div');
    header.className = 'decor-tray-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'decor-tray-title-wrap';

    const title = document.createElement('strong');
    title.className = 'decor-tray-title';
    title.textContent = '書斎の小物トレイ';

    trayCountEl = document.createElement('span');
    trayCountEl.className = 'decor-tray-count';

    titleWrap.appendChild(title);
    titleWrap.appendChild(trayCountEl);

    const actions = document.createElement('div');
    actions.className = 'decor-tray-actions';

    const presetBtn = document.createElement('button');
    presetBtn.type = 'button';
    presetBtn.id = 'decor-reset-btn';
    presetBtn.className = 'decor-tray-btn';
    presetBtn.textContent = 'おすすめ配置';
    presetBtn.addEventListener('click', resetToDefault);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.id = 'decor-clear-btn';
    clearBtn.className = 'decor-tray-btn';
    clearBtn.textContent = 'すべて片付ける';
    clearBtn.addEventListener('click', clearAll);

    resetFaceOutBtnEl = document.createElement('button');
    resetFaceOutBtnEl.type = 'button';
    resetFaceOutBtnEl.id = 'decor-reset-faceout-btn';
    resetFaceOutBtnEl.className = 'decor-tray-btn decor-tray-btn--faceout';
    resetFaceOutBtnEl.textContent = '表紙をすべて戻す';
    resetFaceOutBtnEl.hidden = true;
    resetFaceOutBtnEl.addEventListener('click', function () {
      const count =
        typeof hooks.getFaceOutCount === 'function' ? Number(hooks.getFaceOutCount()) || 0 : 0;
      if (count === 0) return;
      if (typeof window.confirm === 'function') {
        const ok = window.confirm(
          '表紙を向けて飾っている本（' + count + '冊）をすべて背表紙に戻しますか？'
        );
        if (!ok) return;
      }
      if (typeof hooks.clearAllFaceOut === 'function') {
        hooks.clearAllFaceOut();
        showToast('表紙向きにしていた本をすべて背表紙に戻しました');
      }
    });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.id = 'decor-done-btn';
    doneBtn.className = 'decor-tray-btn decor-tray-btn--done';
    doneBtn.textContent = '完了';
    doneBtn.addEventListener('click', function () {
      setEditMode(false);
    });

    actions.appendChild(presetBtn);
    actions.appendChild(clearBtn);
    actions.appendChild(resetFaceOutBtnEl);
    actions.appendChild(doneBtn);

    header.appendChild(titleWrap);
    header.appendChild(actions);

    // 1行ガイド文（小物ドラッグ＆本タップ面出し切替）
    const guide = document.createElement('p');
    guide.className = 'decor-tray-guide';
    guide.textContent =
      '小物を長押しして本と本の間へドラッグ ／ 右のゴミ箱で削除 ・ 本をタップで表紙を向けて飾れます';

    // 10種類の小物パレット（横スクロール＋長押しホールドドラッグ）
    trayPaletteEl = document.createElement('div');
    trayPaletteEl.className = 'decor-palette';
    trayPaletteEl.setAttribute('role', 'list');
    trayPaletteEl.setAttribute('aria-label', '長押しして本棚へ運ぶ小物一覧');

    DECOR_CATALOG.forEach(function (item) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'decor-palette-item';
      btn.dataset.itemId = item.id;
      btn.setAttribute('aria-label', item.name + 'を長押しして本棚へドラッグ');

      const thumb = document.createElement('span');
      thumb.className = 'decor-palette-thumb';
      thumb.innerHTML = item.svg;

      const name = document.createElement('span');
      name.className = 'decor-palette-name';
      name.textContent = item.name;

      btn.appendChild(thumb);
      btn.appendChild(name);

      btn.addEventListener('pointerdown', function (event) {
        if (!editMode) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        startPendingDrag({
          source: 'tray',
          pointerId: event.pointerId,
          pointerType: event.pointerType || 'mouse',
          itemId: item.id,
          clientX: event.clientX,
          clientY: event.clientY,
          originEl: btn,
        });
      });

      btn.addEventListener('contextmenu', function (event) {
        event.preventDefault();
      });

      trayPaletteEl.appendChild(btn);
    });

    inner.appendChild(header);
    inner.appendChild(guide);
    inner.appendChild(trayPaletteEl);
    trayEl.appendChild(inner);
    document.body.appendChild(trayEl);
  }

  function setEditMode(nextMode) {
    const flag = Boolean(nextMode);
    if (editMode === flag) return;
    resetDragState();
    editMode = flag;

    if (editMode) {
      hooks.closeMobileDrawer();
      hooks.ensureShelfView();
    } else {
      hideToast();
    }

    syncTrayUI();
    hooks.rerender();
    window.dispatchEvent(
      new CustomEvent('bookshelf:decorModeChanged', { detail: { active: editMode } })
    );
  }

  function init(config) {
    if (config && typeof config === 'object') {
      hooks = Object.assign({}, hooks, config);
    }
    placements = loadPlacements();
    toggleBtnEl = document.getElementById('decor-toggle-btn');

    buildTrayUI();
    syncTrayUI();

    if (toggleBtnEl) {
      toggleBtnEl.addEventListener('click', function () {
        setEditMode(!editMode);
      });
    }

    window.addEventListener(
      'scroll',
      function () {
        if (!toastEl || !toastEl.classList.contains('is-visible')) return;
        if (!toastEl.classList.contains('is-fixed-bottom')) {
          hideToast();
        }
      },
      { passive: true }
    );
  }

  // ==================== グローバル公開 ====================
  window.MURAKAMI_DECOR = {
    STORAGE_KEY: STORAGE_KEY,
    CATALOG: DECOR_CATALOG,
    init: init,
    isEditMode: function () {
      return editMode;
    },
    isDragging: function () {
      return drag.phase === 'dragging' || Date.now() < suppressClickUntil;
    },
    syncFaceOutUI: syncTrayUI,
    showToast: showToast,
    setEditMode: setEditMode,
    getPlacements: function () {
      return placements.map(function (p) {
        return Object.assign({}, p);
      });
    },
    sanitizePlacements: sanitizePlacements,
    replacePlacements: replacePlacements,
    mergePlacements: mergePlacements,
    addPlacement: addPlacement,
    relocatePlacement: relocatePlacement,
    toggleFlip: toggleFlip,
    removePlacement: removePlacement,
    resetToDefault: resetToDefault,
    clearAll: clearAll,
    buildShelfEntriesForEra: buildShelfEntriesForEra,
    createDecorElement: createDecorElement,
  };
})();
