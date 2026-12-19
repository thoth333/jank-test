import { useCallback, useState } from 'react';
import { View, Text, Image, FlatList, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { C, FS, FW, R } from './theme';
import { useGuide } from './guide';

const IMGS = [
  require('../assets/img/img0.jpg'), require('../assets/img/img1.jpg'), require('../assets/img/img2.jpg'), require('../assets/img/img3.jpg'),
  require('../assets/img/img4.jpg'), require('../assets/img/img5.jpg'), require('../assets/img/img6.jpg'), require('../assets/img/img7.jpg'),
];
const DATA = Array.from({ length: 150 }, (_, i) => i);

const Card = ({ i, full }) => (
  <View style={s.card}>
    <Text style={s.hd}>投稿 #{i}</Text>
    <View style={s.media}>
      <Image source={IMGS[i % IMGS.length]} style={s.img} resizeMethod={full ? 'none' : 'auto'} />
    </View>
  </View>
);

const STEPS = [
  { title: '① 全部マウント+原寸デコード', say: '2400pxの画像150枚です。ひたすら下へスクロールし続けてください。重さや引っ掛かり、メモリの増え方を感じてください。(アプリが落ちることがあります)',
    apply: { mode: 'flat' }, until: { kind: 'dist', px: 40000 } },
  { title: '② 標準(FlashList + 画面サイズでデコード)', say: '同じ条件で下へスクロールし続けてください。さっきより軽く、メモリも一定に近いはずです。',
    apply: { mode: 'flash' }, until: { kind: 'dist', px: 40000 } },
];
const OUTRO = 'ネイティブの画像表示は通常、表示サイズに縮小してデコードします。原寸デコードや大量マウントを避ければ、メモリは安定します。実メモリは adb shell dumpsys meminfo dev.example.janktest.reactnative で確認できます。';

export default function Media() {
  const [mode, setMode] = useState('flat');
  const [epoch, setEpoch] = useState(0);
  const apply = useCallback((c) => { if (c.mode) setMode(c.mode); setEpoch(e => e + 1); }, []);
  const g = useGuide({
    steps: STEPS, outro: OUTRO, apply, counts: () => ({}),
    modeLabel: () => mode === 'flat' ? { text: '全マウント・原寸', good: false } : { text: 'FlashList・標準', good: true },
    toggle: () => { setMode(m => (m === 'flat' ? 'flash' : 'flat')); setEpoch(e => e + 1); },
  });
  const common = { data: DATA, keyExtractor: (i) => String(i), ...g.scrollProps };
  return (
    <View style={{ flex: 1 }}>
      {g.guide}
      {mode === 'flat'
        ? <FlatList key={`f${epoch}`} {...common} windowSize={101} initialNumToRender={60} maxToRenderPerBatch={30} removeClippedSubviews={false}
            renderItem={({ item }) => <Card i={item} full />} />
        : <FlashList key={`l${epoch}`} {...common} renderItem={({ item }) => <Card i={item} />} />}
    </View>
  );
}
const s = StyleSheet.create({
  card: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.bg },
  hd: { fontSize: FS.md, fontWeight: FW.bold, color: C.text, marginBottom: 8 },
  media: { aspectRatio: 1, borderRadius: R.card, overflow: 'hidden', borderWidth: 1, borderColor: C.borderStrong, backgroundColor: C.fill },
  img: { width: '100%', height: '100%' },
});
