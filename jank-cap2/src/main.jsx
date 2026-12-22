import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Virtuoso } from 'react-virtuoso';
import Post from './Post.jsx';
import { makePage } from './data.js';
import './style.css';

const PAGE = 40;
const BUSY = [0, 4, 8]; // ms of extra main-thread work per frame
const stats = { worst: 0, jank: 0, scrolls: 0, blanks: 0, blankMax: 0, busy: 0 };

const resetStats = () => Object.assign(stats, { worst: 0, jank: 0, scrolls: 0, blanks: 0, blankMax: 0 });

// Share of the viewport not covered by rendered posts, sampled before React reacts to the scroll.
// The same kind of lower bound as screen 1 of the first Capacitor app.
function sampleBlank(scroller) {
  const list = scroller.querySelector('[data-testid="virtuoso-item-list"]');
  if (!list?.firstElementChild) return;
  const view = scroller.getBoundingClientRect();
  const first = list.firstElementChild.getBoundingClientRect();
  const last = list.lastElementChild.getBoundingClientRect();
  const atTop = list.firstElementChild.dataset.index === '0';
  const above = atTop ? 0 : Math.max(0, first.top - view.top);
  const below = Math.max(0, view.bottom - last.bottom);
  const ratio = Math.min(view.height, above + below) / view.height * 100;
  stats.scrolls++;
  if (ratio >= 1) stats.blanks++;
  stats.blankMax = Math.max(stats.blankMax, ratio);
}

// Writes straight to the DOM so that the meter itself does not re-render React.
function Hud() {
  const ref = useRef(null);
  const [busy, setBusy] = useState(0);

  useEffect(() => {
    let id, last = 0, since = 0, frames = 0;
    const loop = (now) => {
      id = requestAnimationFrame(loop);
      if (last) {
        const dt = now - last;
        frames++;
        if (dt > 33.4) stats.jank++;
        stats.worst = Math.max(stats.worst, dt);
      }
      last = now;
      if (stats.busy) { const t = performance.now(); while (performance.now() - t < stats.busy); }
      if (now - since >= 500) {
        const values = {
          FPS: (frames * 1000 / (now - since)).toFixed(0),
          最悪: `${stats.worst.toFixed(0)}ms`,
          カクつき: stats.jank,
          最大空白: `${stats.blankMax.toFixed(0)}%`,
          空白率: stats.scrolls ? `${(stats.blanks / stats.scrolls * 100).toFixed(0)}%` : '-',
          DOM: document.getElementsByTagName('*').length,
        };
        ref.current.textContent = '';
        for (const [label, value] of Object.entries(values)) {
          const item = document.createElement('span');
          item.append(Object.assign(document.createElement('small'), { textContent: label }),
            Object.assign(document.createElement('b'), { textContent: value }));
          ref.current.append(item);
        }
        since = now;
        frames = 0;
      }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const cycleBusy = () => {
    const next = BUSY[(BUSY.indexOf(busy) + 1) % BUSY.length];
    stats.busy = next;
    setBusy(next);
    resetStats();
  };

  return (
    <div className="hud">
      <div className="values" ref={ref} />
      <div className="controls">
        <button onClick={cycleBusy}>背景処理: {busy ? `${busy}ms/f` : 'なし'}</button>
        <button onClick={resetStats}>数値リセット</button>
      </div>
      <p>指をはじいた後の慣性は、元のCapacitor版と同じく抑えています。</p>
    </div>
  );
}

function App() {
  const [posts, setPosts] = useState(() => makePage(0, PAGE));
  const [likes, setLikes] = useState(() => new Set());
  const detach = useRef(null);

  const onLike = useCallback((id) => setLikes((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  }), []);

  const scrollerRef = useCallback((el) => {
    detach.current?.();
    detach.current = null;
    if (!el) return;
    const onScroll = () => sampleBlank(el);
    el.addEventListener('scroll', onScroll, { passive: true });
    detach.current = () => el.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <Hud />
      <Virtuoso
        className="feed"
        data={posts}
        scrollerRef={scrollerRef}
        computeItemKey={(_, post) => post.id}
        increaseViewportBy={{ top: 1500, bottom: 2000 }}
        endReached={() => setPosts((prev) => prev.concat(makePage(prev.length, PAGE)))}
        itemContent={(_, post) => <Post post={post} liked={likes.has(post.id)} onLike={onLike} />}
      />
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
