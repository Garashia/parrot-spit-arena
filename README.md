# 唾拳 | SPIT ARENA

[ブラウザで遊ぶ](https://garashia.github.io/parrot-spit-arena/)

オウム同士がツバだけで戦う、オリジナルの2Dドット絵格闘ゲーム。
キバタン、クルマサカオウム、アカオクロオウムには速度・体力・威力の違いがあります。
1ラウンド60秒、2本先取。体力ゼロまたは時間切れ時の体力割合で勝敗を決めます。

## 操作・駆け引き

| 操作 | 1P | 2P（同じPC） |
| --- | --- | --- |
| 移動・ジャンプ・しゃがみ | WASD | 矢印キー |
| 直射 | J | B / テンキー1 |
| 低射 | K | N / テンキー2 |
| 山なり | U | M / テンキー3 |
| ガード | L | , / テンキー0 |

CPU・練習モードは矢印キーも利用できます。スマートフォンでは画面下のボタンで移動・防御・ツバ攻撃を同時操作できます。後退もガード。下＋ガードで低射を防ぎ、立ちガードで山なりを防ぎます。直射はしゃがんで避けられ、低射はジャンプで回避できます。ツバ同士が交差すれば相殺。攻撃には予備動作と発射後の硬直があります。

CPU対戦（3段階）、ローカル2人対戦、練習モード。音は初期OFF、画面右上で切り替えます。

## 実装

- HTML/CSS/JavaScript + Canvas 2D（外部ライブラリなし）
- 戦闘は60Hz固定ステップ、入力バッファ、連続判定による高速弾のすり抜け対策。
- キャラと背景は手続き的に描いたオリジナルのピクセルアート。ポーズをキャッシュして描画。
- Web Audio APIの合成によるオリジナル効果音。
- GitHub Pagesで静的公開。

## 開発

Node.jsがあれば `npm test` で戦闘・音響テストを実行できます。
ローカルで遊ぶには静的HTTPサーバー（例：`python3 -m http.server 8000`）で配信してください。

## 制作の参考

- [The Fighting Game Glossary: Frame Data](https://glossary.infil.net/?t=Frame%20Data)
- [The Fighting Game Glossary: Startup](https://glossary.infil.net/?t=Startup)
- [The Fighting Game Glossary: Recovery](https://glossary.infil.net/?t=Recovery)
- [The Fighting Game Glossary: Hitstop](https://glossary.infil.net/?t=Hitstop)
- [Game Accessibility Guidelines: Large and well-spaced touch controls](https://gameaccessibilityguidelines.com/ensure-touch-areas-are-as-large-and-as-well-spaced-as-possible/)

これらの一般的な格闘ゲーム設計・入力設計の知見を参照しました。既存作品のキャラクター・素材・ステージ・音楽等は使用していません。
