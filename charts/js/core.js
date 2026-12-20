/* Wickline Charts: shared helpers (storage, events, time, formatting) */
(() => {
  'use strict';
  const WL = (window.WL = {});

  WL.store = {
    get(k, d) {
      try { const v = localStorage.getItem('wl.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem('wl.' + k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } },
    del(k) { try { localStorage.removeItem('wl.' + k); } catch (e) { /* ignore */ } },
    keys() {
      const out = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.indexOf('wl.') === 0) out.push(k.slice(3));
        }
      } catch (e) { /* ignore */ }
      return out;
    }
  };

  const bus = {};
  WL.on = (name, fn) => { (bus[name] = bus[name] || []).push(fn); };
  WL.emit = (name, data) => {
    (bus[name] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });
  };

  WL.settings = Object.assign({ tdKey: '', theme: 'auto', sound: true }, WL.store.get('settings', {}));
  WL.saveSettings = () => WL.store.set('settings', WL.settings);

  WL.TFS = ['1m', '5m', '15m', '30m', '1h', '4h', '1D', '1W', '1M'];
  WL.TF_SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1D': 86400, '1W': 604800, '1M': 2629800 };
  WL.isDaily = tf => tf === '1D' || tf === '1W' || tf === '1M';

  // Chart time: intraday bars are shifted so the time axis reads in local wall-clock time;
  // daily and longer bars sit at UTC midnight of their trading date.
  WL.tzShift = t => -new Date(t * 1000).getTimezoneOffset() * 60;
  WL.toCT = (t, tf) => (WL.isDaily(tf) ? t : t + WL.tzShift(t));

  const nyParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', weekday: 'short', hourCycle: 'h23'
  });
  WL.nyTime = (ms = Date.now()) => {
    const o = {};
    for (const p of nyParts.formatToParts(new Date(ms))) o[p.type] = p.value;
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute, wd: o.weekday };
  };
  // Regular US session, ignoring holidays
  WL.usMarketOpen = () => {
    const n = WL.nyTime();
    if (n.wd === 'Sat' || n.wd === 'Sun') return false;
    const m = n.h * 60 + n.min;
    return m >= 570 && m < 960;
  };

  WL.dayStart = (tSec, zone) => {
    if (zone === 'ny') { const n = WL.nyTime(tSec * 1000); return Date.UTC(n.y, n.m - 1, n.d) / 1000; }
    const d = new Date(tSec * 1000);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000;
  };
  WL.weekStart = day => day - ((new Date(day * 1000).getUTCDay() + 6) % 7) * 86400;
  WL.monthStart = day => { const d = new Date(day * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000; };

  // Start of the bar a trade at tSec belongs to. Intraday bars step from the last bar's start,
  // which keeps whatever alignment the data source uses (UTC hours for crypto, 9:30 for stocks).
  WL.bucket = (tSec, tf, zone, lastT) => {
    if (WL.isDaily(tf)) {
      const d = WL.dayStart(tSec, zone);
      return tf === '1D' ? d : tf === '1W' ? WL.weekStart(d) : WL.monthStart(d);
    }
    const s = WL.TF_SEC[tf];
    if (lastT == null) return tSec - (tSec % s);
    if (tSec < lastT) return null;
    return lastT + Math.floor((tSec - lastT) / s) * s;
  };

  WL.decimalsFor = p => {
    const a = Math.abs(p);
    if (!isFinite(a) || a === 0) return 2;
    if (a >= 1) return 2;
    if (a >= 0.1) return 4;
    if (a >= 0.001) return 6;
    return 8;
  };
  const nf = {};
  WL.fmt = (v, d = 2) => {
    if (v == null || !isFinite(v)) return '—';
    const f = nf[d] || (nf[d] = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
    return f.format(v);
  };
  WL.fmtVol = v => {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(2) + 'K';
    return a >= 100 ? v.toFixed(0) : v.toFixed(a >= 1 ? 2 : 4);
  };
  WL.fmtPct = v => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%');
  WL.fmtChg = (v, d) => (v == null || !isFinite(v) ? '' : (v > 0 ? '+' : v < 0 ? '−' : '') + WL.fmt(Math.abs(v), d));
  WL.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  WL.uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  WL.sleep = ms => new Promise(r => setTimeout(r, ms));

  WL.fetchJSON = async (url, opt = {}) => {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), opt.timeout || 15000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      const txt = await r.text();
      let j = null;
      try { j = JSON.parse(txt); } catch (e) { /* not JSON */ }
      if (!r.ok && !(opt.okCodes || []).includes(r.status)) {
        const err = new Error((j && (j.message || j.msg || j.error)) || 'HTTP ' + r.status);
        err.status = r.status;
        throw err;
      }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('The data source took too long to answer');
      throw e;
    } finally {
      clearTimeout(to);
    }
  };

  WL.pool = async (tasks, n) => {
    const out = new Array(tasks.length);
    let i = 0;
    const run = async () => { while (i < tasks.length) { const k = i++; out[k] = await tasks[k](); } };
    await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, run));
    return out;
  };

  WL.symLabel = s => (s.type === 'crypto' && s.base ? s.base + '/' + s.quote : s.s);
  WL.zoneOf = s => (s.src === 'td' ? 'ny' : 'utc');
  WL.precOf = (s, price) => {
    if (s && s.prec != null) return s.prec;
    if (s && s.type === 'forex') return /JPY/.test(s.s) ? 3 : 5;
    return WL.decimalsFor(price);
  };
})();
