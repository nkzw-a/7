---
id: decision-frontmatter
status: proposed
dependsOn: [decision-as-record-unit]
replaces: [block-words, decision-id-slug]
---

```text
DECISION 識別子・状態・他の DECISION との関係は frontmatter に書き、本文には書かない

DEFINE
  partOf    MEANS この DECISION が、指す先の DECISION の一部であること。指す先が全体
  related   MEANS 上下のない関連。どちらの側から見ても同じ意味
  dependsOn MEANS この DECISION が、指す先の DECISION の定義か結論を使っていること
  replaces  MEANS この DECISION が、指す先の DECISION の RULE の一部か全部を置き換えたこと

PREMISE
  P1 FACT  ユーザーは、関係を見るために本文の SOURCE・BY を読みに行く形を避けたいと言った。
           frontmatter に置くべきものは frontmatter に置き、ページではカードの header に出す。
           同じ値を 2 か所に書いて検査で合わせる形は無駄とした
           SOURCE 2026-11-18 のユーザーとの議論
  P2 FACT  retrospective の glossary は frontmatter に id と関係
           （partOf・related・dependsOn・broader）を書いている
           SOURCE ~/.agents/skills/retrospective/SKILL.md

RULE
  R1 MUST      ファイルの先頭に --- で囲んだ frontmatter を置き、その後に ```text の囲みを 1 つ置く
  R2 MUST      frontmatter に id と status を書く。id はファイル名と同じ slug にする
  R3 MUST      status は proposed / agreed / superseded のどれかにする
  R4 MUST      status が agreed のときだけ、agreedBy に合意した人、agreedOn に合意した日付（YYYY-MM-DD）を書く
  R5 MAY       partOf・related・dependsOn・replaces を [<ID>, ...] で書く
  R6 MUST NOT  frontmatter に書く項目を、囲みの中にも書く（囲みの 1 行目は DECISION の見出し行）
  R7 MUST      関係の先は、台帳にある DECISION の ID にする
  R8 MUST      related は片側のファイルにだけ書き、同じ 2 件を partOf と related の両方で結ばない
  R9 MUST NOT  partOf をたどって自分に戻る
  R10 MUST     status を superseded にした DECISION は、置き換えた DECISION の replaces に入れる
  R11 SHOULD   本文で定義か結論を使っている DECISION は、dependsOn に書く

SCENARIO DECISION を合意する
  GIVEN ユーザーが proposed の DECISION について合意を明言した
  WHEN  合意を記録する
  THEN  frontmatter を status: agreed・agreedBy・agreedOn に変え、囲みの中は変えない

REJECTED
  X1 囲みにも ID 行・STATUS 行を残し、frontmatter と同じ値かを検査で確かめる
     COUNTEREXAMPLE  合意のたびに frontmatter と STATUS 行の 2 か所を直すことになる（P1）
  X2 dependsOn を書かず、本文の SOURCE・BY から引く
     COUNTEREXAMPLE  avoided-words が何に依存するかを知るには、本文の R2 の表まで読む必要がある（P1）
  X3 broader（is-a）を足す
     COUNTEREXAMPLE  「strength-words は reserved-words-uppercase の一種」は意味が通らない。決定の間にあるのは一部・関連・依存・置き換え
  X4 status を agreed (<人>, <日付>) の 1 つの文字列で書く
     COUNTEREXAMPLE  合意した人で絞り込むとき、文字列を分解し直す必要がある

NON-GOAL
  囲みだけを Slack などに貼って読ませること。共有は台帳から生成したページ（Artifact）で行う

NOTE
  decision-id-slug の R2 と、block-words の R1 の一覧のうち ID・STATUS の 2 行を置き換えた
  dependsOn は検査で本文と突き合わせない（P1）
```
