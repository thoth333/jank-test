import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { C, FS, FW } from './theme';

// JSスレッドのフレーム計測 + 擬似的なJS負荷(1フレームあたり busy-wait)
export const Perf = { loadMs: 0, jank: 0, worst: 0, fps: 0, winWorst: 0 };
let started = false;
export function startPerf() {
  if (started) return; started = true;
  let last = 0, winStart = 0, winFrames = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (last) {
      const dt = now - last; winFrames++;
      if (dt > 33.4) Perf.jank++;
      if (dt > Perf.winWorst) Perf.winWorst = dt;
      if (dt > Perf.worst) Perf.worst = dt;
    }
    last = now;
    if (Perf.loadMs > 0) { const t = performance.now(); while (performance.now() - t < Perf.loadMs); }
    if (now - winStart >= 500) {
      Perf.fps = winFrames * 1000 / (now - winStart); winFrames = 0; Perf.worstShown = Perf.winWorst; Perf.winWorst = 0; winStart = now;
    }
  };
  requestAnimationFrame(loop);
}
export function resetPerf() { Perf.jank = 0; Perf.worst = 0; }

export function Hud() {
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(id); }, []);
  const fps = Perf.fps, w = Perf.worstShown || 0;
  const col = (good, mid) => (good ? C.green : mid ? '#b38f00' : C.red);
  return (
    <View style={s.row}>
      <Item label="JS FPS" value={fps ? fps.toFixed(0) : '--'} color={col(fps >= 55, fps >= 40)} />
      <Item label="最悪" value={w ? w.toFixed(0) + 'ms' : '--'} color={col(w < 24, w < 50)} />
      <Item label="カクつき" value={String(Perf.jank)} color={Perf.jank === 0 ? C.green : '#b38f00'} />
    </View>
  );
}
function Item({ label, value, color }) {
  return (
    <View style={s.item}>
      <Text style={s.lbl}>{label}</Text>
      <Text style={[s.val, { color }]}>{value}</Text>
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 4, minHeight: 44, alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  item: { minWidth: 44 },
  lbl: { fontSize: FS.xs, color: C.text2, lineHeight: 14 },
  val: { fontSize: FS.md, fontWeight: FW.bold, lineHeight: 18, fontVariant: ['tabular-nums'] },
});
