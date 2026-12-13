/* =========================================================
   圣诞留言树 · 交互
   =======================================================*/
(function () {
  'use strict';

  const $  = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const AVATARS = window.XMAS_AVATARS || [];
  const ME_KEY = 'xmas-tree:me:v1';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const state = {
    cat: '全部',
    avatar: { kind: 'preset', id: 'santa' },
    question: (window.XMAS_QUESTIONS || ['想对 TA 说什么？'])[0],
    openStack: []
  };

  /* ══════════════ 工具 ══════════════ */
  let toastTimer = null;
  function toast(msg, ms) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-on'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-on');
      setTimeout(() => { el.hidden = true; }, 300);
    }, ms || 2200);
  }

  function readMe() {
    try { return JSON.parse(localStorage.getItem(ME_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveMe(patch) {
    const me = Object.assign(readMe(), patch);
    try { localStorage.setItem(ME_KEY, JSON.stringify(me)); } catch (e) { /* ignore */ }
    return me;
  }

  function fmtTime(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const now = new Date();
    const sameYear = d.getFullYear() === now.getFullYear();
    const p = (n) => String(n).padStart(2, '0');
    return (sameYear ? '' : d.getFullYear() + '/') + (d.getMonth() + 1) + '/' + d.getDate() +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function presetOf(id) { return AVATARS.find((a) => a.id === id); }

  function avatarInner(av) {
    if (av && av.kind === 'photo' && av.src) {
      return '<img src="' + esc(av.src) + '" alt="" loading="lazy" />';
    }
    if (av && av.kind === 'emoji' && av.value) return esc(av.value);
    const p = presetOf(av && av.id) || presetOf('santa');
    return p ? p.emoji : '🎄';
  }
  function avatarBg(av) {
    if (av && (av.kind === 'photo' || av.kind === 'emoji')) return '#fdf0d8';
    const p = presetOf(av && av.id);
    return p ? p.bg : 'linear-gradient(160deg,#fdf0d8,#f8e6c4)';
  }

  /* ══════════════ 雪 ══════════════ */
  function initSnow() {
    const c = $('#snow');
    if (!c) return;
    const ctx = c.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, flakes = [], raf = 0, t = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      c.width = Math.floor(W * dpr);
      c.height = Math.floor(H * dpr);
      c.style.width = W + 'px';
      c.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }

    function build() {
      const n = W < 520 ? 44 : 68;
      flakes = [];
      for (let i = 0; i < n; i++) {
        flakes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 1 + Math.random() * 2.2,
          vy: 0.22 + Math.random() * 0.55,
          vx: (Math.random() - 0.5) * 0.28,
          a: 0.22 + Math.random() * 0.55,
          ph: Math.random() * Math.PI * 2,
          sp: 0.4 + Math.random() * 0.9
        });
      }
    }

    function frame() {
      t += 0.016;
      ctx.clearRect(0, 0, W, H);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(t * f.sp + f.ph) * 0.34;
        if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
        if (f.x > W + 6) f.x = -6;
        if (f.x < -6) f.x = W + 6;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener('resize', () => { cancelAnimationFrame(raf); resize(); if (!reduce) frame(); });
    if (reduce) {
      ctx.clearRect(0, 0, W, H);
      flakes.forEach((f) => {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
        ctx.fill();
      });
    } else {
      frame();
    }
  }

  /* ══════════════ 圣诞树 SVG ══════════════ */
  function scaPath(cx, apexY, bottomY, halfW, n, dip) {
    const right = cx + halfW;
    const left = cx - halfW;
    let d = 'M' + cx + ' ' + apexY;
    d += ' Q' + (cx + halfW * 0.52) + ' ' + (apexY + (bottomY - apexY) * 0.62) + ' ' + right + ' ' + bottomY;
    const step = (right - left) / n;
    for (let i = 0; i < n; i++) {
      const x0 = right - step * i;
      const x1 = right - step * (i + 1);
      const mx = (x0 + x1) / 2;
      d += ' Q' + mx + ' ' + (bottomY + dip) + ' ' + x1 + ' ' + bottomY;
    }
    d += ' Q' + (cx - halfW * 0.52) + ' ' + (apexY + (bottomY - apexY) * 0.62) + ' ' + cx + ' ' + apexY + ' Z';
    return d;
  }

  function starPath(cx, cy, R, r, points) {
    const n = points || 5;
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const rad = i % 2 === 0 ? R : r;
      const ang = (Math.PI / n) * i - Math.PI / 2;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
    }
    return d + 'Z';
  }

  function buildTreeSVG() {
    const svg = $('#treeSvg');
    if (!svg) return;
    const cx = 200;
    const tiers = [
      { top: 52, bottom: 152, w: 64, dip: 12 },
      { top: 108, bottom: 220, w: 92, dip: 14 },
      { top: 170, bottom: 292, w: 118, dip: 16 },
      { top: 238, bottom: 372, w: 146, dip: 17 },
      { top: 308, bottom: 458, w: 174, dip: 18 }
    ];

    let defs = '<defs>'
      + '<linearGradient id="gTree" x1="0" y1="0" x2="0.35" y2="1">'
      + '<stop offset="0" stop-color="#a8ecf8"/>'
      + '<stop offset="0.28" stop-color="#5cc6e4"/>'
      + '<stop offset="0.62" stop-color="#2b93bb"/>'
      + '<stop offset="1" stop-color="#0f5d84"/>'
      + '</linearGradient>'
      + '<linearGradient id="gTree2" x1="0" y1="0" x2="0.2" y2="1">'
      + '<stop offset="0" stop-color="#c9f4ff"/>'
      + '<stop offset="0.45" stop-color="#74d3ea"/>'
      + '<stop offset="1" stop-color="#1b7ba3"/>'
      + '</linearGradient>'
      + '<radialGradient id="gStar" cx="0.5" cy="0.42" r="0.6">'
      + '<stop offset="0" stop-color="#fffdf0"/>'
      + '<stop offset="0.55" stop-color="#ffe08a"/>'
      + '<stop offset="1" stop-color="#f5b93e"/>'
      + '</radialGradient>'
      + '<radialGradient id="gGlow" cx="0.5" cy="0.5" r="0.5">'
      + '<stop offset="0" stop-color="rgba(255,236,176,.85)"/>'
      + '<stop offset="0.45" stop-color="rgba(255,210,120,.30)"/>'
      + '<stop offset="1" stop-color="rgba(255,200,100,0)"/>'
      + '</radialGradient>'
      + '<filter id="fSoft" x="-30%" y="-30%" width="160%" height="160%">'
      + '<feGaussianBlur stdDeviation="6"/>'
      + '</filter>'
      + '</defs>';

    let body = '';

    /* 树影 */
    body += '<ellipse cx="200" cy="492" rx="150" ry="20" fill="rgba(4,16,24,.55)" filter="url(#fSoft)"/>';

    /* 树干 */
    body += '<path d="M186 440h28v56c0 6-6 9-14 9s-14-3-14-9Z" fill="#4a2a1c"/>';
    body += '<rect x="180" y="496" width="40" height="8" rx="4" fill="#3a2016"/>';

    /* 分层树身 */
    tiers.forEach((t, i) => {
      const n = Math.max(3, Math.round(t.w / 24));
      body += '<path d="' + scaPath(cx, t.top, t.bottom, t.w, n, t.dip) + '"'
        + ' fill="url(#' + (i % 2 ? 'gTree2' : 'gTree') + ')"'
        + ' stroke="rgba(214,248,255,.35)" stroke-width="1.2" stroke-linejoin="round"/>';
      /* 层次阴影 */
      body += '<path d="' + scaPath(cx, t.top, t.bottom, t.w, n, t.dip) + '"'
        + ' fill="none" stroke="rgba(9,58,80,.28)" stroke-width="6" opacity=".5" transform="translate(0,4)"/>';
      /* 顶部落雪 */
      body += '<path d="M' + (cx - t.w * 0.3) + ' ' + (t.top + 16)
        + ' L' + cx + ' ' + t.top
        + ' L' + (cx + t.w * 0.3) + ' ' + (t.top + 16) + '"'
        + ' fill="none" stroke="rgba(240,253,255,.5)" stroke-width="2.2" stroke-linecap="round"/>';
    });

    /* 树上的小灯 */
    let lights = '';
    const seedRnd = mulberry(20261224);
    for (let i = 0; i < 46; i++) {
      const y = 90 + seedRnd() * 360;
      const tier = tiers.find((t) => y >= t.top && y <= t.bottom) || tiers[4];
      const tPos = Math.min(0.95, Math.max(0.05, (y - tier.top) / (tier.bottom - tier.top)));
      const hw = tier.w * tPos * (0.55 + seedRnd() * 0.4);
      const dir = seedRnd() > 0.5 ? 1 : -1;
      const x = cx + dir * hw;
      const r = 1 + seedRnd() * 1.3;
      lights += '<circle class="tw" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '"'
        + ' fill="#eafcff" style="animation-delay:' + (seedRnd() * 4).toFixed(2) + 's"/>';
    }
    body += lights;

    /* 星星 */
    body += '<circle cx="200" cy="28" r="58" fill="url(#gGlow)"/>';
    body += '<g class="star-core">'
      + '<path d="' + starPath(200, 28, 26, 11.5) + '" fill="url(#gStar)" stroke="rgba(255,246,210,.9)" stroke-width="1"/>'
      + '</g>';
    body += '<path d="M200 4v-2M200 54v4M172 28h-6M234 28h6" stroke="rgba(255,236,170,.55)" stroke-width="2" stroke-linecap="round"/>';

    svg.innerHTML = defs + body;
  }

  /* 确定性随机 */
  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ══════════════ 树上的头像挂饰 ══════════════
   * 一棵树 10 个位置，按圣诞树的三角形排：1 / 2 / 3 / 4。
   * 位置固定，来一个人就占一个坑，名字才看得清是谁。 */
  const ORN_ROWS = [
    { y: 27, xs: [50],                     sz: 38 },  /* 树尖 1 个 */
    { y: 40, xs: [38, 62],                 sz: 39 },  /* 第 2 排 2 个 */
    { y: 54, xs: [29, 50, 71],             sz: 40 },  /* 第 3 排 3 个 */
    { y: 69, xs: [21, 40, 60, 79],         sz: 41 }   /* 第 4 排 4 个 */
  ];
  const SLOTS = ORN_ROWS.reduce((acc, row) => acc.concat(
    row.xs.map((x) => ({ x: x, y: row.y, sz: row.sz }))
  ), []);

  /* 10 个位置按「先树尖、再逐排」的顺序依次占位 */
  const SLOT_ORDER = SLOTS.map((s) => s);

  function slotsFor(n) {
    return SLOT_ORDER.slice(0, Math.max(0, Math.min(n, SLOT_ORDER.length)));
  }

  function renderOrnaments() {
    const wrap = $('#ornaments');
    if (!wrap) return;
    const all = Store.all();
    /* 按「挂上去的先后」排队，先来先占坑，位置固定不乱跳 */
    const ordered = all.slice().sort((a, b) => new Date(a.at) - new Date(b.at));
    const shown = ordered.slice(0, SLOTS.length);
    const slots = slotsFor(shown.length);
    const rest = ordered.length - shown.length;

    let html = shown.map((m, i) => {
      const s = slots[i];
      const isMe = Store.isMine(m);
      return '<button class="orn' + (isMe ? ' orn--me' : '') + '" type="button"'
        + ' style="left:' + s.x + '%;top:' + s.y + '%;--sz:' + s.sz + 'px;--delay:' + (i * 55) + 'ms"'
        + ' data-msg="' + esc(m.id) + '" aria-label="' + esc(m.name) + ' 的祝福">'
        + '<span class="orn__pic">'
        + '<span class="orn__avatar" style="background:' + avatarBg(m.avatar) + '">' + avatarInner(m.avatar) + '</span>'
        + '<span class="orn__halo"></span>'
        + '</span>'
        + '<span class="orn__name">' + esc((m.name || '').trim() || '匿名') + '</span>'
        + '</button>';
    }).join('');

    if (rest > 0) {
      html += '<span class="orn orn--ghost" style="left:50%;top:94%;--sz:38px;--delay:200ms">'
        + '<span class="orn__avatar">+' + rest + '</span></span>';
    }
    wrap.innerHTML = html;

    $$('.orn[data-msg]', wrap).forEach((btn) => {
      btn.addEventListener('click', () => openPeek(btn.dataset.msg));
    });
  }

  /* ══════════════ 头部 / 底部信息 ══════════════ */
  function renderShell() {
    const cfg = Store.cfg;
    const owner = cfg.owner || {};
    /* 名字被旧存档写空时回退到默认，别显示成「🎄 的树」 */
    const ownerName = (owner.name || '').trim() || ((window.XMAS_CONFIG.owner || {}).name) || '撒耶';
    const treeKey = Store.treeKey();
    const name = treeKey === 't1' ? ownerName : Store.treeName(treeKey).replace(/的树$/, '');
    const emoji = owner.emoji || '🎄';

    $('#heroEmoji').textContent = emoji;
    $('#ownerOrbEmoji').textContent = emoji;
    const sheetOwnerEl = $('#sheetOwner');
    if (sheetOwnerEl) sheetOwnerEl.textContent = emoji;
    /* 悄悄话勾选项改文案后没有这个元素了，判空避免整个渲染中断 */
    const privateEmojiEl = $('#privateEmoji');
    if (privateEmojiEl) privateEmojiEl.textContent = emoji;
    const heroNameEl = $('#heroOwnerName');
    if (heroNameEl) heroNameEl.textContent = name;
    $('#signTitle').textContent = emoji + ' ' + name + '的树';
    $('#signCount').textContent = '收到 ' + Store.count() + ' 个';
    document.title = emoji + ' ' + name + '的圣诞树 · 挂个祝福';
  }

  /* 右下角切换按钮：显示「当前/总数」 */
  function renderTreeSwitch() {
    const btn = $('#btnTreeSwitch');
    const txt = $('#treeSwitchTxt');
    if (!btn || !txt) return;
    const infos = Store.treesInfo();
    const cur = Store.treeKey();
    const idx = Math.max(0, infos.findIndex((i) => i.id === cur));
    txt.textContent = (idx + 1) + '/' + infos.length;
    btn.classList.toggle('is-full', !!(infos[idx] && infos[idx].full));
  }

  /* 选树面板 */
  function renderTreeList() {
    const box = $('#treeList');
    if (!box) return;
    const infos = Store.treesInfo();
    const cur = Store.treeKey();
    const cap = Store._treeCap();
    box.innerHTML = '';
    infos.forEach((info) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tree-item' + (info.id === cur ? ' is-current' : '');
      b.dataset.tree = info.id;
      const emoji = info.id === cur ? '🎄' : '🌲';
      const badge = info.full ? '已满' : (info.mine ? '有我' : '可进');
      const badgeCls = info.full ? 'is-full' : (info.mine ? 'is-mine' : '');
      b.innerHTML =
        '<span class="tree-item__emoji">' + emoji + '</span>' +
        '<span class="tree-item__main">' +
          '<span class="tree-item__name">' + info.name + '</span>' +
          '<span class="tree-item__meta">' + info.count + '/' + cap + ' 条祝福 · ' + info.people + ' 人留言</span>' +
        '</span>' +
        '<span class="tree-item__badge ' + badgeCls + '">' + badge + '</span>';
      b.addEventListener('click', () => {
        Store.setTree(info.id);
        closeModal('treesSheet');
        renderAll();
        toast('已切到「' + info.name + '」');
      });
      box.appendChild(b);
    });
  }

  function openTrees() {
    renderTreeList();
    openModal('treesSheet');
  }

  function renderCountdown() {
    const valEl = $('.hero__cd-value');
    const labelEl = $('.hero__cd-label');
    const t = Store.timeLeft();
    const label = Store.revealLabel();
    const badTime = !t || !isFinite(t.days) || !isFinite(t.hours) || !isFinite(t.minutes);

    /* 时间没配好：别显示「还有 -- 天」，直接说已开放 */
    if (badTime || Store.cfg.lockUntilReveal === false) {
      labelEl.textContent = '圣诞快乐';
      valEl.innerHTML = '祝福已全部可见 <b>✨</b>';
      return;
    }

    labelEl.textContent = label + ' 拆开';
    if (t.done) {
      valEl.innerHTML = '已经拆开啦 <b>✨</b>';
    } else if (t.days > 0) {
      valEl.innerHTML = '还有 <b>' + t.days + '</b> <em>天</em>';
    } else if (t.hours > 0) {
      valEl.innerHTML = '还有 <b>' + t.hours + '</b> <em>小时</em>';
    } else {
      valEl.innerHTML = '还有 <b>' + t.minutes + '</b> <em>分钟</em>';
    }
  }

  function renderDock() {
    const used = Store.used();
    const left = Store.remaining();
    const label = Store.revealLabel();
    const unlocked = Store.cfg.lockUntilReveal === false || Store.isRevealed();
    let text;
    if (used === 0) text = '你还没挂，来挂第一个吧';
    else if (left === 0) text = '你挂了 ' + used + ' 个，已经挂满啦';
    else if (unlocked) text = '你挂了 ' + used + ' 个，点树上的头像就能看到';
    else text = '你挂了 ' + used + ' 个，' + label + ' 拆开时就能看到';
    $('#dockNoteText').textContent = text;
    $('#btnAdd').textContent = left === 0 ? '去留言墙看看' : (used === 0 ? '挂一个祝福' : '再挂一个');
    $('#btnAdd').dataset.mode = left === 0 ? 'wall' : 'add';
  }

  function renderAll() {
    renderShell();
    renderCountdown();
    renderDock();
    renderOrnaments();
    renderTreeSwitch();
  }

  /* ══════════════ 遮罩与弹层 ══════════════ */
  const mask = () => $('#mask');

  function showMask() {
    const m = mask();
    m.hidden = false;
    requestAnimationFrame(() => m.classList.add('is-on'));
  }
  function hideMask() {
    const m = mask();
    m.classList.remove('is-on');
    setTimeout(() => { if (!state.openStack.length) m.hidden = true; }, 280);
  }

  function openSheet() {
    if (Store.remaining() <= 0) {
      toast('每个人最多只能挂 ' + Store.cfg.maxPerPerson + ' 个祝福哦');
      openWall();
      return;
    }
    prepareSheet();
    const sheet = $('#sheet');
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('is-on'));
    state.openStack.push('sheet');
    showMask();
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    const sheet = $('#sheet');
    sheet.classList.remove('is-on');
    state.openStack = state.openStack.filter((x) => x !== 'sheet');
    setTimeout(() => { sheet.hidden = true; }, 420);
    if (!state.openStack.length) {
      hideMask();
      document.body.style.overflow = '';
    }
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-on'));
    state.openStack.push(id);
    showMask();
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('is-on');
    state.openStack = state.openStack.filter((x) => x !== id);
    setTimeout(() => { el.hidden = true; }, 280);
    if (!state.openStack.length) {
      hideMask();
      document.body.style.overflow = '';
    }
  }

  function closeAll() {
    if (state.openStack.indexOf('sheet') >= 0) closeSheet();
    state.openStack.slice().forEach((id) => { if (id !== 'sheet') closeModal(id); });
  }

  /* ══════════════ 挂祝福面板 ══════════════ */
  function prepareSheet() {
    const me = readMe();
    if (me.avatar) state.avatar = me.avatar;
    if (me.name) $('#nameInput').value = me.name;

    state.question = rnd(window.XMAS_QUESTIONS || ['']);
    $('#questionText').textContent = state.question;
    $('#msgText').value = '';
    $('#onlyMe').checked = false;
    updateCounter();
    renderTabs();
    renderPicker();
    updateSheetHint();
  }

  function updateSheetHint() {
    const left = Store.remaining();
    const hint = $('#sheetHint');
    const btn = $('#btnPost');
    if (left <= 0) {
      hint.textContent = '每个设备最多挂 ' + Store.cfg.maxPerPerson + ' 个，你已经挂满了';
      btn.disabled = true;
      btn.textContent = '已经挂满啦';
    } else {
      hint.textContent = '还能挂 ' + left + ' 个 · 挂上后平安夜 20:00 一起拆开';
      btn.disabled = false;
      btn.textContent = '挂上去';
    }
  }

  function renderTabs() {
    const cats = ['全部', '热门', '玩梗', '心动好运', '经典'];
    $('#tabs').innerHTML = cats.map((c) =>
      '<button class="tab' + (c === state.cat ? ' is-on' : '') + '" type="button" role="tab" data-cat="' + c + '">' + c + '</button>'
    ).join('');
  }

  function renderPicker() {
    const list = state.cat === '全部' ? AVATARS : AVATARS.filter((a) => a.cat === state.cat);
    const isPhoto = state.avatar.kind === 'photo';

    const albumTile = '<button class="tile tile--album' + (isPhoto ? ' is-on' : '') + '" type="button" role="radio"'
      + ' aria-checked="' + isPhoto + '" data-album="1">'
      + '<span class="tile__art" style="' + (isPhoto
        ? 'background:url(&quot;' + esc(state.avatar.src) + '&quot;) center/cover no-repeat'
        : 'background:repeating-linear-gradient(135deg,#fdf2dd 0 8px,#f8e8cd 8px 16px)') + '">'
      + (isPhoto ? '' : '<svg viewBox="0 0 24 24" style="width:24px;height:24px;fill:none;stroke:#c0a071;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round"><path d="M4 8.5h2.6l1.3-2h8.2l1.3 2H20a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.2" r="3.4"/></svg>')
      + '</span>'
      + '<span class="tile__label">' + (isPhoto ? '换一张' : '相册') + '</span>'
      + '<span class="tile__check"><svg viewBox="0 0 24 24"><path d="M5 12.6 9.6 17 19 7.4"/></svg></span>'
      + '</button>';

    const html = albumTile + list.map((a) => {
      const on = state.avatar.kind === 'preset' && state.avatar.id === a.id;
      return '<button class="tile' + (on ? ' is-on' : '') + '" type="button" role="radio" aria-checked="' + on + '"'
        + ' data-avatar="' + a.id + '">'
        + '<span class="tile__art" style="background:' + a.bg + '">' + a.emoji + '</span>'
        + '<span class="tile__label">' + a.label + '</span>'
        + '<span class="tile__check"><svg viewBox="0 0 24 24"><path d="M5 12.6 9.6 17 19 7.4"/></svg></span>'
        + '</button>';
    }).join('');

    $('#picker').innerHTML = html;

    $$('#picker .tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        if (tile.dataset.album) {
          pickAlbum();
          return;
        }
        state.avatar = { kind: 'preset', id: tile.dataset.avatar };
        renderPicker();
      });
    });
  }

  function updateCounter() {
    const n = $('#msgText').value.length;
    $('#counter').textContent = n;
  }

  /* 相册选图 → 压缩成小头像 */
  function pickAlbum() {
    const input = $('#albumInput');
    input.value = '';
    input.click();
  }

  async function handleFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('请选择一张图片'); return; }
    try {
      const src = await compressImage(file, 192, 0.82);
      state.avatar = { kind: 'photo', src: src };
      renderPicker();
      toast('头像换好啦');
    } catch (e) {
      toast('这张图读不出来，换一张试试');
    }
  }

  function compressImage(file, size, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          const out = canvas.toDataURL('image/jpeg', quality);
          URL.revokeObjectURL(url);
          resolve(out);
        } catch (e) {
          URL.revokeObjectURL(url);
          reject(e);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  async function submitMessage() {
    const text = $('#msgText').value.trim();
    const name = ($('#nameInput').value.trim() || '匿名').slice(0, 12);
    if (!text) {
      $('#msgText').focus();
      toast('先写一句祝福再挂上去吧');
      return;
    }
    const btn = $('#btnPost');
    btn.disabled = true;
    btn.textContent = '挂上去…';

    const res = await Store.add({
      text: text,
      name: name,
      avatar: state.avatar,
      question: state.question,
      private: $('#onlyMe').checked
    });

    if (!res.ok) {
      toast(res.error || '没挂上，再试一次');
      btn.disabled = false;
      updateSheetHint();
      return;
    }

    saveMe({ name: name, avatar: state.avatar });
    closeSheet();
    renderAll();
    const moved = res.tree && res.tree.moved && res.tree.id !== Store.treeKey();
    if (moved) {
      /* 当前这棵树满了：自动落到下一棵，并把视角切过去 */
      Store.setTree(res.tree.id);
      renderAll();
    }

    setTimeout(() => {
      if (moved) {
        toast('这棵树满 10 人啦，已经帮你挂到「' + Store.treeName(res.tree.id) + '」🎄', 3600);
      } else {
        toast(Store.cfg.storage.mode === 'local'
          ? '挂好啦！想让大家看到：设置里导出 index.html 覆盖部署 🎄'
          : '挂好啦！已经同步到云端 🎄', 3200);
      }
    }, 260);
    if (Store.lastError) setTimeout(() => toast(Store.lastError, 3200), 3000);
  }

  /* ══════════════ 看某个人挂的 ══════════════ */
  function openPeek(id) {
    const m = Store.all().find((x) => x.id === id);
    if (!m) return;
    const revealed = Store.isRevealed();
    const isMe = Store.isMine(m);
    const canRead = revealed || isMe;

    let body = '';
    body += '<span class="peek__avatar" style="background:' + avatarBg(m.avatar) + '">' + avatarInner(m.avatar) + '</span>';
    body += '<div class="peek__name">' + esc(m.name) + (isMe ? ' <span style="font-size:11px;color:#c08a3f">（你）</span>' : '') + '</div>';
    body += '<div class="peek__time">' + fmtTime(m.at) + ' 挂上去的</div>';

    if (m.private && !isAdmin()) {
      /* 悄悄话：只有树主人（管理员解锁后）能看，连写的人自己也看不到 */
      body += '<div class="peek__lock">🔒 这是一条悄悄话，只有树主人能看到</div>';
    } else if (m.private) {
      body += '<div class="peek__text">' + esc(m.text) + '</div>';
      body += '<div class="peek__q">🔒 悄悄话 · 只有树主人能看到</div>';
    } else if (!canRead) {
      body += '<div class="peek__lock"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2.4"/><path d="M8.4 10V7.6a3.6 3.6 0 0 1 7.2 0V10"/></svg>'
        + Store.revealLabel() + ' 拆开时才能看到</div>';
    } else {
      body += '<div class="peek__text">' + esc(m.text) + '</div>';
    }
    if (m.question && canRead && !m.private) body += '<div class="peek__q">「' + esc(m.question) + '」</div>';

    $('#peekBody').innerHTML = body;
    openModal('peekModal');
  }

  /* ══════════════ 留言墙 ══════════════ */
  function openWall() {
    const all = Store.all().slice().sort((a, b) => new Date(b.at) - new Date(a.at));
    const revealed = Store.isRevealed();
    const localOnly = Store.cfg.storage.mode === 'local';
    $('#wallSub').textContent = localOnly
      ? '本机模式 · 这些留言只存在这台设备上，想让所有人看到请在设置里接云端'
      : (revealed
        ? '一共 ' + all.length + ' 个祝福，已经全部拆开 ✨'
        : '一共 ' + all.length + ' 个祝福 · ' + Store.revealLabel() + ' 一起拆开');

    if (!all.length) {
      $('#wallList').innerHTML = '<div class="empty"><span class="empty__big">🎄</span>树上还空空的<br>来挂第一个祝福吧</div>';
    } else {
      $('#wallList').innerHTML = all.map((m) => {
        const isMe = Store.isMine(m);
        const canRead = revealed || isMe;
        let content;
        if (m.private && !isAdmin()) {
          content = '<div class="wall-item__lock">🔒 悄悄话，只有树主人能看到</div>';
        } else if (m.private) {
          content = '<div class="wall-item__text">' + esc(m.text) + '</div>'
            + '<div class="wall-item__lock">🔒 悄悄话 · 只有树主人能看到</div>';
        } else if (!canRead) {
          content = '<div class="wall-item__lock"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2.4"/><path d="M8.4 10V7.6a3.6 3.6 0 0 1 7.2 0V10"/></svg>'
            + Store.revealLabel() + ' 拆开时才能看到</div>';
        } else {
          content = '<div class="wall-item__text">' + esc(m.text) + '</div>';
        }
        return '<div class="wall-item">'
          + '<span class="wall-item__ava" style="background:' + avatarBg(m.avatar) + '">' + avatarInner(m.avatar) + '</span>'
          + '<div class="wall-item__main">'
          + '<div class="wall-item__top"><span class="wall-item__name">' + esc(m.name) + (isMe ? ' · 我' : '') + '</span>'
          + '<span class="wall-item__time">' + fmtTime(m.at) + '</span></div>'
          + content
          + '</div></div>';
      }).join('');
    }
    openModal('wallModal');
  }

  /* ══════════════ 我的树 ══════════════ */
  function openMine() {
    const mine = Store.mine().slice().sort((a, b) => new Date(b.at) - new Date(a.at));
    const left = Store.remaining();
    const revealed = Store.isRevealed();

    let html = '<div class="mine-summary">'
      + '<b>' + mine.length + '</b> / ' + Store.cfg.maxPerPerson + ' 个已挂'
      + '<span class="mine-summary__left">还能挂 ' + left + ' 个</span></div>';

    if (!mine.length) {
      html += '<div class="empty"><span class="empty__big">🎅</span>你还没在树上挂祝福<br>去挂一个吧</div>';
    } else {
      html += mine.map((m, i) => {
        return '<div class="wall-item">'
          + '<span class="wall-item__ava" style="background:' + avatarBg(m.avatar) + '">' + avatarInner(m.avatar) + '</span>'
          + '<div class="wall-item__main">'
          + '<div class="wall-item__top"><span class="wall-item__name">第 ' + (mine.length - i) + ' 个</span>'
          + '<span class="wall-item__time">' + fmtTime(m.at) + '</span></div>'
          + '<div class="wall-item__text">' + esc(m.text) + '</div>'
          + (m.private ? '<div class="wall-item__lock">🔒 只给树主人看</div>' : '')
          + '</div></div>';
      }).join('');
    }

    if (!revealed) {
      html += '<p class="modal__foot">你挂的内容现在还锁着，' + Store.revealLabel() + ' 一起拆开。</p>';
    }
    $('#mineList').innerHTML = html;
    openModal('mineModal');
  }

  /* ══════════════ 管理员门 ══════════════
   * 只有解锁后才能在设置里改树主人；普通访客的名字输入框是禁用的。
   * 密码只存 sha256 哈希，前端永远拿不到明文。 */
  const LS_ADMIN = 'xmas-tree:admin:v1';

  const isAdmin = () => {
    try { return localStorage.getItem(LS_ADMIN) === '1'; } catch (e) { return false; }
  };
  const setAdmin = (on) => {
    try { on ? localStorage.setItem(LS_ADMIN, '1') : localStorage.removeItem(LS_ADMIN); } catch (e) { /* 忽略 */ }
  };

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function renderAdminState() {
    const on = isAdmin();
    const nameEl = $('#cfgOwner');
    const emojiEl = $('#cfgOwnerEmoji');
    if (!nameEl || !emojiEl) return;
    nameEl.disabled = !on;
    emojiEl.disabled = !on;
    const login = $('#ownerLogin');
    if (login) login.hidden = on;
    const tag = $('#ownerLockTag');
    if (tag) tag.textContent = on ? '🔓 已解锁' : '🔒 仅管理员可改';
  }

  async function tryUnlock() {
    const cfg = Store.cfg.admin || {};
    const pass = ($('#adminPass') && $('#adminPass').value) || '';
    if (!pass) { toast('先输入管理员密码'); return; }
    let hash = '';
    try {
      hash = await sha256Hex(String(cfg.user || '') + ':' + pass);
    } catch (e) {
      toast('当前环境不支持校验（需要 https）');
      return;
    }
    if (hash !== cfg.hash) {
      toast('密码不对');
      if ($('#adminPass')) $('#adminPass').value = '';
      return;
    }
    setAdmin(true);
    if ($('#adminPass')) $('#adminPass').value = '';
    Store.settings = Object.assign({}, Store.settings || {}, { __admin: true });
    Store.saveSettings({});          // 重新落盘，带上 __admin 标记
    renderAdminState();
    toast('已解锁，可以改树主人了');
  }

  /* ══════════════ 设置 ══════════════ */
  function openSettings() {
    const cfg = Store.cfg;
    const st = cfg.storage;
    $('#cfgOwner').value = (cfg.owner && cfg.owner.name) || '';
    $('#cfgOwnerEmoji').value = (cfg.owner && cfg.owner.emoji) || '🎄';

    const d = new Date(cfg.revealAt);
    if (!isNaN(d)) {
      const p = (n) => String(n).padStart(2, '0');
      $('#cfgReveal').value = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
        + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    $('#cfgMode').value = st.mode;
    document.body.dataset.mode = st.mode;

    const sb = st.supabase || {};
    const gh = st.github || {};
    $('#cfgSbUrl').value = sb.url || '';
    $('#cfgSbKey').value = sb.key || '';
    $('#cfgGhRepo').value = gh.repo || '';
    $('#cfgGhPath').value = gh.path || 'data/messages.json';
    $('#cfgGhToken').value = gh.token || '';
    $('#cfgDemo').checked = cfg.seedDemo !== false;

    renderAdminState();

    openModal('settingsModal');
  }

  async function saveSettings() {
    const revealVal = $('#cfgReveal').value;
    const unlocked = isAdmin();
    const patch = {
      storage: {
        mode: $('#cfgMode').value,
        supabase: {
          url: $('#cfgSbUrl').value.trim(),
          key: $('#cfgSbKey').value.trim()
        },
        github: {
          repo: $('#cfgGhRepo').value.trim(),
          path: $('#cfgGhPath').value.trim() || 'data/messages.json',
          token: $('#cfgGhToken').value.trim()
        }
      },
      seedDemo: $('#cfgDemo').checked
    };
    if (revealVal) patch.revealAt = new Date(revealVal).toISOString();

    /* 只有管理员能改树主人；没解锁时连字段都不提交 */
    if (unlocked) {
      patch.owner = {
        name: $('#cfgOwner').value.trim() || ((window.XMAS_CONFIG.owner || {}).name) || '撒耶',
        emoji: $('#cfgOwnerEmoji').value.trim() || '🎄'
      };
    }

    Store.saveSettings(patch);
    closeModal('settingsModal');
    renderAll();
    toast('设置已保存，正在同步…');
    await Store.refresh();
    renderAll();
    toast(Store.online === false ? '云端没连上，留言先存在本机' : '同步完成');
  }

  /* ══════════════ 写回 index.html ══════════════ */
  /* JSON 塞进 HTML 注释里，转义掉会破坏注释的字符 */
  function serializeEmbed(doc) {
    return JSON.stringify(doc, null, 2)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/--/g, '\\u002d-');
  }

  function buildIndexHtml() {
    const doc = Store.exportDoc();
    const payload = 'XMAS:MESSAGES:BEGIN\n' + serializeEmbed(doc) + '\nXMAS:MESSAGES:END';

    const clone = document.documentElement.cloneNode(true);

    /* 把运行时状态清掉，导出的文件才是干净的初始态 */
    ['mask', 'sheet', 'wallModal', 'mineModal', 'peekModal', 'settingsModal', 'toast'].forEach((id) => {
      const el = clone.querySelector('#' + id);
      if (!el) return;
      el.setAttribute('hidden', '');
      el.classList.remove('is-on');
    });
    ['ornaments', 'wallList', 'mineList', 'peekBody'].forEach((id) => {
      const el = clone.querySelector('#' + id);
      if (el) el.innerHTML = '';
    });
    if (clone.querySelector('body')) clone.querySelector('body').removeAttribute('style');

    /* 替换（或补上）末尾的注释块；注释可能被解析到 </html> 外面，所以按字符串处理 */
    let html = clone.outerHTML;
    const block = '<!-- ' + payload + ' -->';
    if (html.indexOf('XMAS:MESSAGES:BEGIN') >= 0) {
      html = html.replace(/<!--\s*XMAS:MESSAGES:BEGIN[\s\S]*?XMAS:MESSAGES:END\s*-->/, block);
    } else {
      html = html.replace(/<\/html>\s*$/i, block + '\n</html>');
    }
    return '<!DOCTYPE html>\n' + html + '\n';
  }

  function exportMessages() {
    const doc = Store.exportDoc();
    const html = buildIndexHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('已导出 index.html（' + doc.messages.length + ' 条留言在文件末尾注释里），覆盖仓库同名文件后重新部署', 3600);
  }

  /* ══════════════ 分享 ══════════════ */
  async function invite() {
    const cfg = Store.cfg;
    const url = cfg.shareUrl || location.href.split('#')[0];
    const title = ((cfg.owner && cfg.owner.name) || '圣诞树') + ' 的圣诞树';
    const text = '平安夜 20:00 一起拆开，来我的圣诞树上挂个祝福吧 🎄';
    if (navigator.share) {
      try {
        await navigator.share({ title: title, text: text, url: url });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text + ' ' + url);
      toast('链接已复制，发给朋友吧 🎄');
    } catch (e) {
      toast(url, 4000);
    }
  }

  /* ══════════════ 事件绑定 ══════════════ */
  function bind() {
    /* 隐藏的相册输入 */
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.id = 'albumInput';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);
    fileInput.addEventListener('change', () => handleFile(fileInput.files && fileInput.files[0]));

    $('#btnAdd').addEventListener('click', () => {
      if ($('#btnAdd').dataset.mode === 'wall') openWall();
      else openSheet();
    });
    $('#btnTreePlus').addEventListener('click', openSheet);
    $('#btnInvite').addEventListener('click', invite);
    $('#btnMine').addEventListener('click', openMine);
    $('#btnCamera').addEventListener('click', openSheet);
    $('#btnWall').addEventListener('click', openWall);
    $('#btnBell').addEventListener('click', () => {
      toast('平安夜 20:00 记得回来拆开哦 🔔');
    });
    $('#btnMore').addEventListener('click', openSettings);
    $('#btnSettings').addEventListener('click', openSettings);

    $('#sheetClose').addEventListener('click', closeSheet);
    $('#mask').addEventListener('click', closeAll);

    $$('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    /* 分类 */
    $('#tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (!tab) return;
      state.cat = tab.dataset.cat;
      renderTabs();
      renderPicker();
    });

    /* 换问题 */
    $('#btnReq').addEventListener('click', () => {
      const qs = window.XMAS_QUESTIONS || [];
      let q = rnd(qs);
      if (qs.length > 1 && q === state.question) q = qs[(qs.indexOf(q) + 1) % qs.length];
      state.question = q;
      $('#questionText').textContent = q;
    });

    /* 随机一句 */
    $('#btnRandom').addEventListener('click', () => {
      const ta = $('#msgText');
      ta.value = rnd(window.XMAS_PHRASES || ['圣诞快乐']);
      updateCounter();
      ta.focus();
    });

    $('#msgText').addEventListener('input', updateCounter);

    $('#btnPost').addEventListener('click', submitMessage);

    /* 设置 */
    $('#cfgMode').addEventListener('change', () => {
      document.body.dataset.mode = $('#cfgMode').value;
    });
    $('#btnSaveCfg').addEventListener('click', saveSettings);
    const treeBtn = $('#btnTreeSwitch');
    if (treeBtn) treeBtn.addEventListener('click', openTrees);
    const unlockBtn = $('#btnUnlock');
    if (unlockBtn) unlockBtn.addEventListener('click', tryUnlock);
    const passEl = $('#adminPass');
    if (passEl) passEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryUnlock(); } });
    $('#btnExport').addEventListener('click', exportMessages);
    $('#btnClearMine').addEventListener('click', () => {
      if (!confirm('清空这台设备上的留言记录？（不会删除云端数据）')) return;
      Store.resetMine();
      renderAll();
      toast('已重置本机记录');
    });

    /* 键盘 & 返回 */
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.openStack.length) closeAll();
    });

    /* 点空白关掉 peek */
    $('#peekModal').addEventListener('click', (e) => {
      if (e.target.id === 'peekModal') closeModal('peekModal');
    });
  }

  /* ══════════════ 启动 ══════════════ */
  async function boot() {
    buildTreeSVG();
    initSnow();
    bind();

    /* 只要云端同步拿到新数据，就重画一次，避免停在空白树上 */
    Store.onSync = () => { try { renderAll(); } catch (e) { /* 忽略 */ } };

    try {
      await Store.init();
    } catch (e) {
      console.error('[xmas] init failed', e);
    }

    renderAll();

    /* 网络抖一下就空树太难受：失败后自动重试两次 */
    let tries = 0;
    const retry = async () => {
      if (Store.online !== false || tries >= 2) return;
      tries++;
      await new Promise((r) => setTimeout(r, 1500));
      try { await Store.refresh(); } catch (e) { /* 忽略 */ }
      renderAll();
      retry();
    };
    retry();
    const me = readMe();
    if (me.name) $('#nameInput').value = me.name;
    if (me.avatar) state.avatar = me.avatar;

    setInterval(renderCountdown, 30000);

    /* 回到页面时把云端的留言补拉一次，免得一直看旧数据 */
    let lastRefresh = Date.now();
    const softRefresh = async () => {
      if (document.hidden) return;
      if (Date.now() - lastRefresh < 20000) return;
      lastRefresh = Date.now();
      if (Store.cfg.storage.mode === 'local') return;
      await Store.refreshIfOnline();
      renderAll();
    };
    document.addEventListener('visibilitychange', softRefresh);
    window.addEventListener('focus', softRefresh);

    if (Store.lastError) {
      setTimeout(() => toast(Store.lastError, 4000), 1200);
    }
    if (!Store.all().length) {
      setTimeout(() => toast('树上还空着，来挂第一个祝福吧 🎄', 2600), 900);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
