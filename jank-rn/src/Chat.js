import { useCallback, useRef, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { C, FS, FW, rng, lorem } from './theme';
import { useGuide } from './guide';

const msg = (id) => {
  const r = rng(id);
  return { id, mine: r() < 0.4, text: lorem(r, 1 + Math.floor(r() * r() * 8)), imgH: r() < 0.12 ? 100 + Math.floor(r() * 120) : 0 };
};
const mk = (start, n) => Array.from({ length: n }, (_, k) => msg(start + k));
const START = 1000000;

const STEPS = [
  { title: '① 何も補正しない(FlatList)', say: '指で上へ勢いよくスクロールし続けてください。過去の発言が追加される瞬間に、表示が飛ぶのを見てください。',
    apply: { mode: 'none' }, until: { kind: 'count', key: 'loads', n: 4 } },
  { title: '② maintainVisibleContentPosition', say: '同じように上へはじき続けてください。表示は飛ばず、はじいた勢いも保たれるか感じてください。',
    apply: { mode: 'mvcp' }, until: { kind: 'count', key: 'loads', n: 4 } },
];
const OUTRO = 'ネイティブのリストは、先頭に追加しても「見ている行」を基準に位置を保てます(maintainVisibleContentPosition)。Webのような scrollTop 補正や慣性の途切れはありません。';

export default function Chat() {
  const [mode, setMode] = useState('none');
  const [epoch, setEpoch] = useState(0);
  const [data, setData] = useState(() => mk(START - 60, 60));
  const R_ = useRef({ oldest: START - 60, loading: false, loads: 0, first: true, jump: 0 });
  const list = useRef(null);

  const apply = useCallback((c) => {
    if (c.mode) setMode(c.mode);
    R_.current = { oldest: START - 60, loading: false, loads: 0, first: true };
    setData(mk(START - 60, 60)); setEpoch(e => e + 1);
  }, []);
  const g = useGuide({
    steps: STEPS, outro: OUTRO, apply, counts: () => ({ loads: R_.current.loads }),
    live: () => `追加読込み ${R_.current.loads}回 / 表示中 ${data.length}件`,
    modeLabel: () => mode === 'none' ? { text: '補正なし', good: false } : { text: 'MVCP', good: true },
    toggle: () => { setMode(m => (m === 'none' ? 'mvcp' : 'none')); R_.current = { oldest: START - 60, loading: false, loads: 0, first: true }; setData(mk(START - 60, 60)); setEpoch(e => e + 1); },
  });

  const loadOlder = () => {
    const r = R_.current; if (r.loading) return; r.loading = true;
    setTimeout(() => {
      const start = r.oldest - 40; r.oldest = start;
      setData(d => [...mk(start, 40), ...d]); r.loads++; r.loading = false;
    }, 250);
  };
  const onScroll = (e) => { g.scrollProps.onScroll(e); if (e.nativeEvent.contentOffset.y < 500) loadOlder(); };

  return (
    <View style={{ flex: 1 }}>
      {g.guide}
      <FlatList key={epoch} ref={list} data={data} keyExtractor={(m) => String(m.id)} {...g.scrollProps} onScroll={onScroll}
        maintainVisibleContentPosition={mode === 'mvcp' ? { minIndexForVisible: 0 } : undefined}
        onContentSizeChange={() => { if (R_.current.first) { R_.current.first = false; list.current?.scrollToEnd({ animated: false }); } }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
        renderItem={({ item }) => (
          <View style={[s.msg, item.mine && { justifyContent: 'flex-end' }]}>
            <View style={[s.bub, item.mine ? s.mine : s.theirs]}>
              <Text style={[s.small, item.mine && { color: 'rgba(255,255,255,0.8)' }]}>#{item.id}</Text>
              <Text style={[s.t, item.mine && { color: '#fff' }]}>{item.text}</Text>
              {item.imgH > 0 && <View style={[s.img, { height: item.imgH }]} />}
            </View>
          </View>
        )} />
    </View>
  );
}
const s = StyleSheet.create({
  msg: { flexDirection: 'row', marginVertical: 4 },
  bub: { maxWidth: '78%', paddingHorizontal: 16, paddingVertical: 12 },
  theirs: { backgroundColor: C.fill, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomRightRadius: 22, borderBottomLeftRadius: 4 },
  mine: { backgroundColor: C.blue, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 4 },
  small: { fontSize: FS.xs, lineHeight: 14, color: C.text2, marginBottom: 2 },
  t: { fontSize: FS.md, lineHeight: 20, color: C.text },
  img: { marginTop: 8, borderRadius: 16, width: 220, backgroundColor: '#cfd9de' },
});
