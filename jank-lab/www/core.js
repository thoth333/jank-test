'use strict';
/* 共通: DOMヘルパ / パフォーマンス計測HUD / 負荷注入 / コントロール部品 */

const Screens = {};
const $ = (s, r = document) => r.querySelector(s);

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c);
  return e;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PH = [
  '今日のランチ最高だった', 'この前の件、確認しました', '新しいカフェ見つけた！', 'ありがとう、助かります',
  '週末どうする？', 'すごい景色だった', '写真送ります', 'もう少しで着きます', 'それは面白いですね',
  '明日の会議は10時からです', 'お疲れさまです', 'ちょっと遅れます', 'レビューお願いします',
];
function lorem(r, sentences) {
  let s = '';
  for (let i = 0; i < sentences; i++) s += PH[Math.floor(r() * PH.length)] + '。';
  return s;
}

/* ---------- Perf HUD ---------- */
const Perf = {
  frames: 0, jank: 0, worst: 0, winWorst: 0, winFrames: 0, winStart: 0, last: 0,
  loadMs: 0, bridge: 0, hooks: new Set(),
  reset() { this.jank = 0; this.worst = 0; this.frames = 0; },
};

function bridgeCall() {
  const C = window.Capacitor;
  if (C && C.nativePromise) C.nativePromise('App', 'getInfo', {}).catch(() => {});
}

function perfLoop(now) {
  requestAnimationFrame(perfLoop);
  if (Perf.last) {
    const dt = now - Perf.last;
    Perf.frames++; Perf.winFrames++;
    if (dt > 33.4) Perf.jank++;
    if (dt > Perf.winWorst) Perf.winWorst = dt;
    if (dt > Perf.worst) Perf.worst = dt;
    for (const fn of Perf.hooks) fn(now, dt);
  }
  Perf.last = now;
  // 擬似的なメインスレッド負荷 (アナリティクス/JSON解析/状態管理 等の代わり)
  if (Perf.loadMs > 0) { const t = performance.now(); while (performance.now() - t < Perf.loadMs); }
  for (let i = 0; i < Perf.bridge; i++) bridgeCall();
  if (now - Perf.winStart >= 500) {
    const fps = Perf.winFrames * 1000 / (now - Perf.winStart);
    setHud('h-fps', fps.toFixed(0), fps >= 55 ? 'good' : fps >= 40 ? 'mid' : 'bad');
    setHud('h-worst', Perf.winWorst.toFixed(0) + 'ms', Perf.winWorst < 24 ? 'good' : Perf.winWorst < 50 ? 'mid' : 'bad');
    setHud('h-jank', String(Perf.jank), Perf.jank === 0 ? 'good' : 'mid');
    const m = performance.memory;
    setHud('h-heap', m ? (m.usedJSHeapSize / 1048576).toFixed(0) + 'MB' : 'n/a');
    Perf.winFrames = 0; Perf.winWorst = 0; Perf.winStart = now;
  }
}
function setHud(id, text, cls) {
  const e = document.getElementById(id);
  e.textContent = text; e.className = cls || '';
}

/* ---------- コントロール部品 ---------- */
function slider(label, min, max, step, val, fmt, on) {
  const out = h('span', { class: 'val' });
  const inp = h('input', { type: 'range', min, max, step, value: val });
  const upd = () => { out.textContent = fmt ? fmt(+inp.value) : inp.value; };
  inp.addEventListener('input', upd);
  inp.addEventListener('change', () => on(+inp.value));
  inp.addEventListener('input', () => { if (on.live) on(+inp.value); });
  upd();
  return h('label', { class: 'ctl' }, h('span', { class: 'lbl' }, label), inp, out);
}
function liveSlider(label, min, max, step, val, fmt, on) {   // ドラッグ中も即反映
  on.live = true; return slider(label, min, max, step, val, fmt, on);
}
function select(label, opts, val, on) {
  const s = h('select');
  for (const [v, t] of opts) { const o = h('option', { value: v }); o.textContent = t; s.append(o); }
  s.value = val;
  s.addEventListener('change', () => on(s.value));
  return h('label', { class: 'ctl' }, h('span', { class: 'lbl' }, label), s);
}
function button(label, on) {
  const b = h('button', { class: 'btn' }); b.textContent = label;
  b.addEventListener('click', () => on(b));
  return b;
}
function panel(...children) {
  return h('details', { class: 'panel', open: '' }, h('summary', null, '操作パネル (タップで開閉)'), h('div', { class: 'body' }, ...children));
}
function note(text) { return h('div', { class: 'note' }, text); }
function statsBox(defs) {
  const refs = {};
  const el = h('div', { class: 'stats' }, defs.map(([k, label]) => {
    const b = h('b', null, '-');
    refs[k] = b;
    return h('div', null, h('small', null, label), b);
  }));
  return { el, set(k, v) { refs[k].textContent = v; } };
}
class Avg {                       // 平均/最大 のローリング集計
  constructor() { this.n = 0; this.sum = 0; this.max = 0; }
  add(v) { this.n++; this.sum += v; if (v > this.max) this.max = v; }
  get avg() { return this.n ? this.sum / this.n : 0; }
  fmt(d = 1) { return this.n ? `${this.avg.toFixed(d)} / ${this.max.toFixed(d)}` : '-'; }
  reset() { this.n = 0; this.sum = 0; this.max = 0; }
}

/* 画面ごとの後始末つきコンテキスト */
function makeCtx() {
  const cleanups = [];
  return {
    frame(fn) { Perf.hooks.add(fn); cleanups.push(() => Perf.hooks.delete(fn)); },
    timer(fn, ms) { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)); },
    onCleanup(fn) { cleanups.push(fn); },
    dispose() { cleanups.splice(0).reverse().forEach(f => { try { f(); } catch (e) { console.error(e); } }); },
    /* プログラムによる自動スクロール (指のフリングの代用。再現性のため) */
    autoScroll(el, getSpeed) {
      let dir = 0;
      this.frame((now, dt) => {
        if (!dir) return;
        el.scrollTop += dir * getSpeed() * dt / 1000;
        if (el.scrollTop <= 0) dir = 1;
        else if (el.scrollTop >= el.scrollHeight - el.clientHeight - 1) dir = -1;
      });
      return (d) => { dir = (dir === d) ? 0 : d; return dir; };
    },
  };
}
