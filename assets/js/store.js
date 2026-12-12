/* =========================================================
 * 圣诞留言树 · 数据层
 * 三种保存方式：local / supabase / github
 * 每个设备在本机永远有一份副本，云端失败也不会丢留言
 * =======================================================*/
(function () {
  'use strict';

  const LS_POSTS = 'xmas-tree:posts:v1';
  const LS_CFG   = 'xmas-tree:settings:v1';
  const LS_DEV   = 'xmas-tree:device:v1';

  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

  function deepMerge(base, patch) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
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
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeLS(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 空间满了就算了 */ }
  }

  function uid() {
    const rnd = (n) => Math.random().toString(36).slice(2, 2 + n);
    return 'm_' + Date.now().toString(36) + rnd(5);
  }

  function deviceId() {
    let d = readLS(LS_DEV, null);
    if (!d) {
      d = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      writeLS(LS_DEV, d);
    }
    return d;
  }

  const Store = {
    cfg: null,
    settings: null,
    deviceId: deviceId(),
    messages: [],
    online: null,
    lastError: '',

    /* ── 启动 ───────────────────────────── */
    async init() {
      this.settings = readLS(LS_CFG, {});
      this.cfg = deepMerge(window.XMAS_CONFIG, this.settings);

      const local = readLS(LS_POSTS, []);
      let seed = [];
      try {
        const res = await fetch('data/messages.json?_=' + Date.now(), { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          seed = Array.isArray(json) ? json : (json.messages || []);
        }
      } catch (e) { /* 没有种子文件也能跑 */ }

      this.messages = this._merge(seed, local, []);
      this._seed = seed;
      await this.refresh();
      return this.messages;
    },

    /* ── 重新拉取云端 ───────────────────── */
    async refresh() {
      const mode = this.cfg.storage.mode;
      let remote = [];
      this.online = null;
      this.lastError = '';

      if (mode === 'supabase' && this._sbReady()) {
        try {
          remote = await this._sbList();
          this.online = true;
        } catch (e) {
          this.online = false;
          this.lastError = '云端连接失败：' + (e.message || e);
        }
      } else if (mode === 'github' && this._ghReady()) {
        try {
          const doc = await this._ghRead();
          remote = doc.messages || [];
          this.online = true;
        } catch (e) {
          this.online = false;
          this.lastError = '云端连接失败：' + (e.message || e);
        }
      } else {
        this.online = mode === 'local' ? null : false;
      }

      const local = readLS(LS_POSTS, []);
      this.messages = this._merge(this._seed || [], local, remote);
      return this.messages;
    },

    _seedFilter(list) {
      const demoOn = this.cfg.seedDemo !== false;
      return list.filter((m) => demoOn || !m.demo);
    },

    _merge(seed, local, remote) {
      const map = new Map();
      const put = (m) => {
        if (!m || !m.id) return;
        map.set(m.id, Object.assign({}, map.get(m.id) || {}, m));
      };
      this._seedFilter(seed).forEach(put);
      this._seedFilter(local).forEach(put);
      this._seedFilter(remote).forEach(put);
      const arr = Array.from(map.values());
      arr.sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0));
      return arr;
    },

    /* ── 读取 ───────────────────────────── */
    all() { return this.messages.slice(); },

    isMine(m) {
      return m.device === this.deviceId;
    },

    mine() {
      return this.messages.filter((m) => this.isMine(m));
    },

    used() { return this.mine().length; },

    remaining() { return Math.max(0, this.cfg.maxPerPerson - this.used()); },

    count() { return this.messages.length; },

    people() {
      const set = new Set(this.messages.map((m) => (m.device || m.name || m.id)));
      return set.size;
    },

    /* ── 写入 ───────────────────────────── */
    async add(payload) {
      if (this.remaining() <= 0) {
        return { ok: false, error: '每个人最多只能挂 ' + this.cfg.maxPerPerson + ' 个祝福哦' };
      }
      const text = String(payload.text || '').trim();
      if (!text) return { ok: false, error: '先写点什么再挂上去吧' };

      const msg = {
        id: uid(),
        name: String(payload.name || '匿名').trim().slice(0, 12) || '匿名',
        avatar: payload.avatar || { kind: 'preset', id: 'santa' },
        text: text.slice(0, this.cfg.maxLen),
        question: payload.question || '',
        private: !!payload.private,
        at: new Date().toISOString(),
        device: this.deviceId
      };

      /* 本机先落盘，再尝试云端 */
      const posts = readLS(LS_POSTS, []);
      posts.push(msg);
      writeLS(LS_POSTS, posts);
      this.messages = this._merge(this._seed || [], posts, this.messages);

      const mode = this.cfg.storage.mode;
      if (mode === 'supabase' && this._sbReady()) {
        try { await this._sbInsert(msg); this.online = true; }
        catch (e) { this.online = false; msg._pending = true; }
      } else if (mode === 'github' && this._ghReady()) {
        try { await this._ghAppend(msg); this.online = true; }
        catch (e) { this.online = false; msg._pending = true; }
      }

      return { ok: true, message: msg };
    },

    /* ── 设置 ───────────────────────────── */
    saveSettings(patch) {
      this.settings = deepMerge(this.settings || {}, patch);
      writeLS(LS_CFG, this.settings);
      this.cfg = deepMerge(window.XMAS_CONFIG, this.settings);
    },

    resetMine() {
      const keep = readLS(LS_POSTS, []).filter((m) => m.device !== this.deviceId);
      writeLS(LS_POSTS, keep);
      /* 云端删不掉，但本机当作没挂过 */
      this.messages = this.messages.filter((m) => !this.isMine(m));
    },

    /* ── 时间 ───────────────────────────── */
    revealAt() { return new Date(this.cfg.revealAt); },

    isRevealed() { return Date.now() >= this.revealAt().getTime(); },

    timeLeft() {
      const ms = this.revealAt().getTime() - Date.now();
      if (ms <= 0) return { done: true, days: 0, hours: 0, minutes: 0 };
      return {
        done: false,
        days: Math.floor(ms / 86400000),
        hours: Math.floor((ms % 86400000) / 3600000),
        minutes: Math.floor((ms % 3600000) / 60000)
      };
    },

    revealLabel() {
      const d = this.revealAt();
      const mm = d.getMonth() + 1;
      const dd = d.getDate();
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return (mm === 12 && dd === 24 ? '平安夜 ' : mm + '月' + dd + '日 ') + hh + ':' + mi;
    },

    /* ══════ Supabase ══════ */
    _sb() { return this.cfg.storage.supabase || {}; },
    _sbReady() { const s = this._sb(); return !!(s.url && s.key); },
    _sbHeaders() {
      const s = this._sb();
      return {
        'apikey': s.key,
        'Authorization': 'Bearer ' + s.key,
        'Content-Type': 'application/json'
      };
    },
    async _sbList() {
      const s = this._sb();
      const url = s.url.replace(/\/$/, '') + '/rest/v1/' + (s.table || 'messages') +
        '?select=*&order=at.asc&limit=2000';
      const res = await fetch(url, { headers: this._sbHeaders() });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const rows = await res.json();
      return rows.map((r) => ({
        id: r.id, name: r.name, avatar: r.avatar, text: r.text,
        question: r.question, private: !!r.private, at: r.at, device: r.device
      }));
    },
    async _sbInsert(msg) {
      const s = this._sb();
      const url = s.url.replace(/\/$/, '') + '/rest/v1/' + (s.table || 'messages');
      const res = await fetch(url, {
        method: 'POST',
        headers: Object.assign(this._sbHeaders(), { 'Prefer': 'return=minimal' }),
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
    _ghApi() {
      const g = this._gh();
      return 'https://api.github.com/repos/' + g.repo + '/contents/' + g.path;
    },
    async _ghRead() {
      const g = this._gh();
      if (!g.token) {
        const raw = 'https://raw.githubusercontent.com/' + g.repo + '/' + (g.branch || 'main') +
          '/' + g.path + '?t=' + Date.now();
        const res = await fetch(raw, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return await res.json();
      }
      const res = await fetch(this._ghApi() + '?ref=' + (g.branch || 'main') + '&t=' + Date.now(), {
        headers: this._ghHeaders()
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const meta = await res.json();
      const text = decodeB64(meta.content || '');
      return JSON.parse(text || '{"messages":[]}');
    },
    _ghHeaders() {
      const g = this._gh();
      return {
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + g.token,
        'Content-Type': 'application/json'
      };
    },
    async _ghAppend(msg) {
      const g = this._gh();
      if (!g.token) throw new Error('没有 token，无法写入仓库');
      const res = await fetch(this._ghApi() + '?ref=' + (g.branch || 'main'), { headers: this._ghHeaders() });
      let sha = '';
      let doc = { version: 1, messages: [] };
      if (res.ok) {
        const meta = await res.json();
        sha = meta.sha;
        try { doc = JSON.parse(decodeB64(meta.content || '') || '{}'); } catch (e) { /* 空文件 */ }
      }
      if (!doc.messages) doc.messages = [];
      if (doc.messages.some((m) => m.id === msg.id)) return;
      doc.messages.push({
        id: msg.id, name: msg.name, avatar: msg.avatar, text: msg.text,
        question: msg.question, private: msg.private, at: msg.at, device: msg.device
      });
      const body = {
        message: '留言：' + msg.name + ' 挂了一个祝福',
        content: encodeB64(JSON.stringify(doc, null, 2)),
        branch: g.branch || 'main'
      };
      if (sha) body.sha = sha;
      const put = await fetch(this._ghApi(), {
        method: 'PUT', headers: this._ghHeaders(), body: JSON.stringify(body)
      });
      if (!put.ok) throw new Error('HTTP ' + put.status);
    }
  };

  function decodeB64(str) {
    const clean = str.replace(/\n/g, '');
    try {
      return decodeURIComponent(Array.prototype.map.call(atob(clean), (c) =>
        '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
    } catch (e) {
      return atob(clean);
    }
  }
  function encodeB64(str) {
    return btoa(unescape(encodeURIComponent(str)));
  }

  window.Store = Store;
})();
