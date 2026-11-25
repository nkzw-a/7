---
id: ledger-recall
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
dependsOn: [decision-frontmatter]
---

```text
DECISION 用語・insight・DECISION の 3 つの台帳を、1 つの skill と 1 つの script で引く

DEFINE
  about MEANS その記録が対象にしている用語。glossary の inScheme: term の id で指す

PREMISE
  P1 FACT  insight は frontmatter の about で glossary の term を指し、insight-recall は
           insights.mjs の --activity・--about で insight だけを引いている
           SOURCE ledger-recall に統合する前の insight 読み出し skill の SKILL.md（削除済み）
  P2 FACT  DECISION は frontmatter に id・status と、DECISION どうしの関係を持つが、用語は指していない
           SOURCE decision-frontmatter
  P3 FACT  DECISION を 1 件だけ読ませると、別の DECISION で決めた記法の意味（MUST NOT の例外の有無など）を
           haiku・sonnet とも答えられなかった。早見表を一緒に読ませると 9 問すべてに正解した
           SOURCE 2026-11-18 の小テスト
  P4 FACT  ユーザーは、3 つの台帳を 1 つの skill で引き、insight-recall をその 1 つの引き方として取り込み、
           DECISION から用語を about で指す形を選んだ
           SOURCE 2026-11-18 のユーザーとの議論

RULE
  R1 MAY       DECISION の frontmatter の about に、glossary の term の id を [<id>, ...] で書く
  R2 MUST      about の先は glossary にある inScheme: term の id にする
  R3 MUST      3 つの台帳の読み出しは ledger-recall skill の recall.mjs で行い、insight-recall skill は消す
  R4 MUST      recall.mjs は次の 4 つの引き方を持つ

    --activity <id>,...   insight を activity とその broader の祖先で引く（insight-recall と同じ）
    --about <term-id>     用語の定義と partOf・broader の祖先、その用語か祖先を about に持つ insight と DECISION
    --id <id>             どの台帳の id でも、その記録と、出ていく関係・入ってくる関係
    --grep <語>           3 つの台帳の全文検索

  R5 MUST      DECISION を読み出すときは、台帳の CLAUDE.md（記法の早見表）も一緒に読ませる
  R6 MUST NOT  recall.mjs から台帳のファイルを書き換える

REJECTED
  X1 台帳ごとに検索の skill を分ける
     COUNTEREXAMPLE  assignment-rule について学んだ insight と決めた DECISION を、1 回の呼び出しで引けない
  X2 台帳ごとの script を残し、skill の手順で AI がつなぐ
     COUNTEREXAMPLE  --about の祖先のたどり方が insights.mjs と DECISION 側で別々に実装され、片方だけ直ると結果が食い違う
  X3 DECISION と用語をつながず、本文の全文検索で探す
     COUNTEREXAMPLE  altLabel の「所属ルール」で書かれた DECISION を、assignment-rule の id では引けない

NON-GOAL
  DECISION から glossary に無い用語を指すこと。用語を足すのは retrospective skill の役目
```
