# decisions

設計の決定を、記号のかわりに大文字の英単語で書いた DECISION として 1 件 1 ファイルで残す台帳。書き方の約束そのものも、ここの DECISION で決めている（`block-words`・`symbol-words` など）。最初に入っている DECISION は記法の初期値で、そのまま直して育ててよい。

作る・直すときは `decision` skill を使う。

## ファイル

- `<ID>.md`: DECISION 1 件。中身は frontmatter と ```` ```text ```` の囲み 1 つ。ファイル名は frontmatter の `id` と同じ。書き方は `decision-frontmatter`。
- `<ID>.figure.html`: その DECISION の概念図（任意）。ページではカードの見出しの直後に出る。書き方は `decision` skill の `references/figures.md`。
- frontmatter の `status` は `proposed` / `agreed` / `superseded`。agreed のときだけ `agreedBy`・`agreedOn` を書く。関係は `partOf` / `related` / `dependsOn` / `replaces`。

## 記法を決めている DECISION

AI が DECISION を読むときの早見表 `CLAUDE.md`（`AGENTS.md` はその symlink）は、次の DECISION の DEFINE・AVOID・RULE から生成する。早見表は手で直さない。

- `decision-frontmatter`
- `decision-as-record-unit`
- `decision-id-slug`
- `reserved-words-uppercase`
- `block-words`
- `premise-heading`
- `theorem-for-derived-claims`
- `strength-words`
- `symbol-words`
- `proof-format`
- `avoided-words`
- `ledger-recall`
- `decision-informed-by`

## 下書き・ページ・台帳化

このフォルダに書くのは、ユーザーが台帳化を許可した DECISION だけ。議論中の DECISION は台帳の外の下書き（`decision` skill の `<home>/decisions/<YYYY-MM-DD>-<slug>/`。repo の外）に置き、その作業だけのページを下書きから生成して議論する。手順は `decision` skill。

ページは生成物で、HTML は手で直さない。
