'use strict';
/* ① 高速スクロールで空白が見える
   5万行の仮想リスト。スクロールイベント→JSで行を作る方式なので、
   指のフリング(コンポジタ駆動)にメインスレッドの描画が追いつかないと空白が出る。 */
Screens.fast = {
  title: '① 高速 スクロール',
  mount(root, ctx) {
    const N = 50000, ROW = 76;
    let mode = 'naive', over = 1, cost = 20, speed = 9000;
    let rF = 0, rL = -1;                       // 現在描画済みの範囲
    const nodes = new Map(), free = [];
    const renderMs = new Avg();
    let scrollEvents = 0, blankEvents = 0, blankNow = 0, blankMax = 0;

    const S = statsBox([
      ['blank', '現在の空白'], ['bmax', '最大の空白'], ['brate', '空白が出たイベント率'],
      ['rms', '描画コスト avg/max ms'], ['dom', 'DOMノード総数'], ['rows', '描画中の行数'],
    ]);
    const vp = h('div', { class: 'vp' });
    const spacer = h('div', { style: `height:${N * ROW}px;width:1px` });
    const layer = h('div', { class: 'layer' });
    vp.append(spacer, layer);

    function rowHTML(i) {
      return `<div class="av" style="background:hsl(${(i * 37) % 360} 60% 50%)"></div>` +
        `<div class="tx"><b>ユーザー${i}</b><span>${PH[i % PH.length]}</span></div>` +
        `<div class="ex">${'<i></i>'.repeat(cost)}</div>`;
    }
    function createPooled() {
      const n = h('div', { class: 'row rc' });
      n.innerHTML = rowHTML(0);
      n._b = n.querySelector('b'); n._s = n.querySelector('.tx span');
      return n;
    }
    function reset() {
      layer.textContent = ''; nodes.clear(); free.length = 0;
      rF = 0; rL = -1; blankNow = blankMax = scrollEvents = blankEvents = 0; renderMs.reset();
      onScroll();
    }

    function rebuild(f, l) {                   // 素朴: 毎回全部作り直す
      let html = '';
      for (let i = f; i <= l; i++) html += `<div class="row" style="top:${i * ROW}px">${rowHTML(i)}</div>`;
      layer.innerHTML = html;
    }
    function recycle(f, l) {                   // 最適化: ノード再利用 + transform
      for (const [i, n] of nodes) if (i < f || i > l) { free.push(n); nodes.delete(i); }
      for (let i = f; i <= l; i++) {
        if (nodes.has(i)) continue;
        const n = free.pop() || createPooled();
        n._b.textContent = 'ユーザー' + i; n._s.textContent = PH[i % PH.length];
        n.querySelector('.av').style.background = `hsl(${(i * 37) % 360} 60% 50%)`;
        n.style.transform = `translateY(${i * ROW}px)`;
        if (!n.parentNode) layer.append(n);
        nodes.set(i, n);
      }
    }

    function onScroll() {
      const s = vp.scrollTop, vh = vp.clientHeight;
      scrollEvents++;
      // 描画「前」に、前回描画した範囲とこのスクロール位置のズレ=見えていた空白を測る
      if (rL >= rF) {
        const top = rF === 0 ? -Infinity : rF * ROW;
        const bot = rL >= N - 1 ? Infinity : (rL + 1) * ROW;
        const b = Math.min(vh, Math.max(0, top - s) + Math.max(0, s + vh - bot));
        blankNow = b / vh * 100;
        if (b > 0) blankEvents++;
        if (blankNow > blankMax) blankMax = blankNow;
      }
      const f = Math.max(0, Math.floor(s / ROW) - over);
      const l = Math.min(N - 1, Math.ceil((s + vh) / ROW) + over);
      if (f === rF && l === rL) return;
      const t0 = performance.now();
      if (mode === 'naive') rebuild(f, l); else recycle(f, l);
      renderMs.add(performance.now() - t0);
      rF = f; rL = l;
    }
    vp.addEventListener('scroll', onScroll, { passive: true });

    ctx.timer(() => {
      S.set('blank', blankNow.toFixed(0) + '%');
      S.set('bmax', blankMax.toFixed(0) + '%');
      S.set('brate', scrollEvents ? (blankEvents / scrollEvents * 100).toFixed(0) + '%' : '-');
      S.set('rms', renderMs.fmt());
      S.set('dom', document.getElementsByTagName('*').length);
      S.set('rows', rL - rF + 1);
    }, 300);

    const auto = ctx.autoScroll(vp, () => speed);
    const api = {
      vp, counts: {},
      apply(c) { if (c.mode != null) mode = c.mode; if (c.over != null) over = c.over; if (c.cost != null) cost = c.cost; reset(); },
      toggle() { mode = mode === 'naive' ? 'pool' : 'naive'; reset(); },
      modeLabel: () => mode === 'naive' ? { text: '素朴版', good: false } : { text: '最適化版', good: true },
      live: () => '空白が出たスクロール: ' + (scrollEvents ? (blankEvents / scrollEvents * 100).toFixed(0) : 0) + '%',
    };
    const steps = [
      { title: '① まず素朴な実装', say: '指で画面を何度も強くはじいて、高速スクロールしてください。行が空白になったり、遅れて出てくるのを見てください。',
        apply: { mode: 'naive', over: 0, cost: 100 }, until: { kind: 'dist', px: 25000 } },
      { title: '② 同じ条件で最適化版', say: '同じように強くはじき続けてください。さっきと比べて、空白や遅れが減っているか感じてください。',
        apply: { mode: 'pool', over: 3, cost: 100 }, until: { kind: 'dist', px: 25000 } },
      { title: '③ 最適化版でも背景処理があると', say: '裏で処理が走っている状況(1フレームに8ms消費)にしました。もう一度強くはじいてみてください。',
        apply: { mode: 'pool', over: 3, cost: 100 }, load: 8, until: { kind: 'dist', px: 20000 } },
    ];
    const outro = '素朴版は空白が目立ち、最適化版は減りますが、背景処理があると最適化しても空白や引っ掛かりが戻ります。各ステップの「⇄ 切替」ボタンで、素朴版と最適化版を交互に試すこともできます。';

    const panelEl =       panel(
        select('実装', [['naive', '素朴: 毎回innerHTMLで全再構築'], ['pool', '最適化: ノード再利用+transform']], mode, v => { mode = v; reset(); }),
        liveSlider('先読み(行)', 0, 20, 1, over, v => v + '行', v => { over = v; onScroll(); }),
        slider('1行の重さ(子要素)', 0, 200, 10, cost, v => v + '個', v => { cost = v; reset(); }),
        liveSlider('自動スクロール速度', 1000, 40000, 1000, speed, v => v + 'px/s', v => { speed = v; }),
        h('div', { class: 'btns' },
          button('▼ 自動で下へ', b => { b.classList.toggle('on', auto(1) === 1); }),
          button('中間へジャンプ', () => { vp.scrollTop = N * ROW / 2; }),
          button('先頭へ', () => { vp.scrollTop = 0; })),
        note('★指で思い切りフリングして、行が出ずに背景だけの空白が見えるか確認。' +
          '「先読み」を0にして、行の重さを上げるほど悪化します。先読みを増やすと空白は減るが描画コストが増える(トレードオフ)。' +
          '「空白」はスクロールイベント時点で描画済み範囲を外れていた割合の下限値で、実際に目に見える空白はこれより大きくなりがちです。'));
    buildUI(root, ctx, { panelEl, S, vp, api, steps, outro });
    reset();
  },
};
