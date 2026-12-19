// X (Twitter) light デザイントークン — Capacitor版と同じ値
export const C = {
  bg: '#ffffff', sub: '#f7f9f9', fill: '#eff3f4', border: '#eff3f4', borderStrong: '#cfd9de',
  text: '#0f1419', text2: '#536471', text3: '#8b98a5',
  blue: '#1d9bf0', green: '#00ba7c', red: '#f4212e', yellow: '#ffd400',
};
export const FS = { xs: 11, sm: 13, md: 15, lg: 17, xl: 20 };
export const FW = { regular: '400', bold: '700' };
export const SP = { 1: 4, 2: 8, 3: 12, 4: 16 };
export const R = { input: 4, card: 16, pill: 9999 };

export const PH = [
  '今日のランチ最高だった', 'この前の件、確認しました', '新しいカフェ見つけた！', 'ありがとう、助かります',
  '週末どうする？', 'すごい景色だった', '写真送ります', 'もう少しで着きます', 'それは面白いですね',
  '明日の会議は10時からです', 'お疲れさまです', 'ちょっと遅れます', 'レビューお願いします',
];
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function lorem(r, n) {
  let s = '';
  for (let i = 0; i < n; i++) s += PH[Math.floor(r() * PH.length)] + '。';
  return s;
}
