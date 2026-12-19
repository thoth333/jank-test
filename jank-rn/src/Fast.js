import { memo, useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { C, FS, FW, PH } from './theme';
import { useGuide } from './guide';

const N = 50000;
const DATA = Array.from({ length: N }, (_, i) => i);

const Row = memo(function Row({ i, cost }) {
  const dots = [];
  for (let k = 0; k < cost; k++) dots.push(<View key={k} style={s.dot} />);
  return (
    <View style={s.row}>
      <View style={[s.av, { backgroundColor: `hsl(${(i * 37) % 360}, 60%, 50%)` }]} />
      <View style={s.tx}>
        <Text style={s.name}>ユーザー{i}</Text>
        <Text style={s.sub} numberOfLines={1}>{PH[i % PH.length]}</Text>
      </View>
      <View style={s.ex}>{dots}</View>
    </View>
  );
});

const STEPS = [
  { title: '① 標準のリスト(FlatList)', say: '指で画面を何度も強くはじいて、高速スクロールしてください。行が空白になったり、遅れて出てくるのを見てください。',
    apply: { mode: 'flat', cost: 100 }, until: { kind: 'dist', px: 25000 } },
  { title: '② 高速リスト(FlashList)', say: '同じように強くはじき続けてください。さっきと比べて、空白や遅れが減っているか感じてください。',
    apply: { mode: 'flash', cost: 100 }, until: { kind: 'dist', px: 25000 } },
  { title: '③ 背景処理があると', say: '裏のJS処理が走っている状況(1フレームに8ms消費)にしました。もう一度強くはじいてみてください。',
    apply: { mode: 'flash', cost: 100 }, load: 8, until: { kind: 'dist', px: 20000 } },
];
const OUTRO = 'React Nativeは描画自体はネイティブですが、リストの行を作るのはJSスレッドです。FlatListは空白が出やすく、FlashListは減りますが、JSが忙しいと空白が戻ります。';

export default function Fast() {
  const [mode, setMode] = useState('flat');
  const [cost, setCost] = useState(100);
  const [epoch, setEpoch] = useState(0);
  const apply = useCallback((c) => {
    if (c.mode) setMode(c.mode); if (c.cost != null) setCost(c.cost); setEpoch(e => e + 1);
  }, []);
  const g = useGuide({
    steps: STEPS, outro: OUTRO, apply, counts: () => ({}),
    modeLabel: () => mode === 'flat' ? { text: 'FlatList', good: false } : { text: 'FlashList', good: true },
    toggle: () => { setMode(m => (m === 'flat' ? 'flash' : 'flat')); setEpoch(e => e + 1); },
  });
  const renderItem = useCallback(({ item }) => <Row i={item} cost={cost} />, [cost]);
  const common = { data: DATA, renderItem, keyExtractor: (i) => String(i), ...g.scrollProps };
  return (
    <View style={{ flex: 1 }}>
      {g.guide}
      {mode === 'flat' ? <FlatList key={`f${epoch}`} {...common} /> : <FlashList key={`l${epoch}`} {...common} />}
    </View>
  );
}

const s = StyleSheet.create({
  row: { height: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  av: { width: 40, height: 40, borderRadius: 20, elevation: 4 },
  tx: { flex: 1, minWidth: 0 },
  name: { fontSize: FS.md, fontWeight: FW.bold, color: C.text },
  sub: { fontSize: FS.md, color: C.text2 },
  ex: { width: 96, height: 56, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.blue, elevation: 2 },
});
