/**
 * 村上春樹 全著作年表 — 「書斎の探索ノート」（全37種類の隠し要素記録）
 *
 * - 4カテゴリ・全37種（夜の書斎1 / 物語の余韻10 / 書斎の合言葉15 / 小物の共鳴11）
 * - 未発見時は詩的なヒントのみ表示し、初発見時に静かに localStorage へ記録＆ミニ通知
 * - 手帳モーダルDOMは初回オープン時に遅延生成（通常時の常駐DOM負荷を最小化）
 * - JSONバックアップ（エクスポート／インポート・後方互換）連携APIを提供
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'murakami_bookshelf_secrets';

  const CATEGORIES = [
    { id: 'all', label: 'すべて' },
    { id: 'night', label: '夜の書斎' },
    { id: 'book', label: '物語の余韻' },
    { id: 'search', label: '合言葉' },
    { id: 'pairing', label: '小物の共鳴' },
  ];

  const CATEGORY_LABELS = {
    night: '夜の書斎',
    book: '物語の余韻',
    search: '書斎の合言葉',
    pairing: '小物の共鳴',
  };

  // ==================== 全37種類の隠し要素カタログ ====================
  const SECRETS_CATALOG = [
    // カテゴリA：夜の書斎（1種）
    {
      id: 'two-moons',
      category: 'night',
      title: '大小ふたつの月',
      source: '『1Q84』／夜のランプ',
      hint: '夜の書斎で『1Q84』を閉じるか、頭上のランプを何度か叩いてみる。',
      memo: '暗がりに、少し歪んだ緑色の小さな月がもうひとつ浮かんでいた。',
    },

    // カテゴリB：物語の余韻（作品別演出・10種）
    {
      id: 'book-kafka-fish',
      category: 'book',
      title: '空から降る魚',
      source: '『海辺のカフカ』',
      hint: '四国の図書館へ旅立つ少年の物語を閉じたあと、空を見上げてみる。',
      memo: '棚の上から、銀色の魚たちが雨のように静かに降ってきた。',
    },
    {
      id: 'book-commendatore-bell',
      category: 'book',
      title: '遠くで鳴る鈴の音',
      source: '『騎士団長殺し』',
      hint: '夜の書斎で音を聴ける状態にして、肖像画家の物語を少し開いたまま待つ。',
      memo: '雑木林の奥から、澄んだ小さな鈴の音が二度だけ響いた。',
    },
    {
      id: 'book-windup-well',
      category: 'book',
      title: '井戸の底とぜんまい鳥',
      source: '『ねじまき鳥クロニクル』',
      hint: 'いなくなった猫と妻を探す長編を閉じると、光のかたちが変わる。',
      memo: '四隅が深く沈み、井戸の底から見上げるような丸い光が差した。',
    },
    {
      id: 'book-sheep-walk',
      category: 'book',
      title: '星形の斑紋を持つ羊',
      source: '『羊をめぐる冒険』',
      hint: '一枚の写真から北海道へ向かう物語を閉じたあと、棚板の端を見てみる。',
      memo: '背中に小さな星印のある白い羊が、棚の上をトコトコ横切っていった。',
    },
    {
      id: 'book-shadow-detach',
      category: 'book',
      title: '離れる影',
      source: '『世界の終りとハードボイルド・ワンダーランド』／『街とその不確かな壁』',
      hint: '高い壁に囲まれた街の物語を閉じた直後、背表紙の足元をよく見る。',
      memo: '影が一瞬だけ本体から離れ、また静かに戻っていった。',
    },
    {
      id: 'book-sputnik-satellite',
      category: 'book',
      title: '夜空を横切る衛星',
      source: '『スプートニクの恋人』',
      hint: '夜の書斎で、ギリシャの島へ消えた人の物語を閉じて上の方を眺める。',
      memo: '暗い空の向こうを、小さな人工衛星の光が斜めに横切って消えた。',
    },
    {
      id: 'book-dance-rhythm',
      category: 'book',
      title: 'リズムに合わせて揺れる本',
      source: '『ダンス・ダンス・ダンス』',
      hint: '音楽の鳴っているあいだ踊り続ける物語を閉じたあと、同じ段の本を見る。',
      memo: '隣り合う本たちが、ジャズのリズムに合わせて小さく弾んだ。',
    },
    {
      id: 'book-tsukuru-color',
      category: 'book',
      title: '色が抜けて戻る瞬間',
      source: '『色彩を持たない多崎つくると、彼の巡礼の年』',
      hint: '名前に色を持たない青年の巡礼の物語を閉じると、書斎の彩りが変わる。',
      memo: 'ほんの数秒、本棚から色がすっと抜け落ち、やがて静かに戻った。',
    },
    {
      id: 'book-frog-quake',
      category: 'book',
      title: '微かな揺れとかえるくん',
      source: '『神の子どもたちはみな踊る』',
      hint: '東京を救う小さな相棒が登場する連作短篇集を閉じてみる。',
      memo: '書斎がほんのわずかに揺れ、棚の隅から小さな緑のかえるが跳ねた。',
    },
    {
      id: 'book-elephant-vanish',
      category: 'book',
      title: '薄れて戻る背表紙',
      source: '『象の消滅』',
      hint: 'ある日ふっと姿を消した大きな生き物の短篇集を閉じ、その背表紙を見つめる。',
      memo: '背表紙がゆっくりと透けて薄れ、目をこすった頃に元に戻っていた。',
    },

    // カテゴリC：書斎の合言葉（検索ワード・15種）
    {
      id: 'search-yareyare',
      category: 'search',
      title: '「やれやれ」',
      source: '検索ワード',
      hint: 'ため息まじりの、おなじみの口癖を検索窓に打ち込んでみる。',
      memo: 'やれやれ、と僕は言った。',
    },
    {
      id: 'search-spaghetti',
      category: 'search',
      title: '「スパゲッティ」',
      source: '検索ワード',
      hint: 'FMラジオを聴きながら台所で茹でたくなる料理名を検索してみる。',
      memo: 'ちょうど七分を測れる小さなタイマーが書斎に現れた。',
    },
    {
      id: 'search-dolphin-hotel',
      category: 'search',
      title: '「いるかホテル」',
      source: '検索ワード',
      hint: '札幌にあったはずの、少し古びた宿の名前を探してみる。',
      memo: 'ここにはもうないようだ。画面の隅から羊がそっと覗いた。',
    },
    {
      id: 'search-well',
      category: 'search',
      title: '「井戸」',
      source: '検索ワード',
      hint: '深く掘られた、静かで冷たい場所の名前を検索窓に入れてみる。',
      memo: '昼の書斎にさえ、真上から一筋の静かな縦の光が差し込んだ。',
    },
    {
      id: 'search-1973-pinball',
      category: 'search',
      title: '「1973／ピンボール」',
      source: '検索ワード',
      hint: '双子の女の子と過ごした年号、あるいはあのゲームの台の名前を検索してみる。',
      memo: '見出しの年号が電光スコアのように回り、小さな電子音が響いた。',
    },
    {
      id: 'search-js-bar',
      category: 'search',
      title: '「ジェイズ・バー」',
      source: '検索ワード',
      hint: '古い港町にある、いつも冷えたビールとピーナッツが出る店の名前を探してみる。',
      memo: 'カウンターの隅に、冷えたビールとピーナッツの皿が置かれた。',
    },
    {
      id: 'search-peter-cat',
      category: 'search',
      title: '「ピーター・キャット」',
      source: '検索ワード',
      hint: '千駄ヶ谷にあった、猫の名前を冠したジャズ喫茶を検索窓に打ち込んでみる。',
      memo: '千駄ヶ谷の地下から、古いジャズのベースラインが聴こえてきた。',
    },
    {
      id: 'search-watanabe-noboru',
      category: 'search',
      title: '「ワタナベノボル」',
      source: '検索ワード',
      hint: 'いなくなった猫の名前でもあり、厄介な義兄の名前でもある名を検索してみる。',
      memo: 'どこかから、小さな猫の気配がこちらを覗き込んだ。',
    },
    {
      id: 'search-little-people',
      category: 'search',
      title: '「リトル・ピープル」',
      source: '検索ワード',
      hint: '暗がりで不思議な繭を編む小さな存在、あるいはその繭の名前を探してみる。',
      memo: '暗がりに、目に見えないほど細い銀色の糸が静かに浮かんだ。',
    },
    {
      id: 'search-inklings',
      category: 'search',
      title: '「やみくろ」',
      source: '検索ワード',
      hint: '地下の暗い水路に棲むと噂される生き物の名前を検索窓に入れてみる。',
      memo: '暗い水路の奥で小さな波紋が広がり、遠い水滴の音が響いた。',
    },
    {
      id: 'search-unicorn',
      category: 'search',
      title: '「一角獣」',
      source: '検索ワード',
      hint: '高い壁に囲まれた街に棲む、金色の毛並みを持つ獣の名前を探してみる。',
      memo: '静かな雪が書斎に舞い落ち、古い夢の気配が通り過ぎた。',
    },
    {
      id: 'search-crow',
      category: 'search',
      title: '「カラス」',
      source: '検索ワード',
      hint: '十五歳の少年に静かに語りかける、黒い鳥の名を検索窓に打ち込んでみる。',
      memo: '黒い鳥のシルエットが、書斎の上空を静かに横切っていった。',
    },
    {
      id: 'search-elevator',
      category: 'search',
      title: '「エレベーター」',
      source: '検索ワード',
      hint: '音もなく地下深くへと降りていく、あの密室の乗り物を検索してみる。',
      memo: '音もなく階数表示が地下へと降りていき、やがて静かに消灯した。',
    },
    {
      id: 'search-ironing',
      category: 'search',
      title: '「アイロン」',
      source: '検索ワード',
      hint: 'シャツを仕上げる十二の工程に欠かせない道具の名前を検索してみる。',
      memo: '白い蒸気がふわりと昇り、静かな儀式のような時間が流れた。',
    },
    {
      id: 'search-donut',
      category: 'search',
      title: '「ドーナツ」',
      source: '検索ワード',
      hint: 'ブラックコーヒーの隣によく似合う、甘い焼き色の輪っかの名前を探してみる。',
      memo: '揚げたてのドーナツと湯気が、書斎に穏やかな午後を運んできた。',
    },

    // カテゴリD：小物の共鳴（ペアリング・11種）
    {
      id: 'sheep-star',
      category: 'pairing',
      title: '星の羊',
      source: '『羊をめぐる冒険』 × 羊の置物',
      hint: '羊の置物を、あの北海道への冒険の本の隣に置いてみる。',
      memo: '背中の星形の斑紋が、静かに灯った。',
    },
    {
      id: 'whiskey-islay',
      category: 'pairing',
      title: 'アイラのウイスキー',
      source: 'ウイスキーの本 × ウイスキーグラス',
      hint: 'ウイスキーグラスを、ウイスキーについて書かれた旅の本の隣へ。',
      memo: 'アイラ島の潮風の匂いがする。',
    },
    {
      id: 'windup-chronicle',
      category: 'pairing',
      title: '世界のねじ',
      source: '『ねじまき鳥クロニクル』 × ぜんまい鳥の置物',
      hint: '青いぜんまい鳥の置物を、ねじを巻く長い物語のすぐ隣に並べる。',
      memo: '世界のねじが、ほんの少し巻かれたようだ。',
    },
    {
      id: 'bell-commendatore',
      category: 'pairing',
      title: 'イデアの鈴',
      source: '『騎士団長殺し』 × 真鍮の小さな鈴',
      hint: '真鍮の小さな鈴を、山間のアトリエの物語の隣にそっと置く。',
      memo: 'どこかで、小さな鈴の音が応えた。',
    },
    {
      id: 'unicorn-dream',
      category: 'pairing',
      title: '古い夢の一角獣',
      source: '『世界の終り』等 × 白磁の一角獣',
      hint: '白磁の一角獣を、壁に囲まれた街の物語の隣に置いてみる。',
      memo: '古い夢の気配が、棚のあいだに漂っている。',
    },
    {
      id: 'cassette-memory',
      category: 'pairing',
      title: '懐かしいテープ',
      source: '『ノルウェイの森』等 × カセットテープ',
      hint: 'カセットテープを、音楽の記憶が濃く流れる長編小説の隣へ。',
      memo: '懐かしいメロディが、遠くから流れてくる。',
    },
    {
      id: 'jazz-session',
      category: 'pairing',
      title: 'ジャズ・セッション',
      source: 'ジャズの本 × LPレコード／蓄音機',
      hint: 'レコードや蓄音機を、ジャズや音楽を語る本の隣に並べてみる。',
      memo: '静かなベースラインが書斎に満ちていく。',
    },
    {
      id: 'hourglass-time',
      category: 'pairing',
      title: 'ふたつの時間',
      source: '『1Q84』／『アフターダーク』 × 真鍮の砂時計',
      hint: '真鍮の砂時計を、時間の流れが奇妙に揺らぐ夜の物語の隣に置く。',
      memo: 'ここでは、時間の流れが少しだけ違っている。',
    },
    {
      id: 'typewriter-coffee',
      category: 'pairing',
      title: '深夜の原稿',
      source: 'タイプライター × ブレンドコーヒー',
      hint: '書斎で原稿を書くための道具の隣に、温かい一杯を添えてみる。',
      memo: '深夜の書斎で、新しい物語が打たれている。',
    },
    {
      id: 'coffee-donut',
      category: 'pairing',
      title: '完璧な午後',
      source: 'ブレンドコーヒー × 小皿のドーナツ',
      hint: '温かいコーヒーの隣に、甘い焼き色の輪っかを並べてみる。',
      memo: 'コーヒーとドーナツ。完璧な午後の組み合わせだ。',
    },
    {
      id: 'cat-jazz',
      category: 'pairing',
      title: 'ピーター・キャットの夜',
      source: '黒猫 × LPレコード／蓄音機',
      hint: '黒猫の置物を、ジャズが流れるレコードや蓄音機の隣に置いてみる。',
      memo: 'ピーター・キャットの夜が、静かにはじまる。',
    },
  ];

  const VALID_IDS = new Set();
  const CATALOG_MAP = new Map();
  SECRETS_CATALOG.forEach(function (item) {
    VALID_IDS.add(item.id);
    CATALOG_MAP.set(item.id, item);
  });

  // ==================== インラインSVGアイコン ====================
  const NOTEBOOK_ICON_SVG =
    '<svg class="notebook-btn-icon" viewBox="0 0 20 20" aria-hidden="true">' +
    '<rect x="3.5" y="2.5" width="13" height="15" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.35"/>' +
    '<line x1="6.6" y1="2.5" x2="6.6" y2="17.5" stroke="currentColor" stroke-width="1.15"/>' +
    '<line x1="9.2" y1="7" x2="14" y2="7" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>' +
    '<line x1="9.2" y1="10.2" x2="13.4" y2="10.2" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>' +
    '<path d="M12.5 17.5 L12.5 14 L14 15.1 L15.5 14 L15.5 17.5" fill="none" stroke="currentColor" stroke-width="1.05" stroke-linejoin="round"/>' +
    '</svg>';

  const PEN_ICON_SVG =
    '<svg class="notebook-pen-icon" viewBox="0 0 18 18" aria-hidden="true">' +
    '<path d="M13.6 2.4 L15.6 4.4 L6.4 13.6 L3.2 14.8 L4.4 11.6 Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>' +
    '<line x1="11.2" y1="4.8" x2="13.2" y2="6.8" stroke="currentColor" stroke-width="1.1"/>' +
    '</svg>';

  const STAR_MARK_SVG =
    '<svg class="notebook-item-star" viewBox="0 0 16 16" aria-hidden="true">' +
    '<polygon points="8,1.5 9.8,5.8 14.5,6.2 10.9,9.3 12,14 8,11.5 4,14 5.1,9.3 1.5,6.2 6.2,5.8" fill="currentColor"/>' +
    '</svg>';

  const EX_LIBRIS_SVG =
    '<svg class="notebook-exlibris-svg" viewBox="0 0 64 46" aria-hidden="true">' +
    '<rect x="4" y="4" width="56" height="38" rx="3" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.72"/>' +
    '<rect x="8" y="8" width="48" height="30" rx="1.5" fill="none" stroke="currentColor" stroke-width="0.75" opacity="0.5"/>' +
    '<path d="M22 28 Q32 23 42 28 M24 25 Q32 20.5 40 25" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>' +
    '<circle cx="29" cy="16.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.15"/>' +
    '<circle cx="36.2" cy="15.2" r="1.5" fill="currentColor" opacity="0.85"/>' +
    '<text x="32" y="34.5" text-anchor="middle" font-size="5.6" letter-spacing="1.4" fill="currentColor" font-family="serif">EX LIBRIS</text>' +
    '</svg>';

  // ==================== 状態 ====================
  let secretsMap = loadSecrets(); // { [id]: { discoveredAt: number } }
  let activeCategory = 'all';
  let onlyUndiscovered = false;
  let modalOpen = false;
  let lastTriggerEl = null;

  // DOM参照
  let footerCaptionEl = null;
  let footerOpenBtn = null;
  let ambientOpenBtn = null;
  let modalEl = null;
  let listEl = null;
  let countTextEl = null;
  let progressFillEl = null;
  let exLibrisEl = null;
  let filterButtons = [];
  let undiscoveredCheckEl = null;
  let resetBtnEl = null;
  let closeBtnEl = null;

  let notifyDelayTimer = null;
  let notifyHideTimer = null;
  let notifyToastEl = null;

  // ==================== ストレージ保存・サニタイズ ====================
  function sanitizeSecrets(raw) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;

    Object.keys(raw).forEach(function (id) {
      if (!VALID_IDS.has(id)) return;
      const entry = raw[id];
      let ts = Date.now();
      if (typeof entry === 'number' && isFinite(entry) && entry > 0) {
        ts = Math.floor(entry);
      } else if (entry && typeof entry === 'object' && typeof entry.discoveredAt === 'number' && isFinite(entry.discoveredAt) && entry.discoveredAt > 0) {
        ts = Math.floor(entry.discoveredAt);
      }
      clean[id] = { discoveredAt: ts };
    });
    return clean;
  }

  function loadSecrets() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      return sanitizeSecrets(JSON.parse(raw));
    } catch (_e) {
      return {};
    }
  }

  function saveSecrets() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(secretsMap));
    } catch (_e) {}
  }

  function getCount() {
    return {
      found: Object.keys(secretsMap).length,
      total: SECRETS_CATALOG.length,
    };
  }

  function formatDateDot(ts) {
    try {
      const d = new Date(ts);
      if (isNaN(d.getTime())) return '';
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return y + '.' + m + '.' + day;
    } catch (_e) {
      return '';
    }
  }

  // ==================== 入口カウント同期 ====================
  function syncEntryLabels() {
    const c = getCount();
    const allFound = c.found >= c.total;

    if (footerCaptionEl) {
      footerCaptionEl.textContent = allFound
        ? 'この書斎のすべての仕掛けを見つけた。'
        : 'この書斎には、まだ見つかっていない仕掛けがいくつかある。';
    }
    if (footerOpenBtn) {
      footerOpenBtn.classList.toggle('is-complete', allFound);
      const countSpan = footerOpenBtn.querySelector('.notebook-entry-count');
      if (countSpan) {
        countSpan.textContent = '（ ' + c.found + ' / ' + c.total + ' ）';
      }
    }
    if (ambientOpenBtn) {
      ambientOpenBtn.textContent = '開く（' + c.found + ' / ' + c.total + '）';
    }
  }

  // ==================== 初発見時の控えめな記録通知 ====================
  function removeDiscoveryToast() {
    window.clearTimeout(notifyHideTimer);
    notifyHideTimer = null;
    if (notifyToastEl && notifyToastEl.parentNode) {
      notifyToastEl.parentNode.removeChild(notifyToastEl);
    }
    notifyToastEl = null;
  }

  function scheduleDiscoveryNotification() {
    window.clearTimeout(notifyDelayTimer);
    // 演出本体のトーストと重ならないよう約1.4秒ずらして静かに表示
    notifyDelayTimer = window.setTimeout(function () {
      notifyDelayTimer = null;
      if (document.hidden || modalOpen) return;

      removeDiscoveryToast();
      const c = getCount();

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'notebook-discovery-toast';
      btn.setAttribute('aria-label', '探索ノートを開く（発見済み ' + c.found + ' / ' + c.total + '）');
      btn.innerHTML =
        PEN_ICON_SVG +
        '<span>探索ノートに記録されました（' +
        c.found +
        ' / ' +
        c.total +
        '）</span>';

      btn.addEventListener('click', function () {
        removeDiscoveryToast();
        openModal(btn);
      });

      document.body.appendChild(btn);
      notifyToastEl = btn;

      notifyHideTimer = window.setTimeout(function () {
        removeDiscoveryToast();
      }, 2700);
    }, 1400);
  }

  function discover(id, options) {
    if (!id || !VALID_IDS.has(id)) return false;
    if (Object.prototype.hasOwnProperty.call(secretsMap, id)) return false;

    secretsMap[id] = { discoveredAt: Date.now() };
    saveSecrets();
    syncEntryLabels();

    if (modalOpen) {
      renderModalContents();
    }

    const silent = Boolean(options && options.silent);
    if (!silent) {
      scheduleDiscoveryNotification();
    }
    return true;
  }

  // 初回ロード時にすでに成立しているペアリングがあれば静かに発見済み同期
  function syncExistingPairingsSilently() {
    if (!window.MURAKAMI_DECOR_PAIRINGS || typeof window.MURAKAMI_DECOR_PAIRINGS.getActivePairings !== 'function') {
      return;
    }
    const active = window.MURAKAMI_DECOR_PAIRINGS.getActivePairings();
    let changed = false;
    Object.keys(active).forEach(function (instId) {
      const pairId = active[instId];
      if (pairId && VALID_IDS.has(pairId) && !Object.prototype.hasOwnProperty.call(secretsMap, pairId)) {
        secretsMap[pairId] = { discoveredAt: Date.now() };
        changed = true;
      }
    });
    if (changed) {
      saveSecrets();
      syncEntryLabels();
    }
  }

  // ==================== 手帳モーダル（初回オープン時に遅延生成） ====================
  function ensureModalBuilt() {
    if (modalEl) return modalEl;

    const overlay = document.createElement('div');
    overlay.id = 'notebook-modal';
    overlay.className = 'notebook-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'notebook-modal-title');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.hidden = true;

    const filterBtnsHtml = CATEGORIES.map(function (cat) {
      const active = cat.id === activeCategory;
      return (
        '<button type="button" class="notebook-filter-btn' +
        (active ? ' is-active' : '') +
        '" data-nb-cat="' +
        cat.id +
        '" aria-pressed="' +
        String(active) +
        '">' +
        cat.label +
        '</button>'
      );
    }).join('');

    overlay.innerHTML =
      '<div class="notebook-backdrop" data-notebook-close="true"></div>' +
      '<div class="notebook-dialog" role="document">' +
      '  <header class="notebook-header">' +
      '    <div class="notebook-header-top">' +
      '      <div class="notebook-title-wrap">' +
      '        <span class="notebook-eyebrow">STUDY FIELD NOTEBOOK</span>' +
      '        <h2 id="notebook-modal-title" class="notebook-title">書斎の探索ノート</h2>' +
      '      </div>' +
      '      <button type="button" id="notebook-close-x" class="notebook-close-x" aria-label="探索ノートを閉じる">×</button>' +
      '    </div>' +
      '    <div class="notebook-progress-wrap">' +
      '      <span id="notebook-count-text" class="notebook-count-text">発見済み 0 / ' +
      SECRETS_CATALOG.length +
      '</span>' +
      '      <div class="notebook-progress-track" aria-hidden="true">' +
      '        <span id="notebook-progress-fill" class="notebook-progress-fill"></span>' +
      '      </div>' +
      '    </div>' +
      '    <div id="notebook-exlibris" class="notebook-exlibris" hidden>' +
      '      ' +
      EX_LIBRIS_SVG +
      '      <p class="notebook-exlibris-text">すべての気配を辿り終えた。今夜は静かに、好きな一冊を開こう。</p>' +
      '    </div>' +
      '    <div class="notebook-controls">' +
      '      <div class="notebook-filter-group" role="group" aria-label="カテゴリ絞り込み">' +
      filterBtnsHtml +
      '      </div>' +
      '      <label class="notebook-undiscovered-toggle">' +
      '        <input type="checkbox" id="notebook-only-undiscovered">' +
      '        <span>未発見のみ</span>' +
      '      </label>' +
      '    </div>' +
      '  </header>' +
      '  <div id="notebook-list" class="notebook-list" role="list"></div>' +
      '  <footer class="notebook-footer">' +
      '    <button type="button" id="notebook-reset-btn" class="notebook-footer-btn notebook-footer-btn--reset">発見記録をリセット</button>' +
      '    <button type="button" id="notebook-close-btn" class="notebook-footer-btn notebook-footer-btn--close">閉じる</button>' +
      '  </footer>' +
      '</div>';

    document.body.appendChild(overlay);
    modalEl = overlay;
    listEl = document.getElementById('notebook-list');
    countTextEl = document.getElementById('notebook-count-text');
    progressFillEl = document.getElementById('notebook-progress-fill');
    exLibrisEl = document.getElementById('notebook-exlibris');
    filterButtons = Array.from(overlay.querySelectorAll('.notebook-filter-btn'));
    undiscoveredCheckEl = document.getElementById('notebook-only-undiscovered');
    resetBtnEl = document.getElementById('notebook-reset-btn');
    closeBtnEl = document.getElementById('notebook-close-btn');

    const closeX = document.getElementById('notebook-close-x');
    if (closeX) closeX.addEventListener('click', closeModal);
    if (closeBtnEl) closeBtnEl.addEventListener('click', closeModal);

    overlay.addEventListener('click', function (event) {
      if (event.target && event.target.dataset && event.target.dataset.notebookClose === 'true') {
        closeModal();
      }
    });

    // 背景上のタッチで背面本棚がスクロールしないよう保護（リスト縦スクロール・絞り込みタブ横スワイプは妨げない）
    overlay.addEventListener(
      'touchmove',
      function (event) {
        if (!modalOpen) return;
        if (
          event.target &&
          typeof event.target.closest === 'function' &&
          (event.target.closest('.notebook-list') || event.target.closest('.notebook-filter-group'))
        ) {
          return;
        }
        if (event.cancelable) event.preventDefault();
      },
      { passive: false }
    );

    filterButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCategory = btn.dataset.nbCat || 'all';
        filterButtons.forEach(function (b) {
          const isAct = b.dataset.nbCat === activeCategory;
          b.classList.toggle('is-active', isAct);
          b.setAttribute('aria-pressed', String(isAct));
        });
        if (typeof btn.scrollIntoView === 'function') {
          const reduceMotion =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          btn.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            inline: 'center',
            block: 'nearest',
          });
        }
        renderModalContents();
      });
    });

    if (undiscoveredCheckEl) {
      undiscoveredCheckEl.addEventListener('change', function () {
        onlyUndiscovered = Boolean(undiscoveredCheckEl.checked);
        renderModalContents();
      });
    }

    if (resetBtnEl) {
      resetBtnEl.addEventListener('click', function () {
        if (getCount().found === 0) return;
        const ok = window.confirm(
          '「書斎の探索ノート」の発見記録をすべてリセットしますか？\n（読書記録・メモ・小物の配置は消えません）'
        );
        if (!ok) return;
        resetSecrets();
      });
    }

    return overlay;
  }

  function renderModalContents() {
    if (!modalEl || !listEl) return;

    const c = getCount();
    const pct = c.total > 0 ? Math.round((c.found / c.total) * 100) : 0;

    if (countTextEl) {
      countTextEl.textContent = '発見済み ' + c.found + ' / ' + c.total;
    }
    if (progressFillEl) {
      progressFillEl.style.width = pct + '%';
    }
    if (exLibrisEl) {
      exLibrisEl.hidden = c.found < c.total;
    }
    if (resetBtnEl) {
      resetBtnEl.disabled = c.found === 0;
    }

    const filtered = SECRETS_CATALOG.filter(function (item) {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      const isFound = Object.prototype.hasOwnProperty.call(secretsMap, item.id);
      if (onlyUndiscovered && isFound) return false;
      return true;
    });

    listEl.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'notebook-empty';
      empty.textContent = onlyUndiscovered
        ? 'このカテゴリの仕掛けはすべて発見済みです。'
        : '表示できる項目がありません。';
      listEl.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.forEach(function (item) {
      const record = secretsMap[item.id] || null;
      const isFound = Boolean(record);

      const card = document.createElement('article');
      card.className = 'notebook-item' + (isFound ? ' is-discovered' : ' is-undiscovered');
      card.setAttribute('role', 'listitem');
      card.dataset.secretId = item.id;

      const metaRow = document.createElement('div');
      metaRow.className = 'notebook-item-meta';

      const catTag = document.createElement('span');
      catTag.className = 'notebook-item-cat';
      catTag.textContent = CATEGORY_LABELS[item.category] || '';
      metaRow.appendChild(catTag);

      if (isFound) {
        const dateEl = document.createElement('span');
        dateEl.className = 'notebook-item-date';
        dateEl.textContent = formatDateDot(record.discoveredAt);
        metaRow.appendChild(dateEl);
      }

      const headRow = document.createElement('div');
      headRow.className = 'notebook-item-head';

      if (isFound) {
        const markWrap = document.createElement('span');
        markWrap.className = 'notebook-item-mark';
        markWrap.setAttribute('aria-hidden', 'true');
        markWrap.innerHTML = STAR_MARK_SVG;
        headRow.appendChild(markWrap);
      }

      const titleEl = document.createElement('h3');
      titleEl.className = 'notebook-item-title';
      titleEl.textContent = isFound ? item.title : '？？？';
      headRow.appendChild(titleEl);

      if (isFound && item.source) {
        const srcEl = document.createElement('span');
        srcEl.className = 'notebook-item-source';
        srcEl.textContent = item.source;
        headRow.appendChild(srcEl);
      }

      const bodyEl = document.createElement('p');
      bodyEl.className = isFound ? 'notebook-item-memo' : 'notebook-item-hint';
      bodyEl.textContent = isFound ? item.memo : '手がかり：' + item.hint;

      card.appendChild(metaRow);
      card.appendChild(headRow);
      card.appendChild(bodyEl);
      frag.appendChild(card);
    });

    listEl.appendChild(frag);
  }

  function openModal(triggerEl) {
    ensureModalBuilt();
    removeDiscoveryToast();
    lastTriggerEl = triggerEl || document.activeElement || footerOpenBtn;

    // 開いている小パネル（環境音・Aa）があれば閉じる
    const ambientPanel = document.getElementById('ambient-panel');
    const ambientClose = document.getElementById('ambient-panel-close');
    if (ambientPanel && !ambientPanel.hidden && ambientClose) {
      ambientClose.click();
    }
    if (window.MurakamiA11y && typeof window.MurakamiA11y.closePanel === 'function') {
      window.MurakamiA11y.closePanel(false);
    }

    renderModalContents();
    modalOpen = true;
    modalEl.hidden = false;
    modalEl.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');

    window.requestAnimationFrame(function () {
      if (modalEl && modalOpen) {
        modalEl.classList.add('is-visible');
        if (closeBtnEl && typeof closeBtnEl.focus === 'function') {
          closeBtnEl.focus({ preventScroll: true });
        }
      }
    });
  }

  function closeModal() {
    if (!modalEl || !modalOpen) return;
    modalOpen = false;
    modalEl.classList.remove('is-visible');
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.hidden = true;

    // 他のモーダルが開いていなければ背面スクロールロックを解除
    const bookModal = document.getElementById('book-modal');
    const backupModal = document.getElementById('backup-modal');
    const otherOpen =
      (bookModal && !bookModal.hidden) || (backupModal && !backupModal.hidden);
    if (!otherOpen) {
      document.documentElement.classList.remove('modal-open');
      document.body.classList.remove('modal-open');
    }

    if (lastTriggerEl && document.body.contains(lastTriggerEl) && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus({ preventScroll: true });
    }
  }

  // ==================== 入口DOM配置（フッター奥付＋雰囲気パネル内） ====================
  function mountFooterColophonEntry() {
    const footerEl = document.querySelector('.site-footer');
    if (!footerEl || document.getElementById('notebook-colophon')) return;

    const wrap = document.createElement('div');
    wrap.id = 'notebook-colophon';
    wrap.className = 'notebook-colophon';

    const caption = document.createElement('p');
    caption.className = 'notebook-colophon-text';
    footerCaptionEl = caption;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'notebook-open-btn';
    btn.className = 'notebook-entry-btn';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-controls', 'notebook-modal');
    btn.innerHTML =
      NOTEBOOK_ICON_SVG +
      '<span>探索ノート</span><span class="notebook-entry-count">（ 0 / ' +
      SECRETS_CATALOG.length +
      ' ）</span>';
    btn.addEventListener('click', function () {
      openModal(btn);
    });
    footerOpenBtn = btn;

    wrap.appendChild(caption);
    wrap.appendChild(btn);
    footerEl.appendChild(wrap);
  }

  function mountAmbientPanelEntry() {
    const panelBody = document.querySelector('#ambient-panel .ambient-panel-body');
    if (!panelBody || document.getElementById('ambient-notebook-row')) return;

    const divider = document.createElement('div');
    divider.className = 'ambient-divider';

    const row = document.createElement('div');
    row.id = 'ambient-notebook-row';
    row.className = 'ambient-notebook-row';

    const info = document.createElement('div');
    info.className = 'ambient-row-info';

    const title = document.createElement('span');
    title.className = 'ambient-row-title';
    title.textContent = '書斎の探索ノート';

    const sub = document.createElement('span');
    sub.className = 'ambient-row-sub';
    sub.textContent = '見つけた仕掛けと手がかり';

    info.appendChild(title);
    info.appendChild(sub);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'ambient-notebook-btn';
    btn.className = 'ambient-notebook-btn';
    btn.textContent = '開く（0 / ' + SECRETS_CATALOG.length + '）';
    btn.addEventListener('click', function () {
      openModal(btn);
    });
    ambientOpenBtn = btn;

    row.appendChild(info);
    row.appendChild(btn);
    panelBody.appendChild(divider);
    panelBody.appendChild(row);
  }

  // ==================== リセット＆バックアップ連携API ====================
  function resetSecrets() {
    secretsMap = {};
    saveSecrets();
    syncEntryLabels();
    if (modalOpen) renderModalContents();
  }

  function getSecretsCopy() {
    const out = {};
    Object.keys(secretsMap).forEach(function (id) {
      out[id] = { discoveredAt: secretsMap[id].discoveredAt };
    });
    return out;
  }

  function replaceSecrets(incoming) {
    secretsMap = sanitizeSecrets(incoming);
    saveSecrets();
    syncEntryLabels();
    if (modalOpen) renderModalContents();
  }

  function mergeSecrets(incoming) {
    const clean = sanitizeSecrets(incoming);
    Object.keys(clean).forEach(function (id) {
      if (!Object.prototype.hasOwnProperty.call(secretsMap, id)) {
        secretsMap[id] = clean[id];
      } else {
        secretsMap[id] = {
          discoveredAt: Math.min(secretsMap[id].discoveredAt, clean[id].discoveredAt),
        };
      }
    });
    saveSecrets();
    syncEntryLabels();
    if (modalOpen) renderModalContents();
  }

  // ==================== 初期化＆イベント購読 ====================
  function init() {
    mountFooterColophonEntry();
    mountAmbientPanelEntry();
    syncExistingPairingsSilently();
    syncEntryLabels();

    window.addEventListener('bookshelf:secretDiscovered', function (event) {
      const detail = event && event.detail ? event.detail : null;
      if (!detail || !detail.id) return;
      discover(detail.id, { silent: Boolean(detail.silent) });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modalOpen) {
        event.preventDefault();
        closeModal();
      }
    });
  }

  window.MurakamiNotebook = {
    STORAGE_KEY: STORAGE_KEY,
    CATALOG: SECRETS_CATALOG,
    getCount: getCount,
    getSecrets: getSecretsCopy,
    sanitizeSecrets: sanitizeSecrets,
    replaceSecrets: replaceSecrets,
    mergeSecrets: mergeSecrets,
    discover: discover,
    reset: resetSecrets,
    open: openModal,
    close: closeModal,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
