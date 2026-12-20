# 唾拳 | SPIT ARENA — 空中戦

[ブラウザで遊ぶ](https://garashia.github.io/parrot-spit-arena/)

オウム同士がツバだけで戦う、オリジナルの2Dドット絵格闘ゲーム。
キバタン、クルマサカオウム、アカオクロオウムには速度・体力・威力の違いがあります。
1ラウンド60秒、2本先取。体力ゼロまたは時間切れ時の体力割合で勝敗を決めます。

## 操作

| 操作 | 1P | 2P（同じPC） |
| --- | --- | --- |
| 上昇・下降・左右の自由飛行 | WASD | 矢印キー |
| 直射 | J | B / テンキー1 |
| 低射 | K | N / テンキー2 |
| 山なり | U | M / テンキー3 |
| ガード | L | , / テンキー0 |
| 必殺ツバ | I | H / テンキー4 |

CPU・練習モードでは矢印キーも使えます。上方向を続けて入力すると上昇、入力を離すとその高さで停止、下方向で下降・着地。地上では下方向でしゃがみ。飛行中にも攻撃・防御が可能です（攻撃・ガード中は移動速度低下）。

スマートフォンでは左のスティックを8方向にドラッグし、右の攻撃・防御ボタンを同時に操作できます。スティックは中央に不感帯を持ち、指を離すと中立に戻ります。横向きの場合は戦闘画面を両手の操作部の間に置きます。

## 必殺ツバ

方向を入れたまま必殺ボタンを押すだけ。選択される技と必要SPはボタン内に表示されます。

| 入力 | 技 | SP |
| --- | --- | --- |
| 必殺（上下なし） | 閃唾：高速集中連射 | 40 |
| 上＋必殺 | 雨唾：時間差で弧を描く5発 | 45 |
| 下＋必殺 | 散唾：5方向に広がる飛沫 | 35 |

SPはラウンド開始時100。時間経過と命中・防御などで回復し、発動すると消費します。長い予備動作や硬直のため連発はできません。空中・地上の高さ、タイミング、相殺を利用して戦います。

CPU対戦（3段階）、ローカル2人対戦、練習モード。音は初期OFF、画面右上で切り替えます。

## 実装

- HTML/CSS/JavaScript + Canvas 2D（外部ライブラリなし）
- 60Hz固定ステップ、入力バッファ、飛行時の斜め速度正規化、連続衝突判定。
- キャラと背景は手続き的に描いたオリジナルのピクセルアート。ポーズをキャッシュして描画。
- Web Audio APIの合成によるオリジナル効果音。
- GitHub Pagesで静的公開。

## 開発

Node.jsがあれば `npm test` で戦闘・音響・スティックのテストを実行できます。
ローカルで遊ぶには静的HTTPサーバー（例：`python3 -m http.server 8000`）で配信してください。

## 制作の参考

- [The Fighting Game Glossary: Frame Data](https://glossary.infil.net/?t=Frame%20Data)
- [The Fighting Game Glossary: Startup](https://glossary.infil.net/?t=Startup)
- [The Fighting Game Glossary: Recovery](https://glossary.infil.net/?t=Recovery)
- [The Fighting Game Glossary: Hitstop](https://glossary.infil.net/?t=Hitstop)
- [Apple Human Interface Guidelines — Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls)
- [Game Accessibility Guidelines — Large, well-spaced controls](https://gameaccessibilityguidelines.com/ensure-interactive-elements-virtual-controls-are-large-and-well-spaced-particularly-on-small-or-touch-screens/)
- [Street Fighter 6 Official Web Manual — Modern Controls](https://game.capcom.com/manual/SF6/en/ps5/page/2/3)
- [GameFAQs — UMvC3 Dr. Doom guide (community-authored)](https://gamefaqs.gamespot.com/xbox360/637241-ultimate-marvel-vs-capcom-3/faqs/65568)

参考資料の一般的な戦闘設計・飛び道具の使い分け・入力設計の知見を参照しました。既存作品のキャラクター・素材・ステージ・音楽等は使用していません。

## 制作について / AI-generated project

本プロジェクトは、Garashia の指示に基づき、ChatGPT（OpenAI）が生成・実装しました。

This project was generated and developed by ChatGPT (OpenAI) following Garashia's directions.
