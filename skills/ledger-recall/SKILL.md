---
name: ledger-recall
description: Use at the start of a piece of work, and again when the work switches to a different kind, to load what past retrospectives learned about that kind of work (PR review, naming, implementation, UI design, or any activity in the retrospective glossary) before deciding how to proceed. Also use when the user asks what we learned or decided about an activity, a term, or an id, or wants to search the glossary, insights and DECISIONs of the retrospective ledger. Read-only; never edits the ledgers.
license: MIT
---

# Ledger recall

retrospective skill が育てる台帳を 1 つの script で読み出し、判断に使う。

| 台帳 | 中身 | 書くのは |
|:---|:---|:---|
| `<ROOT>/retrospectives/glossary/` | 用語（term）と作業の種類（activity） | retrospective skill |
| `<ROOT>/retrospectives/insights/` と `history.tsv` | 過去の作業から学んだ insight と、その採点・出どころのログ | retrospective skill |
| `<ROOT>/decisions/` | 合意して記録した DECISION（`decision` skill が同じフォルダに入っている時だけ読む） | decision skill |

`<skills-dir>` はこの SKILL.md の 1 つ上のフォルダ。script は `retrospective`（と、あれば `decision`）の parser を使うので、同じフォルダに入れておく。

`<ROOT>` の探し方は `<skills-dir>/retrospective/LEDGER.md` の 1 と同じで、cwd から決まる。出力 1 行目の `ledger:` が意図した場所でない時は、環境変数 `AGENT_LEDGER_DIR` か repo の `.agent-ledger.json` で指定する（`--dir <retrospectives のフォルダ>` でも渡せる）。台帳がまだ無い時は exit 2 で止まる（retrospective skill を 1 回実行すると作られる）。

## 引き方

```bash
node <skills-dir>/ledger-recall/scripts/recall.mjs <option>
```

| option | 出すもの |
|:---|:---|
| （なし） | activity の一覧と、それぞれの有効な insight の数 |
| `--activity <id>,...` | その activity と上位（`broader`）の activity の insight。直接付いた insight が先、`確認済み` が先 |
| `--about <term-id>,...` | 用語の定義と祖先（`partOf` / `broader`）、その用語か祖先を `about` に持つ insight と DECISION。`--activity` と一緒なら insight をその activity で絞る |
| `--id <id>` | どの台帳の id でも、その記録と、出ていく関係・入ってくる関係。insight なら `history.tsv` の出来事ごとの数と直近 5 行 |
| `--grep <語>` | 3 つの台帳の全文検索。用語は別名（`altLabel` / `hiddenLabel`）でも当たる。`--activity` と一緒なら insight の `when` / `do` / `because` だけを探す |
| `--list` | 有効な insight を 1 行ずつ（id・状態・activity・do）。直近 3 回の採点が `場面なし` の insight には印が付く |
| `--all` | 読み出しから外した insight（encode 済み・アーカイブ）と superseded の DECISION も出す |
| `--here` | PR モードの worktree の中から、その worktree の台帳を読む（無いと main checkout の台帳を読む） |
| `--root <path>` / `--dir <path>` | 台帳の場所を直接渡す（`--root` は `<ROOT>`、`--dir` は `<ROOT>/retrospectives`） |

存在しない activity・用語・id、知らない option、値の無い option を渡すと exit 2 で止まる。script は Node.js 22 以上で動く。

insight の状態（仮説・確認済み・アーカイブ候補・encode 済み・アーカイブ）は `history.tsv` から導く。`history.tsv` は全部読まない。1 件の出来事は `--id` で見る。

## 作業を始める時（insight を当てはめる）

1. これからする作業の activity を決める。1 つの作業に複数付けてよい。一覧は option なしで出る。
2. activity を渡して insight を引く。扱う用語が分かっていれば `--about <term-id>` も付ける。
3. 出た insight ごとに、`when` が今の状況に当てはまるかを判断する。当てはまるものは `do` に従う。
4. ユーザーへの最初の返信で、当てはめた insight の id を 1 行で示す（例: 「insight: pr-ui-screenshot-first を適用」）。`do` に従わないと決めた時は、その id と理由を書く。次の retrospective はこの記録を見て採点する。
5. 作業の途中で activity が変わったら（例: 実装からレビュー対応へ）、1 から繰り返す。

## 決めたことを確かめる時（DECISION を読む。decision skill を入れている時だけ）

- 用語について決めたことは `--about <term-id>`、id が分かっていれば `--id <id>`、言葉しか分からなければ `--grep <語>` で探す。
- DECISION を読む前に、`decisions/CLAUDE.md`（記法の早見表）を読む。DECISION の大文字の語は、早見表の定義どおりに読む。
- status が proposed の DECISION は、まだ変わりうる。superseded のものは、`--id` の `in` に `replaces` で出る DECISION（置き換えた側）を読む。

## やらないこと

- 台帳のファイルを編集しない。insight と用語は retrospective skill、DECISION は decision skill が書く。
- `アーカイブ候補` の insight は参考に留め、従うかどうかは状況で決める。
