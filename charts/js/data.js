/* Wickline Charts: market data (Coinbase, Binance.US, Twelve Data) and live streams */
(() => {
  'use strict';
  const WL = window.WL;
  const { fetchJSON, sleep, pool, store } = WL;

  /* ---------- Coinbase Exchange: no key, deep history, 300 candles per request ---------- */
  const CB = 'https://api.exchange.coinbase.com';
  // [native granularity, aggregation]. Coinbase has no 30m, 4h, weekly or monthly candles,
  // so those are built from smaller ones.
  const CB_PLAN = {
    '1m': [60, 0], '5m': [300, 0], '15m': [900, 0], '30m': [900, 1800], '1h': [3600, 0],
    '4h': [3600, 14400], '1D': [86400, 0], '1W': [86400, 'W'], '1M': [86400, 'M']
  };

  function aggregate(bars, agg) {
    if (!agg) return bars;
    const key = agg === 'W' ? t => WL.weekStart(t - (t % 86400))
      : agg === 'M' ? t => WL.monthStart(t - (t % 86400))
        : t => t - (t % agg);
    const out = [];
    let cur = null;
    for (const b of bars) {
      const k = key(b.t);
      if (!cur || cur.t !== k) { cur = { t: k, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v, f: b.t }; out.push(cur); }
      else { if (b.h > cur.h) cur.h = b.h; if (b.l < cur.l) cur.l = b.l; cur.c = b.c; cur.v += b.v; }
    }
    if (out.length > 1 && out[0].f !== out[0].t) out.shift(); // first bucket only partly covered
    for (const b of out) delete b.f;
    return out;
  }

  async function cbPage(id, gran, end, tries = 2) {
    const start = end - 300 * gran;
    const url = CB + '/products/' + encodeURIComponent(id) + '/candles?granularity=' + gran +
      '&start=' + new Date(start * 1000).toISOString() + '&end=' + new Date((end - 1) * 1000).toISOString();
    try {
      const rows = await fetchJSON(url);
      if (!Array.isArray(rows)) throw new Error('Unexpected answer from Coinbase');
      return rows.map(r => ({ t: r[0], l: +r[1], h: +r[2], o: +r[3], c: +r[4], v: +r[5] }))
        .filter(b => b.t >= start && b.t < end)
        .sort((a, b) => a.t - b.t);
    } catch (e) {
      if (tries > 1 && (e.status === 429 || !e.status)) { await sleep(900); return cbPage(id, gran, end, tries - 1); }
      if (e.status === 404) throw new Error('Coinbase does not list this pair');
      throw e;
    }
  }

  const coinbase = {
    id: 'cb', name: 'Coinbase', paging: true,
    async bars(sym, tf, { end, count }) {
      const [gran, agg] = CB_PLAN[tf];
      const factor = !agg ? 1 : agg === 'W' ? 7 : agg === 'M' ? 31 : agg / gran;
      const pages = Math.max(1, Math.min(14, Math.ceil((count * factor) / 300)));
      const top = end || (Math.floor(Date.now() / 1000 / gran) + 1) * gran;
      const tasks = [];
      for (let p = 0; p < pages; p++) {
        const e = top - p * 300 * gran;
        tasks.push(() => cbPage(sym.s, gran, e).catch(err => { if (p === 0) throw err; return null; }));
      }
      const chunks = await pool(tasks, 3);
      const all = [];
      for (let p = chunks.length - 1; p >= 0; p--) if (chunks[p]) all.push(...chunks[p]);
      all.sort((a, b) => a.t - b.t);
      const uniq = all.filter((b, i) => i === 0 || b.t !== all[i - 1].t);
      const oldest = chunks[chunks.length - 1];
      return { bars: aggregate(uniq, agg), more: oldest === null || (oldest && oldest.length > 0) };
    },
    async quotes(syms) {
      const out = {};
      await pool(syms.map(s => async () => {
        try {
          const j = await fetchJSON(CB + '/products/' + encodeURIComponent(s.s) + '/stats');
          const last = +j.last, open = +j.open;
          if (last > 0) out[s.id] = { last, base: open || last, t: Date.now() };
        } catch (e) { /* skip */ }
      }), 3);
      return out;
    }
  };

  /* ---------- Binance.US: no key, every interval natively, 1000 candles per request ---------- */
  const BU = 'https://api.binance.us/api/v3';
  const BU_INT = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '4h': '4h', '1D': '1d', '1W': '1w', '1M': '1M' };
  WL.BU_INT = BU_INT;

  const binance = {
    id: 'bu', name: 'Binance.US', paging: true,
    async bars(sym, tf, { end, count }) {
      let need = Math.min(count, 3000), endMs = end ? end * 1000 - 1 : 0, all = [];
      while (need > 0) {
        const lim = Math.min(1000, need);
        const rows = await fetchJSON(BU + '/klines?symbol=' + encodeURIComponent(sym.s) + '&interval=' + BU_INT[tf] +
          '&limit=' + lim + (endMs ? '&endTime=' + endMs : ''));
        if (!Array.isArray(rows)) throw new Error('Unexpected answer from Binance.US');
        all = rows.map(r => ({ t: Math.floor(r[0] / 1000), o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] })).concat(all);
        if (rows.length < lim) return { bars: all, more: false };
        need -= lim;
        endMs = rows[0][0] - 1;
      }
      return { bars: all, more: true };
    },
    async quotes(syms) {
      const out = {};
      if (!syms.length) return out;
      try {
        const j = await fetchJSON(BU + '/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(syms.map(s => s.s))));
        for (const q of j || []) {
          const s = syms.find(x => x.s === q.symbol);
          if (s) out[s.id] = { last: +q.lastPrice, base: +q.openPrice || +q.lastPrice, t: Date.now() };
        }
      } catch (e) { /* skip */ }
      return out;
    }
  };

  /* ---------- Twelve Data: stocks, ETFs, forex. Free key: 800 credits a day, 8 a minute ---------- */
  const TD = 'https://api.twelvedata.com';
  const TD_INT = { '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1h', '4h': '4h', '1D': '1day', '1W': '1week', '1M': '1month' };
  const TD_DEMO = ['AAPL', 'EUR/USD']; // symbols Twelve Data's public demo key serves
  WL.TD_DEMO = TD_DEMO;
  const tdCalls = [];

  // Keeps under 8 credits a minute; background requests (quotes) may use only 5 so charts never wait long.
  async function tdSlot(cost, low) {
    for (;;) {
      const now = Date.now();
      while (tdCalls.length && now - tdCalls[0] > 61000) tdCalls.shift();
      const cap = low ? 5 : 8;
      if (tdCalls.length + cost <= cap) { for (let i = 0; i < cost; i++) tdCalls.push(now); return; }
      const wait = 61000 - (now - tdCalls[0]) + 50;
      if (!low) WL.emit('td-wait', Math.ceil(wait / 1000));
      await sleep(Math.min(wait, 3000));
    }
  }
  WL.tdKeyFor = sym => {
    const k = (WL.settings.tdKey || '').trim();
    if (k) return k;
    return sym && TD_DEMO.indexOf(sym.s) >= 0 ? 'demo' : '';
  };
  async function tdGet(path, params, sym, cost = 1, low = false, keyOverride) {
    const key = keyOverride || WL.tdKeyFor(sym);
    if (!key) { const e = new Error('Stocks need a free Twelve Data key'); e.code = 'needkey'; throw e; }
    if (key !== 'demo') await tdSlot(cost, low);
    const qs = new URLSearchParams(Object.assign({}, params, { apikey: key }));
    const j = await fetchJSON(TD + '/' + path + '?' + qs.toString(), { okCodes: [400, 401, 403, 404, 429] });
    if (!j) throw new Error('Empty answer from Twelve Data');
    if (j.status === 'error') {
      const e = new Error(j.message || 'Twelve Data error');
      e.code = j.code;
      if (key === 'demo') { e.code = 'needkey'; e.message = 'This symbol needs a free Twelve Data key'; }
      throw e;
    }
    return j;
  }
  WL.tdTestKey = async key => {
    const j = await tdGet('quote', { symbol: 'AAPL' }, null, 1, false, key);
    return j && j.close != null;
  };

  const tdTime = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10),
    +(s.slice(11, 13) || 0), +(s.slice(14, 16) || 0), +(s.slice(17, 19) || 0)) / 1000;
  const tdDate = t => new Date(t * 1000).toISOString().slice(0, 19).replace('T', ' ');
  const TD_TYPE = {
    'Common Stock': 'stock', ETF: 'etf', 'Physical Currency': 'forex', Index: 'index', REIT: 'stock',
    'Depositary Receipt': 'stock', 'American Depositary Receipt': 'stock', 'Mutual Fund': 'fund',
    'Preferred Stock': 'stock', 'Closed-end Fund': 'fund', 'Limited Partnership': 'stock', Trust: 'etf'
  };

  const twelve = {
    id: 'td', name: 'Twelve Data', paging: true,
    async bars(sym, tf, { end, count }) {
      const size = Math.min(count, 5000);
      const p = { symbol: sym.s, interval: TD_INT[tf], outputsize: String(size), timezone: 'UTC' };
      if (sym.mic) p.mic_code = sym.mic;
      if (end) p.end_date = tdDate(end - 1);
      let j;
      try { j = await tdGet('time_series', p, sym); }
      catch (e) {
        if (e.code === 429) { WL.emit('td-wait', 61); await sleep(61000); j = await tdGet('time_series', p, sym); }
        else if (end && (e.code === 400 || e.code === 404)) return { bars: [], more: false };
        else throw e;
      }
      const vals = j.values || [];
      const bars = vals.map(v => ({ t: tdTime(v.datetime), o: +v.open, h: +v.high, l: +v.low, c: +v.close, v: +(v.volume || 0) }))
        .filter(b => isFinite(b.c) && isFinite(b.o));
      bars.sort((a, b) => a.t - b.t);
      return { bars: end ? bars.filter(b => b.t < end) : bars, more: vals.length >= size * 0.95 };
    },
    async quotes(syms) {
      const out = {};
      if (!(WL.settings.tdKey || '').trim()) syms = syms.filter(s => TD_DEMO.indexOf(s.s) >= 0);
      for (let i = 0; i < syms.length; i += 4) {
        const chunk = syms.slice(i, i + 4);
        try {
          const j = await tdGet('quote', { symbol: chunk.map(s => s.s).join(',') }, chunk.length === 1 ? chunk[0] : null, chunk.length, true);
          const map = chunk.length === 1 ? { [chunk[0].s]: j } : j;
          for (const s of chunk) {
            const q = map[s.s];
            if (q && q.close != null && q.status !== 'error') out[s.id] = { last: +q.close, base: +q.previous_close || +q.close, t: Date.now() };
          }
        } catch (e) { if (e.code === 'needkey') break; }
      }
      return out;
    },
    async search(q) {
      const j = await fetchJSON(TD + '/symbol_search?symbol=' + encodeURIComponent(q) + '&outputsize=40');
      return ((j && j.data) || [])
        .filter(d => d.instrument_type !== 'Digital Currency')
        .map(d => {
          const us = d.country === 'United States' || d.instrument_type === 'Physical Currency';
          const type = TD_TYPE[d.instrument_type] || 'stock';
          return {
            id: 'td:' + d.symbol + (us ? '' : ':' + d.mic_code), src: 'td', s: d.symbol, n: d.instrument_name,
            ex: type === 'forex' ? 'Forex' : d.exchange, mic: us ? undefined : d.mic_code, type, us
          };
        });
    }
  };

  WL.providers = { cb: coinbase, bu: binance, td: twelve };

  WL.fetchQuotes = async syms => {
    const out = {};
    const [a, b] = await Promise.all([
      coinbase.quotes(syms.filter(s => s.src === 'cb')),
      binance.quotes(syms.filter(s => s.src === 'bu'))
    ]);
    return Object.assign(out, a, b);
  };

  // Crypto pairs from both exchanges, cached for a day
  WL.cryptoList = async () => {
    const cached = store.get('cache.crypto');
    if (cached && Date.now() - cached.t < 86400000 && cached.list && cached.list.length) return cached.list;
    const [cbp, cbc, bup] = await Promise.allSettled([
      fetchJSON(CB + '/products'), fetchJSON(CB + '/currencies'), fetchJSON(BU + '/exchangeInfo')
    ]);
    const names = {};
    if (cbc.status === 'fulfilled' && Array.isArray(cbc.value)) for (const c of cbc.value) names[c.id] = c.name;
    const list = [];
    if (cbp.status === 'fulfilled' && Array.isArray(cbp.value)) {
      for (const p of cbp.value) {
        if (p.status !== 'online' || p.trading_disabled) continue;
        list.push({
          id: 'cb:' + p.id, src: 'cb', s: p.id, base: p.base_currency, quote: p.quote_currency,
          n: names[p.base_currency] || p.base_currency, ex: 'Coinbase', type: 'crypto',
          prec: Math.max(0, Math.round(-Math.log10(+p.quote_increment || 0.01)))
        });
      }
    }
    if (bup.status === 'fulfilled' && bup.value && bup.value.symbols) {
      for (const s of bup.value.symbols) {
        if (s.status !== 'TRADING') continue;
        const pf = (s.filters || []).find(f => f.filterType === 'PRICE_FILTER');
        list.push({
          id: 'bu:' + s.symbol, src: 'bu', s: s.symbol, base: s.baseAsset, quote: s.quoteAsset,
          n: names[s.baseAsset] || s.baseAsset, ex: 'Binance.US', type: 'crypto',
          prec: pf && +pf.tickSize > 0 ? Math.max(0, Math.round(-Math.log10(+pf.tickSize))) : undefined
        });
      }
    }
    if (list.length) store.set('cache.crypto', { t: Date.now(), list });
    return list.length ? list : (cached && cached.list) || [];
  };

  /* ---------- Live streams ---------- */
  class WSConn {
    constructor(url, msgs, onMsg) {
      this.url = url; this.msgs = msgs; this.onMsg = onMsg;
      this.want = new Set(); this.have = new Set();
      this.ws = null; this.back = 1000; this.paused = false; this.lastMsg = 0; this.rt = 0;
    }
    set(list) { this.want = new Set(list); this.sync(); }
    open() {
      if (this.ws || this.paused || !this.want.size) return;
      let ws;
      try { ws = new WebSocket(this.url); } catch (e) { return; }
      this.ws = ws; this.have = new Set();
      ws.onopen = () => { this.back = 1000; this.sync(); };
      ws.onmessage = e => { this.lastMsg = Date.now(); this.onMsg(e.data); };
      ws.onclose = () => {
        if (this.ws === ws) { this.ws = null; this.have = new Set(); }
        if (!this.paused && this.want.size) {
          clearTimeout(this.rt);
          this.rt = setTimeout(() => this.open(), this.back);
          this.back = Math.min(this.back * 2, 30000);
        }
      };
      ws.onerror = () => { try { ws.close(); } catch (e) { /* ignore */ } };
    }
    sync() {
      if (!this.want.size) { this.close(); return; }
      if (!this.ws) { this.open(); return; }
      if (this.ws.readyState !== 1) return;
      const add = [...this.want].filter(x => !this.have.has(x));
      const del = [...this.have].filter(x => !this.want.has(x));
      try {
        if (del.length) { this.ws.send(this.msgs.unsub(del)); del.forEach(x => this.have.delete(x)); }
        if (add.length) { this.ws.send(this.msgs.sub(add)); add.forEach(x => this.have.add(x)); }
      } catch (e) { /* socket closing; onclose reconnects */ }
    }
    close() {
      clearTimeout(this.rt);
      if (this.ws) { const ws = this.ws; this.ws = null; ws.onclose = null; try { ws.close(); } catch (e) { /* ignore */ } }
      this.have = new Set();
    }
    pause() { this.paused = true; this.close(); }
    resume() { this.paused = false; this.back = 1000; this.sync(); }
    get live() { return !!this.ws && this.ws.readyState === 1 && Date.now() - this.lastMsg < 90000; }
  }

  const cbWS = new WSConn('wss://ws-feed.exchange.coinbase.com', {
    sub: a => JSON.stringify({ type: 'subscribe', product_ids: a, channels: ['ticker'] }),
    unsub: a => JSON.stringify({ type: 'unsubscribe', product_ids: a, channels: ['ticker'] })
  }, raw => {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.type !== 'ticker') return;
    const id = 'cb:' + m.product_id, price = +m.price, open = +m.open_24h;
    if (!(price > 0)) return;
    WL.emit('tick', { id, price, size: +m.last_size || 0, t: m.time ? Date.parse(m.time) / 1000 : Date.now() / 1000 });
    WL.emit('quote', { id, last: price, base: open || price });
  });

  const buWS = new WSConn('wss://stream.binance.us:9443/ws', {
    sub: a => JSON.stringify({ method: 'SUBSCRIBE', params: a, id: Date.now() % 1e9 }),
    unsub: a => JSON.stringify({ method: 'UNSUBSCRIBE', params: a, id: Date.now() % 1e9 })
  }, raw => {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.e === 'kline') {
      const k = m.k, id = 'bu:' + m.s;
      WL.emit('kline', { id, int: k.i, bar: { t: Math.floor(k.t / 1000), o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v } });
      WL.emit('tick', { id, price: +k.c, size: 0, t: m.E / 1000, src: 'bu' });
    } else if (m.e === '24hrMiniTicker') {
      const id = 'bu:' + m.s, c = +m.c, o = +m.o;
      WL.emit('quote', { id, last: c, base: o || c });
      WL.emit('tick', { id, price: c, size: 0, t: m.E / 1000, src: 'bu' });
    }
  });

  // Yahoo Finance's public streamer: live prices for stocks, ETFs and forex (protobuf in base64)
  const yMap = new Map();
  WL.ySym = s => (s.type === 'forex' ? s.s.replace('/', '') + '=X' : s.s.replace(/\./g, '-'));
  function b64(s) {
    const bin = atob(s), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  const td8 = new TextDecoder();
  function decodePricing(u) {
    const dv = new DataView(u.buffer, u.byteOffset, u.byteLength), out = {};
    let i = 0;
    const rv = () => { let r = 0, m = 1, b; do { b = u[i++]; r += (b & 0x7f) * m; m *= 128; } while (b & 0x80 && i < u.length); return r; };
    const zz = n => (n % 2 === 0 ? n / 2 : -(n + 1) / 2);
    while (i < u.length) {
      const key = rv(), f = Math.floor(key / 8), w = key & 7;
      let v;
      if (w === 0) v = rv();
      else if (w === 1) { v = dv.getFloat64(i, true); i += 8; }
      else if (w === 2) { const len = rv(); v = td8.decode(u.subarray(i, i + len)); i += len; }
      else if (w === 5) { v = dv.getFloat32(i, true); i += 4; }
      else break;
      if (f === 1) out.id = v;
      else if (f === 2) out.price = v;
      else if (f === 3) out.time = zz(v);
      else if (f === 7) out.mh = v;
      else if (f === 8) out.pct = v;
      else if (f === 9) out.dayVol = zz(v);
      else if (f === 12) out.chg = v;
    }
    return out;
  }
  const yhWS = new WSConn('wss://streamer.finance.yahoo.com/?version=2', {
    sub: a => JSON.stringify({ subscribe: a }),
    unsub: a => JSON.stringify({ unsubscribe: a })
  }, raw => {
    if (typeof raw !== 'string') return;
    let msg = raw;
    if (raw.charAt(0) === '{') {
      try { const j = JSON.parse(raw); if (j.type !== 'pricing' || !j.message) return; msg = j.message; } catch (e) { return; }
    }
    let d;
    try { d = decodePricing(b64(msg)); } catch (e) { return; }
    if (!d.id || !(d.price > 0)) return;
    const ids = yMap.get(d.id);
    if (!ids) return;
    const price = +d.price.toPrecision(7);
    const regular = d.mh === 1;
    for (const id of ids) {
      WL.emit('tick', { id, price, size: 0, dayVol: d.dayVol, t: d.time ? d.time / 1000 : Date.now() / 1000, regular, src: 'yh' });
      if (regular && d.chg != null) WL.emit('quote', { id, last: price, base: +(price - d.chg).toPrecision(7) });
    }
  });

  WL.streams = {
    set(syms, chart) {
      const cb = new Set(), bu = new Set(), yh = new Set();
      yMap.clear();
      for (const s of syms) {
        if (!s) continue;
        if (s.src === 'cb') cb.add(s.s);
        else if (s.src === 'bu') bu.add(s.s.toLowerCase() + '@miniTicker');
        else if (s.src === 'td') {
          const y = WL.ySym(s);
          yh.add(y);
          if (!yMap.has(y)) yMap.set(y, new Set());
          yMap.get(y).add(s.id);
        }
      }
      if (chart && chart.sym && chart.sym.src === 'bu') bu.add(chart.sym.s.toLowerCase() + '@kline_' + BU_INT[chart.tf]);
      cbWS.set([...cb]); buWS.set([...bu]); yhWS.set([...yh]);
    },
    pause() { cbWS.pause(); buWS.pause(); yhWS.pause(); },
    resume() { cbWS.resume(); buWS.resume(); yhWS.resume(); },
    live(src) { return (src === 'cb' ? cbWS : src === 'bu' ? buWS : yhWS).live; }
  };
})();
