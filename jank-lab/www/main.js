'use strict';
(function () {
  const order = ['fast', 'variable', 'media', 'chat', 'swipe'];
  const tabs = $('#tabs'), main = $('#main');
  let cur = null, ctx = null, guided = true;
  const modeBtn = $('#h-mode');

  function setGuided(g) {
    guided = g;
    modeBtn.textContent = guided ? 'ガイド中' : '自由に試す';
    modeBtn.classList.toggle('on', !guided);
    show(cur);
  }
  modeBtn.addEventListener('click', () => setGuided(!guided));

  function show(name) {
    if (ctx) ctx.dispose();
    main.textContent = '';
    ctx = makeCtx();
    ctx.guided = guided;
    ctx.setGuided = setGuided;
    cur = name;
    ctx.flingNote = name !== 'swipe';
    if (window.JankNative) JankNative.setFlingDamp(ctx.flingNote);
    Screens[name].mount(main, ctx);
    [...tabs.children].forEach((b, i) => b.classList.toggle('on', order[i] === name));
    Perf.reset();
  }
  order.forEach(n => {
    const b = h('button', null);
    b.innerHTML = Screens[n].title.replace(' ', '<br>');
    b.addEventListener('click', () => show(n));
    tabs.append(b);
  });

  // 共通の負荷注入パネル
  const load = $('#h-load');
  load.append(
    liveSlider('メインスレッド負荷', 0, 24, 1, 0, v => v + ' ms/f', v => { Perf.loadMs = v; }),
    liveSlider('ブリッジ呼出し', 0, 100, 5, 0, v => v + ' /f', v => { Perf.bridge = v; }),
    note('実アプリでは解析・状態管理・プラグイン呼出しが常にメインスレッドを奪います。ここで「現実の重さ」を足して挙動を確認できます。ブリッジ呼出しはCapacitorのネイティブ⇔JS往復(App.getInfo)をフレームごとに連打します(ブラウザ表示では無効)。'));
  $('#h-tog').addEventListener('click', () => { load.hidden = !load.hidden; });

  requestAnimationFrame(perfLoop);
  show('fast');
})();
