# Jank Test: Capacitor — CapacitorのWebView限界を体感するデモ

5つの「ネイティブより苦手」なケースを、**素朴な実装 / 最適化した実装** を切り替えて比較できます。
上部HUD(FPS・最悪フレーム・33ms超の回数・JSヒープ)と各画面の統計で、体感を数値でも確認できます。
HUDの「負荷▾」で、実アプリ相当のメインスレッド負荷・Capacitorブリッジ呼出しを足せます。

| タブ | ケース | 見るところ |
|---|---|---|
| ① 高速スクロール | 5万行の仮想リスト | 指でフリング→空白。先読み0&行を重くすると悪化 |
| ② 可変高さ | 3000件・高さ不明 | 中間から上へスクロール→内容がガクッとずれる / 補正方式 / 事前計測のコスト |
| ③ 画像・動画 | 端末内で巨大画像/動画を生成 | 下へスクロールでデコード済み推定メモリが増加。全件/保持/解放を比較 |
| ④ チャット | 上方向への追加読込み | 補正なしのジャンプ、JS補正で慣性が途切れる、DOM増加で挿入が遅くなる |
| ⑤ スワイプ・並べ替え | 行スワイプ削除 + ドラッグ並べ替え | 行数×重さを上げ、素朴方式で指への追従遅れ |

## 端末へ入れる(USB-C)
端末で「開発者向けオプション → USBデバッグ」をON、PCに接続して許可。

    npm install
    # JDK21が必要 (JDK25はGradle 8.11が未対応。JDK17もNG)
    set JAVA_HOME=C:\Program Files\Android\Android Studio\jbr
    npx cap sync android
    cd android && gradlew.bat assembleDebug
    adb install -r app\build\outputs\apk\debug\app-debug.apk

(`android/local.properties` に `sdk.dir=...` が必要。Android Studioで `android/` を開いて▶でも可)

## 実メモリ・描画の測り方
- メモリ: `adb shell dumpsys meminfo dev.example.janktest.capacitor` (TOTAL PSS / Graphics)
- 描画: 開発者向けオプション「GPUレンダリングのプロファイル」や、PCのChromeで `chrome://inspect` → Performance
- 画面③のJSヒープはデコード済み画像を含みません(上限推定値を別表示)

## 注意
- 自動スクロールはJS駆動で、指のフリング(コンポジタ駆動)ほど厳しくありません。空白・慣性は必ず**指で**確認してください。
- 「最適化」も同じWebViewの上での話です。それでもネイティブ(RecyclerView/UICollectionView)の水準に届くかを比べるための材料です。
- ブラウザ(`npm run serve`)でも動きますが、ブリッジ負荷は無効で、数値はPC性能になります。
