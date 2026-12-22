# Jank Test: Capacitor App — 実アプリ相当の負荷で高速スクロールを試す

React + Capacitor で作った SNS 風タイムラインです。`jank-cap` の①と違い、重さを人工的に足さず、よくある作りにしています。

- 仮想リスト: `react-virtuoso`(高さは可変、前後を広めに先読み)
- 投稿: アバター、本文(リンク・ハッシュタグ)、写真1〜4枚、引用、リポスト表示、アクションボタン
- 40件ずつの追加読込み(端末内で生成。通信の待ち時間はありません)
- 指をはじいた後の慣性は `jank-cap` と同じ仕組み・同じ値(1/1.1)で抑えています

## 画面上部の数値
- **最大空白 / 空白率**: スクロールイベント時点で描画が追いついていなかった割合(下限値。目に見える空白はこれより大きくなりがちです)
- **背景処理**: なし / 4ms / 8ms。実アプリの解析や状態管理の代わりに、毎フレームの処理時間を足します

## ビルドと端末への導入
JDK 21 が必要です(Android Studio 同梱の JDK 25 は使えません)。`android/local.properties` に `sdk.dir=...` を書いてください。

    npm install
    set JAVA_HOME=%USERPROFILE%\.jdks\jbr-21.0.11
    npm run apk
    adb install -r android\app\build\outputs\apk\release\app-release.apk

タイムラインの画像はコミットしていません。`npm run apk` のたびに `scripts/make-images.ps1` が `../shared-assets` から作ります(`npm run images` で単独実行もできます)。

アイコンは `scripts/make-icons.ps1` で作り直せます。
