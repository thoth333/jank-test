'use strict';
/* ④ チャットのように上方向へ読み込み足す
   先頭にDOMを挿入すると、見ていた内容が下へ押し出される。
   scrollTopを補正すれば位置は保てるが、指のフリング(慣性)が止まる/DOM総数が増えるほど挿入が遅くなる。 */
Screens.chat = {
  title: '④ チャット 追加',
  mount(root, ctx) {
    let mode = 'sync', batch = 40, delay = 250, cap = 4000, speed = 1500;
    let oldest = 1000000, total = 0, loading = false;
    let loads = 0, jumpSum = 0, jumpLast = 0;
    const insMs = new Avg();
    let v1 = null, v2 = null;            // 追加直前/直後のスクロール速度 px/s
    const samples = [];                   // スクロール速度推定用

    const S = statsBox([
      ['loads', '追加読込み回数'], ['jump', '最後のズレ / 累計'], ['ins', '挿入+レイアウト avg/max ms'],
      ['v', '慣性 直前→直後 px/s'], ['dom', 'メッセージDOM数'], ['dom2', 'DOMノード総数'],
    ]);
    const vp = h('div', { class: 'vp chat noanchor' });
    const loadingEl = h('div', { class: 'loading' }, '↑ 上へスクロールで過去を読込み');
    vp.append(loadingEl);

    function msgNode(id) {
      const r = rng(id);
      const mine = r() < 0.4, lines = 1 + Math.floor(r() * r() * 8), img = r() < 0.12;
      const bub = h('div', { class: 'bub' }, h('small', null, `#${id}`));
      bub.append(lorem(r, lines));
      if (img) bub.append(h('div', { class: 'img', style: `height:${100 + Math.floor(r() * 120)}px` }));
      return h('div', { class: 'msg' + (mine ? ' mine' : '') }, bub);
    }
    function firstVisible() {
      const s = vp.scrollTop, kids = vp.children;
      for (let i = 1; i < kids.length; i++) if (kids[i].offsetTop + kids[i].offsetHeight > s) return kids[i];
      return kids[1];
    }
    function speedNow() {                  // 直近120msの速度
      const n = performance.now(), cur = vp.scrollTop;
      while (samples.length && n - samples[0].t > 120) samples.shift();
      if (!samples.length) return 0;
      return (cur - samples[0].s) / (n - samples[0].t) * 1000;
    }

    function prepend(n, afterDone) {
      const frag = document.createDocumentFragment();
      const start = oldest - n;
      for (let id = start; id < oldest; id++) frag.append(msgNode(id));
      oldest = start; total += n;
      const prevH = vp.scrollHeight, prevTop = vp.scrollTop;
      const anchor = firstVisible(), ay = anchor.getBoundingClientRect().top;
      const sp = speedNow();
      const t0 = performance.now();
      vp.classList.toggle('noanchor', mode !== 'auto');
      loadingEl.after(frag);
      const hh = vp.scrollHeight;                    // 強制レイアウト(コストに含める)
      if (mode === 'sync') vp.scrollTop = prevTop + (hh - prevH);
      insMs.add(performance.now() - t0);
      loads++;
      const tA = performance.now(), sA = vp.scrollTop;
      requestAnimationFrame(() => {
        jumpLast = anchor.getBoundingClientRect().top - ay;
        jumpSum += Math.abs(jumpLast);
      });
      setTimeout(() => {                             // 追加後150msでの速度 = 慣性が生きているか
        v1 = sp; v2 = (vp.scrollTop - sA) / (performance.now() - tA) * 1000;
      }, 150);
      if (afterDone) afterDone();
    }
    function loadOlder() {
      if (loading || total >= cap) return;
      loading = true; loadingEl.textContent = '読込み中…';
      setTimeout(() => { prepend(batch, () => { loading = false; loadingEl.textContent = total >= cap ? '(これ以上なし)' : '↑ 上へスクロールで過去を読込み'; }); }, delay);
    }
    vp.addEventListener('scroll', () => {
      const n = performance.now(); samples.push({ t: n, s: vp.scrollTop });
      if (vp.scrollTop < 500) loadOlder();
    }, { passive: true });

    function reset() {
      while (vp.children.length > 1) vp.lastChild.remove();
      oldest = 1000000; total = 0; loads = 0; jumpSum = jumpLast = 0; insMs.reset(); v1 = v2 = null; loading = false;
      const frag = document.createDocumentFragment();
      for (let id = oldest - 60; id < oldest; id++) frag.append(msgNode(id));
      oldest -= 60; total = 60; vp.append(frag);
      vp.scrollTop = vp.scrollHeight;
    }

    ctx.timer(() => {
      S.set('loads', loads); S.set('jump', `${jumpLast.toFixed(0)} / ${jumpSum.toFixed(0)}px`);
      S.set('ins', insMs.fmt()); S.set('v', v1 == null ? '-' : `${v1.toFixed(0)}→${v2.toFixed(0)}`);
      S.set('dom', vp.children.length - 1); S.set('dom2', document.getElementsByTagName('*').length);
    }, 300);

    const auto = ctx.autoScroll(vp, () => speed);
    const names = { none: { text: '補正なし', good: false }, sync: { text: 'JSで補正', good: true }, auto: { text: 'ブラウザ任せ', good: true } };
    const api = {
      vp, counts: { get loads() { return loads; } },
      apply(c) { if (c.mode != null) mode = c.mode; reset(); },
      toggle() { mode = mode === 'none' ? 'sync' : mode === 'sync' ? 'auto' : 'none'; reset(); },
      modeLabel: () => names[mode],
      live: () => '追加読込み ' + loads + '回 / 最後のズレ ' + jumpLast.toFixed(0) + 'px',
    };
    const steps = [
      { title: '① 何も補正しない', say: '指で上へ勢いよくスクロールし続けてください。過去の発言が追加される瞬間に、表示が飛ぶのを見てください。',
        apply: { mode: 'none' }, until: { kind: 'count', key: 'loads', n: 4 } },
      { title: '② JSで位置を補正', say: '同じように上へはじき続けてください。表示は飛びませんが、はじいた勢い(慣性)が止まる感じがないか見てください。',
        apply: { mode: 'sync' }, until: { kind: 'count', key: 'loads', n: 4 } },
      { title: '③ ブラウザの機能に任せる', say: '同じように上へはじき続けてください。飛びも止まりも少ないか感じてください。',
        apply: { mode: 'auto' }, until: { kind: 'count', key: 'loads', n: 4 } },
    ];
    const outro = '補正なしは位置が飛び、JS補正は位置は保てても慣性が途切れやすく、ブラウザ任せ(scroll anchoring)が最も自然でした。ただしメッセージが増えるほどDOMが重くなる点は、どの方式でも変わりません。';

    const panelEl =       panel(
        select('位置の保ち方', [
          ['none', '補正なし(素朴に先頭へ挿入)'],
          ['sync', 'JSで補正: scrollTop += 増えた高さ'],
          ['auto', 'ブラウザのscroll anchoringに任せる']], mode, v => { mode = v; reset(); }),
        liveSlider('1回の追加件数', 10, 400, 10, batch, v => v + '件', v => { batch = v; }),
        liveSlider('通信待ち(擬似)', 0, 1000, 50, delay, v => v + 'ms', v => { delay = v; }),
        liveSlider('保持上限', 500, 20000, 500, cap, v => v + '件', v => { cap = v; }),
        liveSlider('自動スクロール速度', 200, 6000, 100, speed, v => v + 'px/s', v => { speed = v; }),
        h('div', { class: 'btns' },
          button('▲ 自動で上へ', b => { b.classList.toggle('on', auto(-1) === -1); }),
          button('一気に+1000件', () => prepend(1000)),
          button('リセット', () => reset())),
        note('★指で上へフリングし続けて、追加の瞬間の「ズレ」「慣性が止まるか」を確認。' +
          '補正なしは内容が飛び、JS補正は位置は保てても慣性が途切れやすい。件数(DOM数)が増えるほど「挿入+レイアウト」が悪化します(仮想化していないため)。' +
          '「慣性 直前→直後」は指のフリング時のみ意味があります(自動スクロールでは変化しません)。'));
    buildUI(root, ctx, { panelEl, S, vp, api, steps, outro });
    reset();
  },
};
