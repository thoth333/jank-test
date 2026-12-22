'use strict';
/* ③ 画像・動画が多くてメモリを圧迫する
   端末内で大きな画像(デコード後 = 幅×高さ×4byte)と短い動画を生成して、
   タイムラインに並べる。画面外の解放をしないとメモリが増え続け、最悪WebViewプロセスごと落ちる。 */
Screens.media = {
  title: '③ 画像 メモリ',
  mount(root, ctx) {
    let size = 1600, mode = 'release', count = 150, vidEvery = 6, useVideo = true;
    let bases = [], videoBlob = null, videoErr = 0, busy = false, io = null, cards = [];
    let loadedImg = 0, loadedVid = 0, urls = 0;

    const S = statsBox([
      ['img', '読込み中の画像'], ['dec', 'デコード後の上限推定'], ['vid', '読込み中の動画'],
      ['heap', 'JSヒープ'], ['blob', '生成した画像(元ファイル)'], ['verr', '動画エラー'],
    ]);
    const status = h('div', { class: 'note' }, '準備中…');
    const vp = h('div', { class: 'vp' });

    async function genImages() {
      bases = []; let bytes = 0;
      for (let k = 0; k < 8; k++) {
        status.textContent = `画像を生成中… ${k + 1}/8 (${size}px)`;
        const c = document.createElement('canvas'); c.width = c.height = size;
        const g = c.getContext('2d'); const rr = rng(100 + k);
        const grd = g.createLinearGradient(0, 0, size, size);
        grd.addColorStop(0, `hsl(${k * 45} 70% 45%)`); grd.addColorStop(1, `hsl(${k * 45 + 120} 70% 30%)`);
        g.fillStyle = grd; g.fillRect(0, 0, size, size);
        for (let i = 0; i < 250; i++) {
          g.fillStyle = `hsla(${rr() * 360} 80% 60% / ${0.1 + rr() * 0.4})`;
          g.beginPath(); g.arc(rr() * size, rr() * size, rr() * size * 0.12, 0, 7); g.fill();
        }
        g.fillStyle = '#fff'; g.font = `bold ${size / 6}px sans-serif`; g.fillText('#' + k, size * 0.08, size * 0.2);
        const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.82));
        bytes += blob.size; bases.push(blob); c.width = c.height = 1;
        await new Promise(r => setTimeout(r, 0));
      }
      S.set('blob', (bytes / 1048576).toFixed(1) + 'MB');
    }
    async function genVideo() {
      videoBlob = null;
      try {
        if (!window.MediaRecorder) throw new Error('no MediaRecorder');
        status.textContent = '動画を生成中…(2秒)';
        const c = document.createElement('canvas'); c.width = 480; c.height = 480;
        const g = c.getContext('2d'); const stream = c.captureStream(30);
        const mime = ['video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
        const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        const done = new Promise(res => { rec.onstop = res; });
        let t = 0; const iv = setInterval(() => {
          t++; g.fillStyle = `hsl(${t * 4 % 360} 60% 30%)`; g.fillRect(0, 0, 480, 480);
          g.fillStyle = '#fff'; g.beginPath(); g.arc(240 + Math.cos(t / 8) * 150, 240 + Math.sin(t / 5) * 150, 40, 0, 7); g.fill();
        }, 33);
        rec.start(); await new Promise(r => setTimeout(r, 2000)); rec.stop(); clearInterval(iv); await done;
        videoBlob = new Blob(chunks, { type: 'video/webm' });
        if (!videoBlob.size) videoBlob = null;
      } catch (e) { videoBlob = null; console.warn('video gen failed', e); }
    }

    function load(c) {
      if (c.loaded) return;
      const blob = c.kind === 'v' ? videoBlob : bases[c.i % bases.length];
      c.url = URL.createObjectURL(blob);            // 毎回別URL → 画像キャッシュを共有させない
      urls++;
      c.node.src = c.url; c.loaded = true;
      if (c.kind === 'v') { loadedVid++; c.node.play().catch(() => {}); } else loadedImg++;
    }
    function unload(c) {
      if (!c.loaded) return;
      c.node.removeAttribute('src');
      if (c.kind === 'v') { c.node.load(); loadedVid--; } else loadedImg--;
      URL.revokeObjectURL(c.url); c.url = null; c.loaded = false; urls--;
    }

    function teardown() {
      if (io) { io.disconnect(); io = null; }
      cards.forEach(unload); cards = []; vp.textContent = ''; loadedImg = loadedVid = urls = 0; videoErr = 0;
    }
    let pending = false;
    async function build() {
      if (busy) { pending = true; return; } busy = true;
      teardown();
      if (!bases.length || bases._size !== size) { await genImages(); bases._size = size; }
      if (useVideo && !videoBlob) await genVideo();
      const hasVid = useVideo && videoBlob;
      status.textContent = hasVid ? '動画あり' : (useVideo ? '※この端末では動画の生成(MediaRecorder)ができず画像のみ' : '画像のみ');
      for (let i = 0; i < count; i++) {
        const kind = hasVid && i % vidEvery === vidEvery - 1 ? 'v' : 'i';
        let node;
        if (kind === 'v') { node = h('video', { muted: '', loop: '', playsinline: '', preload: 'auto' }); node.muted = true; node.addEventListener('error', () => { videoErr++; }); }
        else { node = h('img', { decoding: 'async', alt: '' }); }
        const media = h('div', { class: 'media' }, h('span', { class: 'tag' }, kind === 'v' ? '動画' : '画像'), node);
        const el = h('div', { class: 'card' }, h('div', { class: 'hd' }, `投稿 #${i}`), media);
        const c = { i, kind, node, el, loaded: false, url: null };
        el._c = c; cards.push(c); vp.append(el);
      }
      if (mode === 'all') {
        for (let k = 0; k < cards.length; k++) {
          load(cards[k]);
          if (k % 5 === 4) { status.textContent = `全件読込み中 ${k + 1}/${cards.length}`; await new Promise(r => setTimeout(r, 30)); }
        }
        status.textContent = '全件読込み済み(解放なし)';
      } else {
        io = new IntersectionObserver(es => {
          for (const e of es) {
            const c = e.target._c;
            if (e.isIntersecting) load(c); else if (mode === 'release') unload(c);
          }
        }, { root: vp, rootMargin: '100% 0px' });
        cards.forEach(c => io.observe(c.el));
      }
      busy = false;
      if (pending) { pending = false; build(); }
    }

    ctx.timer(() => {
      S.set('img', loadedImg); S.set('vid', loadedVid);
      S.set('dec', (loadedImg * size * size * 4 / 1048576).toFixed(0) + 'MB');
      const m = performance.memory; S.set('heap', m ? (m.usedJSHeapSize / 1048576).toFixed(0) + 'MB' : 'n/a');
      S.set('verr', videoErr);
    }, 400);
    ctx.onCleanup(teardown);

    const auto = ctx.autoScroll(vp, () => 4000);
    const api = {
      vp, counts: {},
      apply(c) { if (c.mode != null) mode = c.mode; if (c.size != null) size = c.size; if (c.count != null) count = c.count; build(); },
      toggle() { mode = mode === 'all' ? 'keep' : mode === 'keep' ? 'release' : 'all'; build(); },
      modeLabel: () => ({ all: { text: '全件読込み', good: false }, keep: { text: '見た分は保持', good: false }, release: { text: '画面外は解放', good: true } })[mode],
      live: () => '読込み中の画像 ' + loadedImg + '枚 / デコード後 約' + (loadedImg * size * size * 4 / 1048576).toFixed(0) + 'MB / 動画 ' + loadedVid + '本',
    };
    const steps = [
      { title: '① 全部先に読み込む', say: '切り替え後、読み込みが終わるまで待ってから、下へスクロールしてください。起動の重さと、スクロールの快適さを感じてください。',
        apply: { mode: 'all', size: 1600, count: 60 }, until: { kind: 'dist', px: 6000 } },
      { title: '② 見た分は持ち続ける', say: '大きな画像(2400px)です。ひたすら下へスクロールし続けてください。下の「読込み中の画像」が増え続けます。',
        apply: { mode: 'keep', size: 2400, count: 150 }, until: { kind: 'dist', px: 40000 } },
      { title: '③ 画面外は解放する', say: '同じ条件で下へスクロールし続けてください。読込み中の枚数が増え続けず、一定で止まるはずです。',
        apply: { mode: 'release', size: 2400, count: 150 }, until: { kind: 'dist', px: 40000 } },
    ];
    const outro = '体感の違いが小さくても、メモリは大きく違います。端末のメモリが少ないほど、②のような作りは最終的に落ちます。PCからは adb shell dumpsys meminfo dev.example.janktest.capacitor で実メモリを確認できます。';

    const panelEl =       panel(
        select('読込み方針', [['all', '悪い例: 起動時に全件読み込み'], ['keep', '遅延読込み(見た分は保持し続ける)'], ['release', '良い例: 画面外は解放']], mode, v => { mode = v; build(); }),
        select('画像サイズ', [['800', '800px (2.4MB/枚)'], ['1200', '1200px (5.5MB/枚)'], ['1600', '1600px (9.8MB/枚)'], ['2400', '2400px (22MB/枚)']], String(size), v => { size = +v; build(); }),
        slider('投稿数', 30, 400, 10, count, v => v + '件', v => { count = v; build(); }),
        select('動画', [['1', '混ぜる'], ['0', '混ぜない']], '1', v => { useVideo = v === '1'; build(); }),
        h('div', { class: 'btns' }, button('▼ 自動で下へ', b => { b.classList.toggle('on', auto(1) === 1); }), button('作り直し', () => build())),
        status,
        note('★下へスクロールし続けて「読込み中の画像」「デコード後の上限推定」を観察。画面は小さくても、' +
          '大きな画像はデコード後に 幅×高さ×4 byte を消費します。「保持」方式は増え続け、「全件」は開いた瞬間に跳ね上がります。' +
          'この画面のJSヒープはデコード済み画像を含みません。正確な実メモリはPCから: adb shell dumpsys meminfo dev.example.janktest.capacitor (TOTAL PSS / Graphics)'));
    buildUI(root, ctx, { panelEl, S, vp, api, steps, outro });
    build();
  },
};
