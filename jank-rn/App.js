import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, StatusBar, Platform } from 'react-native';
import { C, FS, FW, R } from './src/theme';
import { Hud, startPerf } from './src/perf';
import Fast from './src/Fast';
import Variable from './src/Variable';
import Media from './src/Media';
import Chat from './src/Chat';
import Swipe from './src/Swipe';

const TABS = [
  { k: 'fast', a: '① 高速', b: 'スクロール', C: Fast }, { k: 'var', a: '② 可変', b: '高さ', C: Variable },
  { k: 'media', a: '③ 画像', b: 'メモリ', C: Media }, { k: 'chat', a: '④ チャット', b: '追加', C: Chat },
  { k: 'swipe', a: '⑤ スワイプ', b: '並替', C: Swipe },
];

function Shell() {
  const insets = { top: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 44, bottom: 24 };
  const [tab, setTab] = useState(0);
  useEffect(() => { startPerf(); }, []);
  const Screen = TABS[tab].C;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <Hud />
      <View style={{ flex: 1 }}><Screen key={TABS[tab].k} /></View>
      <View style={[s.tabs, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {TABS.map((t, i) => (
          <Pressable key={t.k} style={s.tab} onPress={() => setTab(i)}>
            <Text style={[s.tabT, i === tab && { color: C.text, fontWeight: FW.bold }]}>{t.a}{'\n'}{t.b}</Text>
            {i === tab && <View style={s.ind} />}
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export default function App() {
  return (
      <Shell />
  );
}
const s = StyleSheet.create({
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg },
  tab: { flex: 1, alignItems: 'center', paddingTop: 12, paddingBottom: 14 },
  tabT: { fontSize: FS.xs, lineHeight: 14, color: C.text2, textAlign: 'center' },
  ind: { position: 'absolute', bottom: 4, width: 28, height: 4, borderRadius: R.pill, backgroundColor: C.blue },
});
