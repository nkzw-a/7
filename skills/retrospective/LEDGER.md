# 台帳の場所と書き込み方

retrospective・decision・ledger-recall の 3 つの skill が共有する手順。台帳は 1 つのフォルダ（以下 `<ROOT>`）にまとまっている。

```
<ROOT>/
├── retrospectives/   # retrospective skill が書く（glossary/・insights/・history.tsv・RETRO）
└── decisions/        # decision skill が書く（DECISION・README.md・早見表 CLAUDE.md）
```

`<retro-dir>` は `retrospective` skill のフォルダ。script は Node.js 22 以上で動く（`node --version` で確かめる。古いと `Map.groupBy is not a function` で落ちる）。呼び出す skill の手順の中で `<kind>` は `retro` か `decision`。

## 1. 場所を決める

対象の作業の cwd を渡す（振り返りなら transcript の `cwd`、決定なら今の cwd）。

```bash
node <retro-dir>/scripts/where.mjs --cwd <cwd>
```

探す順は次のとおりで、最初に見つかったものを使う。

1. `--root <path>`
2. 環境変数 `AGENT_LEDGER_DIR`
3. repo の main worktree 直下の `.agent-ledger.json` の `dir`（repo root からの相対か絶対 path）
4. repo の main worktree 直下の `.agent-ledger/`
5. repo の外なら `~/.agent-ledger/`

同じ repo の worktree はどれも同じ `<ROOT>` になる。出力の `root:`・`retrospectives:`・`decisions:` を使う。`relative:` は repo root から見た `<ROOT>` の位置。`--cwd` の path が消えている（worktree を片付けた後など）と止まるので、同じ repo の残っている checkout を渡す。

`AGENT_LEDGER_DIR`・`--root`・`.agent-ledger.json` の相対 path は、それぞれ `--cwd`・`--cwd`・repo root から解決する。`~/` はホームフォルダになる。

### 台帳の持ち方

| 持ち方 | 設定 | 台帳 |
|:---|:---|:---|
| repo ごとに分ける（既定） | なし | 各 repo の `.agent-ledger/`。repo の外で作業した分は `~/.agent-ledger/` |
| 全 repo で 1 つの台帳にする | 環境変数 `AGENT_LEDGER_DIR=~/ledger` など（shell の設定に書く） | どの repo・フォルダから使っても同じ台帳 |
| 一部の repo だけ別の場所にする | その repo の root に `.agent-ledger.json`（`{"dir": "~/ledger"}` など）。repo に commit したくなければ `.git/info/exclude` に足す | その repo だけ指定の台帳、他は既定 |

- 1 つの台帳を複数の repo で使うと、glossary・insight・DECISION も全 repo で共有になる。repo 固有の用語は `scopeNote` か定義に、どの repo の用語かを書く。
- RETRO のファイル名は `YYYY-MM-DD-<slug>.md` なので、共有の台帳では slug に repo 名を入れて重ならないようにする（例: `2026-01-15-web-checkout-redesign`）。
- 共有の台帳を git の repo にすると、別の PC への持ち運びと履歴が残る。その repo に `origin` があれば 2 の PR モードも選べる。PR モードの worktree はその台帳の repo の中に作られる。
- 同じ台帳に 2 つのセッションが同時に書き込むと、`history.tsv` の行の順が混ざりうる。同時に retrospective を回さない。

## 2. 書き込み方を決める

- `ledger-repo: none` なら `<ROOT>` に直接書く（直接モード）。
- `ledger-repo` に repo が出て、その repo に `origin` の remote があれば（`git -C <ledger-repo> remote get-url origin`）、ユーザーに「`<base-branch>` から branch を切って PR にする（PR モード）」か「直接書く」かを聞く。`base-branch` は `origin/HEAD` が無い repo では今の branch になるので、質問に branch 名を出して確かめる。
- `origin` が無ければ直接モード。

読むだけの時（decision の議論中、ledger-recall）はモードを決めず、`<ROOT>` をそのまま読む。

## 3. 台帳が無い時

`retrospectives:` か `decisions:` が `missing` なら、書き込む場所をユーザーに示し、了承を得てから作る。書き込む場所は、直接モードなら `<ROOT>`。PR モードなら、次の 4 で作る worktree の中の `<ROOT>` で、4 を済ませてから作る。

```bash
node <retro-dir>/scripts/init.mjs <ROOT>
```

`retrospectives/glossary/` に基本の activity、`decisions/` に記法を決めている DECISION と早見表が入る。既にあるファイルは上書きしない（`decisions/` に足りないファイルだけを足す）。

## 4. PR モードの準備

`<BASE>` は 2 で確かめた branch、`<LEDGER_REPO>` は `ledger-repo`。元の checkout には書かない（init もしない）。

1. `git -C <LEDGER_REPO> fetch origin <BASE>`
2. 前の作業が残っていないか確かめる: `git -C <LEDGER_REPO> worktree list | grep "/<kind>-"`。見つかった worktree ごとに、branch が `<BASE>` に merge 済みか（`git -C <LEDGER_REPO> branch --merged origin/<BASE>`、GitHub なら `gh pr list --state all --head <branch>` でも見られる）と、`git -C <worktree> status --short` を見る。merge 済みで未 commit の変更が無ければ `git -C <LEDGER_REPO> worktree remove <worktree>` で消して進む。それ以外は前の作業が途中なので、先に片付けるようユーザーに頼む。
3. worktree を作る。置き場所の `.claude/worktrees/` が git に無視されていなければ、`.git/info/exclude` に足す（repo には commit しない）:
   ```bash
   git -C <LEDGER_REPO> check-ignore -q .claude/worktrees/x || echo '.claude/worktrees/' >> "$(git -C <LEDGER_REPO> rev-parse --git-common-dir)/info/exclude"
   git -C <LEDGER_REPO> worktree add -b <kind>/<YYYY-MM-DD>-<slug> <LEDGER_REPO>/.claude/worktrees/<kind>-<slug> origin/<BASE>
   ```
4. 以降は worktree の中で作業する。script は worktree を cwd にして `--here` を付けて呼ぶと、main checkout ではなく worktree の中の `<ROOT>` を使う（`where.mjs --cwd <worktree> --here`、`recall.mjs --here`）。decision の script には `--ledger <worktree>/<relative>/decisions` のように、worktree の中の path を渡す。`--here` を付け忘れると main checkout の台帳を読み書きするので、`where.mjs --here` の `root:` が worktree の下を指すことを確かめてから進む。
5. 書き終えたら worktree で commit して push し、PR を出す。PR を作る skill があればそれで、無ければ GitHub は `gh pr create --base <BASE>`、それ以外のサービスはその画面か CLI で作る。merge はユーザーが行う。merge 後に `git -C <LEDGER_REPO> pull` と `git -C <LEDGER_REPO> worktree remove <worktree>` を案内する。

直接モードでは commit しない。書き込んだ path を伝えて終える。
