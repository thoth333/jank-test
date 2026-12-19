'use strict';
/* ⑤ 行ごとのスワイプ・並べ替え
   指に追従する操作は「入力 → JS → レイアウト/描画」が1フレーム内(16ms)で回らないと遅れて見える。
   素朴(left/top更新+毎回レイアウト読取+DOM入替) と 最適化(transformのみ・測定は開始時1回) を比較。 */
Screens.swipe = {
  title: '⑤ スワイプ 並替',
  mount(root, ctx) {
    const ROW = 64, REVEAL = 140;
    let mode = 'naive', N = 400, weight = 20;
    let rows = [];
    let lastEv = 0, evPending = false;
    const handlerMs = new Avg(), evLat = new Avg();
    let reorders = 0, drops = 0, swipes = 0;

    const S = statsBox([
      ['hm', '入力ハンドラ avg/max ms'], ['lat', '入力→フレーム avg/max ms'], ['re', '並べ替え回数'],
      ['mode', '現在の方式'], ['n', '行数'], ['dom', 'DOMノード総数'],
    ]);
    const vp = h('div', { class: 'vp' });
    let drag = null, swipe = null, openRow = null, lastClientY = 0, suppressClick = false;

    const opt = () => mode === 'opt';
    function rowEl(i) {
      const el = h('div', { class: 'srow' });
      el.innerHTML =
        `<div class="acts"><button class="pin">ピン</button><button class="del">削除</button></div>` +
        `<div class="scont"><div class="hd">≡</div><div class="av" style="background:hsl(${(i * 53) % 360} 60% 50%)"></div>` +
        `<div class="tx"><b>項目 ${i}</b><span>${PH[i % PH.length]}</span></div><div class="ex">${'<i></i>'.repeat(weight)}</div></div>`;
      el._cont = el.querySelector('.scont'); el._x = 0;
      return el;
    }
    function build() {
      vp.textContent = ''; rows = []; reorders = 0; drops = 0; swipes = 0; handlerMs.reset(); evLat.reset(); openRow = null;
      vp.classList.toggle('opt', opt());
      const frag = document.createDocumentFragment();
      for (let i = 0; i < N; i++) { const el = rowEl(i); rows.push(el); frag.append(el); }
      vp.append(frag);
    }

    /* ----- スワイプ ----- */
    function setX(row, x, snap) {
      row._x = x;
      const c = row._cont;
      if (opt()) { c.classList.toggle('snap', !!snap); c.style.transform = `translate3d(${x}px,0,0)`; }
      else c.style.left = x + 'px';
    }
    vp.addEventListener('pointerdown', e => {
      const hd = e.target.closest('.hd');
      const row = e.target.closest('.srow');
      if (!row || e.target.closest('.acts')) return;
      if (hd) { startDrag(e, row, hd); return; }
      if (openRow && openRow !== row) { setX(openRow, 0, true); openRow = null; }
      swipe = { row, id: e.pointerId, x0: e.clientX, y0: e.clientY, base: row._x, active: false };
    });
    vp.addEventListener('pointermove', e => {
      const t0 = performance.now(); markEvent(e);
      if (drag && e.pointerId === drag.id) { lastClientY = e.clientY; dragMove(); }
      else if (swipe && e.pointerId === swipe.id) {
        const dx = e.clientX - swipe.x0, dy = e.clientY - swipe.y0;
        if (!swipe.active) {
          if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { swipe.active = true; swipe.row._cont.setPointerCapture(e.pointerId); }
          else return;
        }
        setX(swipe.row, Math.max(-REVEAL, Math.min(0, swipe.base + dx)), false);
      } else return;
      handlerMs.add(performance.now() - t0);
    });
    const end = e => {
      if (drag && e.pointerId === drag.id) { dragEnd(); return; }
      if (swipe && e.pointerId === swipe.id) {
        if (swipe.active) {
          const open = swipe.row._x < -REVEAL / 2;
          setX(swipe.row, open ? -REVEAL : 0, true);
          openRow = open ? swipe.row : null; swipes++; suppressClick = true; setTimeout(() => { suppressClick = false; }, 50);
        }
        swipe = null;
      }
    };
    vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end);
    vp.addEventListener('click', e => {
      if (suppressClick) return;
      const row = e.target.closest('.srow'); if (!row) return;
      if (e.target.classList.contains('del')) { rows.splice(rows.indexOf(row), 1); row.remove(); openRow = null; }
      else if (e.target.classList.contains('pin')) { setX(row, 0, true); openRow = null; rows.splice(rows.indexOf(row), 1); rows.unshift(row); vp.prepend(row); }
    });

    /* 入力時刻 → 次フレーム先頭までの遅延 */
    function markEvent(e) { lastEv = e.timeStamp; evPending = true; }
    ctx.frame(now => {
      if (evPending) { evLat.add(Math.max(0, now - lastEv)); evPending = false; }
      if (drag) { edgeScroll(); }
    });

    /* ----- 並べ替え ----- */
    function startDrag(e, row, hd) {
      e.preventDefault();
      hd.setPointerCapture(e.pointerId);
      const vr = vp.getBoundingClientRect();
      const idx = rows.indexOf(row);
      drag = { row, id: e.pointerId, idx, target: idx, vr, grab: (e.clientY - vr.top + vp.scrollTop) - idx * ROW, lo: idx, hi: idx };
      lastClientY = e.clientY;
      row.classList.add('drag');
      if (opt()) row.style.transition = 'none';
      else { row.style.position = 'relative'; }
    }
    function contentY() { return lastClientY - drag.vr.top + vp.scrollTop; }
    function dragMove() {
      const y = contentY() - drag.grab;                       // 掴んでいる行の上端(コンテンツ座標)
      if (opt()) {
        const t = Math.max(0, Math.min(rows.length - 1, Math.round(y / ROW)));
        drag.row.style.transform = `translate3d(0,${y - drag.idx * ROW}px,0)`;
        if (t !== drag.target) {
          // 影響範囲(前回∪今回)の行だけtransformを更新。測定(レイアウト読取)は一切しない
          const lo = Math.min(drag.lo, t, drag.idx), hi = Math.max(drag.hi, t, drag.idx);
          for (let i = lo; i <= hi; i++) {
            if (i === drag.idx) continue;
            const r = rows[i]; let d = 0;
            if (t > drag.idx && i > drag.idx && i <= t) d = -ROW;
            else if (t < drag.idx && i < drag.idx && i >= t) d = ROW;
            r.classList.add('sh'); r.style.transform = d ? `translate3d(0,${d}px,0)` : '';
          }
          drag.lo = Math.min(drag.idx, t); drag.hi = Math.max(drag.idx, t); drag.target = t;
        }
      } else {
        // 素朴: topを書いて(レイアウト無効化)→全行のoffsetTopを読む(強制レイアウト)→DOM入替
        const row = drag.row;
        row.style.top = (y - rowNaturalTop(row)) + 'px';
        let cnt = 0; const centre = y + ROW / 2;
        for (let i = 0; i < rows.length; i++) { const r = rows[i]; if (r !== row && r.offsetTop + ROW / 2 < centre) cnt++; }
        const cur = rows.indexOf(row);
        if (cnt !== cur) {
          rows.splice(cur, 1); rows.splice(cnt, 0, row);
          vp.insertBefore(row, rows[cnt + 1] || null);
          row.style.top = (y - rowNaturalTop(row)) + 'px';
          reorders++;
        }
      }
    }
    function rowNaturalTop(row) { return row.offsetTop - (parseFloat(row.style.top) || 0); }
    function edgeScroll() {
      const vr = drag.vr, m = 70;
      const d = lastClientY < vr.top + m ? -(vr.top + m - lastClientY) : lastClientY > vr.bottom - m ? (lastClientY - (vr.bottom - m)) : 0;
      if (d) { vp.scrollTop += d / 3; dragMove(); }
    }
    function dragEnd() {
      const { row, idx, target } = drag;
      if (opt()) {
        rows.forEach(r => { r.style.transform = ''; r.classList.remove('sh'); });
        row.style.transition = '';
        rows.splice(idx, 1); rows.splice(target, 0, row);
        vp.insertBefore(row, rows[target + 1] || null);
        if (target !== idx) reorders++;
      } else { row.style.top = ''; row.style.position = ''; }
      row.classList.remove('drag');
      drops++;
      drag = null;
    }

    ctx.timer(() => {
      S.set('hm', handlerMs.fmt(2)); S.set('lat', evLat.fmt(1)); S.set('re', reorders);
      S.set('mode', opt() ? '最適化' : '素朴'); S.set('n', rows.length); S.set('dom', document.getElementsByTagName('*').length);
    }, 300);

    const api = {
      vp, counts: { get drops() { return drops; }, get swipes() { return swipes; } },
      apply(c) { if (c.mode != null) mode = c.mode; if (c.N != null) N = c.N; if (c.weight != null) weight = c.weight; build(); },
      toggle() { mode = opt() ? 'naive' : 'opt'; build(); },
      modeLabel: () => opt() ? { text: '最適化版', good: true } : { text: '素朴版', good: false },
      live: () => '並べ替え ' + drops + '回 / スワイプ ' + swipes + '回 / 指→画面の遅れ平均 ' + evLat.avg.toFixed(0) + 'ms',
    };
    const heavy = { N: 1500, weight: 100 };
    const steps = [
      { title: '① 素朴な実装で並べ替え', say: '左端の「≡」を指で掴み、上下に動かして離す、を3回やってください。指に行がついてくるか、遅れるかを感じてください。',
        apply: { mode: 'naive', ...heavy }, until: { kind: 'count', key: 'drops', n: 3 } },
      { title: '② 最適化版で並べ替え', say: '同じ条件です。「≡」を掴んで上下に動かして離す、を3回。さっきとの追従の違いを感じてください。',
        apply: { mode: 'opt', ...heavy }, until: { kind: 'count', key: 'drops', n: 3 } },
      { title: '③ 素朴な実装でスワイプ', say: '行の中ほどを左へスワイプして、削除/ピンのボタンを出してください(3回)。指と行のズレを感じてください。',
        apply: { mode: 'naive', ...heavy }, until: { kind: 'count', key: 'swipes', n: 3 } },
      { title: '④ 最適化版でスワイプ', say: '同じように左へスワイプ(3回)。さっきとの違いを感じてください。',
        apply: { mode: 'opt', ...heavy }, until: { kind: 'count', key: 'swipes', n: 3 } },
    ];
    const outro = '行数が多く行が重いほど、素朴な実装(レイアウトを都度読む/left更新)は指に遅れます。transformだけで動かす最適化版は大きく改善しますが、JSスレッドが忙しいと最適化版でも遅れます。';

    const panelEl =       panel(
        select('実装', [['naive', '素朴: left/top更新 + 毎回レイアウト読取 + DOM入替'], ['opt', '最適化: transformのみ + 開始時の測定1回']], mode, v => { mode = v; build(); }),
        slider('行数', 50, 2000, 50, N, v => v + '行', v => { N = v; build(); }),
        slider('1行の重さ(子要素)', 0, 150, 10, weight, v => v + '個', v => { weight = v; build(); }),
        note('★左端の「≡」を掴んで上下にドラッグ(画面端で自動スクロール)、行本体を左へスワイプで削除/ピンが出ます。' +
          '行数と重さを上げた素朴方式では、指に行が遅れてついてくる/ガタつくのが体感できます。' +
          '「入力→フレーム」は指のイベントから次フレーム開始までの遅れ、「入力ハンドラ」はJSの処理時間です。'));
    buildUI(root, ctx, { panelEl, S, vp, api, steps, outro });
    build();
  },
};
