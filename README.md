# Battle BGM & モモリの森 Sound Room

**Battle BGM（バトル1〜5・MP3再生＆6楽器リアルタイム切替）** と **モモリの森（フル版MP3・5曲）** をブラウザから試聴するための静的ページです。

- 検索エンジン対策として、`index.html` および各プレイヤーHTMLに `noindex, nofollow, noarchive, nosnippet, noimageindex` を設定し、`robots.txt` で `/audio/` を除外しています。
- お気に入り・メモ・再生回数は閲覧中のブラウザ（`localStorage`）にのみ保存されます。

## 新曲追加ガイド

- 楽曲一覧・カテゴリ（タブ）・音源バリエーションの有無はすべて `catalog.js` で一元管理しています。
- 音源は `audio/<id>/` に配置（既存の6楽器形式は `full.mp3` ＋ `flute/viola/violin/piano/xylophone/piccolo.mp3`、単曲のみは `hasSynth: false`, `hasVariants: false`）。
- リアルタイムプレイヤーを追加する場合は `players/<id>.html` に配置し、`<head>` に `noindex, nofollow, noarchive, nosnippet, noimageindex`（`robots` / `googlebot`）を必ず入れる。
- `CATEGORIES` の曲数表示（`badge`）と `subtitle`（および `index.html` の `#brandSub` 初期表示）を更新する。
- 個人情報（メールアドレス・内部設定・非公開URL）はコミットしないこと。
