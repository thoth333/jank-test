'use strict';
/* ② 行の高さがバラバラでスクロール位置がずれる
   高さは描画してみないと分からない → 推定値で配置 → 実測して差分を反映、の流れで
   画面上側の行の高さが確定すると内容がガクッと動く。 */
Screens.variable = {
  title: '② 可変 高さ',
  mount(root, ctx) {
    const N = 3000, EST = 90, OVER = 3;
    let mode = 'naive';
    const r = rng(7);
    const texts = [], imgH = [];
    for (let i = 0; i < N; i++) {
      texts.push(lorem(r, 1 + Math.floor(r() * r() * 9)));
      imgH.push(r() < 0.2 ? 60 + Math.floor(r() * 140) : 0);
    }
    const hts = new Float64Array(N).fill(EST), known = new Uint8Array(N), tops = new Float64Array(N + 1);
    const nodes = new Map();
    let visualTotal = 0, visualCount = 0, fixTotal = 0, preMs = null;

    const S = statsBox([
      ['vis', '画面のズレ累計'], ['cnt', 'ズレが起きた回数'], ['fix', '補正したpx累計'],
      ['known', '高さ確定済み'], ['pre', '事前計測の所要'], ['dom', 'DOMノード総数'],
    ]);
    const vp = h('div', { class: 'vp' });
    const spacer = h('div', { style: 'width:1px' });
    vp.append(spacer);

    function relayout() {
      let y = 0;
      for (let i = 0; i < N; i++) { tops[i] = y; y += hts[i]; }
      tops[N] = y; spacer.style.height = y + 'px';
    }
    function findFirst(y) {
      let lo = 0, hi = N - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tops[m] <= y) lo = m; else hi = m - 1; }
      return lo;
    }
    const itemHTML = i => `<b>#${i} ユーザー${i % 97}</b><p>${texts[i]}</p>` + (imgH[i] ? `<div class="ph" style="height:${imgH[i]}px"></div>` : '');

    function render() {
      const s = vp.scrollTop, vh = vp.clientHeight;
      const a = findFirst(s);                 // アンカー=画面先頭の行
      const anchorTop0 = tops[a];
      let f = a, l = a;
      while (l < N - 1 && tops[l + 1] < s + vh) l++;
      f = Math.max(0, f - OVER); l = Math.min(N - 1, l + OVER);
      for (const [i, n] of nodes) if (i < f || i > l) { n.remove(); nodes.delete(i); }
      for (let i = f; i <= l; i++) {
        if (nodes.has(i)) continue;
        const n = h('div', { class: 'it' }); n.innerHTML = itemHTML(i);
        n.style.top = tops[i] + 'px'; vp.append(n); nodes.set(i, n);
      }
      // 実測 (強制レイアウト)
      let changed = false;
      for (const [i, n] of nodes) {
        const hh = n.offsetHeight;
        if (!known[i] || Math.abs(hh - hts[i]) > 0.5) { hts[i] = hh; known[i] = 1; changed = true; }
      }
      if (!changed) return;
      relayout();
      const shift = tops[a] - anchorTop0;     // アンカーより上の高さ変化の合計
      for (const [i, n] of nodes) n.style.top = tops[i] + 'px';
      if (Math.abs(shift) > 0.5) {
        if (mode === 'fix') { vp.scrollTop = s + shift; fixTotal += Math.abs(shift); }   // アンカー固定
        else { visualTotal += Math.abs(shift); visualCount++; }                           // そのまま=ガクッと動く
      }
    }
    vp.addEventListener('scroll', render, { passive: true });

    function resetAll(pre) {
      for (const n of nodes.values()) n.remove(); nodes.clear();
      hts.fill(EST); known.fill(0); visualTotal = visualCount = fixTotal = 0; preMs = null;
      relayout(); vp.scrollTop = tops[1500]; render();
      if (pre) premeasure();
    }
    function premeasure() {                   // 全件を先に実測する力技
      const t0 = performance.now();
      const box = h('div', { style: `position:absolute;visibility:hidden;left:0;top:0;width:${vp.clientWidth}px` });
      let html = '';
      for (let i = 0; i < N; i++) html += `<div class="it" style="position:static">${itemHTML(i)}</div>`;
      box.innerHTML = html; vp.append(box);
      const kids = box.children;
      for (let i = 0; i < N; i++) { hts[i] = kids[i].offsetHeight; known[i] = 1; }
      box.remove(); relayout(); preMs = performance.now() - t0;
      vp.scrollTop = tops[1500]; render();
    }

    ctx.timer(() => {
      S.set('vis', visualTotal.toFixed(0) + 'px'); S.set('cnt', visualCount);
      S.set('fix', fixTotal.toFixed(0) + 'px');
      let k = 0; for (let i = 0; i < N; i++) k += known[i]; S.set('known', `${k}/${N}`);
      S.set('pre', preMs == null ? '-' : preMs.toFixed(0) + 'ms'); S.set('dom', document.getElementsByTagName('*').length);
    }, 300);

    const auto = ctx.autoScroll(vp, () => 1500);
    const api = {
      vp, counts: {},
      apply(c) { if (c.mode != null) mode = c.mode; resetAll(c.pre); },
      toggle() { mode = mode === 'naive' ? 'fix' : 'naive'; resetAll(); },
      modeLabel: () => mode === 'naive' ? { text: '素朴版', good: false } : { text: '補正あり', good: true },
      live: () => 'ズレた回数: ' + visualCount + ' / ズレ合計 ' + visualTotal.toFixed(0) + 'px',
    };
    const steps = [
      { title: '① 素朴な実装', say: '指を下へなぞって、上方向へゆっくりスクロールしてください。文章を目で追っていると、突然ガクッとずれる瞬間があります。',
        apply: { mode: 'naive' }, until: { kind: 'dist', px: 4000 } },
      { title: '② ずれを補正する版', say: '同じようにゆっくり上へスクロール。ずれは減りますが、指に引っ掛かる感じが出ないか感じてください。',
        apply: { mode: 'fix' }, until: { kind: 'dist', px: 4000 } },
      { title: '③ 全件を先に測っておく版', say: '切り替え時に少し待たされます(件数に比例)。その後、同じように上へスクロールしてください。ずれは出ないはずです。',
        apply: { mode: 'fix', pre: true }, until: { kind: 'dist', px: 4000 } },
    ];
    const outro = '高さが分からないリストでは、ずれを消すには補正(慣性に影響しうる)か、事前計測(待ちが発生)のどちらかを払う必要があります。';

    const panelEl =       panel(
        select('方式', [['naive', '素朴: 推定→実測してそのまま反映'], ['fix', 'アンカー補正: scrollTopを同期で補正']], mode, v => { mode = v; resetAll(); }),
        h('div', { class: 'btns' },
          button('▲ 自動で上へ', b => { b.classList.toggle('on', auto(-1) === -1); }),
          button('全件を事前計測', () => premeasure()),
          button('リセット(中間から)', () => resetAll())),
        note('★3000件の中間から指で「上方向」にゆっくりスクロール。未計測の行が上に現れて高さが確定するたびに、' +
          '見ている内容がガクッとずれます(素朴方式)。補正方式はずれを消せますが、補正のためにscrollTopを書くので慣性スクロール中は止まる/引っ掛かることがあります。' +
          '事前計測は確実だが件数に比例して起動が重い。'));
    buildUI(root, ctx, { panelEl, S, vp, api, steps, outro });
    resetAll();
  },
};
