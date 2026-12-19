import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { C, FS, FW, R } from './theme';
import { Perf, resetPerf } from './perf';

export function Pill({ label, onPress, primary, dark }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.pill, primary && { backgroundColor: C.blue, borderColor: C.blue },
      dark && { backgroundColor: C.text, borderColor: C.text }, pressed && { opacity: 0.7 }]}>
      <Text style={[s.pillT, (primary || dark) && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/* ガイド付き手順。steps[i] = {title, say, apply, load?, until:{kind:'dist',px}|{kind:'count',key,n}}
   指で操作した距離/操作回数を検知して、できたら自動で次へ進む。 */
export function useGuide({ steps, outro, apply, counts, live, modeLabel, toggle }) {
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);
  const [finished, setFinished] = useState(false);
  const [progress, setProgress] = useState(0);
  const [liveText, setLive] = useState('');
  const R_ = useRef({ idx: 0, done: false, finished: false, dist: 0, base: 0, lastY: 0, touching: false, lastEnd: 0, t: null });
  const fn = useRef({}); fn.current = { apply, counts, live };

  const enter = useCallback((i) => {
    const r = R_.current; clearTimeout(r.t);
    if (i < 0) i = 0;
    if (i >= steps.length) { r.finished = true; r.idx = steps.length; Perf.loadMs = 0; setFinished(true); return; }
    const st = steps[i];
    r.idx = i; r.done = false; r.finished = false; r.dist = 0; r.lastEnd = 0; r.touching = false;
    Perf.loadMs = st.load ?? 0;
    fn.current.apply(st.apply || {});
    r.base = st.until.kind === 'count' ? fn.current.counts()[st.until.key] : 0;
    setIdx(i); setDone(false); setFinished(false); setProgress(0); setLive('');
    resetPerf();
  }, [steps]);

  useEffect(() => {
    enter(0);
    const id = setInterval(() => {
      const r = R_.current; if (r.finished || r.done) return;
      const u = steps[r.idx].until;
      const p = u.kind === 'dist' ? r.dist / u.px : (fn.current.counts()[u.key] - r.base) / u.n;
      setProgress(Math.min(1, p));
      if (fn.current.live) setLive(fn.current.live());
      if (p >= 1) { r.done = true; setDone(true); r.t = setTimeout(() => enter(r.idx + 1), 1100); }
    }, 120);
    return () => { clearInterval(id); clearTimeout(R_.current.t); Perf.loadMs = 0; };
  }, []);

  const scrollProps = {
    scrollEventThrottle: 16,
    onScroll: (e) => {
      const r = R_.current, y = e.nativeEvent.contentOffset.y;
      if (r.touching || Date.now() - r.lastEnd < 2000) r.dist += Math.abs(y - r.lastY);
      r.lastY = y;
    },
    onScrollBeginDrag: () => { R_.current.touching = true; },
    onScrollEndDrag: () => { R_.current.touching = false; R_.current.lastEnd = Date.now(); },
  };

  const m = !finished && modeLabel ? modeLabel() : null;
  const st = steps[Math.min(idx, steps.length - 1)];
  const guide = (
    <View style={s.card}>
      <View style={s.top}>
        <Text style={s.step}>{finished ? '完了' : `${idx + 1} / ${steps.length}`}</Text>
        {m && (
          <View style={s.badge}>
            <View style={[s.dot, { backgroundColor: m.good ? C.green : C.red }]} />
            <Text style={s.badgeT}>{m.text}</Text>
          </View>
        )}
        <View style={{ flex: 1 }} />
        {toggle && !finished && <Pill label="⇄ 切替" onPress={() => { toggle(); }} />}
      </View>
      <View style={s.titleRow}>
        {done && !finished && <View style={s.chk}><Text style={s.chkT}>✓</Text></View>}
        <Text style={s.title}>{finished ? 'おつかれさまでした' : done ? 'できました。次へ進みます' : st.title}</Text>
      </View>
      <Text style={s.say}>{finished ? outro : st.say}</Text>
      {!finished && (
        <View style={s.bar}><View style={[s.barI, { width: `${Math.round(progress * 100)}%`, backgroundColor: done ? C.green : C.blue }]} /></View>
      )}
      <Text style={s.live}>{finished ? '' : liveText}</Text>
      <View style={s.btns}>
        {finished ? <Pill label="最初から" primary onPress={() => enter(0)} /> : (
          <>
            {idx > 0 && <Pill label="◀ 戻る" onPress={() => enter(idx - 1)} />}
            <Pill label="スキップ ▶" onPress={() => enter(idx + 1)} />
          </>
        )}
      </View>
    </View>
  );
  return { guide, scrollProps, enter };
}

const s = StyleSheet.create({
  card: { backgroundColor: C.bg, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  step: { fontSize: FS.sm, color: C.text2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, paddingHorizontal: 10, borderRadius: R.pill, backgroundColor: C.fill },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeT: { fontSize: FS.sm, fontWeight: FW.bold, color: C.text },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  title: { fontSize: FS.lg, lineHeight: 22, fontWeight: FW.bold, color: C.text, flexShrink: 1 },
  chk: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  chkT: { color: '#fff', fontSize: 13, lineHeight: 16, fontWeight: FW.bold },
  say: { fontSize: FS.md, lineHeight: 20, color: C.text, marginTop: 4 },
  bar: { height: 4, backgroundColor: C.fill, borderRadius: R.pill, marginTop: 12, overflow: 'hidden' },
  barI: { height: 4, borderRadius: R.pill },
  live: { fontSize: FS.sm, color: C.text2, marginTop: 8, minHeight: 18 },
  btns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  pill: { height: 32, paddingHorizontal: 12, borderRadius: R.pill, borderWidth: 1, borderColor: C.borderStrong, backgroundColor: C.bg, justifyContent: 'center' },
  pillT: { fontSize: FS.sm, fontWeight: FW.bold, color: C.text },
});
