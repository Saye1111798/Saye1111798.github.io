/* =========================================================
 * 圣诞留言树 · 数据层
 *
 * 三种保存方式：
 *   local    本机 localStorage（默认，零配置）
 *   supabase 云端，所有人可读可写
 *   github   写回仓库 data/messages.json
 *
 * 规则：本机永远先落盘，云端只是「同步」；同一个 id 以本机为准。
 * =======================================================*/
(function () {
  'use strict';

  /* ── 内置兜底配置 ─────────────────────────
   * 浏览器可能缓存着很旧的 config.js（没有 supabase 地址、没有 version），
   * 那样会连不上云端、名字也读不出来。这里留一份硬编码兜底，
   * config.js 版本对得上才用 config，否则用这份。改地址记得两边一起改。 */
  const CONFIG_VERSION = 10;
  const FALLBACK_CONFIG = {
    version: CONFIG_VERSION,
    owner: { name: '撒耶', emoji: '🎄' },
    revealAt: '2026-12-24T20:00:00+08:00',
    lockUntilReveal: false,
    maxPerPerson: 3,
    maxLen: 1000,
    seedDemo: false,
    shareUrl: '',
    maxPeoplePerTree: 10,
    trees: [
      { id: 't1', name: '撒耶的树' },
      { id: 't2', name: '小鹿的树' },
      { id: 't3', name: '雪夜的树' },
      { id: 't4', name: '姜饼人的树' },
      { id: 't5', name: '铃铛的树' }
    ],
    storage: {
      mode: 'supabase',
      supabase: {
        url: 'https://sakdqzrvhcobizyyilbi.supabase.co',
        key: 'sb_publishable_OZpRFlYn2o-wepxgNfuoiw_ebC00AsH',
        table: 'messages'
      },
      github: { repo: 'Saye1111798/Saye1111798.github.io', path: 'data/messages.json', branch: 'main', token: '' }
    }
  };

  const LS_POSTS = 'xmas-tree:posts:v1';
  const LS_CFG = 'xmas-tree:settings:v1';
  const LS_DEV = 'xmas-tree:device:v1';
  const LS_PENDING = 'xmas-tree:pending:v1';
  const LS_TREE = 'xmas-tree:tree:v1';
  const LS_CACHE = 'xmas-tree:cache:v1';

  /* ── 小工具 ─────────────────────────────── */
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

  function deepMerge(base, patch) {
    const out = isObj(base) ? Object.assign({}, base) : {};
    if (!isObj(patch)) return out;
    Object.keys(patch).forEach((k) => {
      const v = patch[k];
      out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
    });
    return out;
  }

  function readLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) {
      return fallback;
    }
  }

  function writeLS(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;   // 配额满了也不炸页面
    }
  }

  function uid() {
    return 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function deviceId() {
    let d = readLS(LS_DEV, '');
    if (typeof d !== 'string' || !d) {
      d = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      writeLS(LS_DEV, d);
    }
    return d;
  }

  const clampText = (s, max) => String(s == null ? '' : s).replace(/\s+$/g, '').slice(0, max);

  /* 统一成同一套字段，脏数据直接丢掉 */
  function normalize(raw) {
    if (!raw || typeof raw !== 'object' || !raw.id) return null;
    const at = new Date(raw.at || Date.now());
    return {
      id: String(raw.id),
      name: (String(raw.name || '').trim() || '匿名').slice(0, 12),
      avatar: isObj(raw.avatar) ? raw.avatar : { kind: 'preset', id: 'santa' },
      text: String(raw.text || ''),
      question: String(raw.question || ''),
      private: !!raw.private,
      at: isNaN(at) ? new Date().toISOString() : at.toISOString(),
      device: String(raw.device || ''),
      demo: !!raw.demo
    };
  }

  /* 后进来的覆盖前面的（本机放最后 = 本机优先） */
  function merge(...groups) {
    const map = new Map();
    groups.forEach((list) => {
      (list || []).forEach((item) => {
        const m = normalize(item);
        if (m) map.set(m.id, Object.assign(map.get(m.id) || {}, m));
      });
    });
    return Array.from(map.values())
      .sort((a, b) => new Date(a.at) - new Date(b.at));
  }

  function decodeB64(str) {
    const clean = String(str || '').replace(/\n/g, '');
    try {
      return decodeURIComponent(Array.prototype.map.call(atob(clean), (ch) =>
        '%' + ('00' + ch.charCodeAt(0).toString(16)).slice(-2)).join(''));
    } catch (e) {
      try { return atob(clean); } catch (e2) { return ''; }
    }
  }

  function encodeB64(str) {
    return btoa(unescape(encodeURIComponent(str)));
  }

  /* ── 读 index.html 末尾那段注释 ─────────────────
   * <!-- XMAS:MESSAGES:BEGIN
   * { "messages": [...] }
   * XMAS:MESSAGES:END -->
   * 页面打开时直接读自己这份文件，所以谁拿到同一个 index.html 谁就能看到同样的留言。
   * ──────────────────────────────────────────── */
  function findEmbeddedComment() {
    if (typeof document === 'undefined') return null;
    try {
      /* 根节点用 document，注释有可能被解析到 </html> 外面 */
      const walker = document.createTreeWalker(document, 128 /* SHOW_COMMENT */, null);
      let node;
      while ((node = walker.nextNode())) {
        const v = node.nodeValue || '';
        if (v.indexOf('XMAS:MESSAGES:BEGIN') >= 0) return v;
      }
    } catch (e) { /* 某些环境没有 TreeWalker */ }
    const html = String((document.documentElement && document.documentElement.innerHTML) || '');
    const m = html.match(/XMAS:MESSAGES:BEGIN([\s\S]*?)XMAS:MESSAGES:END/);
    return m ? 'XMAS:MESSAGES:BEGIN' + m[1] + 'XMAS:MESSAGES:END' : null;
  }

  const EMBED_BEGIN = 'XMAS:MESSAGES:BEGIN';
  const EMBED_END = 'XMAS:MESSAGES:END';

  function parseEmbedded(text) {
    if (!text) return null;
    const a = text.indexOf(EMBED_BEGIN);
    const b = text.indexOf(EMBED_END);
    const start = a >= 0 ? a + EMBED_BEGIN.length : 0;
    const body = text.slice(start, b >= 0 ? b : text.length).trim();
    if (!body) return null;
    try {
      const json = JSON.parse(body);
      const list = Array.isArray(json) ? json : json.messages;
      return Array.isArray(list) ? list : null;
    } catch (e) {
      return null;
    }
  }

  /* ═══════════════════════════════════════ */
  const Store = {
    cfg: null,
    settings: null,
    deviceId: deviceId(),
    messages: [],      // 当前这棵树的留言
    allMessages: [],   // 全部树（切树 / 统计用）
    online: null,       // null=本机模式  true=云端已连上  false=云端失败
    lastError: '',

    /* ── 启动 ───────────────────────────── */
    async init() {
      const ext = window.XMAS_CONFIG || {};
      /* config.js 版本对得上就用它，否则（很可能被旧缓存）用内置兜底 */
      const base = Number(ext.version) === CONFIG_VERSION ? ext : FALLBACK_CONFIG;
      this._baseCfg = base;
      this.settings = this._loadSettings();
      this.cfg = deepMerge(base, this.settings);
      this._seed = await this._loadSeed();
      /* 先用上次成功同步的缓存渲染，避免网络慢时树上是空的 */
      const cache = readLS(LS_CACHE, []);
      this.allMessages = merge(this._visible(this._seed), Array.isArray(cache) ? cache : [], readLS(LS_POSTS, []));
      this._rebuildTrees(this.allMessages);
      this.messages = this._inTree(this.allMessages, this.treeKey());
      await this.refresh();
      return this.messages;
    },

    /* index.html 末尾注释优先；没有（或空的）才去读 data/messages.json */
    async _loadSeed() {
      const embedded = parseEmbedded(findEmbeddedComment());
      if (embedded && embedded.length) return embedded;
      try {
        const res = await fetch('data/messages.json?_=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return [];
        const json = await res.json();
        const list = Array.isArray(json) ? json : (json && json.messages);
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    },

    _visible(list) {
      const demoOn = this.cfg.seedDemo !== false;
      return (list || []).filter((m) => demoOn || !(m && m.demo));
    },

    /* ══════ 多棵树 ══════
     * 一棵树最多 maxPeoplePerTree 个人；满了自动排到下一棵。
     * 树号写在留言 id 前缀里（t1_xxx），不用改数据库表结构。 */
    _treeCap() {
      const n = Number((this.cfg && this.cfg.maxPeoplePerTree) || 6);
      return n > 0 ? n : 6;
    },

    _treeList() {
      const cfg = this.cfg || {};
      const list = Array.isArray(cfg.trees) && cfg.trees.length
        ? cfg.trees.slice()
        : [{ id: 't1', name: '撒耶的树' }];
      /* 只保留 t1..tN 这种 id，按数字排序 */
      list.sort((a, b) => this._treeNo(a.id) - this._treeNo(b.id));
      return list;
    },

    _treeNo(id) {
      const m = String(id || '').match(/^t(\d+)$/);
      return m ? Number(m[1]) : 1;
    },

    /* 树的归属：按留言时间从早到晚排队，每 6 条算一棵。
       这样老数据、新数据规则一致，满了自动往下一棵溢，不用改数据库。 */
    _rebuildTrees(list) {
      const cap = this._treeCap();
      const sorted = (list || []).slice().sort((a, b) => {
        const ta = new Date(a.at).getTime() || 0;
        const tb = new Date(b.at).getTime() || 0;
        if (ta !== tb) return ta - tb;
        return String(a.id) < String(b.id) ? -1 : 1;
      });
      this._treeMap = new Map();
      sorted.forEach((m, i) => {
        this._treeMap.set(m.id, 't' + (Math.floor(i / cap) + 1));
      });
      return sorted;
    },

    treeOf(m) {
      if (!this._treeMap) this._rebuildTrees(this.allMessages || []);
      return this._treeMap.get(m && m.id) || 't1';
    },

    _inTree(list, key) {
      return (list || []).filter((m) => this.treeOf(m) === key);
    },

    /* 当前在看哪棵树（本机记住上次的选择） */
    treeKey() {
      let k = readLS(LS_TREE, '');
      if (typeof k !== 'string' || !/^t\d+$/.test(k)) k = 't1';
      const list = this._treeList();
      if (!list.some((t) => t.id === k)) k = list[0].id;
      return k;
    },

    setTree(key) {
      if (!/^t\d+$/.test(String(key || ''))) return false;
      writeLS(LS_TREE, key);
      if (!this._treeMap) this._rebuildTrees(this.allMessages || []);
      this.messages = this._inTree(this.allMessages, key);
      return true;
    },

    treeName(key) {
      const found = this._treeList().find((t) => t.id === key);
      return found ? found.name : ('第 ' + this._treeNo(key) + ' 棵树');
    },

    /* 每棵树的人数 / 留言数 */
    treesInfo() {
      const cap = this._treeCap();
      const map = new Map();
      const ensure = (key) => {
        if (!map.has(key)) map.set(key, { id: key, name: this.treeName(key), people: new Set(), count: 0 });
        return map.get(key);
      };
      this._treeList().forEach((t) => ensure(t.id));
      (this.allMessages || []).forEach((m) => {
        const info = ensure(this.treeOf(m));
        info.count += 1;
        info.people.add(m.device || m.name || m.id);
      });
      return Array.from(map.values())
        .sort((a, b) => this._treeNo(a.id) - this._treeNo(b.id))
        .map((i) => ({
          id: i.id,
          name: i.name,
          count: i.count,
          people: i.people.size,
          /* 一棵树 6 个位置：留言条数满了就不再收新的 */
          full: i.count >= cap,
          mine: i.people.has(this.deviceId)
        }));
    },

    /* 新留言会被排到哪棵树：按时间排队，总数整除 6 决定，
       第 7 条进 t2，第 13 条进 t3，以此类推 */
    treeForWrite() {
      const cap = this._treeCap();
      const total = (this.allMessages || []).length;
      const target = 't' + (Math.floor(total / cap) + 1);
      const cur = this.treeKey();
      return { id: target, moved: target !== cur };
    },

    /* ── 拉云端 ─────────────────────────── */
    async refresh() {
      const mode = this.cfg.storage.mode;
      let remote = [];
      this.lastError = '';

      if (mode === 'supabase' && this._sbReady()) {
        try {
          remote = await this._sbList();
          this.online = true;
        } catch (e) {
          this.online = false;
          this.lastError = '云端没连上：' + (e.message || e);
        }
      } else if (mode === 'github' && this._ghReady()) {
        try {
          const doc = await this._ghRead();
          remote = doc.messages || [];
          this.online = true;
        } catch (e) {
          this.online = false;
          this.lastError = '云端没连上：' + (e.message || e);
        }
      } else {
        this.online = null;
      }

      const local = readLS(LS_POSTS, []);
      const merged = merge(this._visible(this._seed), this._visible(remote), local);
      this.allMessages = merged;
      this._rebuildTrees(merged);
      this.messages = this._inTree(merged, this.treeKey());
      if (this.online && remote.length) writeLS(LS_CACHE, merged);
      /* 数据到了就通知界面重画（App 会挂这个回调） */
      if (typeof this.onSync === 'function') {
        try { this.onSync(); } catch (e) { /* 忽略 */ }
      }

      /* 上次没写进云端的，顺手补一次 */
      if (this.online) this._flushPending();
      return this.messages;
    },

    /* 回到前台时轻量刷新（只有云端模式才有意义） */
    async refreshIfOnline() {
      if (this.cfg.storage.mode === 'local') return;
      await this.refresh();
    },

    /* ── 读取 ───────────────────────────── */
    all() { return this.messages.slice(); },

    isMine(m) { return !!m && m.device === this.deviceId; },

    /* 自己挂的条数按全部树算，不然切到别的树就以为没挂过 */
    mine() { return (this.allMessages || []).filter((m) => this.isMine(m)); },

    used() { return this.mine().length; },

    remaining() { return Math.max(0, this.cfg.maxPerPerson - this.used()); },

    count() { return this.messages.length; },

    people() {
      return new Set(this.messages.map((m) => m.device || m.name || m.id)).size;
    },

    /* ── 写一条 ─────────────────────────── */
    add(payload) {
      if (this.remaining() <= 0) {
        return Promise.resolve({ ok: false, error: '每个人最多只能挂 ' + this.cfg.maxPerPerson + ' 个祝福哦' });
      }
      const text = clampText(payload && payload.text, this.cfg.maxLen);
      if (!text) return Promise.resolve({ ok: false, error: '先写点什么再挂上去吧' });

      const msg = normalize({
        id: uid(),
        name: payload.name,
        avatar: payload.avatar,
        text: text,
        question: payload.question,
        private: !!payload.private,
        at: new Date().toISOString(),
        device: this.deviceId
      });

      const posts = readLS(LS_POSTS, []);
      posts.push(msg);
      writeLS(LS_POSTS, posts);

      const merged = merge(this._visible(this._seed), posts);
      this.allMessages = merged;
      this._rebuildTrees(merged);
      const landed = this.treeOf(msg);
      const curBefore = this.treeKey();
      this.messages = this._inTree(merged, curBefore);
      return this._pushRemote(msg).then(() => ({
        ok: true,
        message: msg,
        tree: { id: landed, moved: landed !== curBefore }
      }));
    },

    /* 云端写入失败就排队，等下次 refresh 重试 */
    async _pushRemote(msg) {
      const mode = this.cfg.storage.mode;
      try {
        if (mode === 'supabase' && this._sbReady()) {
          await this._sbInsert(msg);
          this.online = true;
        } else if (mode === 'github' && this._ghReady()) {
          await this._ghAppend(msg);
          this.online = true;
        } else {
          return;
        }
      } catch (e) {
        this.online = false;
        this.lastError = '留言已存在本机，云端写入失败：' + (e.message || e);
        this._addPending(msg.id);
      }
    },

    _pending() { return readLS(LS_PENDING, []); },
    _addPending(id) {
      const list = this._pending();
      if (list.indexOf(id) < 0) { list.push(id); writeLS(LS_PENDING, list); }
    },
    _removePending(id) {
      writeLS(LS_PENDING, this._pending().filter((x) => x !== id));
    },

    async _flushPending() {
      const ids = this._pending();
      if (!ids.length) return;
      const posts = readLS(LS_POSTS, []);
      for (const id of ids) {
        const msg = posts.find((m) => m.id === id);
        if (!msg) { this._removePending(id); continue; }
        try {
          await this._pushRemoteOnce(msg);
          this._removePending(id);
        } catch (e) {
          break;
        }
      }
    },

    async _pushRemoteOnce(msg) {
      const mode = this.cfg.storage.mode;
      if (mode === 'supabase' && this._sbReady()) return this._sbInsert(msg);
      if (mode === 'github' && this._ghReady()) return this._ghAppend(msg);
    },

    /* ── 设置 / 重置 ───────────────────── */

    /* 读本机设置；版本对不上就整块作废（旧存档会盖住新配置，导致别人看不到云端留言） */
    _loadSettings() {
      const saved = readLS(LS_CFG, null);
      if (!saved || typeof saved !== 'object') return {};
      /* 版本必须严格相等：旧存档（可能是 undefined）一律作废，
         否则它会把 mode:local 和空的 supabase 地址盖到新配置上 */
      if (Number(saved.__ver) !== CONFIG_VERSION) {
        try { localStorage.removeItem(LS_CFG); } catch (e) { /* 忽略 */ }
        return {};
      }
      const keep = {};
      ['revealAt', 'seedDemo', 'maxPerPerson', 'maxLen', 'lockUntilReveal', 'shareUrl']
        .forEach((k) => { if (saved[k] !== undefined) keep[k] = saved[k]; });
      /* 树主人只有管理员能改 */
      if (saved.__admin && saved.owner) keep.owner = saved.owner;
      /* 存储只接受「supabase 且有完整 url+key」的存档，其余一律以配置为准 */
      const st = saved.storage || {};
      const sb = st.supabase || {};
      if (st.mode === 'supabase' && sb.url && sb.key) {
        keep.storage = { mode: 'supabase', supabase: { url: sb.url, key: sb.key, table: sb.table || 'messages' } };
      }
      return keep;
    },

    saveSettings(patch) {
      this.settings = deepMerge(this.settings || {}, patch);
      this.settings.__ver = CONFIG_VERSION;
      writeLS(LS_CFG, this.settings);
      this.cfg = deepMerge(window.XMAS_CONFIG, this.settings);
    },

    resetMine() {
      writeLS(LS_POSTS, readLS(LS_POSTS, []).filter((m) => m.device !== this.deviceId));
      this.messages = this.messages.filter((m) => !this.isMine(m));
      writeLS(LS_PENDING, []);
    },

    /* 导出成可以直接覆盖 data/messages.json 的文件 */
    exportDoc() {
      return {
        version: 1,
        updatedAt: new Date().toISOString(),
        messages: this.messages.filter((m) => !m.demo)
      };
    },

    /* ── 时间 ───────────────────────────── */
    revealAt() { return new Date(this.cfg.revealAt); },

    isRevealed() {
      if (this.cfg.lockUntilReveal === false) return true;   // 默认不等 20:00，直接可见
      return Date.now() >= this.revealAt().getTime();
    },

    timeLeft() {
      const ms = this.revealAt().getTime() - Date.now();
      if (!(ms > 0)) return { done: true, days: 0, hours: 0, minutes: 0 };
      return {
        done: false,
        days: Math.floor(ms / 86400000),
        hours: Math.floor((ms % 86400000) / 3600000),
        minutes: Math.floor((ms % 3600000) / 60000)
      };
    },

    revealLabel() {
      const d = this.revealAt();
      if (isNaN(d)) return '';
      const mm = d.getMonth() + 1;
      const dd = d.getDate();
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      const day = (mm === 12 && dd === 24) ? '平安夜 ' : mm + '月' + dd + '日 ';
      return day + hh + ':' + mi;
    },

    /* ══════ Supabase ══════ */
    _sb() { return this.cfg.storage.supabase || {}; },
    _sbReady() { const s = this._sb(); return !!(s.url && s.key); },
    _sbTable() { return (this._sb().table || 'messages').replace(/[^\w]/g, ''); },
    _sbBase() { return this._sb().url.replace(/\/+$/, '') + '/rest/v1/' + this._sbTable(); },
    _sbHeaders() {
      const s = this._sb();
      return {
        apikey: s.key,
        Authorization: 'Bearer ' + s.key,
        'Content-Type': 'application/json'
      };
    },
    async _sbList() {
      const res = await fetch(this._sbBase() + '?select=*&order=at.asc&limit=2000', {
        headers: this._sbHeaders(),
        cache: 'no-store'
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    },
    async _sbInsert(msg) {
      const res = await fetch(this._sbBase(), {
        method: 'POST',
        headers: Object.assign(this._sbHeaders(), { Prefer: 'return=minimal' }),
        body: JSON.stringify({
          id: msg.id, name: msg.name, avatar: msg.avatar, text: msg.text,
          question: msg.question, private: msg.private, at: msg.at, device: msg.device
        })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
    },

    /* ══════ GitHub ══════ */
    _gh() { return this.cfg.storage.github || {}; },
    _ghReady() { const g = this._gh(); return !!(g.repo && g.path); },
    _ghBranch() { return this._gh().branch || 'main'; },
    _ghApi() {
      const g = this._gh();
      return 'https://api.github.com/repos/' + g.repo + '/contents/' + g.path.replace(/^\/+/, '');
    },
    _ghHeaders() {
      const g = this._gh();
      const h = { Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
      if (g.token) h.Authorization = 'Bearer ' + g.token;
      return h;
    },
    async _ghRead() {
      const g = this._gh();
      if (!g.token) {
        const raw = 'https://raw.githubusercontent.com/' + g.repo + '/' + this._ghBranch() +
          '/' + g.path + '?t=' + Date.now();
        const res = await fetch(raw, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return await res.json();
      }
      const res = await fetch(this._ghApi() + '?ref=' + this._ghBranch() + '&t=' + Date.now(), {
        headers: this._ghHeaders(),
        cache: 'no-store'
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const meta = await res.json();
      const text = decodeB64(meta.content);
      try { return JSON.parse(text || '{}'); } catch (e) { return { messages: [] }; }
    },
    async _ghAppend(msg) {
      const g = this._gh();
      if (!g.token) throw new Error('没有 token，无法写回仓库');

      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(this._ghApi() + '?ref=' + this._ghBranch(), {
          headers: this._ghHeaders(),
          cache: 'no-store'
        });
        let sha = '';
        let doc = { version: 1, messages: [] };
        if (res.ok) {
          const meta = await res.json();
          sha = meta.sha;
          try { doc = JSON.parse(decodeB64(meta.content) || '{}'); } catch (e) { doc = {}; }
        } else if (res.status !== 404) {
          throw new Error('HTTP ' + res.status);
        }
        if (!Array.isArray(doc.messages)) doc.messages = [];
        if (doc.messages.some((m) => m && m.id === msg.id)) return;

        doc.messages.push({
          id: msg.id, name: msg.name, avatar: msg.avatar, text: msg.text,
          question: msg.question, private: msg.private, at: msg.at, device: msg.device
        });

        const body = {
          message: '留言：' + msg.name + ' 挂了一个祝福',
          content: encodeB64(JSON.stringify(doc, null, 2)),
          branch: this._ghBranch()
        };
        if (sha) body.sha = sha;

        const put = await fetch(this._ghApi(), {
          method: 'PUT',
          headers: this._ghHeaders(),
          body: JSON.stringify(body)
        });
        if (put.ok) return;
        if (put.status !== 409) throw new Error('HTTP ' + put.status);   // 409 就重读一次再写
      }
      throw new Error('仓库写入冲突，稍后重试');
    }
  };

  window.Store = Store;
})();
