import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { C, FS, FW, R, rng, lorem } from './theme';
import { useGuide } from './guide';

const N = 3000;
const mk = () => {
  const r = rng(7), out = [];
  for (let i = 0; i < N; i++) out.push({ i, text: lorem(r, 1 + Math.floor(r() * r() * 9)), imgH: r() < 0.2 ? 60 + Math.floor(r() * 140) : 0 });
  return out;
};
const STEPS = [
  { title: '① ネイティブのリスト(標準)', say: '指を下へなぞって、上方向へゆっくりスクロールしてください。高さがバラバラでも、見ている内容がずれないかを感じてください。',
    apply: {}, until: { kind: 'dist', px: 4000 } },
  { title: '② 背景処理があると', say: '裏のJS処理が走っている状況(1フレームに8ms消費)です。同じように上へスクロールしてください。',
    apply: {}, load: 8, until: { kind: 'dist', px: 4000 } },
];
const OUTRO = 'FlashList(新アーキテクチャ版)は高さが不明でも位置を保ちます。Web版で必要だった補正は不要でした。ただしJSが忙しいと、新しい行の表示が遅れます。';

export default function Variable() {
  const data = useMemo(mk, []);
  const [epoch, setEpoch] = useState(0);
  const g = useGuide({ steps: STEPS, outro: OUTRO, apply: useCallback(() => setEpoch(e => e + 1), []), counts: () => ({}) });
  return (
    <View style={{ flex: 1 }}>
      {g.guide}
      <FlashList key={epoch} data={data} keyExtractor={(x) => String(x.i)} initialScrollIndex={1500} {...g.scrollProps}
        renderItem={({ item }) => (
          <View style={s.it}>
            <Text style={s.name}>#{item.i} ユーザー{item.i % 97}</Text>
            <Text style={s.p}>{item.text}</Text>
            {item.imgH > 0 && <View style={[s.ph, { height: item.imgH }]} />}
          </View>
        )} />
    </View>
  );
}
const s = StyleSheet.create({
  it: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  name: { fontSize: FS.md, fontWeight: FW.bold, color: C.text },
  p: { fontSize: FS.md, lineHeight: 20, color: C.text, marginTop: 4 },
  ph: { marginTop: 12, borderRadius: R.card, borderWidth: 1, borderColor: C.borderStrong, backgroundColor: C.fill },
});
