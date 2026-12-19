'use strict';
/* ガイド付き手順カード。
   - 各ステップで方式/負荷などの設定をアプリが自動で切り替える
   - 「指で操作した量」や「操作の回数」を検知して、できたら自動で次へ進む
   - 自由に試すモードでは従来の操作パネルを出す */
function buildUI(root, ctx, o) {
  const { panelEl, S, vp, api, steps, outro } = o;
  if (!ctx.guided) { root.append(panelEl, S.el, vp); return; }

  const stepEl = h('span', { class: 'g-step' });
  const badge = h('span', { class: 'g-badge' });
  const title = h('div', { class: 'g-title' });
  const say = h('div', { class: 'g-say' });
  const barI = h('i');
  const bar = h('div', { class: 'g-bar' }, barI);
  const live = h('div', { class: 'g-live' });
  const tog = api.toggle ? button('⇄ 切替', () => { api.toggle(); refreshBadge(); }) : null;
  if (tog) tog.classList.add('sm');
  const prev = button('◀ 戻る', () => go(idx - 1)); prev.classList.add('sm');
  const skip = button('スキップ ▶', () => go(idx + 1)); skip.classList.add('sm');
  const free = button('自由に試す', () => ctx.setGuided(false)); free.classList.add('sm');
  const again = button('最初から', () => go(0)); again.classList.add('sm', 'primary');
  const row1 = h('div', { class: 'g-top' }, stepEl, badge, tog);
  const btns = h('div', { class: 'g-btns' }, prev, skip, free);
  const flingNote = ctx.flingNote ? h('div', { class: 'g-note' }, '※ この版だけ、他の2版と速さを揃えるため、指をはじいた後の慣性スクロールを抑えています(WebView標準は、ネイティブより速く遠くまで飛ぶため)。') : null;
  const card = h('div', { class: 'guide' }, row1, title, say, bar, live, flingNote, btns);
  const stats = h('details', { class: 'statsd' }, h('summary', null, '数値を見る(任意)'), S.el);
  root.append(card, vp, stats);

  let idx = -1, dist = 0, base = 0, done = false, touching = false, lastEnd = 0, nextT = null, usedLoad = false;
  let finished = false;

  /* 指で操作している間(+慣性の余韻)だけ距離を数える。プログラム側のスクロールは無視 */
  const cap = { passive: true, capture: true };
  vp.addEventListener('touchstart', () => { touching = true; }, cap);
  const te = () => { touching = false; lastEnd = performance.now(); };
  vp.addEventListener('touchend', te, cap); vp.addEventListener('touchcancel', te, cap);
  vp.addEventListener('wheel', () => { lastEnd = performance.now(); }, cap);
  let lastTop = vp.scrollTop;
  vp.addEventListener('scroll', () => {
    const t = vp.scrollTop;
    if (touching || performance.now() - lastEnd < 2000) dist += Math.abs(t - lastTop);
    lastTop = t;
  }, { passive: true });

  function refreshBadge() {
    const m = api.modeLabel ? api.modeLabel() : null;
    badge.hidden = !m;
    if (m) { badge.className = 'g-badge'; badge.textContent = ''; badge.append(h('i', { class: 'dot ' + (m.good ? 'good' : 'bad') }), m.text); }
  }
  function go(i) {
    clearTimeout(nextT);
    if (i < 0) i = 0;
    if (i >= steps.length) return finish();
    enter(i);
  }
  function enter(i) {
    idx = i; finished = false; done = false;
    const st = steps[i];
    card.classList.remove('ok', 'end');
    dist = 0; lastEnd = 0; touching = false;
    if (st.load != null) { Perf.loadMs = st.load; usedLoad = true; } else if (usedLoad) Perf.loadMs = 0;
    api.apply(st.apply || {});
    lastTop = vp.scrollTop;
    const u = st.until;
    base = u.kind === 'count' ? api.counts[u.key] : 0;
    stepEl.textContent = `${i + 1} / ${steps.length}`;
    title.textContent = st.title; say.textContent = st.say;
    bar.hidden = false; barI.style.width = '0%'; live.textContent = '';
    prev.hidden = i === 0; skip.hidden = false; free.hidden = false; again.remove();
    refreshBadge();
    Perf.reset();
  }
  function finish() {
    finished = true; idx = steps.length;
    card.classList.add('end'); card.classList.remove('ok');
    stepEl.textContent = '完了'; badge.hidden = true;
    title.textContent = 'おつかれさまでした'; say.textContent = outro;
    bar.hidden = true; live.textContent = '';
    prev.hidden = true; skip.hidden = true; btns.prepend(again);
    if (usedLoad) { Perf.loadMs = 0; usedLoad = false; }
  }

  ctx.frame(() => {
    if (finished || done || idx < 0) return;
    const st = steps[idx], u = st.until;
    const p = u.kind === 'dist' ? dist / u.px : (api.counts[u.key] - base) / u.n;
    barI.style.width = Math.min(100, p * 100).toFixed(0) + '%';
    if (api.live && Perf.frames % 15 === 0) live.textContent = api.live();
    if (p >= 1) {
      done = true; card.classList.add('ok'); title.textContent = ''; title.append(h('span', { class: 'chk' }, '✓'), 'できました。次へ進みます');
      nextT = setTimeout(() => go(idx + 1), 1100);
    }
  });
  ctx.onCleanup(() => { clearTimeout(nextT); if (usedLoad) Perf.loadMs = 0; });
  go(0);
}
