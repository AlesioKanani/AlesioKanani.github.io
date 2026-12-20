/* Wickline Charts: app shell, chart controller, watchlist, alerts and dialogs */
(() => {
  'use strict';
  const WL = window.WL, LC = window.LightweightCharts;
  const { store, fmt, fmtPct, fmtChg, fmtVol, esc } = WL;
  const $ = s => document.querySelector(s);
  const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const mq = matchMedia('(max-width: 760px)');
  const isMobile = () => mq.matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PALETTE = ['#f6c344', '#4cc9f0', '#ff8fa3', '#b69cff', '#7bd88f', '#ff9f43', '#e7e0ec'];

  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
    sliders: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    bell: svg('<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>'),
    camera: svg('<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>'),
    side: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M15 4.5v15"/>'),
    pencil: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>'),
    wave: svg('<path d="M3 16c3 0 3-9 6-9s3 10 6 10 3-6 6-6"/>'),
    candles: svg('<path d="M7 4v16M17 6v12"/><rect x="5" y="8" width="4" height="7" rx=".6"/><rect x="15" y="9" width="4" height="5" rx=".6"/>'),
    chev: svg('<path d="M7 10l5 5 5-5"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    x: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
    trash: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>'),
    cursor: svg('<path d="M6 4l12 7-5.5 1.5L10 18z"/>'),
    trend: svg('<path d="M6 18L18 6"/><circle cx="5" cy="19" r="1.8"/><circle cx="19" cy="5" r="1.8"/>'),
    ray: svg('<path d="M6.3 17.7L21 3"/><circle cx="5" cy="19" r="1.8"/><circle cx="12" cy="12" r="1.8"/>'),
    hline: svg('<path d="M3 12h7.2M13.8 12H21"/><circle cx="12" cy="12" r="1.8"/>'),
    hray: svg('<path d="M9.8 12H21"/><circle cx="8" cy="12" r="1.8"/>'),
    vline: svg('<path d="M12 3v7.2M12 13.8V21"/><circle cx="12" cy="12" r="1.8"/>'),
    rect: svg('<rect x="4.5" y="6.5" width="15" height="11" rx="1"/>'),
    fib: svg('<path d="M4 5h16M4 9.7h16M4 14.3h16M4 19h16"/>'),
    range: svg('<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/>'),
    text: svg('<path d="M5 6h14M12 6v13M9 19h6"/>'),
    magnet: svg('<path d="M7 4v7a5 5 0 0 0 10 0V4"/><path d="M7 8h3M14 8h3"/>'),
    eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
    eyeoff: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/>'),
    chart: svg('<path d="M4 4v16h16"/><path d="M7.5 15l4-4.5 3 3L19 8"/>'),
    list: svg('<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1"/><circle cx="4.8" cy="12" r="1"/><circle cx="4.8" cy="17.5" r="1"/>'),
    logo: '<svg viewBox="0 0 32 32" aria-hidden="true" class="logo"><rect width="32" height="32" rx="8" fill="var(--acc)"/><path d="M10 7v18M16 5v20M22 9v15" stroke="var(--acc-ink)" stroke-width="1.6"/><rect x="8" y="12" width="4" height="8" rx="1" fill="var(--acc-ink)"/><rect x="14" y="8" width="4" height="9" rx="1" fill="none" stroke="var(--acc-ink)" stroke-width="1.6"/><rect x="20" y="12" width="4" height="9" rx="1" fill="var(--acc-ink)"/></svg>'
  };

  /* ---------- symbols & state ---------- */
  const cbSym = (base, n, prec) => ({ id: 'cb:' + base + '-USD', src: 'cb', s: base + '-USD', base, quote: 'USD', n, ex: 'Coinbase', type: 'crypto', prec });
  const tdSym = (s, n, type) => ({ id: 'td:' + s, src: 'td', s, n, ex: type === 'forex' ? 'Forex' : 'US', type });
  const DEFAULT_WATCH = [
    cbSym('BTC', 'Bitcoin', 2), cbSym('ETH', 'Ethereum', 2), cbSym('SOL', 'Solana', 2), cbSym('XRP', 'XRP', 4), cbSym('DOGE', 'Dogecoin', 5),
    tdSym('SPY', 'SPDR S&P 500 ETF', 'etf'), tdSym('QQQ', 'Invesco QQQ Trust', 'etf'), tdSym('AAPL', 'Apple Inc.', 'stock'),
    tdSym('NVDA', 'NVIDIA Corp.', 'stock'), tdSym('TSLA', 'Tesla Inc.', 'stock'), tdSym('MSFT', 'Microsoft Corp.', 'stock'), tdSym('MSTR', 'Strategy Inc.', 'stock')
  ];
  const POPULAR = DEFAULT_WATCH.concat([
    tdSym('AMZN', 'Amazon.com Inc.', 'stock'), tdSym('META', 'Meta Platforms Inc.', 'stock'), tdSym('GOOGL', 'Alphabet Inc.', 'stock'),
    tdSym('EUR/USD', 'Euro / US Dollar', 'forex'), tdSym('GBP/USD', 'British Pound / US Dollar', 'forex'), tdSym('USD/JPY', 'US Dollar / Japanese Yen', 'forex')
  ]);
  const COUNT = { '1m': 600, '5m': 600, '15m': 600, '30m': 600, '1h': 600, '4h': 500, '1D': 900, '1W': 300, '1M': 130 };
  const TD_COUNT = { '1m': 1500, '5m': 1500, '15m': 1500, '30m': 1500, '1h': 1500, '4h': 1500, '1D': 2500, '1W': 1000, '1M': 400 };
  const countFor = (s, tf) => (s.src === 'td' ? TD_COUNT : COUNT)[tf];
  const slim = s => {
    const o = { id: s.id, src: s.src, s: s.s, n: s.n, ex: s.ex, type: s.type };
    if (s.base) { o.base = s.base; o.quote = s.quote; }
    if (s.prec != null) o.prec = s.prec;
    if (s.mic) o.mic = s.mic;
    return o;
  };

  const S = {
    sym: store.get('sym', DEFAULT_WATCH[0]), tf: store.get('tf', '1h'), type: store.get('ctype', 'candles'),
    scale: store.get('scale', 'normal'), vol: store.get('vol', true), inds: store.get('inds', null),
    watch: store.get('watch', null), alerts: store.get('alerts', []), quotes: store.get('quotes', {}),
    bars: [], more: true, older: false, olderWait: 0, req: 0, flushed: 0, prec: 2, bands: [], ha: null,
    lastTick: 0, lastLoad: 0, view: 'chart', hiddenAt: 0, dayVol: {}
  };
  if (!S.sym || !S.sym.id || !WL.providers[S.sym.src]) S.sym = DEFAULT_WATCH[0];
  if (WL.TFS.indexOf(S.tf) < 0) S.tf = '1h';
  if (!Array.isArray(S.watch)) S.watch = DEFAULT_WATCH.slice();
  if (!Array.isArray(S.inds)) S.inds = [{ id: 'i1', t: 'ema', p: { len: 21 }, c: '#f6c344' }, { id: 'i2', t: 'rsi', p: { len: 14 }, c: '#b69cff' }];
  S.inds = S.inds.filter(i => i && WL.IND[i.t]);
  if (!Array.isArray(S.alerts)) S.alerts = [];

  const saveInds = () => store.set('inds', S.inds.map(i => ({ id: i.id, t: i.t, p: i.p, c: i.c, hide: !!i.hide })));
  const saveWatch = () => store.set('watch', S.watch.map(slim));
  const saveAlerts = () => store.set('alerts', S.alerts);
  let quoteSaveT = 0;
  const saveQuotesSoon = () => {
    if (!quoteSaveT) quoteSaveT = setTimeout(() => { quoteSaveT = 0; store.set('quotes', S.quotes); }, 5000);
  };

  /* ---------- theme ---------- */
  let T = null;
  const hexA = (hex, a) => {
    const m = /^#([\da-f]{6})$/i.exec(hex || '');
    return m ? '#' + m[1] + Math.round(a * 255).toString(16).padStart(2, '0') : hex;
  };
  function readTheme() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    return {
      bg: v('--bg'), panel: v('--panel'), raise: v('--raise'), line: v('--line'), ink: v('--ink'), mute: v('--mute'),
      acc: v('--acc'), up: v('--up'), down: v('--down'), warn: v('--warn'), grid: v('--grid'), cross: v('--cross')
    };
  }
  function applyTheme() {
    let t = WL.settings.theme;
    if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    T = readTheme();
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', T.panel);
    if (chart) styleChart();
  }

  /* ---------- chart ---------- */
  let chart = null, main = null, volS = null, indS = [];
  const el = {};
  const api = {
    get chart() { return chart; }, get series() { return main; }, get bars() { return S.bars; }, get T() { return T; }, el,
    timeToLogical, logicalToTime, fmtP: p => fmt(p, S.prec), prec: () => S.prec,
    lastTime: () => (S.bars.length ? S.bars[S.bars.length - 1].ct : 0),
    alertsFor: () => S.alerts.filter(a => a.on && a.sym.id === S.sym.id),
    bands: () => S.bands,
    onSelect: d => renderSelbar(d), onTool: t => markTool(t), askText: (v, cb) => askText(v, cb)
  };
  const draw = new WL.DrawCtl(api);
  const band = new WL.BandLayer(api);

  function stepSec() { return WL.TF_SEC[S.tf]; }
  function timeToLogical(ct) {
    const b = S.bars, n = b.length, step = stepSec();
    if (!n) return 0;
    if (ct <= b[0].ct) return (ct - b[0].ct) / step;
    if (ct >= b[n - 1].ct) return n - 1 + (ct - b[n - 1].ct) / step;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m].ct <= ct) lo = m; else hi = m; }
    return lo + (ct - b[lo].ct) / (b[hi].ct - b[lo].ct);
  }
  function logicalToTime(lg) {
    const b = S.bars, n = b.length, step = stepSec();
    if (!n) return 0;
    if (lg <= 0) return b[0].ct + lg * step;
    if (lg >= n - 1) return b[n - 1].ct + (lg - (n - 1)) * step;
    const i = Math.floor(lg), f = lg - i;
    return b[i].ct + f * (b[i + 1].ct - b[i].ct);
  }

  function chartOptions() {
    return {
      layout: {
        background: { type: 'solid', color: T.bg }, textColor: T.mute, fontFamily: FONT, fontSize: 12, attributionLogo: true,
        panes: { separatorColor: T.line, separatorHoverColor: hexA(T.acc, 0.35), enableResize: true }
      },
      grid: { vertLines: { color: T.grid }, horzLines: { color: T.grid } },
      rightPriceScale: { borderColor: T.line },
      timeScale: { borderColor: T.line },
      crosshair: {
        mode: 0,
        vertLine: { color: T.cross, width: 1, style: 3, labelBackgroundColor: T.raise },
        horzLine: { color: T.cross, width: 1, style: 3, labelBackgroundColor: T.raise }
      }
    };
  }
  function makeChart() {
    const o = chartOptions();
    o.autoSize = true;
    o.rightPriceScale.scaleMargins = { top: 0.1, bottom: 0.08 };
    Object.assign(o.timeScale, { timeVisible: true, secondsVisible: false, rightOffset: 10, barSpacing: isMobile() ? 6 : 8, minBarSpacing: 0.4 });
    chart = LC.createChart(el.chart, o);
    volS = chart.addSeries(LC.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false, visible: S.vol });
    volS.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });
    makeMain();
    chart.subscribeCrosshairMove(onCrosshair);
    chart.timeScale().subscribeVisibleLogicalRangeChange(onRange);
    new ResizeObserver(() => { placePaneLegends(); placeScaleBar(); }).observe(el.chart);
  }
  function styleChart() {
    chart.applyOptions(chartOptions());
    makeMain();
    rebuildInds();
    if (S.bars.length) setAllData();
  }
  function makeMain() {
    if (main) {
      try { main.detachPrimitive(draw.layer); main.detachPrimitive(band); } catch (e) { /* ignore */ }
      chart.removeSeries(main);
    }
    const t = S.type;
    const base = { priceFormat: { type: 'price', precision: S.prec, minMove: Math.pow(10, -S.prec) } };
    if (t === 'line') main = chart.addSeries(LC.LineSeries, Object.assign(base, { color: T.acc, lineWidth: 2 }));
    else if (t === 'area') main = chart.addSeries(LC.AreaSeries, Object.assign(base, { lineColor: T.acc, topColor: hexA(T.acc, 0.35), bottomColor: hexA(T.acc, 0.02), lineWidth: 2 }));
    else if (t === 'bars') main = chart.addSeries(LC.BarSeries, Object.assign(base, { upColor: T.up, downColor: T.down, thinBars: false }));
    else {
      const hollow = t === 'hollow';
      main = chart.addSeries(LC.CandlestickSeries, Object.assign(base, {
        upColor: hollow ? 'rgba(0,0,0,0)' : T.up, downColor: T.down, borderVisible: true,
        borderUpColor: T.up, borderDownColor: T.down, wickUpColor: T.up, wickDownColor: T.down
      }));
    }
    main.priceScale().applyOptions({ mode: S.scale === 'log' ? 1 : S.scale === 'pct' ? 2 : 0 });
    main.attachPrimitive(band);
    main.attachPrimitive(draw.layer);
    S.volUp = hexA(T.up, 0.42); S.volDn = hexA(T.down, 0.42);
  }
  function applyPriceFormat() {
    const pf = { type: 'price', precision: S.prec, minMove: Math.pow(10, -S.prec) };
    if (main) main.applyOptions({ priceFormat: pf });
    for (const x of indS) {
      const def = WL.IND[x.inst.t];
      x.s.applyOptions({ priceFormat: def.volume ? { type: 'volume' } : def.fixed != null ? { type: 'price', precision: def.fixed, minMove: 0.01 } : pf });
    }
  }

  function pointOf(i) {
    const x = S.bars[i];
    if (S.type === 'line' || S.type === 'area') return { time: x.ct, value: x.c };
    if (S.type === 'ha') { const h = S.ha[i]; return { time: x.ct, open: h.o, high: h.h, low: h.l, close: h.c }; }
    return { time: x.ct, open: x.o, high: x.h, low: x.l, close: x.c };
  }
  const volPoint = x => ({ time: x.ct, value: x.v, color: x.c >= x.o ? S.volUp : S.volDn });
  function haAt(i) {
    const x = S.bars[i], p = i > 0 ? S.ha[i - 1] : null;
    const c = (x.o + x.h + x.l + x.c) / 4, o = p ? (p.o + p.c) / 2 : (x.o + x.c) / 2;
    S.ha[i] = { o, c, h: Math.max(x.h, o, c), l: Math.min(x.l, o, c) };
  }
  function setAllData() {
    const b = S.bars;
    if (S.type === 'ha') { S.ha = []; for (let i = 0; i < b.length; i++) haAt(i); }
    main.setData(b.map((_, i) => pointOf(i)));
    volS.setData(b.map(volPoint));
    S.flushed = b.length;
    updateInds(true);
    draw.refresh();
    legendLatest();
    headerPrice();
  }

  // Live updates are batched to one repaint per frame
  let rafId = 0, needFull = false;
  function schedule(full) {
    if (full) needFull = true;
    if (!rafId) rafId = requestAnimationFrame(flush);
  }
  function flush() {
    rafId = 0;
    if (!main || !S.bars.length) return;
    const n = S.bars.length, full = needFull;
    needFull = false;
    const from = Math.max(0, Math.min(S.flushed, n) - 1);
    for (let i = from; i < n; i++) {
      if (S.type === 'ha') haAt(i);
      main.update(pointOf(i));
      volS.update(volPoint(S.bars[i]));
    }
    const grew = n > S.flushed;
    S.flushed = n;
    updateInds(full || grew);
    if (!S.hover) legendLatest();
    headerPrice();
    draw.refresh();
  }

  function applyTick(price, size, tSec) {
    const b = S.bars, last = b[b.length - 1];
    if (!last) return;
    const start = WL.bucket(tSec, S.tf, WL.zoneOf(S.sym), last.t);
    if (start == null || start < last.t) return;
    if (start === last.t) {
      last.c = price;
      if (price > last.h) last.h = price;
      if (price < last.l) last.l = price;
      last.v += size || 0;
    } else {
      b.push({ t: start, ct: WL.toCT(start, S.tf), o: price, h: price, l: price, c: price, v: size || 0 });
    }
    schedule(false);
  }
  function applyBar(bar) {
    const b = S.bars, last = b[b.length - 1];
    if (!last) return;
    if (bar.t === last.t) Object.assign(last, bar);
    else if (bar.t > last.t) b.push(Object.assign({ ct: WL.toCT(bar.t, S.tf) }, bar));
    else return;
    schedule(false);
  }

  /* ---------- indicators ---------- */
  function rebuildInds() {
    for (const x of indS) { try { chart.removeSeries(x.s); } catch (e) { /* ignore */ } }
    indS = [];
    try { for (let i = chart.panes().length - 1; i >= 1; i--) if (!chart.panes()[i].getSeries().length) chart.removePane(i); } catch (e) { /* ignore */ }
    let pane = 1;
    for (const inst of S.inds) {
      const def = WL.IND[inst.t], pi = def.pane ? pane++ : 0, cols = WL.indColors(inst);
      inst._pane = pi;
      def.plots.forEach(([key, kind], k) => {
        const opts = { priceLineVisible: false, lastValueVisible: !!def.pane, visible: !inst.hide, crosshairMarkerVisible: kind !== 'hist' };
        let s;
        if (kind === 'hist') s = chart.addSeries(LC.HistogramSeries, opts, pi);
        else s = chart.addSeries(LC.LineSeries, Object.assign(opts, { color: cols[key] || inst.c, lineWidth: inst.t === 'bb' && key === 'm' ? 1 : 2 }), pi);
        if (k === 0 && def.levels) def.levels.forEach(v => s.createPriceLine({ price: v, color: hexA(T.mute, 0.55), lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
        indS.push({ s, inst, key });
      });
    }
    sizePanes();
    applyPriceFormat();
    updateInds(true);
    buildLegend();
    requestAnimationFrame(() => requestAnimationFrame(() => { placePaneLegends(); placeScaleBar(); }));
  }
  // Panes share the height by stretch factor: oscillators get a fixed share, the price pane gets the rest
  function sizePanes() {
    const ps = chart.panes();
    if (ps.length < 2) return;
    const k = ps.length - 1, H = Math.max(240, el.chart.clientHeight - 30);
    let hh = isMobile() ? 96 : 124;
    if (H - k * hh < 170) hh = Math.max(64, Math.floor((H - 170) / k));
    try {
      ps[0].setStretchFactor(Math.max(170, H - k * hh));
      for (let i = 1; i < ps.length; i++) ps[i].setStretchFactor(hh);
    } catch (e) { /* older library */ }
  }
  function updateInds(full) {
    const bars = S.bars, ctx = { daily: WL.isDaily(S.tf), zone: WL.zoneOf(S.sym), up: hexA(T.up, 0.85), upSoft: hexA(T.up, 0.4), down: hexA(T.down, 0.85), downSoft: hexA(T.down, 0.4) };
    S.bands = [];
    for (const inst of S.inds) {
      inst._v = bars.length ? WL.calcInd(inst, bars, ctx) : {};
      if (inst.t === 'bb' && !inst.hide && inst._v.u) S.bands.push({ u: inst._v.u, l: inst._v.l, c: inst.c });
    }
    if (!bars.length) { for (const x of indS) x.s.setData([]); return; }
    const last = bars.length - 1;
    for (const x of indS) {
      const vals = x.inst._v[x.key], cols = x.key === 'h' ? x.inst._v.hCol : null;
      if (!vals) continue;
      if (full) {
        x.s.setData(bars.map((b, i) => (vals[i] == null ? { time: b.ct } : cols ? { time: b.ct, value: vals[i], color: cols[i] } : { time: b.ct, value: vals[i] })));
      } else if (vals[last] != null) {
        const b = bars[last];
        x.s.update(cols ? { time: b.ct, value: vals[last], color: cols[last] } : { time: b.ct, value: vals[last] });
      }
    }
  }
  function addInd(t) {
    const def = WL.IND[t], p = {};
    def.params.forEach(x => { p[x.k] = x.d; });
    const used = S.inds.map(i => i.c);
    const c = PALETTE.find(x => used.indexOf(x) < 0) || PALETTE[S.inds.length % PALETTE.length];
    S.inds.push({ id: WL.uid(), t, p, c });
    saveInds(); rebuildInds();
    toast(WL.IND[t].short + ' added');
  }
  function removeInd(id) { S.inds = S.inds.filter(i => i.id !== id); saveInds(); rebuildInds(); }
  function toggleIndHidden(id) {
    const inst = S.inds.find(i => i.id === id);
    if (!inst) return;
    inst.hide = !inst.hide;
    saveInds();
    indS.filter(x => x.inst === inst).forEach(x => x.s.applyOptions({ visible: !inst.hide }));
    updateInds(true);
    buildLegend();
    draw.refresh();
  }
  function toggleVol() { S.vol = !S.vol; store.set('vol', S.vol); volS.applyOptions({ visible: S.vol }); buildLegend(); }

  /* ---------- legend ---------- */
  function buildLegend() {
    const s = S.sym;
    const mainRows = S.inds.filter(i => !WL.IND[i.t].pane);
    el.legend.innerHTML =
      '<div class="lm"><span class="lsym"><b>' + esc(WL.symLabel(s)) + '</b> <span>' + esc(S.tf) + '</span> <span class="lex">' + esc(s.ex) + '</span></span>' +
      '<span class="ohlc" id="lgv"><span>O <i id="lgo"></i></span><span>H <i id="lgh"></i></span><span>L <i id="lgl"></i></span><span>C <i id="lgc"></i></span><i id="lgchg"></i></span>' +
      (S.vol ? '<span class="lvol">Vol <i id="lgvol"></i></span>' : '') + '</div>' +
      mainRows.map(rowLegend).join('');
    el.plg.innerHTML = S.inds.filter(i => WL.IND[i.t].pane).map(i => '<div class="pl" data-pane="' + i._pane + '">' + rowLegend(i) + '</div>').join('');
    placePaneLegends();
    legendLatest();
  }
  function rowLegend(i) {
    const cols = WL.indColors(i), def = WL.IND[i.t];
    const vals = def.plots.map(([k]) => '<i data-k="' + k + '" style="color:' + esc(k === 'h' ? T.mute : cols[k] || i.c) + '"></i>').join('');
    return '<div class="li' + (i.hide ? ' off' : '') + '" data-id="' + esc(i.id) + '"><span class="nm">' + esc(WL.indLabel(i)) + '</span><span class="vals">' + vals + '</span>' +
      '<span class="act"><button data-act="hide" aria-label="Show or hide">' + (i.hide ? ICON.eyeoff : ICON.eye) + '</button>' +
      '<button data-act="edit" aria-label="Settings">' + ICON.sliders + '</button><button data-act="del" aria-label="Remove">' + ICON.x + '</button></span></div>';
  }
  function placePaneLegends() {
    if (!chart) return;
    const ps = chart.panes(), top0 = el.chart.getBoundingClientRect().top;
    el.plg.querySelectorAll('.pl').forEach(n => {
      const pane = ps[+n.dataset.pane], he = pane && pane.getHTMLElement();
      if (!he) { n.style.display = 'none'; return; }
      n.style.display = '';
      n.style.transform = 'translateY(' + Math.round(he.getBoundingClientRect().top - top0 + 4) + 'px)';
    });
  }
  function placeScaleBar() {
    if (!main) return;
    let w = 60;
    try { w = main.priceScale().width() || 60; } catch (e) { /* ignore */ }
    el.scalebar.style.right = w + 8 + 'px';
    el.rt.style.right = w + 8 + 'px';
  }
  function legendLatest() { if (S.bars.length) legendAt(S.bars.length - 1); }
  function legendAt(i) {
    const b = S.bars[i];
    if (!b || !$('#lgo')) return;
    const pv = i > 0 ? S.bars[i - 1].c : b.o, chg = b.c - pv, pct = pv ? (chg / pv) * 100 : 0, d = S.prec;
    $('#lgo').textContent = fmt(b.o, d); $('#lgh').textContent = fmt(b.h, d); $('#lgl').textContent = fmt(b.l, d); $('#lgc').textContent = fmt(b.c, d);
    $('#lgchg').textContent = fmtChg(chg, d) + ' (' + fmtPct(pct) + ')';
    $('#lgv').className = 'ohlc ' + (b.c >= b.o ? 'up' : 'dn');
    const lv = $('#lgvol');
    if (lv) lv.textContent = fmtVol(b.v);
    for (const inst of S.inds) {
      const def = WL.IND[inst.t], row = document.querySelector('.li[data-id="' + inst.id + '"]');
      if (!row || !inst._v) continue;
      const prec = def.fixed != null ? def.fixed : S.prec;
      row.querySelectorAll('.vals i').forEach(n => {
        const arr = inst._v[n.dataset.k], v = arr ? arr[i] : null;
        n.textContent = v == null || inst.hide ? '' : def.volume ? fmtVol(v) : fmt(v, prec);
        if (n.dataset.k === 'h' && v != null) n.style.color = v >= 0 ? T.up : T.down;
      });
    }
  }
  function onCrosshair(p) {
    const i = p && p.logical != null && p.point ? Math.round(p.logical) : -1;
    if (i >= 0 && i < S.bars.length) { S.hover = true; legendAt(i); }
    else { S.hover = false; legendLatest(); }
  }
  function onRange(r) {
    if (!r || !S.bars.length) return;
    const prov = WL.providers[S.sym.src];
    const edge = S.sym.src === 'td' ? 5 : 30;
    if (r.from < edge && S.more && !S.older && prov.paging && Date.now() > S.olderWait) loadOlder();
    let sp = 0;
    try { sp = chart.timeScale().scrollPosition(); } catch (e) { /* ignore */ }
    el.rt.hidden = !(sp < -4);
    placeScaleBar();
  }

  /* ---------- loading ---------- */
  async function load(sym, tf) {
    const req = ++S.req;
    S.sym = sym; S.tf = tf;
    store.set('sym', slim(sym)); store.set('tf', tf);
    S.bars = []; S.more = true; S.older = false; S.olderWait = 0; S.flushed = 0; S.lastTick = 0;
    S.prec = WL.precOf(sym, (S.quotes[sym.id] || {}).last || 100);
    main.setData([]); volS.setData([]); updateInds(true);
    draw.load(sym.id);
    applyPriceFormat();
    headerSym(); markTf(); buildLegend(); markWatch(); headerPrice();
    overlay('loading');
    syncStreams();
    try {
      const res = await WL.providers[sym.src].bars(sym, tf, { count: countFor(sym, tf) });
      if (req !== S.req) return;
      if (!res.bars.length) throw new Error('No price history came back for this symbol and timeframe.');
      S.bars = res.bars.map(b => Object.assign(b, { ct: WL.toCT(b.t, tf) }));
      S.more = res.more;
      if (sym.prec == null && sym.type !== 'forex') { S.prec = WL.decimalsFor(S.bars[S.bars.length - 1].c); applyPriceFormat(); }
      setAllData();
      overlay(null);
      chart.timeScale().applyOptions({ barSpacing: isMobile() ? 6 : 8, rightOffset: 10 });
      chart.timeScale().scrollToRealTime();
      main.priceScale().applyOptions({ autoScale: true });
      S.lastLoad = Date.now();
      syncStreams();
      requestAnimationFrame(() => { placePaneLegends(); placeScaleBar(); });
      if (!S.quotes[sym.id] || Date.now() - (S.quotes[sym.id].t || 0) > 15 * 60000) refreshQuotes([sym]);
    } catch (e) {
      if (req !== S.req) return;
      if (e.code !== 'needkey') console.warn(e);
      overlay(e.code === 'needkey' ? 'needkey' : 'error', e.message);
    }
  }
  async function loadOlder() {
    S.older = true;
    const req = S.req, sym = S.sym, tf = S.tf;
    try {
      const res = await WL.providers[sym.src].bars(sym, tf, { end: S.bars[0].t, count: countFor(sym, tf) });
      if (req !== S.req) return;
      const first = S.bars[0].t;
      const older = res.bars.filter(b => b.t < first).map(b => Object.assign(b, { ct: WL.toCT(b.t, tf) }));
      if (!older.length) { S.more = false; return; }
      S.more = res.more;
      const r = chart.timeScale().getVisibleLogicalRange();
      S.bars = older.concat(S.bars);
      setAllData();
      if (r) chart.timeScale().setVisibleLogicalRange({ from: r.from + older.length, to: r.to + older.length });
    } catch (e) {
      if (req === S.req) S.olderWait = Date.now() + 20000;
    } finally {
      if (req === S.req) S.older = false;
    }
  }
  function mergeLatest(fresh) {
    const b = S.bars;
    if (!fresh.length || !b.length) return;
    let changed = false;
    for (const f of fresh) {
      if (f.t < b[0].t) continue;
      let i = b.length - 1;
      while (i >= 0 && b[i].t > f.t) i--;
      if (i >= 0 && b[i].t === f.t) {
        const x = b[i];
        if (x.o !== f.o || x.h !== f.h || x.l !== f.l || x.c !== f.c || x.v !== f.v) { x.o = f.o; x.h = f.h; x.l = f.l; x.c = f.c; x.v = f.v; changed = true; }
      } else if (i === b.length - 1) {
        b.push(Object.assign({ ct: WL.toCT(f.t, S.tf) }, f));
        changed = true;
      }
    }
    if (changed) setAllData();
  }
  async function catchUp(awayMs) {
    if (!S.bars.length) return;
    const n = Math.ceil(awayMs / 1000 / stepSec()) + 3;
    if (n > 280) { load(S.sym, S.tf); return; }
    const req = S.req;
    try {
      const res = await WL.providers[S.sym.src].bars(S.sym, S.tf, { count: Math.max(5, n) });
      if (req === S.req) mergeLatest(res.bars);
    } catch (e) { /* next tick will fix it */ }
  }
  // Every minute, re-read the newest crypto candles so volume and wicks match the exchange exactly
  function reconcile() {
    if (S.sym.src === 'td' || !S.bars.length) return;
    catchUp(stepSec() * 1000);
  }
  // Stocks: if the live price stream is quiet during market hours, poll Twelve Data instead
  function stockRefresh() {
    if (S.sym.src !== 'td' || !S.bars.length || !WL.usMarketOpen()) return;
    if (Date.now() - S.lastTick < 180000) return;
    catchUp(Math.max(stepSec() * 1000 * 3, 5 * 60000));
  }

  /* ---------- live data ---------- */
  function syncStreams() {
    const m = new Map();
    [S.sym].concat(S.watch, S.alerts.filter(a => a.on).map(a => a.sym)).forEach(s => { if (s && s.id) m.set(s.id, s); });
    WL.streams.set([...m.values()], { sym: S.sym, tf: S.tf });
  }
  const lastPx = {};
  WL.on('tick', d => {
    checkAlerts(d.id, d.price);
    if (d.id !== S.sym.id || !S.bars.length) return;
    if (d.src === 'bu') { S.lastTick = Date.now(); return; } // Binance.US charts update from full kline messages
    let size = d.size || 0;
    if (d.src === 'yh') {
      if (!d.regular && S.sym.type !== 'forex') return; // pre/post-market prints stay off stock charts
      const prev = S.dayVol[d.id];
      if (d.dayVol != null) { if (prev != null && d.dayVol >= prev) size = d.dayVol - prev; S.dayVol[d.id] = d.dayVol; }
    }
    S.lastTick = Date.now();
    applyTick(d.price, size, d.t);
  });
  WL.on('kline', d => {
    if (d.id !== S.sym.id || d.int !== WL.BU_INT[S.tf] || !S.bars.length) return;
    S.lastTick = Date.now();
    applyBar(d.bar);
  });
  WL.on('quote', d => {
    const q = S.quotes[d.id] || (S.quotes[d.id] = {});
    q.last = d.last; q.base = d.base; q.t = Date.now();
    dirtyRow(d.id);
    saveQuotesSoon();
  });
  WL.on('td-wait', sec => {
    const now = Date.now();
    if (now - (S.lastWaitToast || 0) < 15000) return;
    S.lastWaitToast = now;
    toast('Twelve Data allows 8 requests a minute — waiting ' + sec + 's');
  });

  async function refreshQuotes(only) {
    const m = new Map();
    (only || S.watch.concat([S.sym])).forEach(s => m.set(s.id, s));
    const syms = [...m.values()];
    try {
      const res = await WL.fetchQuotes(syms.filter(s => s.src !== 'td'));
      mergeQuotes(res);
      const stale = syms.filter(s => s.src === 'td' && (!S.quotes[s.id] || Date.now() - (S.quotes[s.id].t || 0) > 20 * 60000));
      if (stale.length) mergeQuotes(await WL.providers.td.quotes(stale));
    } catch (e) { /* quotes are best effort */ }
  }
  function mergeQuotes(res) {
    for (const id in res) { S.quotes[id] = res[id]; dirtyRow(id); }
    saveQuotesSoon();
  }

  /* ---------- header ---------- */
  function headerSym() {
    $('#symname').textContent = WL.symLabel(S.sym);
    $('#symex').textContent = S.sym.ex;
    document.title = WL.symLabel(S.sym) + ' · Wickline';
  }
  function prevCloseFromBars() {
    const b = S.bars, n = b.length;
    if (n < 2) return null;
    if (S.tf === '1D') return b[n - 2].c;
    if (WL.isDaily(S.tf)) return null;
    const key = S.sym.src === 'td' ? t => Math.floor((t - 21600) / 86400) : t => Math.floor(t / 86400);
    const k = key(b[n - 1].t);
    for (let i = n - 2; i >= 0; i--) if (key(b[i].t) !== k) return b[i].c;
    return null;
  }
  function headerPrice() {
    const q = S.quotes[S.sym.id], lb = S.bars[S.bars.length - 1];
    const last = lb ? lb.c : q ? q.last : null;
    $('#last').textContent = fmt(last, S.prec);
    let base = q && q.base ? q.base : null;
    if (!base && S.sym.src === 'td') base = prevCloseFromBars();
    const c = $('#chg');
    if (base && last != null) {
      const chg = last - base, pct = (chg / base) * 100;
      c.textContent = fmtChg(chg, S.prec) + ' (' + fmtPct(pct) + ')';
      c.className = chg > 0 ? 'up' : chg < 0 ? 'dn' : '';
      c.title = S.sym.src === 'td' ? 'Change since the previous close' : 'Change over 24 hours';
    } else { c.textContent = ''; c.className = ''; }
    liveBadge();
  }
  function liveBadge() {
    const b = el.live;
    if (!b) return;
    let cls, txt;
    const recent = Date.now() - S.lastTick < 120000;
    if (S.sym.src === 'td') {
      const nyw = WL.nyTime().wd, weekend = nyw === 'Sat' || nyw === 'Sun';
      if (recent) { cls = 'on'; txt = 'Live'; }
      else if (S.sym.type === 'forex' ? weekend : !WL.usMarketOpen()) { cls = 'closed'; txt = 'Market closed'; }
      else { cls = 'delay'; txt = 'Delayed'; }
    } else {
      const live = recent && WL.streams.live(S.sym.src);
      cls = live ? 'on' : 'delay'; txt = live ? 'Live' : S.bars.length ? 'Reconnecting' : 'Connecting';
    }
    b.className = cls; b.textContent = txt;
  }
  function markTf() {
    el.tfbar.querySelectorAll('button').forEach(n => {
      const on = n.dataset.tf === S.tf;
      n.classList.toggle('on', on);
      n.setAttribute('aria-pressed', on);
      if (on && isMobile()) n.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    });
  }

  /* ---------- overlay ---------- */
  function overlay(kind, msg) {
    const o = el.overlay;
    if (!kind) { o.hidden = true; o.innerHTML = ''; return; }
    o.hidden = false;
    o.className = kind === 'loading' ? 'loading' : '';
    if (kind === 'loading') { o.innerHTML = '<div class="spin" role="status" aria-label="Loading chart"></div>'; return; }
    if (kind === 'error') {
      o.innerHTML = '<div class="card"><h3>Couldn\'t load ' + esc(WL.symLabel(S.sym)) + '</h3><p>' + esc(msg || 'Something went wrong.') + '</p><div class="actions"><button class="pri" id="ovretry">Try again</button></div></div>';
      $('#ovretry').onclick = () => load(S.sym, S.tf);
      return;
    }
    o.innerHTML = '<div class="card"><h3>Stocks need a free data key</h3>' +
      '<p>Crypto works out of the box. For stocks, ETFs and forex, Wickline uses Twelve Data\'s free plan.</p>' +
      '<ol><li><a href="https://twelvedata.com/register" target="_blank" rel="noopener">Create a free Twelve Data account</a></li><li>Copy the API key from your dashboard</li><li>Paste it here</li></ol>' +
      '<div class="keyrow"><input id="ovkey" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Twelve Data API key" aria-label="Twelve Data API key"><button class="pri" id="ovsave">Save</button></div>' +
      '<p class="fine" id="ovmsg">Saved only on this device. Free plan: 800 requests a day, 8 a minute.</p></div>';
    $('#ovsave').onclick = () => saveKey($('#ovkey').value, $('#ovmsg'));
  }
  async function saveKey(k, msgEl) {
    k = (k || '').trim();
    if (!k) { msgEl.textContent = 'Paste your key first.'; return; }
    msgEl.textContent = 'Checking the key…';
    try {
      await WL.tdTestKey(k);
      WL.settings.tdKey = k; WL.saveSettings();
      msgEl.textContent = 'Key saved. Stocks are ready.';
      toast('Twelve Data key saved');
      if (S.sym.src === 'td') load(S.sym, S.tf);
      refreshQuotes();
      return true;
    } catch (e) {
      msgEl.textContent = 'That key didn\'t work: ' + (e.message || 'unknown error');
      return false;
    }
  }

  /* ---------- watchlist ---------- */
  const kindOf = s => (s.type === 'crypto' ? 'crypto' : s.type === 'forex' ? 'forex' : 'stock');
  function renderWatch() {
    const groups = [['crypto', 'Crypto'], ['stock', 'Stocks & ETFs'], ['forex', 'Forex']];
    let html = '';
    for (const [k, title] of groups) {
      const items = S.watch.filter(s => kindOf(s) === k);
      if (!items.length) continue;
      html += '<h3>' + title + '</h3>' + items.map(s =>
        '<div class="row" data-id="' + esc(s.id) + '" role="button" tabindex="0"><div class="nm"><b>' + esc(WL.symLabel(s)) + '</b><small>' + esc(s.n || s.s) + ' · ' + esc(s.ex) + '</small></div>' +
        '<div class="q"><span class="px">—</span><span class="pc"></span></div>' +
        '<button class="del" data-del aria-label="Remove ' + esc(WL.symLabel(s)) + ' from watchlist">' + ICON.x + '</button></div>').join('');
    }
    el.watchList.innerHTML = html || '<p class="empty">Your watchlist is empty. Search for a symbol and tap + to add it.</p>';
    S.rows = new Map();
    el.watchList.querySelectorAll('.row').forEach(r => S.rows.set(r.dataset.id, r));
    S.watch.forEach(s => paintRow(s.id, false));
    markWatch();
  }
  const dirty = new Set();
  let rowRaf = 0;
  function dirtyRow(id) {
    dirty.add(id);
    if (!rowRaf) rowRaf = requestAnimationFrame(() => {
      rowRaf = 0;
      dirty.forEach(i => { paintRow(i, true); if (i === S.sym.id) headerPrice(); });
      dirty.clear();
    });
  }
  function paintRow(id, flash) {
    const r = S.rows && S.rows.get(id), q = S.quotes[id];
    if (!r || !q || q.last == null) return;
    const s = S.watch.find(x => x.id === id);
    const d = WL.precOf(s, q.last), px = r.querySelector('.px'), pc = r.querySelector('.pc');
    const txt = fmt(q.last, d);
    if (flash && !reduced && r._last != null && q.last !== r._last) {
      px.classList.remove('fu', 'fd'); void px.offsetWidth; px.classList.add(q.last > r._last ? 'fu' : 'fd');
    }
    r._last = q.last;
    px.textContent = txt;
    const pct = q.base ? ((q.last - q.base) / q.base) * 100 : null;
    pc.textContent = pct == null ? '' : fmtPct(pct);
    pc.className = 'pc ' + (pct > 0 ? 'up' : pct < 0 ? 'dn' : '');
  }
  function markWatch() { if (S.rows) S.rows.forEach((r, id) => r.classList.toggle('cur', id === S.sym.id)); }
  const inWatch = id => S.watch.some(s => s.id === id);
  function toggleWatch(sym) {
    if (inWatch(sym.id)) S.watch = S.watch.filter(s => s.id !== sym.id);
    else { S.watch.push(slim(sym)); refreshQuotes([sym]); }
    saveWatch(); renderWatch(); syncStreams();
  }
  function pick(sym) {
    load(sym, S.tf);
    if (isMobile()) setView('chart');
  }

  /* ---------- alerts ---------- */
  function condText(c) { return c === 'up' ? 'crosses up' : c === 'down' ? 'crosses down' : 'crosses'; }
  function timeAgo(ts) {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return new Date(ts).toLocaleDateString();
  }
  function renderAlerts() {
    const list = S.alerts.slice().sort((a, b) => (b.on - a.on) || (b.ts - a.ts));
    el.alertList.innerHTML = list.length ? list.map(a =>
      '<div class="al' + (a.on ? '' : ' off') + '" data-id="' + esc(a.id) + '"><div class="nm"><b>' + esc(WL.symLabel(a.sym)) + ' ' + condText(a.cond) + ' ' + esc(fmt(a.price, WL.precOf(a.sym, a.price))) + '</b>' +
      '<small>' + (a.on ? 'Active' : 'Triggered ' + timeAgo(a.fired)) + (a.note ? ' · ' + esc(a.note) : '') + '</small></div>' +
      (a.on ? '' : '<button class="ghost sm" data-rearm>Re-arm</button>') + '<button class="del" data-del aria-label="Delete alert">' + ICON.x + '</button></div>').join('')
      : '<p class="empty">No alerts yet. Use the bell button, right-click the chart, or select a horizontal line and tap Alert.</p>';
    const n = S.alerts.filter(a => a.on).length;
    document.querySelectorAll('.acount').forEach(b => { b.textContent = n ? String(n) : ''; b.hidden = !n; });
  }
  function checkAlerts(id, price) {
    const prev = lastPx[id];
    lastPx[id] = price;
    if (prev == null || prev === price) return;
    for (const a of S.alerts) {
      if (!a.on || a.sym.id !== id) continue;
      const up = prev < a.price && price >= a.price, dn = prev > a.price && price <= a.price;
      if ((a.cond === 'cross' && (up || dn)) || (a.cond === 'up' && up) || (a.cond === 'down' && dn)) fireAlert(a, up);
    }
  }
  function fireAlert(a, up) {
    a.on = false; a.fired = Date.now();
    saveAlerts(); renderAlerts(); draw.refresh(); syncStreams();
    const msg = WL.symLabel(a.sym) + (up ? ' crossed up through ' : ' crossed down through ') + fmt(a.price, WL.precOf(a.sym, a.price)) + (a.note ? ' · ' + a.note : '');
    toast(msg, { sticky: true, kind: 'alert' });
    if (WL.settings.sound) beep();
    notify('Wickline alert', msg);
  }
  function alertDialog(price, sym) {
    sym = sym || S.sym;
    const d = WL.precOf(sym, price || 1);
    const body = h('<form class="form" id="af" novalidate>' +
      '<label>Symbol<input type="text" value="' + esc(WL.symLabel(sym) + ' · ' + sym.ex) + '" disabled></label>' +
      '<label>Condition<select id="afc"><option value="cross">Crosses</option><option value="up">Crosses up</option><option value="down">Crosses down</option></select></label>' +
      '<label>Price<input id="afp" type="text" inputmode="decimal" autocomplete="off" value="' + (price ? (+price).toFixed(d) : '') + '"></label>' +
      '<label>Note (optional)<input id="afn" type="text" maxlength="60" autocomplete="off" placeholder="e.g. breakout"></label>' +
      '<div class="actions"><button type="button" class="ghost" data-close>Cancel</button><button class="pri" type="submit">Create alert</button></div>' +
      '<p class="fine">Alerts are checked while Wickline is open on this device.</p></form>');
    openModal('New alert', body, { focus: '#afp' });
    body.addEventListener('submit', e => {
      e.preventDefault();
      const p = parseFloat(String($('#afp').value).replace(/,/g, ''));
      if (!isFinite(p) || p <= 0) { $('#afp').focus(); return; }
      const cond = $('#afc').value;
      S.alerts.push({ id: WL.uid(), sym: slim(sym), price: p, cond, note: $('#afn').value.trim(), on: true, ts: Date.now() });
      saveAlerts(); renderAlerts(); syncStreams(); draw.refresh();
      closeModal();
      toast('Alert set: ' + WL.symLabel(sym) + ' ' + condText(cond) + ' ' + fmt(p, d));
      askNotify();
    });
  }
  function askNotify() {
    try {
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    } catch (e) { /* unsupported */ }
  }
  async function notify(title, body) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      if (reg && reg.showNotification) { reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'wl-' + Date.now() }); return; }
      new Notification(title, { body, icon: 'icons/icon-192.png' });
    } catch (e) { /* unsupported */ }
  }
  let actx = null;
  function unlockAudio() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* no audio */ }
  }
  function beep() {
    try {
      if (!actx) return;
      const t = actx.currentTime;
      [[0, 784], [0.18, 1046]].forEach(([dt, f]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + dt);
        g.gain.exponentialRampToValueAtTime(0.25, t + dt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.16);
        o.connect(g); g.connect(actx.destination);
        o.start(t + dt); o.stop(t + dt + 0.18);
      });
    } catch (e) { /* no audio */ }
  }

  /* ---------- dialogs, menus, toasts ---------- */
  function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  let modalClose = null;
  function openModal(title, body, opts = {}) {
    el.modalTitle.textContent = title;
    el.modalBody.replaceChildren(body);
    el.modal.classList.toggle('wide', !!opts.wide);
    el.modal.hidden = false;
    modalClose = opts.onClose || null;
    const f = opts.focus ? body.querySelector(opts.focus) : null;
    if (f) f.focus({ preventScroll: true });
  }
  function closeModal() {
    if (el.modal.hidden) return;
    el.modal.hidden = true;
    el.modalBody.replaceChildren();
    const c = modalClose;
    modalClose = null;
    if (c) c();
  }
  function openMenu(anchor, items, at) {
    const m = el.menu;
    m.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : '<button data-i="' + i + '" class="' + (it.on ? 'on' : '') + '" role="menuitem">' + (it.on ? ICON.check : '<span class="ck"></span>') + '<span>' + esc(it.label) + '</span></button>').join('');
    m.hidden = false;
    const r = anchor ? anchor.getBoundingClientRect() : null, mw = m.offsetWidth, mh = m.offsetHeight;
    let x = at ? at.x : r.left, y = at ? at.y : r.bottom + 4;
    x = Math.max(8, Math.min(x, innerWidth - mw - 8));
    if (y + mh > innerHeight - 8) y = Math.max(8, (at ? at.y : r.top) - mh - 4);
    m.style.left = x + 'px'; m.style.top = y + 'px';
    m.onclick = e => { const b = e.target.closest('button[data-i]'); if (!b) return; closeMenu(); items[+b.dataset.i].act(); };
    setTimeout(() => document.addEventListener('pointerdown', outsideMenu, true), 0);
  }
  function outsideMenu(e) { if (!el.menu.contains(e.target)) closeMenu(); }
  function closeMenu() { el.menu.hidden = true; document.removeEventListener('pointerdown', outsideMenu, true); }
  function toast(msg, o = {}) {
    const closable = o.sticky || o.close;
    const t = h('<div class="toast ' + (o.kind || '') + '" role="status"><span></span>' + (closable ? '<button aria-label="Dismiss">' + ICON.x + '</button>' : '') + '</div>');
    t.firstChild.textContent = msg;
    el.toasts.appendChild(t);
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 250); };
    if (closable) t.querySelector('button').onclick = kill;
    if (!o.sticky) setTimeout(kill, o.ms || 3200);
    while (el.toasts.children.length > 4) el.toasts.firstChild.remove();
    return kill;
  }
  function askText(value, cb) {
    const body = h('<form class="form"><label>Text<input id="tx" type="text" maxlength="80" autocomplete="off" value="' + esc(value) + '"></label><div class="actions"><button type="button" class="ghost" data-close>Cancel</button><button class="pri" type="submit">Add</button></div></form>');
    let done = false;
    openModal('Text note', body, { focus: '#tx', onClose: () => { if (!done) cb(''); } });
    body.addEventListener('submit', e => { e.preventDefault(); done = true; const v = $('#tx').value.trim(); closeModal(); cb(v); });
  }

  /* ---------- symbol search ---------- */
  function openSearch(prefill) {
    const body = h('<div class="search"><div class="sbox">' + ICON.search +
      '<input id="sq" type="search" placeholder="Symbol or name, e.g. BTC, AAPL, EUR/USD" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-label="Search symbols"></div>' +
      '<div class="chips" role="tablist">' + [['all', 'All'], ['crypto', 'Crypto'], ['stocks', 'Stocks & ETFs'], ['forex', 'Forex']].map(([k, l], i) => '<button data-c="' + k + '" class="' + (i ? '' : 'on') + '" role="tab">' + l + '</button>').join('') + '</div>' +
      '<div class="sres" id="sres"></div><p class="fine" id="snote"></p></div>');
    openModal('Symbol search', body, { focus: '#sq', wide: true });
    const input = $('#sq'), list = $('#sres'), note = $('#snote');
    let cat = 'all', seq = 0, crypto = null, results = [], hi = 0;
    if (prefill) input.value = prefill;
    const okCat = s => cat === 'all' || (cat === 'crypto' ? s.type === 'crypto' : cat === 'forex' ? s.type === 'forex' : s.type !== 'crypto' && s.type !== 'forex');
    const show = arr => {
      results = arr.slice(0, 40);
      hi = 0;
      list.innerHTML = results.length ? results.map((s, i) =>
        '<div class="res' + (i === 0 ? ' hi' : '') + '" data-i="' + i + '" role="button" tabindex="-1"><b>' + esc(WL.symLabel(s)) + '</b><span class="nm">' + esc(s.n || '') + '</span><span class="ex">' + esc(s.ex) + '</span>' +
        '<button class="add' + (inWatch(s.id) ? ' in' : '') + '" data-add aria-label="Add to watchlist">' + (inWatch(s.id) ? ICON.check : ICON.plus) + '</button></div>').join('')
        : '<p class="empty">No matches yet.</p>';
    };
    const cryptoMatch = q => {
      if (!crypto) return [];
      const Q = q.toUpperCase().replace(/[\s\-/]/g, ''), ql = q.toLowerCase();
      const out = [];
      for (const s of crypto) {
        let sc = 0;
        if (s.base + s.quote === Q) sc = 130;
        else if (s.base === Q) sc = 100;
        else if (s.base.indexOf(Q) === 0) sc = 60;
        else if ((s.n || '').toLowerCase().indexOf(ql) === 0) sc = 55;
        else if ((s.n || '').toLowerCase().indexOf(ql) > 0) sc = 30;
        else continue;
        sc += s.quote === 'USD' ? 12 : s.quote === 'USDC' || s.quote === 'USDT' ? 6 : 0;
        sc += s.src === 'cb' ? 3 : 0;
        out.push([sc, s]);
      }
      return out.sort((a, b) => b[0] - a[0]).slice(0, 25).map(x => x[1]);
    };
    const run = async () => {
      const q = input.value.trim(), my = ++seq;
      if (!q) { show(POPULAR.filter(okCat)); note.textContent = 'Popular symbols'; return; }
      const c = cat === 'all' || cat === 'crypto' ? cryptoMatch(q) : [];
      show(c);
      note.textContent = cat === 'crypto' ? '' : 'Searching stocks and forex…';
      if (cat === 'crypto') return;
      try {
        let r = await WL.providers.td.search(q.replace(/^\$/, ''));
        if (my !== seq) return;
        r = r.filter(okCat).filter(s => s.type !== 'crypto');
        r.sort((a, b) => (b.us - a.us) || (a.s.toUpperCase() === q.toUpperCase() ? -1 : b.s.toUpperCase() === q.toUpperCase() ? 1 : 0));
        const seen = new Set();
        r = r.filter(s => !seen.has(s.id) && seen.add(s.id));
        const stocksFirst = /^[A-Z.]{1,5}$/.test(q) && r.length && r[0].s === q.toUpperCase();
        show(stocksFirst ? r.concat(c) : c.concat(r));
        note.textContent = (WL.settings.tdKey ? '' : 'Stocks and forex need a free Twelve Data key (Settings). ') + 'Non-US listings may need a paid Twelve Data plan.';
      } catch (e) {
        if (my === seq) note.textContent = 'Stock search is unavailable right now.';
      }
    };
    let deb = 0;
    input.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(run, 220); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        hi = Math.max(0, Math.min(results.length - 1, hi + (e.key === 'ArrowDown' ? 1 : -1)));
        list.querySelectorAll('.res').forEach((n, i) => { n.classList.toggle('hi', i === hi); if (i === hi) n.scrollIntoView({ block: 'nearest' }); });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (results[hi]) { closeModal(); pick(results[hi]); }
      }
    });
    body.querySelector('.chips').addEventListener('click', e => {
      const b = e.target.closest('button[data-c]');
      if (!b) return;
      cat = b.dataset.c;
      body.querySelectorAll('.chips button').forEach(n => n.classList.toggle('on', n === b));
      run();
    });
    list.addEventListener('click', e => {
      const row = e.target.closest('.res');
      if (!row) return;
      const s = results[+row.dataset.i];
      if (e.target.closest('[data-add]')) {
        toggleWatch(s);
        const a = row.querySelector('.add'), on = inWatch(s.id);
        a.classList.toggle('in', on); a.innerHTML = on ? ICON.check : ICON.plus;
        return;
      }
      closeModal();
      pick(s);
    });
    WL.cryptoList().then(l => { crypto = l; if (input.isConnected) run(); }).catch(() => {});
    run();
  }

  /* ---------- indicators dialog ---------- */
  function openIndicators() {
    const body = h('<div class="inds"><div class="ilist">' + WL.IND_ORDER.map(k =>
      '<button class="irow" data-k="' + k + '"><b>' + esc(WL.IND[k].short) + '</b><span>' + esc(WL.IND[k].name) + '</span>' + ICON.plus + '</button>').join('') +
      '</div><h4>On the chart</h4><div id="ion"></div></div>');
    const renderOn = () => {
      body.querySelector('#ion').innerHTML =
        '<div class="irow on"><b>Vol</b><span>Volume</span><button class="ghost sm" data-vol>' + (S.vol ? 'Hide' : 'Show') + '</button></div>' +
        S.inds.map(i => '<div class="irow on" data-id="' + esc(i.id) + '"><b style="color:' + esc(i.c) + '">' + esc(WL.indLabel(i)) + '</b><span>' + esc(WL.IND[i.t].name) + '</span>' +
          '<button class="ib" data-edit aria-label="Settings">' + ICON.sliders + '</button><button class="ib" data-del aria-label="Remove">' + ICON.x + '</button></div>').join('');
    };
    renderOn();
    body.addEventListener('click', e => {
      const add = e.target.closest('.irow[data-k]');
      if (add) { addInd(add.dataset.k); renderOn(); return; }
      if (e.target.closest('[data-vol]')) { toggleVol(); renderOn(); return; }
      const row = e.target.closest('.irow[data-id]');
      if (!row) return;
      if (e.target.closest('[data-del]')) { removeInd(row.dataset.id); renderOn(); }
      else if (e.target.closest('[data-edit]')) editInd(row.dataset.id);
    });
    openModal('Indicators', body);
  }
  function editInd(id) {
    const inst = S.inds.find(i => i.id === id);
    if (!inst) return;
    const def = WL.IND[inst.t];
    let color = inst.c;
    const body = h('<form class="form">' + def.params.map(p =>
      '<label>' + esc(p.l) + '<input type="number" inputmode="decimal" data-k="' + p.k + '" value="' + esc(inst.p[p.k]) + '" min="' + (p.min || 1) + '" max="' + (p.max || 1000) + '" step="' + (p.step || 1) + '"></label>').join('') +
      '<div class="lbl">Colour</div><div class="swatches">' + PALETTE.map(c => '<button type="button" class="sw' + (c === color ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '" aria-label="Colour ' + c + '"></button>').join('') + '</div>' +
      '<div class="actions"><button type="button" class="ghost danger" data-remove>Remove</button><button class="pri" type="submit">Save</button></div></form>');
    openModal(def.name, body);
    body.querySelector('.swatches').addEventListener('click', e => {
      const b = e.target.closest('.sw');
      if (!b) return;
      color = b.dataset.c;
      body.querySelectorAll('.sw').forEach(n => n.classList.toggle('on', n === b));
    });
    body.querySelector('[data-remove]').onclick = () => { removeInd(id); closeModal(); };
    body.addEventListener('submit', e => {
      e.preventDefault();
      body.querySelectorAll('input[data-k]').forEach(n => {
        const p = def.params.find(x => x.k === n.dataset.k);
        let v = parseFloat(n.value);
        if (!isFinite(v)) v = p.d;
        v = Math.max(p.min || 1, Math.min(p.max || 1000, v));
        inst.p[p.k] = p.step && p.step < 1 ? v : Math.round(v);
      });
      inst.c = color;
      saveInds(); rebuildInds(); closeModal();
    });
  }

  /* ---------- settings ---------- */
  function openSettings() {
    const t = WL.settings.theme;
    const body = h('<div class="form settings">' +
      '<section><h4>Stock data</h4><p class="fine">Crypto needs nothing. Stocks, ETFs and forex use Twelve Data\'s free plan: 800 requests a day, 8 a minute.</p>' +
      '<label>Twelve Data API key<input id="skey" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste your key" value="' + esc(WL.settings.tdKey) + '"></label>' +
      '<div class="actions"><a class="ghost" href="https://twelvedata.com/register" target="_blank" rel="noopener">Get a free key</a><button class="pri" id="skeysave">Save key</button></div><p class="fine" id="skeymsg"></p></section>' +
      '<section><h4>Appearance</h4><div class="seg wide" id="stheme">' + [['auto', 'Match device'], ['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => '<button data-t="' + k + '" class="' + (t === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div></section>' +
      '<section><h4>Alerts</h4><label class="chk"><input type="checkbox" id="ssound"' + (WL.settings.sound ? ' checked' : '') + '> Play a sound when an alert fires</label>' +
      '<div class="actions start"><button class="ghost" id="snotif">Allow notifications</button></div><p class="fine" id="snotifmsg">Alerts are checked while Wickline is open. On iPhone, notifications need Wickline added to the Home Screen.</p></section>' +
      '<section><h4>Move to another device</h4><p class="fine">Watchlist, drawings, indicators, alerts and your key stay on this device. Copy a backup code here, then paste it on your phone or laptop.</p>' +
      '<div class="actions start"><button class="ghost" id="sbackup">Copy backup code</button><button class="ghost" id="srestore">Paste a code</button></div>' +
      '<textarea id="scode" rows="4" hidden spellcheck="false" aria-label="Backup code"></textarea><div class="actions start" id="sapplyrow" hidden><button class="pri" id="sapply">Restore from code</button></div><p class="fine" id="sbmsg"></p></section>' +
      '<section><h4>Install as an app</h4><p class="fine">iPhone: open this page in Safari, tap Share, then Add to Home Screen. Mac: in Safari choose File › Add to Dock; in Chrome use the install icon in the address bar.</p></section>' +
      '<section><h4>About</h4><p class="fine">Crypto: Coinbase and Binance.US, live. Stocks, ETFs, forex: Twelve Data history plus live prices from Yahoo Finance during market hours; quiet streams fall back to a few minutes\' delay. Charts by TradingView Lightweight Charts™ (Apache 2.0). Not investment advice.</p>' +
      '<div class="actions start"><button class="ghost danger" id="sreset">Reset all data</button></div></section></div>');
    openModal('Settings', body);
    $('#skeysave').onclick = () => saveKey($('#skey').value, $('#skeymsg'));
    $('#stheme').addEventListener('click', e => {
      const b = e.target.closest('button[data-t]');
      if (!b) return;
      WL.settings.theme = b.dataset.t; WL.saveSettings();
      $('#stheme').querySelectorAll('button').forEach(n => n.classList.toggle('on', n === b));
      applyTheme();
    });
    $('#ssound').onchange = e => { WL.settings.sound = e.target.checked; WL.saveSettings(); if (e.target.checked) { unlockAudio(); beep(); } };
    $('#snotif').onclick = async () => {
      const m = $('#snotifmsg');
      if (!('Notification' in window)) { m.textContent = 'This browser can\'t show notifications here. On iPhone, add Wickline to the Home Screen first.'; return; }
      const r = await Notification.requestPermission();
      m.textContent = r === 'granted' ? 'Notifications are on.' : 'Notifications are blocked. You can allow them in your browser or system settings.';
    };
    $('#sbackup').onclick = async () => {
      const code = makeBackup(), m = $('#sbmsg'), ta = $('#scode');
      ta.hidden = false; ta.value = code;
      try { await navigator.clipboard.writeText(code); m.textContent = 'Backup code copied. Paste it in Settings on your other device.'; }
      catch (e) { ta.select(); m.textContent = 'Copy the code above, then paste it on your other device.'; }
    };
    $('#srestore').onclick = () => { const ta = $('#scode'); ta.hidden = false; ta.value = ''; ta.placeholder = 'Paste a backup code'; $('#sapplyrow').hidden = false; ta.focus(); };
    $('#sapply').onclick = () => {
      try { restoreBackup($('#scode').value); $('#sbmsg').textContent = 'Restored. Reloading…'; setTimeout(() => location.reload(), 600); }
      catch (e) { $('#sbmsg').textContent = 'That code didn\'t work. Copy the whole code and try again.'; }
    };
    let armed = false;
    $('#sreset').onclick = e => {
      if (!armed) { armed = true; e.target.textContent = 'Tap again to erase everything'; return; }
      WL.store.keys().forEach(k => WL.store.del(k));
      location.reload();
    };
  }
  function makeBackup() {
    const drawings = {};
    WL.store.keys().filter(k => k.indexOf('draw.') === 0).forEach(k => { drawings[k.slice(5)] = WL.store.get(k); });
    const data = { v: 1, watch: S.watch.map(slim), inds: WL.store.get('inds', []), alerts: S.alerts, draw: drawings, settings: WL.settings, sym: slim(S.sym), tf: S.tf, ctype: S.type };
    return 'WL1:' + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
  }
  function restoreBackup(code) {
    const raw = String(code || '').trim().replace(/^WL1:/, '');
    const data = JSON.parse(decodeURIComponent(escape(atob(raw))));
    if (!data || data.v !== 1) throw new Error('bad code');
    if (Array.isArray(data.watch)) store.set('watch', data.watch);
    if (Array.isArray(data.inds)) store.set('inds', data.inds);
    if (Array.isArray(data.alerts)) store.set('alerts', data.alerts);
    if (data.settings) store.set('settings', Object.assign({}, WL.settings, data.settings));
    if (data.draw) for (const k in data.draw) store.set('draw.' + k, data.draw[k]);
    if (data.sym) store.set('sym', data.sym);
    if (data.tf) store.set('tf', data.tf);
    if (data.ctype) store.set('ctype', data.ctype);
  }

  /* ---------- drawing toolbar & selection ---------- */
  const TOOLBAR = [
    ['cursor', 'Cursor'], ['trend', 'Trend line (Alt+T)'], ['ray', 'Ray'], ['hline', 'Horizontal line (Alt+H)'], ['hray', 'Horizontal ray'],
    ['vline', 'Vertical line (Alt+V)'], ['rect', 'Rectangle (Alt+R)'], ['fib', 'Fib retracement (Alt+F)'], ['range', 'Price range'], ['text', 'Text note'],
    '|', ['magnet', 'Magnet: snap to candle prices'], ['eye', 'Hide drawings'], ['trash', 'Remove all drawings'], ['close', 'Done drawing']
  ];
  function buildTools() {
    el.tools.innerHTML = TOOLBAR.map(t => t === '|' ? '<hr>' :
      '<button data-tool="' + t[0] + '" title="' + esc(t[1]) + '" aria-label="' + esc(t[1]) + '" class="' + (t[0] === 'close' ? 'mob' : '') + '">' + (ICON[t[0]] || ICON.x) + '</button>').join('');
    markTool(null);
    el.tools.querySelector('[data-tool="magnet"]').classList.toggle('on', draw.magnet);
  }
  function markTool(t) {
    el.tools.querySelectorAll('[data-tool]').forEach(b => {
      const k = b.dataset.tool;
      if (k === 'magnet' || k === 'eye') return;
      const on = (t || 'cursor') === k;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }
  function renderSelbar(d) {
    const b = el.selbar;
    if (!d) { b.hidden = true; return; }
    const colors = [T.acc, '#4cc9f0', T.up, '#f6c344', '#ff9f43', T.down, T.ink];
    b.innerHTML = colors.map(c => '<button class="sw' + ((d.color || T.acc) === c ? ' on' : '') + '" data-c="' + esc(c) + '" style="background:' + esc(c) + '" aria-label="Colour"></button>').join('') +
      (d.type === 'hline' || d.type === 'hray' ? '<button class="tb" data-act="alert">' + ICON.bell + '<span>Alert</span></button>' : '') +
      (d.type === 'text' ? '<button class="tb" data-act="edit">' + ICON.text + '<span>Edit</span></button>' : '') +
      '<button class="tb" data-act="del" aria-label="Delete drawing">' + ICON.trash + '</button>';
    b.hidden = false;
  }

  /* ---------- views (phone) & side panel ---------- */
  function setView(v) {
    S.view = v;
    document.body.dataset.view = v;
    el.tabbar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    if (v === 'watch' || v === 'alerts') showSide(v);
    if (v === 'chart') requestAnimationFrame(() => { placePaneLegends(); placeScaleBar(); });
  }
  function showSide(tab) {
    el.side.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    el.watchPanel.hidden = tab !== 'watch';
    el.alertPanel.hidden = tab !== 'alerts';
    store.set('sideTab', tab);
  }

  function setType(t) {
    S.type = t; store.set('ctype', t);
    makeMain(); rebuildInds();
    if (S.bars.length) setAllData();
  }
  function setScale(m) {
    S.scale = S.scale === m ? 'normal' : m;
    store.set('scale', S.scale);
    main.priceScale().applyOptions({ mode: S.scale === 'log' ? 1 : S.scale === 'pct' ? 2 : 0, autoScale: true });
    markScale();
  }
  function markScale() {
    el.scalebar.querySelector('[data-s="log"]').classList.toggle('on', S.scale === 'log');
    el.scalebar.querySelector('[data-s="pct"]').classList.toggle('on', S.scale === 'pct');
  }
  function resetView() {
    chart.timeScale().applyOptions({ barSpacing: isMobile() ? 6 : 8 });
    chart.timeScale().scrollToRealTime();
    main.priceScale().applyOptions({ autoScale: true });
    chart.panes().forEach(p => { try { p.priceScale('right').applyOptions({ autoScale: true }); } catch (e) { /* ignore */ } });
  }
  async function screenshot() {
    try {
      const c = chart.takeScreenshot(), r = c.width / Math.max(1, el.chart.clientWidth), pad = Math.round(40 * r);
      const out = document.createElement('canvas');
      out.width = c.width; out.height = c.height + pad;
      const g = out.getContext('2d');
      g.fillStyle = T.bg; g.fillRect(0, 0, out.width, out.height);
      g.fillStyle = T.ink; g.font = '600 ' + Math.round(15 * r) + 'px ' + FONT; g.textBaseline = 'middle';
      g.fillText(WL.symLabel(S.sym) + ' · ' + S.tf + ' · ' + S.sym.ex + ' · ' + new Date().toLocaleString(), Math.round(12 * r), pad / 2);
      g.drawImage(c, 0, pad);
      const blob = await new Promise(res => out.toBlob(res, 'image/png'));
      const name = WL.symLabel(S.sym).replace(/[^A-Za-z0-9]+/g, '-') + '-' + S.tf + '.png';
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && isMobile()) { await navigator.share({ files: [file] }); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) {
      if (e && e.name !== 'AbortError') toast('Couldn\'t save the screenshot');
    }
  }

  /* ---------- wiring ---------- */
  function cacheEls() {
    Object.assign(el, {
      chart: $('#chart'), legend: $('#legend'), plg: $('#plegends'), overlay: $('#overlay'), selbar: $('#selbar'),
      scalebar: $('#scalebar'), rt: $('#rtbtn'), tools: $('#tools'), side: $('#side'), watchPanel: $('#watch'), alertPanel: $('#alerts'),
      watchList: $('#watchlist'), alertList: $('#alertlist'), tabbar: $('#tabbar'), tfbar: $('#tfbar'),
      modal: $('#modal'), modalTitle: $('#modaltitle'), modalBody: $('#modalbody'), menu: $('#menu'), toasts: $('#toasts'), live: $('#live')
    });
  }
  function fillIcons() {
    document.querySelectorAll('[data-ic]').forEach(n => { n.insertAdjacentHTML('afterbegin', ICON[n.dataset.ic] || ''); });
    el.tfbar.innerHTML = WL.TFS.map(t => '<button data-tf="' + t + '" aria-pressed="false">' + t + '</button>').join('');
  }
  function bindUI() {
    $('#symbtn').onclick = () => openSearch('');
    $('#searchbtn').onclick = () => openSearch('');
    el.tfbar.addEventListener('click', e => { const b = e.target.closest('button[data-tf]'); if (b && b.dataset.tf !== S.tf) load(S.sym, b.dataset.tf); });
    $('#typebtn').onclick = e => openMenu(e.currentTarget, [['candles', 'Candles'], ['hollow', 'Hollow candles'], ['ha', 'Heikin Ashi'], ['bars', 'Bars'], ['line', 'Line'], ['area', 'Area']]
      .map(([k, l]) => ({ label: l, on: S.type === k, act: () => setType(k) }))
      .concat(['-', { label: 'Log scale', on: S.scale === 'log', act: () => setScale('log') }, { label: 'Percent scale', on: S.scale === 'pct', act: () => setScale('pct') }, { label: 'Reset chart view', act: resetView }]));
    $('#indbtn').onclick = openIndicators;
    $('#alertbtn').onclick = () => { unlockAudio(); const lb = S.bars[S.bars.length - 1]; alertDialog(lb ? lb.c : null); };
    $('#drawbtn').onclick = () => { const on = !document.body.classList.contains('drawmode'); document.body.classList.toggle('drawmode', on); if (!on) draw.setTool(null); };
    $('#shotbtn').onclick = screenshot;
    $('#setbtn').onclick = openSettings;
    $('#sidebtn').onclick = () => { const off = document.body.classList.toggle('noside'); store.set('noside', off); };
    el.side.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) showSide(b.dataset.tab); });
    $('#addwatch').onclick = () => openSearch('');
    $('#newalert').onclick = () => { unlockAudio(); const lb = S.bars[S.bars.length - 1]; alertDialog(lb ? lb.c : null); };
    el.tabbar.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) setView(b.dataset.v); });

    el.watchList.addEventListener('click', e => {
      const row = e.target.closest('.row');
      if (!row) return;
      const s = S.watch.find(x => x.id === row.dataset.id);
      if (!s) return;
      if (e.target.closest('[data-del]')) { toggleWatch(s); return; }
      pick(s);
    });
    el.watchList.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest('.row');
      if (!row) return;
      e.preventDefault();
      const s = S.watch.find(x => x.id === row.dataset.id);
      if (s) pick(s);
    });
    el.alertList.addEventListener('click', e => {
      const row = e.target.closest('.al');
      if (!row) return;
      const a = S.alerts.find(x => x.id === row.dataset.id);
      if (!a) return;
      if (e.target.closest('[data-del]')) S.alerts = S.alerts.filter(x => x !== a);
      else if (e.target.closest('[data-rearm]')) { a.on = true; a.fired = null; a.ts = Date.now(); }
      else { if (a.sym.id !== S.sym.id) pick(a.sym); else if (isMobile()) setView('chart'); return; }
      saveAlerts(); renderAlerts(); syncStreams(); draw.refresh();
    });

    el.tools.addEventListener('click', e => {
      const b = e.target.closest('button[data-tool]');
      if (!b) return;
      const k = b.dataset.tool;
      if (k === 'magnet') { b.classList.toggle('on', draw.toggleMagnet()); toast(draw.magnet ? 'Magnet on: points snap to candle prices' : 'Magnet off'); return; }
      if (k === 'eye') { const hid = draw.toggleHidden(); b.classList.toggle('on', hid); b.innerHTML = hid ? ICON.eyeoff : ICON.eye; return; }
      if (k === 'trash') { if (draw.items.length) { const n = draw.items.length; draw.clear(); toast('Removed ' + n + ' drawing' + (n > 1 ? 's' : '')); } return; }
      if (k === 'close') { document.body.classList.remove('drawmode'); draw.setTool(null); return; }
      draw.setTool(k === draw.tool ? null : k);
    });
    el.selbar.addEventListener('click', e => {
      const sw = e.target.closest('.sw');
      if (sw) { draw.setColor(sw.dataset.c); renderSelbar(draw.sel); return; }
      const b = e.target.closest('[data-act]');
      if (!b || !draw.sel) return;
      const d = draw.sel;
      if (b.dataset.act === 'del') draw.removeSel();
      else if (b.dataset.act === 'alert') alertDialog(d.pts[0].p);
      else if (b.dataset.act === 'edit') askText(d.text || '', v => { if (v) { d.text = v; draw.save(); draw.refresh(); } });
    });
    const onLegendAct = e => {
      const row = e.target.closest('.li');
      if (!row) return;
      const btn = e.target.closest('button[data-act]');
      if (!btn) { row.classList.toggle('open'); return; }
      const id = row.dataset.id;
      if (btn.dataset.act === 'del') removeInd(id);
      else if (btn.dataset.act === 'edit') editInd(id);
      else toggleIndHidden(id);
    };
    el.legend.addEventListener('click', onLegendAct);
    el.plg.addEventListener('click', onLegendAct);
    el.scalebar.addEventListener('click', e => {
      const b = e.target.closest('button[data-s]');
      if (!b) return;
      if (b.dataset.s === 'auto') resetView(); else setScale(b.dataset.s);
    });
    el.rt.onclick = () => chart.timeScale().scrollToRealTime();

    el.chart.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (!main || !S.bars.length) return;
      const r = el.chart.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, sz = chart.paneSize(0);
      if (x > sz.width || y > sz.height) return;
      const p = main.coordinateToPrice(y);
      if (p == null) return;
      const price = +(+p).toFixed(S.prec);
      openMenu(null, [
        { label: 'Add alert at ' + fmt(price, S.prec), act: () => alertDialog(price) },
        { label: 'Horizontal line at ' + fmt(price, S.prec), act: () => draw.addHLine(price) },
        { label: 'Reset chart view', act: resetView }
      ].concat(draw.items.length ? [{ label: 'Remove all drawings', act: () => draw.clear() }] : []), { x: e.clientX, y: e.clientY });
    });
    el.chart.addEventListener('pointerup', () => setTimeout(placePaneLegends, 0));

    el.modal.addEventListener('click', e => { if (e.target === el.modal || e.target.closest('[data-close]') || e.target.closest('#modalclose')) closeModal(); });
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    document.addEventListener('keydown', e => {
      const tag = (e.target.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
      if (e.key === 'Escape') {
        if (!el.modal.hidden) { closeModal(); return; }
        if (!el.menu.hidden) { closeMenu(); return; }
        draw.escape();
        return;
      }
      if (typing || !el.modal.hidden) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && draw.sel) { e.preventDefault(); draw.removeSel(); return; }
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const m = { KeyT: 'trend', KeyH: 'hline', KeyV: 'vline', KeyF: 'fib', KeyR: 'rect' }[e.code];
        if (m) { e.preventDefault(); draw.setTool(m); }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(''); return; }
      if (!e.metaKey && !e.ctrlKey && /^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); openSearch(e.key.toUpperCase()); }
    });
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (WL.settings.theme === 'auto') applyTheme(); });
    mq.addEventListener('change', () => { rebuildInds(); setView(S.view); placeScaleBar(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        S.hiddenAt = Date.now();
        clearTimeout(S.pauseT);
        S.pauseT = setTimeout(() => WL.streams.pause(), 45000);
        return;
      }
      clearTimeout(S.pauseT);
      WL.streams.resume();
      syncStreams();
      const away = S.hiddenAt ? Date.now() - S.hiddenAt : 0;
      S.hiddenAt = 0;
      if (away > 30000) {
        if (S.sym.src !== 'td' || away > 5 * 60000) catchUp(away);
        refreshQuotes();
      }
      schedule(true);
    });
  }
  function installTip() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    if (!ios || standalone || store.get('tipDone', false)) return;
    store.set('tipDone', true);
    setTimeout(() => toast('Tip: tap Share, then “Add to Home Screen” to use Wickline like an app.', { close: true, ms: 12000 }), 1500);
  }
  function registerSW() {
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline shell is optional */ });
  }

  function boot() {
    cacheEls();
    if (!LC) {
      el.overlay.hidden = false;
      el.overlay.innerHTML = '<div class="card"><h3>Chart library didn\'t load</h3><p>Check your connection and reload the page.</p></div>';
      return;
    }
    applyTheme();
    fillIcons();
    buildTools();
    bindUI();
    makeChart();
    draw.bind(el.chart);
    rebuildInds();
    markScale();
    renderWatch();
    renderAlerts();
    showSide(store.get('sideTab', 'watch'));
    setView('chart');
    if (store.get('noside', false)) document.body.classList.add('noside');
    load(S.sym, S.tf);
    refreshQuotes();
    setInterval(() => { if (!document.hidden) refreshQuotes(); }, 5 * 60000);
    setInterval(() => { if (!document.hidden) reconcile(); }, 60000);
    setInterval(() => { if (!document.hidden) stockRefresh(); }, 5 * 60000);
    setInterval(liveBadge, 5000);
    installTip();
    registerSW();
    WL.app = { S, load, chart: () => chart, draw };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
