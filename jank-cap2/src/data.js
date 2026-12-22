// Deterministic feed data: the same posts in the same order on every run.
const SENTENCES = [
  '今日のランチ最高だった。また行きたい', 'この前の件、確認しました。ありがとうございます', '新しいカフェ見つけた！雰囲気がすごくいい',
  '週末どうする？天気良さそうだけど', 'すごい景色だった。写真だと伝わらないのが悔しい', 'リリースしました🎉 ぜひ触ってみてください',
  '電車が止まってて全然進まない…', '最近読んだ本の中では一番面白かった', '明日の会議は10時からです', 'お疲れさまでした！',
  '作業環境を整えたら集中力が全然違う', 'これ知らなかった。もっと早く知りたかった',
];
const NAMES = ['佐藤 はな', 'Taro Yamada', 'みどり', '開発メモ', 'ゆうき🌿', 'Kenji', '朝焼け観測所', 'なつみ', 'design_note', '高橋 りく'];
const TAGS = ['#日常', '#開発', '#写真', '#カフェ巡り', '#読書'];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePost(i) {
  const r = rng(i + 1);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const n = (max) => Math.floor(r() * max);

  const lines = Array.from({ length: 1 + n(4) }, () => pick(SENTENCES));
  if (r() < 0.35) lines.push(`${pick(TAGS)} ${pick(TAGS)}`);
  if (r() < 0.2) lines.push(`@user${n(500)} https://example.com/p/${n(99999)}`);

  const mediaRoll = r();
  const count = mediaRoll < 0.3 ? 1 : mediaRoll < 0.38 ? 2 : mediaRoll < 0.45 ? 4 : 0;
  const first = n(40);
  const user = n(30);

  return {
    id: i,
    name: NAMES[user % NAMES.length],
    handle: `user${user}`,
    avatar: `img/a${user}.jpg`,
    verified: user % 4 === 0,
    createdAt: Date.UTC(2026, 11, 22, 12) - i * 97000,
    text: lines.join('\n'),
    images: Array.from({ length: count }, (_, k) => (first + k * 7) % 40),
    quote: r() < 0.12 ? { name: pick(NAMES), handle: `user${n(30)}`, avatar: `img/a${n(30)}.jpg`, text: pick(SENTENCES) } : null,
    repostedBy: r() < 0.1 ? pick(NAMES) : null,
    replies: n(120),
    reposts: n(900),
    likes: n(12000),
    views: n(900000),
  };
}

export const makePage = (start, size) => Array.from({ length: size }, (_, k) => makePost(start + k));
