# 台帳の場所と書き込み方

retrospective・decision・ledger-recall の 3 つの skill が共有する手順。台帳は 1 つのフォルダ（以下 `<ROOT>`）にまとまっている。

```
<ROOT>/
├── retrospectives/   # retrospective skill が書く（glossary/・insights/・history.tsv・RETRO）
└── decisions/        # decision skill が書く（DECISION・README.md・早見表 CLAUDE.md）
```

`<retro-dir>` は `retrospective` skill のフォルダ。呼び出す skill の手順の中で `<kind>` は `retro` か `decision`。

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

同じ repo の worktree はどれも同じ `<ROOT>` になる。出力の `root:`・`retrospectives:`・`decisions:` を使う。`--cwd` の path が消えている（worktree を片付けた後など）と止まるので、同じ repo の残っている checkout を渡す。

## 2. 書き込み方を決める

- `ledger-repo: none` なら `<ROOT>` に直接書く（直接モード）。
- `ledger-repo` に repo が出て、その repo に `origin` の remote があれば（`git -C <ledger-repo> remote get-url origin`）、ユーザーに「`<base-branch>` から branch を切って PR にする（PR モード）」か「直接書く」かを聞く。`base-branch` は `origin/HEAD` が無い repo では今の branch になるので、質問に branch 名を出して確かめる。
- `origin` が無ければ直接モード。

読むだけの時（decision の議論中、ledger-recall）はモードを決めず、`<ROOT>` をそのまま読む。

## 3. 台帳が無い時

`retrospectives:` か `decisions:` が `missing` なら、書き込む場所（直接モードは `<ROOT>`、PR モードは 4 の worktree の中の同じ相対位置）をユーザーに示し、了承を得てから作る。

```bash
node <retro-dir>/scripts/init.mjs <ROOT>
```

`retrospectives/glossary/` に基本の activity、`decisions/` に記法を決めている DECISION と早見表が入る。既にあるものは上書きしない。

## 4. PR モードの準備

`<BASE>` は 2 で確かめた branch、`<LEDGER_REPO>` は `ledger-repo`。元の checkout には書かない（init もしない）。

1. `git -C <LEDGER_REPO> fetch origin <BASE>`
2. 前の作業が残っていないか確かめる: `git -C <LEDGER_REPO> worktree list | grep "/<kind>-"` と `gh pr list --search "head:<kind>/" --state open`。見つかった worktree ごとに、PR の状態（`gh pr list --state all --head <branch>`）と `git -C <worktree> status --short` を見る。PR が merge 済みで未 commit の変更が無ければ `git -C <LEDGER_REPO> worktree remove <worktree>` で消して進む。それ以外は前の作業が途中なので、先に片付けるようユーザーに頼む。
3. worktree を作る:
   ```bash
   git -C <LEDGER_REPO> worktree add -b <kind>/<YYYY-MM-DD>-<slug> <LEDGER_REPO>/.claude/worktrees/<kind>-<slug> origin/<BASE>
   ```
4. 以降の `<ROOT>` は、この worktree の中の同じ相対位置に読み替える（例: `<LEDGER_REPO>/.agent-ledger` → `<worktree>/.agent-ledger`）。
5. 書き終えたら worktree で commit し、PR を出す（PR を作る skill があればそれで、無ければ `gh pr create --base <BASE>`）。merge はユーザーが行う。merge 後に `git -C <LEDGER_REPO> pull` と `git -C <LEDGER_REPO> worktree remove <worktree>` を案内する。

直接モードでは commit しない。書き込んだ path を伝えて終える。
