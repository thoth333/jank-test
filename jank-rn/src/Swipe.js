import { memo, useCallback, useRef, useState } from 'react';
import { View, Text, Pressable, PanResponder, FlatList, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { C, FS, FW, PH } from './theme';
import { useGuide } from './guide';

const N = 1000, W = 100, REVEAL = 140, ROW = 64;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 行の中身 (飾りの子要素 W 個で描画コストを足している) */
function Content({ id, handleProps }) {
  const dots = [];
  for (let k = 0; k < W; k++) dots.push(<View key={k} style={s.dot} />);
  return (
    <View style={s.cont}>
      <View style={s.hd} {...handleProps}><Text style={s.hdT}>≡</Text></View>
      <View style={[s.av, { backgroundColor: `hsl(${(id * 53) % 360}, 60%, 50%)` }]} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.name}>項目 {id}</Text>
        <Text style={s.sub} numberOfLines={1}>{PH[id % PH.length]}</Text>
      </View>
      <View style={s.ex}>{dots}</View>
    </View>
  );
}
const Actions = ({ onDelete }) => (
  <View style={s.acts}>
    <Pressable style={[s.act, { backgroundColor: C.blue }]}><Text style={s.actT}>ピン</Text></Pressable>
    <Pressable style={[s.act, { backgroundColor: C.red }]} onPress={onDelete}><Text style={s.actT}>削除</Text></Pressable>
  </View>
);

/* 並べ替え用: 「≡」を掴んだ指の移動量(dy)を親に渡す。掴んでいる間は他の入力を奪わせない */
function useHandle(id, d) {
  const cb = useRef(d); cb.current = d;
  return useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => cb.current.start(id),
    onPanResponderMove: (_, g) => cb.current.move(g.dy),
    onPanResponderRelease: () => cb.current.end(),
    onPanResponderTerminate: () => cb.current.end(),
  })).current.panHandlers;
}

/* 横スワイプ。どちらもJSスレッドでタッチを受ける。違いは「位置の反映方法」 */
function useSwipe(onSwipe, apply) {
  const st = useRef({ base: 0, x: 0, moved: false });
  const cb = useRef({ onSwipe, apply }); cb.current = { onSwipe, apply };
  return useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => { st.current.base = st.current.x; st.current.moved = false; },
    onPanResponderMove: (_, g) => { st.current.moved = true; st.current.x = clamp(st.current.base + g.dx, -REVEAL, 0); cb.current.apply(st.current.x, false); },
    onPanResponderRelease: () => {
      const v = st.current.x < -REVEAL / 2 ? -REVEAL : 0; st.current.x = v; cb.current.apply(v, true);
      if (st.current.moved) cb.current.onSwipe();
    },
    onPanResponderTerminate: () => { st.current.x = 0; cb.current.apply(0, true); },
  })).current.panHandlers;
}

/* A: JSの状態(useState)で位置を持つ → 指が動くたびに行全体をReactが再描画 */
function RowState({ id, onSwipe, onDelete, handle, dragStyle }) {
  const [x, setX] = useState(0);
  const pan = useSwipe(onSwipe, (v) => setX(v));
  return (
    <Animated.View style={[s.srow, dragStyle]}>
      <Actions onDelete={onDelete} />
      <View style={{ transform: [{ translateX: x }] }} {...pan}><Content id={id} handleProps={handle} /></View>
    </Animated.View>
  );
}
/* B: Reanimatedの共有値に書き込む → 再描画なし。位置の反映はUIスレッドが行う(ただしタッチはJS経由) */
function RowShared({ id, onSwipe, onDelete, handle, dragStyle }) {
  const tx = useSharedValue(0);
  const pan = useSwipe(onSwipe, (v, release) => { tx.value = release ? withTiming(v, { duration: 180 }) : v; });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }] }));
  return (
    <Animated.View style={[s.srow, dragStyle]}>
      <Actions onDelete={onDelete} />
      <Animated.View style={style} {...pan}><Content id={id} handleProps={handle} /></Animated.View>
    </Animated.View>
  );
}

const Item = memo(function Item({ id, mode, dragging, dragY, drag, onSwipe, onDelete }) {
  const handle = useHandle(id, drag);
  const dragStyle = useAnimatedStyle(() => (dragging ? { zIndex: 10, elevation: 8, transform: [{ translateY: dragY.value }] } : { zIndex: 0 }));
  const P = { id, onSwipe, onDelete, handle, dragStyle };
  return mode === 'state' ? <RowState {...P} /> : <RowShared {...P} />;
});

const STEPS = [
  { title: '① 並べ替え(JS実装)', say: '左端の「≡」を指で掴んで、上下に動かして離す、を3回やってください(画面端の自動スクロールはありません)。指に行がついてくるか感じてください。',
    apply: { mode: 'shared' }, until: { kind: 'count', key: 'drops', n: 3 } },
  { title: '② 状態(useState)で動かすスワイプ + 背景処理', say: '裏のJS処理が走っている状況(1フレームに8ms消費)です。行の中ほどを左へスワイプして、ボタンを出してください(3回)。指と行のズレを感じてください。',
    apply: { mode: 'state' }, load: 8, until: { kind: 'count', key: 'swipes', n: 3 } },
  { title: '③ Reanimatedの値で動かすスワイプ + 背景処理', say: '同じ背景処理のまま、また左へスワイプ(3回)。再描画がない分、さっきとの違いを感じてください。',
    apply: { mode: 'shared' }, load: 8, until: { kind: 'count', key: 'swipes', n: 3 } },
];
const OUTRO = 'React Nativeではタッチ処理自体はJSスレッドで動くため、JSが忙しいと指への追従は遅れます。再描画をなくして位置の反映をUIスレッドに任せると軽くなりますが、ジェスチャーそのものをUIスレッドで処理(Gesture Handlerなど)する構成と比べると限界があります。(この環境ではGesture Handlerを含めたビルドがWindowsのパス長制限で通らなかったため、使っていません)';

export default function Swipe() {
  const [mode, setMode] = useState('shared');
  const [epoch, setEpoch] = useState(0);
  const [data, setData] = useState(() => Array.from({ length: N }, (_, i) => i));
  const [dragId, setDragId] = useState(null);
  const dataRef = useRef(data); dataRef.current = data;
  const D = useRef({ id: null, startIdx: 0, curIdx: 0 });
  const C_ = useRef({ drops: 0, swipes: 0 });
  const dragY = useSharedValue(0);

  const apply = useCallback((c) => {
    if (c.mode) setMode(c.mode);
    C_.current = { drops: 0, swipes: 0 }; setData(Array.from({ length: N }, (_, i) => i)); setDragId(null); setEpoch(e => e + 1);
  }, []);
  const g = useGuide({
    steps: STEPS, outro: OUTRO, apply, counts: () => C_.current,
    live: () => `並べ替え ${C_.current.drops}回 / スワイプ ${C_.current.swipes}回`,
    modeLabel: () => mode === 'shared' ? { text: '共有値で反映', good: true } : { text: '状態で再描画', good: false },
    toggle: () => { setMode(m => (m === 'shared' ? 'state' : 'shared')); setEpoch(e => e + 1); },
  });

  const drag = useRef({
    start: (id) => { const idx = dataRef.current.indexOf(id); D.current = { id, startIdx: idx, curIdx: idx }; dragY.value = 0; setDragId(id); },
    move: (dy) => {
      const d = D.current; if (d.id == null) return;
      const target = clamp(Math.round(d.startIdx + dy / ROW), 0, dataRef.current.length - 1);
      if (target !== d.curIdx) {
        const from = d.curIdx; d.curIdx = target;
        setData(arr => { const a = arr.slice(); a.splice(target, 0, a.splice(from, 1)[0]); return a; });
      }
      dragY.value = dy - (d.curIdx - d.startIdx) * ROW;
    },
    end: () => { if (D.current.id == null) return; D.current.id = null; C_.current.drops++; dragY.value = 0; setDragId(null); },
  }).current;
  const onSwipe = useCallback(() => { C_.current.swipes++; }, []);

  return (
    <View style={{ flex: 1 }}>
      {g.guide}
      <FlatList key={epoch} data={data} keyExtractor={(i) => String(i)} {...g.scrollProps} scrollEnabled={dragId == null}
        extraData={`${dragId}${mode}`}
        renderItem={({ item }) => (
          <Item id={item} mode={mode} dragging={dragId === item} dragY={dragY} drag={drag} onSwipe={onSwipe}
            onDelete={() => setData(d => d.filter(x => x !== item))} />
        )} />
    </View>
  );
}
const s = StyleSheet.create({
  srow: { height: ROW, backgroundColor: C.red, overflow: 'hidden', borderBottomWidth: 1, borderBottomColor: C.border },
  acts: { position: 'absolute', right: 0, top: 0, bottom: 0, width: REVEAL, flexDirection: 'row' },
  act: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actT: { color: '#fff', fontSize: FS.sm, fontWeight: FW.bold },
  cont: { height: ROW, backgroundColor: C.bg, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 8 },
  hd: { width: 44, height: ROW, alignItems: 'center', justifyContent: 'center' },
  hdT: { color: C.text3, fontSize: FS.xl },
  av: { width: 36, height: 36, borderRadius: 18, elevation: 3 },
  name: { fontSize: FS.md, fontWeight: FW.bold, color: C.text },
  sub: { fontSize: FS.sm, color: C.text2 },
  ex: { width: 72, height: 40, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.yellow, elevation: 2 },
});
