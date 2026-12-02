# DECISION の概念図

DECISION を図で書ききるための決まり。図の中身はセッションごとに自由に組んでよい。そのかわり、色・部品・検査は全 DECISION で共通にして、レビューする人が毎回同じ読み方で読めるようにする。図は凡例も説明文も無しで読めるように描く。

## 置き場所と流れ

1. 図を描くかを決める（「描くか」）。
2. 型を選ぶ（「型」）。1 つの図に複数の型を混ぜない。1 件の DECISION に複数の型が要る時は、`<svg>` を型ごとに分けて並べる（`writeFigure(path, [f1, f2])`。id には自動で `-1`・`-2` が付く）。
3. `scripts/figure.mjs` で SVG を組み、`<draft>/<ID>.figure.html` に書き出す。組むための script は scratchpad に置き、台帳には入れない。正本は `<ID>.figure.html` だけ。
4. `check-decision.mjs` を通し、`render.mjs` で生成し、撮って見る（「確かめ方」）。

`render.mjs` は図を `<figure id="<ID>-fig">` で包み、カードの見出しの直後に置く。何も付け足さない。annotate やコメントはこの id で届く。

## 描くか

どの DECISION にも図を描くことを推奨する。図は RULE の言い換えにする。DECISION に書いていないことは描かない。描いた要素には、対応する項目番号を添える。

どの型で描くかは、DECISION の中身で選ぶ（「型」）。RULE が 1〜2 行でも、持つ・持たないの境目や、場面（GIVEN → WHEN → THEN）は描ける。

描かずに済ませた DECISION は、返信にその ID と理由を書く。

## 型

DECISION の書き方に合わせた 6 つの型。

| 型 | 使う時 | 組み方 |
|:---|:---|:---|
| 今と決定後 | 流れや持ち主が変わる | 上に「今」（`ng`）、下に「決定後」（`ink`・`ok`）の 2 段。左から右へ同じ順に並べ、段どうしで箱の位置を揃える |
| 流れ | 値・依頼・責任がどこからどこへ渡るか | 主な流れを左から右へ 1 列。枝や保存先は、それを持つ箱の真上か真下に置く |
| 表 | CASES OVER、種類 × 欄、状態 × 操作 | 行が場合、列が扱い。マスの kind で扱いを分け、マスの文言は 6〜10 文字に収める |
| 持つ・持たない | 中身の範囲、NON-GOAL、却下した形 | 中身を `frame` に入れ、外に「入れないもの」（`off`）と「却下」（`ng`）を薄く並べる |
| 状態 | 状態と遷移、守る条件 | 状態は読み手に見える言葉で書く。矢印には起きる出来事を書き、条件は `[…の間]` で末尾に付ける。RULE を破る状態は `ng` にする |
| 場面 | SCENARIO の GIVEN → WHEN → THEN | 3 つの箱を左から右へ。THEN の箱に対応する RULE の番号を書く |

型ごとの上限（超えたら図を分けるか、DECISION を分ける）:

| 型 | 上限 |
|:---|:---|
| 今と決定後・流れ・状態 | 1 段あたり箱 6 つ、図全体で矢印 12 本 |
| 表 | 行 8、列 6 |
| 持つ・持たない | 枠 2 つ、項目 12 |
| 場面 | 1 件の SCENARIO につき 1 列 |

## 色

色は意味で選ぶ。目立たせたい所に色を付けない。色は diagram-design の skin に揃える。地は white-smoke、線と文字は墨（jet-black）、tangerine は 1 枚の焦点だけ、青はリンクだけに使う。

| 意味 | `kind` | 見た目 |
|:---|:---|:---|
| 決めた対象・決定後の形 | `ink` | 墨の実線・白地 |
| この DECISION で足すもの・守られるもの | `ok` | tangerine の実線・淡い tangerine の地（焦点） |
| 今の問題・却下した形・RULE を破る状態 | `ng` | 灰の太い破線・灰の地 |
| 入れないもの・NON-GOAL・形に無い | `off` | 灰の細い点線・地なし |
| それ以外 | `''` | 薄い灰の細い実線・白地 |

- 色が付くのは `ok` だけ。ほかの kind は墨と灰で、線の太さ・破線か点線か・地の有無で見分ける。
- `ok` は焦点なので、1 枚に 1〜2 か所まで。`ng` は、その DECISION が変えるところだけに使う。
- 文字だけの部品（`lane`・矢印のラベル・`text`）は線を持たないので、`ng` と `off`、`''` と `ink` が同じ色になる。そこは文字で言い分ける（「今」「却下した形」「入れないもの」）。
- 色は `page.css` の class で付く。`fill`・`stroke`・`style` を直接書かない（`figure-inline-color` で落ちる）。ライトとダークの両方に効く。

## 凡例と説明文を要らなくする

色は意味を強めるだけで、意味そのものは文字で書く。凡例や「読み方」の説明文を読まないと分からない図にしない。

- kind を付けた部品には、何なのかを言葉で添える。段の見出し（`lane` の「今」「決定後」「却下した形」「入れないもの」）か、箱の `sub` に項目番号付きで書く（「使わない X1」）。
- 表の行と列には見出しを付け、マスの文言だけで扱いが分かるようにする（「例外なし」「理由を同じ DECISION に」）。
- 凡例はどうしても要る時だけ描く。その時は図の下端に `lane` と `chip` で 1 行に並べ、kind を付けた部品と同じ言葉を使う。
- 図の下に文を足さない（`<figcaption>`・凡例・項目番号の一覧のどれも書かない）。図の主張は DECISION の見出し行が持ち、細部は本文が持つ。

## 部品（`scripts/figure.mjs`）

```js
import { Figure, writeFigure } from '<skill-dir>/scripts/figure.mjs';

const f = new Figure('premise-heading', { title: '図が示すことを 1 文で', height: 316 });
f.lane({ x: 12, y: 24, text: '却下した形', kind: 'ng' });
const a = f.box({ x: 12, y: 36, title: 'ASSUME', sub: '中に FACT が入る', kind: 'ng' });
const b = f.box({ x: 300, y: 36, title: '「assume の意味は？」', sub: '読み手が問い返した X1', kind: 'ng' });
f.arrow([[a.right, a.cy], [b.x, b.cy]], { kind: 'ng', label: '読む' });
writeFigure('<draft>/premise-heading.figure.html', [f]);
```

| 部品 | 使い方 |
|:---|:---|
| `box({ x, y, title, sub, kind, w, h })` | 箱。`w` を省くと文字の幅から決まる。`w` が文字より狭いと例外 |
| `frame({ x, y, w, h, title, kind })` | 中に部品を入れる枠。見出しは左上。`inner` が中の書き始めの位置 |
| `chip({ x, y, text, kind })` | 値・欄・語の小さな札（等幅） |
| `lane({ x, y, text, kind })` | 段の見出し（「今」「決定後」「却下した形」） |
| `arrow([[x, y], …], { kind, label })` | 折れ線の矢印。`label` は一番長い区間の中央に、線を消す下地付きで置く |
| `matrix({ x, y, cols, rows, headW, colW, rowH })` | 表。マスは `'文言'` か `{ text, kind }`。文言がマスに収まらないと例外 |
| `text({ x, y, text, cls, anchor })` | 補足の文。`cls` は `t`（見出し）・`ts`（補足）・`tm`（コード・値）に色の `c-ink`・`c-ok`・`c-ng`・`c-mu` を重ねる |
| `rule({ x1, y1, x2, y2 })` | 区切り線 |

`figure.mjs` は次の場合に例外を投げる。図を書き出す前に崩れが分かる。
- 部品が `viewBox` の外に出る
- 部品どうしが重なる（`frame` の中に置いた部品は除く）
- 文字が箱・札・マスに収まらない
- `title` か `height` が無い

例外が出たら、文言を縮めるか位置を動かす。`figure.mjs` で描けない形は SVG を直接書いてよい。その場合も class と検査は同じ。

## 文言

- 箱の見出しは読み手に見える言葉で書く。変数名や関数名は `sub` か `chip` に回す。
- 矢印の `label` は短い動詞（「渡す」「選ぶ」「読む」）。条件は `[…の時]` で付ける。
- 縦書き（`writing-mode`）は使わない（`figure-forbidden` で落ちる）。
- URL の `&` は `&amp;` と書く。`figure.mjs` の部品はエスケープする。

## 大きさ

- `viewBox` の幅は 760。高さは中身に合わせる。
- 座標と大きさは 4 の倍数にそろえる。
- 文字は 12px（`ts`・`tm`）と 14px（`t`）だけ。
- カードの幅が 600px を切ると、図は縮まずに横スクロールになる。

## 検査（`check-decision.mjs`）

| code | 落ちる時 |
|:---|:---|
| `figure-orphan` | 同じ ID の `<ID>.md` が無い |
| `figure-no-svg` | `viewBox` 付きの `<svg>` が無い |
| `figure-bare-amp` | エスケープしていない `&` がある |
| `figure-inline-color` | `fill`・`stroke`（`none` 以外）・`style` を直接書いた |
| `figure-forbidden` | `<script>`・`writing-mode`・`on…=` がある |
| `figure-duplicate-id` | 同じ `id` を別の図でも使った。1 ページに並ぶので、id は DECISION の ID で始める（`figure.mjs` は自動で付ける） |
| `figure-unknown-item` | 図の中の項目番号（R9 など）が DECISION に無い |

## 確かめ方

検査と `figure.mjs` の例外が通っても、見た目は撮って確かめる。ライトとダーク、900px と 390px の 4 枚を見る。

```bash
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
for t in light dark; do
  (printf '<!doctype html><html data-theme="%s"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">' $t; cat <page.html>) > <scratchpad>/page-$t.html
  "$C" --headless=new --disable-gpu --hide-scrollbars --window-size=900,6000 --screenshot=<scratchpad>/page-$t-900.png "file://<scratchpad>/page-$t.html"
  printf '<!doctype html><body style="margin:0"><iframe src="page-%s.html" width="390" height="6000" style="border:0"></iframe>' $t > <scratchpad>/phone-$t.html
  "$C" --headless=new --disable-gpu --hide-scrollbars --window-size=500,6000 --screenshot=<scratchpad>/page-$t-390.png "file://<scratchpad>/phone-$t.html"
done
```

- Chrome の headless は窓を約 500px より狭くできない。390px は iframe で包んで撮る。
- ページは Google Fonts を読む。network が無いとシステムのフォントで描かれ、文字の幅が変わる。撮る時は network につながった状態で撮る。
- 長いページは `sips -c <高さ> <幅> --cropOffset <y> 0` で切ってから読む。

見ること:
- 凡例と説明文が無くても、文字だけで図が読める
- 図の kind と項目番号が、DECISION の RULE と食い違っていない
- 文字の重なり・はみ出しが無い（`figure.mjs` を使わずに書いた部分は特に）

直すのは `<ID>.figure.html`（か、それを書き出す script）で、生成したページは直さない。
