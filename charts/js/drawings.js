/* Wickline Charts: drawing tools, drawn as a series primitive so they pan and zoom with the chart */
(() => {
  'use strict';
  const WL = window.WL;
  const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif';

  WL.TOOLS = {
    trend: { n: 2, name: 'Trend line' }, ray: { n: 2, name: 'Ray' }, hline: { n: 1, name: 'Horizontal line' },
    hray: { n: 1, name: 'Horizontal ray' }, vline: { n: 1, name: 'Vertical line' }, rect: { n: 2, name: 'Rectangle' },
    fib: { n: 2, name: 'Fib retracement' }, range: { n: 2, name: 'Price range' }, text: { n: 1, name: 'Text note' }
  };
  const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const FIB_C = ['#a59aad', '#ff5d7a', '#ff9f43', '#4cc9f0', '#2fd3a4', '#b69cff', '#a59aad'];

  const lum = hex => {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex || '');
    if (!m) return 0;
    return 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16);
  };
  const inkOn = bg => (lum(bg) > 150 ? '#140d18' : '#ffffff');
  WL.inkOn = inkOn;
  const axisView = (y, text, color) => ({
    coordinate: () => y, text: () => text, textColor: () => inkOn(color), backColor: () => color,
    visible: () => true, tickVisible: () => true
  });

  function line(ctx, a, b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
  function segDist(px, py, a, b, ray) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    let t = L ? ((px - a.x) * dx + (py - a.y) * dy) / L : 0;
    t = ray ? Math.max(0, t) : Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }
  function spanText(sec) {
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.round((sec % 3600) / 60);
    if (d >= 1) return d + 'd' + (h ? ' ' + h + 'h' : '');
    if (h >= 1) return h + 'h' + (m ? ' ' + m + 'm' : '');
    return m + 'm';
  }

  class DrawLayer {
    constructor(ctl) {
      this.ctl = ctl; this.geo = []; this.axis = [];
      const self = this;
      this.view = { zOrder: () => 'top', renderer: () => ({ draw: t => self.render(t) }) };
    }
    attached(p) { this.chart = p.chart; this.series = p.series; this.req = p.requestUpdate; }
    detached() { this.chart = null; this.series = null; this.req = null; }
    updateAllViews() { this.layout(); }
    paneViews() { return [this.view]; }
    priceAxisViews() { return this.axis; }

    layout() {
      const A = this.ctl.app;
      this.geo = []; this.axis = [];
      if (!this.chart || !this.series || !A.bars.length) return;
      const ts = this.chart.timeScale(), s = this.series;
      const X = t => ts.logicalToCoordinate(A.timeToLogical(t));
      const Y = p => s.priceToCoordinate(p);
      const list = this.ctl.hidden ? [] : this.ctl.items.slice();
      if (this.ctl.pending) list.push(this.ctl.pending);
      for (const d of list) {
        const px = d.pts.map(q => ({ x: X(q.t), y: Y(q.p) }));
        const needX = d.type !== 'hline', needY = d.type !== 'vline';
        if (px.some(q => (needX && q.x == null) || (needY && q.y == null))) continue;
        this.geo.push({ d, px });
        if (d.type === 'hline' || d.type === 'hray') this.axis.push(axisView(px[0].y, A.fmtP(d.pts[0].p), d.color || A.T.acc));
      }
      for (const a of A.alertsFor()) {
        const y = Y(a.price);
        if (y == null) continue;
        this.geo.push({ alert: a, y });
        this.axis.push(axisView(y, A.fmtP(a.price), A.T.warn));
      }
    }

    render(target) {
      target.useMediaCoordinateSpace(({ context: ctx, mediaSize: sz }) => {
        const A = this.ctl.app, W = sz.width, H = sz.height;
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
        for (const g of this.geo) {
          if (g.alert) { this.drawAlert(ctx, g, W, A); continue; }
          const d = g.d, p = g.px, col = d.color || A.T.acc;
          ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2; ctx.setLineDash([]); ctx.globalAlpha = 1;
          switch (d.type) {
            case 'trend': line(ctx, p[0], p[1]); break;
            case 'ray': {
              const dx = p[1].x - p[0].x, dy = p[1].y - p[0].y, k = 6000 / Math.max(1, Math.hypot(dx, dy));
              line(ctx, p[0], { x: p[0].x + dx * k, y: p[0].y + dy * k });
              break;
            }
            case 'hline': line(ctx, { x: 0, y: p[0].y }, { x: W, y: p[0].y }); break;
            case 'hray': line(ctx, p[0], { x: W, y: p[0].y }); break;
            case 'vline': line(ctx, { x: p[0].x, y: 0 }, { x: p[0].x, y: H }); break;
            case 'rect': {
              const x = Math.min(p[0].x, p[1].x), y = Math.min(p[0].y, p[1].y), w = Math.abs(p[1].x - p[0].x), h = Math.abs(p[1].y - p[0].y);
              ctx.globalAlpha = 0.13; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
              ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
              break;
            }
            case 'fib': this.drawFib(ctx, d, p, A); break;
            case 'range': this.drawRange(ctx, d, p, A, W); break;
            case 'text': g.box = this.drawText(ctx, d, p[0], col); break;
          }
          if (d === this.ctl.sel || d === this.ctl.pending) {
            for (const q of p) {
              const x = q.x == null ? W / 2 : q.x, y = q.y == null ? H / 2 : q.y;
              ctx.globalAlpha = 1; ctx.setLineDash([]);
              ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2);
              ctx.fillStyle = A.T.bg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
            }
          }
        }
        ctx.restore();
      });
    }

    drawFib(ctx, d, p, A) {
      const x1 = Math.min(p[0].x, p[1].x), x2 = Math.max(p[0].x, p[1].x), s = this.series;
      const pr = l => d.pts[1].p + (d.pts[0].p - d.pts[1].p) * l;
      const outside = x1 > 120;
      ctx.font = '11px ' + FONT;
      let prevY = null;
      FIB.forEach((l, i) => {
        const y = s.priceToCoordinate(pr(l));
        if (y == null) return;
        if (prevY != null) { ctx.globalAlpha = 0.07; ctx.fillStyle = FIB_C[i]; ctx.fillRect(x1, Math.min(prevY, y), x2 - x1, Math.abs(y - prevY)); }
        ctx.globalAlpha = 1; ctx.strokeStyle = FIB_C[i]; ctx.lineWidth = 1.2;
        line(ctx, { x: x1, y }, { x: x2, y });
        ctx.fillStyle = FIB_C[i];
        const label = l + ' (' + A.fmtP(pr(l)) + ')';
        if (outside) { ctx.textAlign = 'right'; ctx.fillText(label, x1 - 6, y); }
        else { ctx.textAlign = 'left'; ctx.fillText(label, x1 + 4, y - 7); }
        prevY = y;
      });
      ctx.globalAlpha = 0.55; ctx.strokeStyle = d.color || A.T.acc; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      line(ctx, p[0], p[1]);
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }

    drawRange(ctx, d, p, A, W) {
      const a = d.pts[0], b = d.pts[1], up = b.p >= a.p, col = up ? A.T.up : A.T.down;
      const x = Math.min(p[0].x, p[1].x), y = Math.min(p[0].y, p[1].y), w = Math.abs(p[1].x - p[0].x), h = Math.abs(p[1].y - p[0].y);
      ctx.fillStyle = col; ctx.globalAlpha = 0.14; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
      ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      const cx = x + w / 2;
      line(ctx, { x: cx, y: p[0].y }, { x: cx, y: p[1].y });
      const dir = p[1].y < p[0].y ? -1 : 1;
      if (h > 10) { ctx.beginPath(); ctx.moveTo(cx - 5, p[1].y - 7 * dir); ctx.lineTo(cx, p[1].y); ctx.lineTo(cx + 5, p[1].y - 7 * dir); ctx.stroke(); }
      const dp = b.p - a.p, pct = a.p ? (dp / a.p) * 100 : 0;
      const nb = Math.round(A.timeToLogical(b.t) - A.timeToLogical(a.t));
      const l1 = WL.fmtChg(dp, A.prec()) + ' (' + WL.fmtPct(pct) + ')';
      const l2 = Math.abs(nb) + ' bars · ' + spanText(Math.abs(b.t - a.t));
      ctx.font = '600 12px ' + FONT;
      const tw = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 18, th = 38;
      let lx = Math.max(2, Math.min(cx - tw / 2, W - tw - 2));
      let ly = up ? y - th - 6 : y + h + 6;
      if (ly < 2) ly = y + h + 6;
      ctx.fillStyle = col; rrect(ctx, lx, ly, tw, th, 7); ctx.fill();
      ctx.fillStyle = inkOn(col); ctx.textAlign = 'center';
      ctx.fillText(l1, lx + tw / 2, ly + 12);
      ctx.font = '12px ' + FONT;
      ctx.fillText(l2, lx + tw / 2, ly + 27);
    }

    drawText(ctx, d, q, col) {
      ctx.font = '600 13px ' + FONT;
      const t = d.text || '…', w = ctx.measureText(t).width + 16, h = 26, x = q.x, y = q.y - h / 2;
      ctx.globalAlpha = 0.18; ctx.fillStyle = col; rrect(ctx, x, y, w, h, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(t, x + 8, q.y + 0.5);
      return { x, y, w, h };
    }

    drawAlert(ctx, g, W, A) {
      ctx.globalAlpha = 1; ctx.strokeStyle = A.T.warn; ctx.lineWidth = 1; ctx.setLineDash([6, 4]);
      line(ctx, { x: 0, y: g.y }, { x: W, y: g.y });
      ctx.setLineDash([]);
      ctx.font = '600 11px ' + FONT;
      const label = 'Alert' + (g.alert.note ? ' · ' + g.alert.note : '');
      const w = ctx.measureText(label).width + 14, x = Math.max(6, W - w - 8);
      ctx.fillStyle = A.T.warn; rrect(ctx, x, g.y - 9, w, 18, 5); ctx.fill();
      ctx.fillStyle = inkOn(A.T.warn); ctx.textAlign = 'left'; ctx.fillText(label, x + 7, g.y + 0.5);
    }
  }

  // Fills the area between Bollinger bands behind the candles
  class BandLayer {
    constructor(app) {
      this.app = app;
      const self = this;
      this.view = { zOrder: () => 'bottom', renderer: () => ({ draw: t => self.render(t) }) };
    }
    attached(p) { this.chart = p.chart; this.series = p.series; }
    detached() { this.chart = null; this.series = null; }
    paneViews() { return [this.view]; }
    render(target) {
      const bands = this.app.bands();
      if (!bands.length || !this.chart || !this.series) return;
      const ts = this.chart.timeScale(), vr = ts.getVisibleLogicalRange();
      if (!vr) return;
      const n = this.app.bars.length, i0 = Math.max(0, Math.floor(vr.from) - 2), i1 = Math.min(n - 1, Math.ceil(vr.to) + 2);
      target.useMediaCoordinateSpace(({ context: ctx }) => {
        for (const b of bands) {
          const pts = [];
          for (let i = i0; i <= i1; i++) {
            const u = b.u[i], l = b.l[i];
            if (u == null || l == null) continue;
            const x = ts.logicalToCoordinate(i), yu = this.series.priceToCoordinate(u), yl = this.series.priceToCoordinate(l);
            if (x == null || yu == null || yl == null) continue;
            pts.push([x, yu, yl]);
          }
          if (pts.length < 2) continue;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (const q of pts) ctx.lineTo(q[0], q[1]);
          for (let k = pts.length - 1; k >= 0; k--) ctx.lineTo(pts[k][0], pts[k][2]);
          ctx.closePath();
          ctx.globalAlpha = 0.08; ctx.fillStyle = b.c; ctx.fill(); ctx.globalAlpha = 1;
        }
      });
    }
  }

  class DrawCtl {
    constructor(app) {
      this.app = app; this.items = []; this.tool = null; this.sel = null; this.pending = null; this.creating = null;
      this.drag = null; this.blocking = false; this.hidden = false; this.symId = null; this.lastColor = null;
      this.magnet = WL.store.get('magnet', false);
      this.layer = new DrawLayer(this);
    }

    bind(el) {
      this.el = el;
      // While a drawing gesture is in progress, keep the chart from panning underneath it
      const stop = e => {
        if (!this.blocking) return;
        e.stopPropagation();
        if (e.cancelable && e.type !== 'click') e.preventDefault();
      };
      ['mousedown', 'mousemove', 'touchstart', 'touchmove', 'click', 'dblclick']
        .forEach(t => el.addEventListener(t, stop, { capture: true, passive: false }));
      el.addEventListener('pointerdown', e => this.down(e), true);
      el.addEventListener('pointermove', e => this.move(e), true);
      el.addEventListener('pointerup', e => this.up(e), true);
      el.addEventListener('pointercancel', e => this.cancel(e), true);
    }

    load(symId) {
      this.symId = symId;
      const raw = WL.store.get('draw.' + symId, []);
      this.items = Array.isArray(raw) ? raw.filter(d => d && WL.TOOLS[d.type] && Array.isArray(d.pts)) : [];
      this.sel = null; this.pending = null; this.creating = null; this.drag = null;
      this.app.onSelect(null);
      this.refresh();
    }
    save() {
      if (!this.symId) return;
      if (this.items.length) WL.store.set('draw.' + this.symId, this.items.map(d => ({ id: d.id, type: d.type, pts: d.pts, color: d.color, text: d.text })));
      else WL.store.del('draw.' + this.symId);
    }
    refresh() { if (this.layer.req) this.layer.req(); }
    color() { return this.lastColor || this.app.T.acc; }

    setTool(t) {
      if (t === 'cursor') t = null;
      this.pending = null; this.creating = null;
      this.tool = t;
      if (t) this.select(null);
      if (this.el) this.el.style.cursor = t ? 'crosshair' : '';
      this.app.onTool(t);
      this.refresh();
    }
    select(d) { this.sel = d; this.app.onSelect(d); this.refresh(); }
    removeSel() {
      if (!this.sel) return;
      this.items = this.items.filter(x => x !== this.sel);
      this.sel = null; this.save(); this.app.onSelect(null); this.refresh();
    }
    clear() { this.items = []; this.sel = null; this.save(); this.app.onSelect(null); this.refresh(); }
    setColor(c) { this.lastColor = c; if (this.sel) { this.sel.color = c; this.save(); this.refresh(); } }
    toggleHidden() { this.hidden = !this.hidden; if (this.hidden) this.select(null); this.refresh(); return this.hidden; }
    toggleMagnet() { this.magnet = !this.magnet; WL.store.set('magnet', this.magnet); return this.magnet; }
    addHLine(price) {
      const d = { id: WL.uid(), type: 'hline', pts: [{ t: this.app.lastTime(), p: price }], color: this.color() };
      this.items.push(d); this.save(); this.select(d);
    }
    escape() {
      if (this.pending) { this.pending = null; this.creating = null; this.release(null); this.refresh(); return true; }
      if (this.tool) { this.setTool(null); return true; }
      if (this.sel) { this.select(null); return true; }
      return false;
    }

    xy(e) { const r = this.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    inMain(x, y) { const sz = this.app.chart.paneSize(0); return x >= 0 && y >= 0 && x <= sz.width && y <= sz.height; }

    // Screen position to {time, price}; snaps to bars, and to the nearest OHLC price when the magnet is on
    pt(x, y) {
      const A = this.app, ts = A.chart.timeScale();
      let lg = ts.coordinateToLogical(x);
      if (lg == null) return null;
      lg = Math.round(lg);
      let p = A.series.coordinateToPrice(y);
      if (p == null) return null;
      p = +p;
      if (this.magnet && lg >= 0 && lg < A.bars.length) {
        const b = A.bars[lg];
        let best = b.c;
        for (const v of [b.o, b.h, b.l, b.c]) if (Math.abs(v - p) < Math.abs(best - p)) best = v;
        const yb = A.series.priceToCoordinate(best);
        if (yb != null && Math.abs(yb - y) < 40) p = best;
      }
      return { t: A.logicalToTime(lg), p };
    }

    hit(x, y, tol) {
      const geo = this.layer.geo, sz = this.app.chart.paneSize(0), W = sz.width, H = sz.height;
      for (let k = geo.length - 1; k >= 0; k--) {
        const g = geo[k];
        if (g.alert || g.d === this.pending) continue;
        const d = g.d, p = g.px;
        for (let i = 0; i < p.length; i++) {
          const hx = p[i].x == null ? W / 2 : p[i].x, hy = p[i].y == null ? H / 2 : p[i].y;
          if (Math.hypot(x - hx, y - hy) <= tol + 3) return { d, h: d.type === 'hline' || d.type === 'vline' ? -1 : i };
        }
        let on = false;
        switch (d.type) {
          case 'trend': on = segDist(x, y, p[0], p[1]) <= tol; break;
          case 'ray': on = segDist(x, y, p[0], p[1], true) <= tol; break;
          case 'hline': on = Math.abs(y - p[0].y) <= tol; break;
          case 'hray': on = x >= p[0].x - tol && Math.abs(y - p[0].y) <= tol; break;
          case 'vline': on = Math.abs(x - p[0].x) <= tol; break;
          case 'rect': case 'range': case 'fib': {
            const x1 = Math.min(p[0].x, p[1].x) - tol, x2 = Math.max(p[0].x, p[1].x) + tol;
            const y1 = Math.min(p[0].y, p[1].y) - tol, y2 = Math.max(p[0].y, p[1].y) + tol;
            on = x >= x1 && x <= x2 && y >= y1 && y <= y2;
            break;
          }
          case 'text': on = !!g.box && x >= g.box.x - 4 && x <= g.box.x + g.box.w + 4 && y >= g.box.y - 4 && y <= g.box.y + g.box.h + 4; break;
        }
        if (on) return { d, h: -1 };
      }
      return null;
    }

    // While a drawing gesture runs, the chart's own panning and zooming is switched off
    // (and its events are swallowed), whatever order the browser sends touch and pointer events in
    grab(e) {
      this.blocking = true;
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      try { this.app.chart.applyOptions({ handleScroll: false, handleScale: false }); } catch (err) { /* ignore */ }
      try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    release(e) {
      if (e) { try { this.el.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      setTimeout(() => {
        this.blocking = false;
        try { this.app.chart.applyOptions({ handleScroll: true, handleScale: true }); } catch (err) { /* ignore */ }
      }, 0);
    }

    down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const A = this.app;
      if (!A.series || !A.bars.length || !e.isPrimary) return;
      const { x, y } = this.xy(e);
      if (!this.inMain(x, y)) return;
      if (this.tool) {
        const pt = this.pt(x, y);
        if (!pt) return;
        this.grab(e);
        if (this.creating === 'click' && this.pending) {
          this.pending.pts[this.pending.pts.length - 1] = pt;
          this.creating = 'finish';
          this.refresh();
          return;
        }
        const n = WL.TOOLS[this.tool].n;
        this.pending = { id: WL.uid(), type: this.tool, pts: n === 2 ? [pt, { t: pt.t, p: pt.p }] : [pt], color: this.color() };
        this.creating = 'drag';
        this.downXY = { x, y };
        this.refresh();
        return;
      }
      const h = this.hit(x, y, e.pointerType === 'mouse' ? 7 : 14);
      if (h) {
        this.grab(e);
        this.select(h.d);
        const ts = A.chart.timeScale();
        this.drag = { d: h.d, h: h.h, sx: x, sy: y, moved: false, lg: ts.coordinateToLogical(x), p: A.series.coordinateToPrice(y), orig: h.d.pts.map(q => ({ t: q.t, p: q.p })) };
      } else if (this.sel) {
        this.select(null);
      }
    }

    move(e) {
      if (!this.pending && !this.drag) {
        if (e.pointerType === 'mouse' && !this.tool && !e.buttons && this.layer.geo.length) {
          const { x, y } = this.xy(e);
          const h = this.inMain(x, y) ? this.hit(x, y, 7) : null;
          this.el.style.cursor = h ? (h.h >= 0 ? 'grab' : 'move') : '';
        }
        return;
      }
      if (!e.isPrimary) return;
      const A = this.app, { x, y } = this.xy(e);
      if (this.pending && this.creating !== 'finish') {
        const pt = this.pt(x, y);
        if (pt) { this.pending.pts[this.pending.pts.length - 1] = pt; this.refresh(); }
        if (this.blocking) e.stopPropagation();
        return;
      }
      if (this.drag) {
        e.stopPropagation();
        const g = this.drag;
        if (Math.hypot(x - g.sx, y - g.sy) > 3) g.moved = true;
        if (!g.moved) return;
        if (g.h >= 0) {
          const pt = this.pt(x, y);
          if (pt) g.d.pts[g.h] = pt;
        } else {
          const lg = A.chart.timeScale().coordinateToLogical(x), p = A.series.coordinateToPrice(y);
          if (lg == null || p == null || g.lg == null || g.p == null) return;
          const dl = Math.round(lg - g.lg), dp = p - g.p;
          g.d.pts = g.orig.map(q => ({ t: A.logicalToTime(A.timeToLogical(q.t) + dl), p: q.p + dp }));
        }
        this.refresh();
      }
    }

    up(e) {
      if (!e.isPrimary) return;
      if (this.pending && (this.creating === 'drag' || this.creating === 'finish')) {
        e.stopPropagation();
        const { x, y } = this.xy(e);
        if (this.creating === 'drag' && this.pending.pts.length === 2 && Math.hypot(x - this.downXY.x, y - this.downXY.y) < 6) {
          this.creating = 'click'; // it was a tap: the next tap sets the second point
          this.release(e);
          return;
        }
        this.release(e);
        this.commit();
        return;
      }
      if (this.drag) {
        e.stopPropagation();
        const moved = this.drag.moved;
        this.drag = null;
        this.release(e);
        if (moved) this.save();
      }
    }

    cancel(e) {
      if (this.drag) { this.drag.d.pts = this.drag.orig; this.drag = null; }
      if (this.creating === 'drag') { this.pending = null; this.creating = null; }
      this.release(e);
      this.refresh();
    }

    commit() {
      const d = this.pending;
      this.pending = null; this.creating = null;
      if (!d) return;
      const done = () => { this.items.push(d); this.save(); this.select(d); };
      if (d.type === 'text') this.app.askText('', txt => { if (txt) { d.text = txt; done(); } this.refresh(); });
      else done();
      this.setTool(null);
    }
  }

  WL.DrawCtl = DrawCtl;
  WL.BandLayer = BandLayer;
})();
