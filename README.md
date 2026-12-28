# Battle BGM Sound Room

バトル1〜4の戦闘BGM（MP3再生・6楽器リアルタイム切替プレイヤー）をブラウザから試聴するための静的ページです。

- 検索エンジン対策として、`index.html` および各プレイヤーHTMLに `noindex, nofollow, noarchive, nosnippet, noimageindex` を設定し、`robots.txt` で `/audio/` を除外しています。
- お気に入り・メモ・再生回数は閲覧中のブラウザ（`localStorage`）にのみ保存されます。
