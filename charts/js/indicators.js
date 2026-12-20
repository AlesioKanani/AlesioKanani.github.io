/* Wickline Charts: technical indicators */
(() => {
  'use strict';
  const WL = window.WL;

  function sma(src, n) {
    const out = new Array(src.length).fill(null), buf = [];
    let sum = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (v == null) continue;
      buf.push(v); sum += v;
      if (buf.length > n) sum -= buf.shift();
      if (buf.length === n) out[i] = sum / n;
    }
    return out;
  }
  // EMA when k = 2/(n+1), Wilder's RMA when k = 1/n; both seeded with an SMA of the first n values
  function smooth(src, n, k) {
    const out = new Array(src.length).fill(null);
    let prev = null, cnt = 0, sum = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (v == null) continue;
      if (prev == null) { sum += v; cnt++; if (cnt === n) { prev = sum / n; out[i] = prev; } }
      else { prev += k * (v - prev); out[i] = prev; }
    }
    return out;
  }
  const ema = (s, n) => smooth(s, n, 2 / (n + 1));
  const rma = (s, n) => smooth(s, n, 1 / n);

  function stdev(src, n, mean) {
    const out = new Array(src.length).fill(null);
    for (let i = n - 1; i < src.length; i++) {
      if (mean[i] == null) continue;
      let s = 0;
      for (let j = i - n + 1; j <= i; j++) { const d = src[j] - mean[i]; s += d * d; }
      out[i] = Math.sqrt(s / n);
    }
    return out;
  }
  function rsi(close, n) {
    const up = [null], dn = [null];
    for (let i = 1; i < close.length; i++) {
      const d = close[i] - close[i - 1];
      up.push(d > 0 ? d : 0); dn.push(d < 0 ? -d : 0);
    }
    const au = rma(up, n), ad = rma(dn, n);
    return close.map((_, i) => (au[i] == null || ad[i] == null ? null : ad[i] === 0 ? 100 : 100 - 100 / (1 + au[i] / ad[i])));
  }

  WL.IND = {
    sma: { name: 'Moving average', short: 'MA', pane: 0, params: [{ k: 'len', l: 'Length', d: 50, min: 1, max: 1000 }], plots: [['v', 'line']] },
    ema: { name: 'Exponential moving average', short: 'EMA', pane: 0, params: [{ k: 'len', l: 'Length', d: 21, min: 1, max: 1000 }], plots: [['v', 'line']] },
    bb: { name: 'Bollinger Bands', short: 'BB', pane: 0, params: [{ k: 'len', l: 'Length', d: 20, min: 2, max: 500 }, { k: 'mult', l: 'Std dev', d: 2, min: 0.1, max: 10, step: 0.1 }], plots: [['u', 'line'], ['m', 'line'], ['l', 'line']] },
    vwap: { name: 'VWAP (resets daily)', short: 'VWAP', pane: 0, params: [], plots: [['v', 'line']] },
    rsi: { name: 'Relative strength index', short: 'RSI', pane: 1, params: [{ k: 'len', l: 'Length', d: 14, min: 2, max: 200 }], plots: [['v', 'line']], levels: [70, 30], fixed: 2 },
    macd: { name: 'MACD', short: 'MACD', pane: 1, params: [{ k: 'fast', l: 'Fast length', d: 12, min: 1, max: 200 }, { k: 'slow', l: 'Slow length', d: 26, min: 2, max: 400 }, { k: 'sig', l: 'Signal length', d: 9, min: 1, max: 200 }], plots: [['h', 'hist'], ['m', 'line'], ['s', 'line']] },
    stoch: { name: 'Stochastic', short: 'Stoch', pane: 1, params: [{ k: 'len', l: '%K length', d: 14, min: 1, max: 200 }, { k: 'sk', l: '%K smoothing', d: 1, min: 1, max: 50 }, { k: 'sd', l: '%D smoothing', d: 3, min: 1, max: 50 }], plots: [['k', 'line'], ['d', 'line']], levels: [80, 20], fixed: 2 },
    atr: { name: 'Average true range', short: 'ATR', pane: 1, params: [{ k: 'len', l: 'Length', d: 14, min: 1, max: 200 }], plots: [['v', 'line']] },
    obv: { name: 'On-balance volume', short: 'OBV', pane: 1, params: [], plots: [['v', 'line']], volume: true }
  };
  WL.IND_ORDER = ['sma', 'ema', 'bb', 'vwap', 'rsi', 'macd', 'stoch', 'atr', 'obv'];
  WL.indLabel = inst => {
    const def = WL.IND[inst.t];
    return def.short + def.params.map(p => ' ' + inst.p[p.k]).join('');
  };
  // Second colour for plots like the MACD signal or the Bollinger basis
  WL.indColors = inst => {
    const c = inst.c, alt = '#ff9f43';
    switch (inst.t) {
      case 'bb': return { u: c, m: alt, l: c };
      case 'macd': return { m: c, s: alt };
      case 'stoch': return { k: c, d: alt };
      default: return { v: c };
    }
  };

  WL.calcInd = (inst, bars, ctx) => {
    const p = inst.p || {}, c = bars.map(b => b.c);
    switch (inst.t) {
      case 'sma': return { v: sma(c, p.len) };
      case 'ema': return { v: ema(c, p.len) };
      case 'bb': {
        const m = sma(c, p.len), sd = stdev(c, p.len, m);
        return { m, u: m.map((x, i) => (x == null ? null : x + p.mult * sd[i])), l: m.map((x, i) => (x == null ? null : x - p.mult * sd[i])) };
      }
      case 'vwap': {
        // Session boundaries: each bar on daily+ charts, UTC day for crypto, US trading day for stocks
        const key = ctx.daily ? b => b.t : ctx.zone === 'ny' ? b => Math.floor((b.t - 21600) / 86400) : b => Math.floor(b.t / 86400);
        let pv = 0, vv = 0, k0 = null;
        return {
          v: bars.map(b => {
            const k = key(b);
            if (k !== k0) { k0 = k; pv = 0; vv = 0; }
            const tp = (b.h + b.l + b.c) / 3;
            pv += tp * b.v; vv += b.v;
            return vv > 0 ? pv / vv : tp;
          })
        };
      }
      case 'rsi': return { v: rsi(c, p.len) };
      case 'macd': {
        const f = ema(c, p.fast), s = ema(c, p.slow);
        const m = f.map((x, i) => (x == null || s[i] == null ? null : x - s[i]));
        const sg = ema(m, p.sig);
        const h = m.map((x, i) => (x == null || sg[i] == null ? null : x - sg[i]));
        const hCol = h.map((x, i) => {
          if (x == null) return null;
          const prev = i > 0 ? h[i - 1] : null;
          if (x >= 0) return prev != null && x < prev ? ctx.upSoft : ctx.up;
          return prev != null && x > prev ? ctx.downSoft : ctx.down;
        });
        return { h, m, s: sg, hCol };
      }
      case 'stoch': {
        const n = p.len;
        const raw = bars.map((b, i) => {
          if (i < n - 1) return null;
          let hh = -Infinity, ll = Infinity;
          for (let j = i - n + 1; j <= i; j++) { if (bars[j].h > hh) hh = bars[j].h; if (bars[j].l < ll) ll = bars[j].l; }
          return hh === ll ? 50 : ((b.c - ll) / (hh - ll)) * 100;
        });
        const k = p.sk > 1 ? sma(raw, p.sk) : raw;
        return { k, d: sma(k, p.sd) };
      }
      case 'atr': {
        const tr = bars.map((b, i) => (i === 0 ? b.h - b.l : Math.max(b.h - b.l, Math.abs(b.h - bars[i - 1].c), Math.abs(b.l - bars[i - 1].c))));
        return { v: rma(tr, p.len) };
      }
      case 'obv': {
        let acc = 0;
        return { v: bars.map((b, i) => { if (i > 0) acc += b.c > bars[i - 1].c ? b.v : b.c < bars[i - 1].c ? -b.v : 0; return acc; }) };
      }
    }
    return {};
  };
})();
