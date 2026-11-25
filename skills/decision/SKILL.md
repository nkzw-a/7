---
name: decision
description: Use when the user wants to settle a design, implementation policy, or scope with you before implementing. Drafts DECISIONs (uppercase-keyword, proof-style records) outside the ledger, generates one Artifact page per task to discuss them, and writes them into the decision ledger (<ROOT>/decisions/) only after the user approves each one. Also use when the user comments on or annotates that page, says a DECISION is agreed, or asks to record DECISIONs in the ledger.
license: MIT
---

# Decision

ユーザーと議論して決めたことを DECISION として残す。流れは 3 段。

| 段 | 置き場所 | すること |
|:---|:---|:---|
| 下書き | `<home>/decisions/<YYYY-MM-DD>-<slug>/<ID>.md`（台帳の外） | 議論しながら書く・直す |
| 議論 | 下書きから生成した、この作業だけの Artifact | ユーザーが読んでコメント・annotate する |
| 台帳化 | `<ROOT>/decisions/<ID>.md` | ユーザーが許可した ID だけを写す（PR か直接か） |

Artifact は生成物で、議論の場。台帳に書くのは、ユーザーがその ID について台帳化を許可した後だけ。

`<home>` は使っている agent の設定フォルダ（Claude Code なら `${CLAUDE_CONFIG_DIR:-~/.claude}`、Codex なら `${CODEX_HOME:-~/.codex}`。それ以外はユーザーに聞く）。下書きと生成したページは repo の外のここに置く。

`<skill-dir>` はこの SKILL.md があるフォルダ。script は Node.js 22 以上で動く。`retrospective` と `ledger-recall` の skill を同じフォルダに入れておく（台帳の場所の解決と insight の読み出しに使う）。

## 書き方の正本

書き方は台帳の DECISION 自体が決めている。DEFINE・AVOID・RULE は台帳の `CLAUDE.md`（`AGENTS.md` はその symlink）に生成してあるので、書く前にそれを読む。根拠まで要るときは次の DECISION を開く（ID はファイル名）。

| ID | 決めていること |
|:---|:---|
| `decision-as-record-unit` | 記録の単位を DECISION と呼ぶ |
| `decision-id-slug` | 見出し行は意図の 1 文、ID は英語の slug |
| `reserved-words-uppercase` | 予約語はすべて大文字。小文字の英単語は地の文 |
| `block-words` | ブロックの語（PREMISE・RULE・THEOREM・REJECTED など） |
| `premise-heading` | 前提は PREMISE の下に FACT（SOURCE 付き）か CONJECTURE（VERIFY BY 付き） |
| `theorem-for-derived-claims` | 導かれる保証は THEOREM。強さの語を付けない |
| `strength-words` | MUST / MUST NOT / SHOULD / SHOULD NOT / MAY |
| `symbol-words` | 記号のかわりの語（FOR ALL・IMPLIES・OLD など） |
| `proof-format` | PROOF は番号付きの階層と BY |
| `avoided-words` | 使わない語と別名 |
| `decision-frontmatter` | id・status・合意・関係（`partOf` / `related` / `dependsOn` / `replaces`）は frontmatter に書き、囲みには書かない |
| `ledger-recall` | 対象の用語を frontmatter の `about` に glossary の term の id で書く。読み出しは `ledger-recall` skill |
| `decision-informed-by` | 判断を変えた insight を frontmatter の `informedBy` に insight の id で書く |

status が proposed のものは、まだ変わりうる。

## 準備

1. 台帳（以下 `<ledger>`）を決める。`<skill-dir>/../retrospective/LEDGER.md` の 1 を実行し、出力の `decisions:` を `<ledger>` にする。`missing` なら LEDGER.md の 3 で作ってよいか聞く（記法を決めている DECISION と早見表が入る）。書き込み方（PR か直接か）は 9 の台帳化の時に決める。
2. この作業の下書きフォルダ（以下 `<draft>`）`<home>/decisions/<YYYY-MM-DD>-<slug>/` と、ページの名前（`--title`）を決める。日付は作業を始めた日、slug は作業の内容。前の作業の下書きを続けるときは、そのフォルダを使う。
3. 台帳を検査して、今の件数と問題が無いことを見る。
   ```bash
   node <skill-dir>/scripts/check-decision.mjs <ledger>
   ```

## 進め方

### 1. insight を読み出す

事実を集める前に、決める作業で効いた過去の insight を引く。`--activity` には `decision-recording` と、決める対象の作業の activity（実装の方針なら `implementation`、画面なら `ui-design` など）を並べる。決める対象の用語が glossary にあれば、`--about` は別に引く（`--activity` と一緒に渡すと、その activity の insight に絞られてしまう）。

```bash
node <skill-dir>/../ledger-recall/scripts/recall.mjs --activity decision-recording,<対象の activity>
node <skill-dir>/../ledger-recall/scripts/recall.mjs --about <term-id>
```

- 出た insight ごとに `when` が今に当てはまるかを判断し、当てはまるものは `do` に従う。
- ユーザーへの最初の返信で、当てはめた insight の id を 1 行で示す（例: 「insight: annotate-check-own-last-diff を適用」）。従わないと決めた insight は id と理由を書く。次の retrospective はこれを見て採点する。

### 2. 事実を集める

コード・仕様書・ADR・Web から集める。事実はユーザーに聞かない。調べている間も、その事実に依存しない問いは先に進める。

### 3. 決めることを問う

決めることを、前提が決まったものから順に並べる。1 回に聞くのは、前提がすべて決まっている問いだけ。

- 1 問に 1 つの選択。推奨を先頭に置き、理由を 1 文付ける。
- 選択肢には、その選択で書いた DECISION の実際の数行を preview として付ける。
- AskUserQuestion が使えればそれで聞く。無ければ番号付きの問いを本文に書き、「yes なら推奨を採用」と添える。
- ユーザーの答えが問いへの答えでなく質問や別の指摘なら、先にそれに答える。

### 4. 下書きを書く

`<draft>/<ID>.md` に書く。台帳には書かない。

- 1 ファイルに 1 つの意図。半分だけ単独で合意できそうなら 2 件に分ける。
- 新しいものは frontmatter を `status: proposed` で書く。
- 台帳にある DECISION を直すときは、台帳のファイル（`<ID>.md` と、あれば `<ID>.figure.html`）を `<draft>` に写してから直す。
- DEFINE・RULE に書くのは、ユーザーと議論したことだけ。議論していない概念を定義しない（必要なら OPEN か NON-GOAL に置く）。
- 出典のある前提は FACT + SOURCE、確かめていない前提は CONJECTURE + VERIFY BY。会話で決まったことの出典は `SOURCE <日付> のユーザーとの議論`。
- 却下した案には、具体的な 1 件の COUNTEREXAMPLE を付ける。
- ID は一度付けたら変えない。台帳にある ID と同じ ID は、その DECISION を直すときだけ使う。
- 本文で他の DECISION の定義や結論を使ったら、frontmatter の `dependsOn` に書く。`partOf`・`related` はユーザーと決めたものだけ張る（`decision-frontmatter`）。関係の先は台帳か `<draft>` にある ID にする。
- 1 で読み出した insight のうち、その DECISION の判断を実際に変えたものだけを frontmatter の `informedBy` に書く（`decision-informed-by`）。読み出しただけの insight は書かない。
- その DECISION が決めている対象の用語があれば、frontmatter の `about` に glossary の term の id を書く（`ledger-recall`）。glossary に無い用語は指さない。用語を足すのは retrospective skill の役目。
- 文だけでは読み取りにくい DECISION（流れ・今と決定後の差・組み合わせの表・持ち主の移動など）には、概念図を `<draft>/<ID>.figure.html` に書く。ユーザーに図を求められたら全件に書く。書き方は [references/figures.md](references/figures.md)。図は RULE の言い換えで、DECISION に無いことを図に足さない。

### 5. 検査・生成・公開

```bash
node <skill-dir>/scripts/check-decision.mjs <draft> --ledger <ledger>
node <skill-dir>/scripts/render.mjs --dir <draft> --ledger <ledger> --title "<ページの名前>" \
  --out <home>/docs/decisions/<YYYY-MM-DD>-<slug>.html
```

- 検査が 0 件になるまで直してから生成する。`--ledger` を付けると、台帳にある DECISION への関係も検査する。
- ページには `<draft>` の DECISION だけが載る。関係の先が台帳にしかない DECISION と、`informedBy` の insight は、ページ最下部の「参照」に出て、header の id からリンクで飛べる。
- 生成したページを scratchpad にコピーし、Artifact ツールで公開する。作業の最初の公開は新しい Artifact にする（`url` を渡さない）。同じ作業の中で直したら、同じ scratchpad のファイルを公開し直して URL を保つ。
- 前の作業の Artifact を更新し続けない。前の作業のページに付いたコメントに応えるときだけ、そのページの URL に公開する。
- Artifact ツールが無い環境では、生成先のファイルのパスをユーザーに伝える。
- Orca で annotate するときは、生成先のローカルファイルを Orca のブラウザで開くよう伝える。claude.ai の Artifact は中身を iframe（`#frame-content`）で表示するので、Orca の annotate は iframe 全体しか指せない。Artifact では claude.ai のコメントを使う。
- ページの HTML は手で直さない。直すのは下書きのファイル（`<ID>.md` と `<ID>.figure.html`）だけ。図を足すときも、生成したページに差し込まず、`<ID>.figure.html` を書いて生成し直す。
- 図を足した・直したときは、生成したページをライトとダーク、900px 幅と 390px 幅で撮り、凡例と説明文が無くても読めること、図が RULE と食い違っていないこと、文字の重なり・はみ出しが無いことを目で確かめてから公開する（references/figures.md の「確かめ方」）。

### 6. フィードバックを反映する

Orca の annotate や Artifact のコメントは、行の要素を指して届く。

| selector の id | 下書きでの場所 |
|:---|:---|
| `#<ID>` / `#<ID> > header` | ファイル `<ID>.md` 全体、または見出し行 |
| `#<ID>-fig` とその中の要素 | `<ID>.figure.html`（図の中の文言から、どの部品かを探す） |
| `#<ID>-R1`・`-P2`・`-T1`・`-X1`・`-O1` | `<ID>.md` の、その番号で始まる最初の行 |
| `#<ID>-2.1` | PROOF のステップ 2.1 の行 |
| `#<ID>-L12` | 囲みの中の 12 行目 |

直したら 5 をやり直し、何を直したかを 1〜2 文で返す。

### 7. 置き換えと削除

- proposed の DECISION は、そのまま直す。ユーザーが削除と言えば下書きのファイルを消す（参照している DECISION があれば先に伝える）。
- agreed の DECISION の RULE を別の DECISION で置き換えるときは、元の DECISION も `<draft>` に写し、その行を消して NOTE に「元の文・置き換え先の ID・日付」を移す。元の場所に注記付きで残さない。
- 置き換えた側の frontmatter の `replaces` に元の ID を書く。RULE がすべて置き換わったら、元の `status` を `superseded` にする。

### 8. 合意

- frontmatter を `status: agreed`・`agreedBy`・`agreedOn` にするのは、ユーザーがその DECISION について合意を明言したときだけ。「書き方は良さそう」のような全体への感想は合意ではない。迷ったら、どの DECISION を agreed にするかを聞く。

### 9. 台帳化（ユーザーの許可の後だけ）

1. 下書きの ID ごとに、台帳に書くかをユーザーに聞く。返事は ID ごとに「記録する / しない」。合意（8）と台帳化の許可は別に聞く。proposed のまま記録するかもユーザーが決める。
2. LEDGER.md の 2 で書き込み方を決める。PR モードなら LEDGER.md の 4 を `<kind>` = `decision` で実行し、`<ledger>` を worktree の中の同じ相対位置に読み替える。許可された ID だけを書き込む。
   ```bash
   node <skill-dir>/scripts/record.mjs <draft> --ledger <ledger> --ids <許可された ID>,...
   ```
   `<ID>.figure.html` があれば一緒に写る。書き込んだ後の台帳が検査を通らなければ、何も変えずに止まる。許可されていない下書きに依存している時がそれにあたるので、その ID も許可を取るか、下書きを直す。
3. 記法を決めている DECISION（README の「記法を決めている DECISION」）を足したら、README の一覧にも足して早見表を作り直す。`CLAUDE.md` は手で直さない。
   ```bash
   node <skill-dir>/scripts/notation.mjs --dir <ledger>
   ```
4. PR モードなら LEDGER.md の 4-5 のとおり commit して PR を出す。本文には、記録した ID と status、記録しなかった ID、この作業の Artifact の URL を書く。merge はユーザーが行う。直接モードなら書き込んだ path を伝える。
5. 記録しなかった下書きは `<draft>` に残す。

## やらないこと

- ユーザーの許可なしに台帳に書く。
- ページの HTML を手で直す。
- PR モードで元の checkout に書く。
- 議論していない語を DEFINE・RULE に足す。

## 完了条件

- `check-decision.mjs <draft> --ledger <ledger>` が 0 件。
- この作業の下書きだけのページを公開し、その URL を返信に書いた（または生成先のパスを伝えた）。
- 新しく agreed にしたものは、ユーザーの明言を根拠にしている。
- 台帳に書いたものは、ID ごとのユーザーの許可を根拠にしている。
- 最初の返信に、当てはめた insight の id を書いた（当てはまるものが無ければ「insight: なし」）。
- 返信に、触った DECISION の id と status、台帳に書いたかどうかを書いた。

## script の検査を変えたとき

```bash
node <skill-dir>/scripts/check-decision.mjs --self-test
```

`scripts/fixtures/` の各ファイルは、ファイル名の検査コードで必ず落ちる。台帳全体を見る検査（`partof-cycle` など）の fixture は、同じ名前のフォルダに複数のファイルを置く。検査を足したら、落ちる fixture も 1 つ足す。
