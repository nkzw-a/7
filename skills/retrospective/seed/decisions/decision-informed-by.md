---
id: decision-informed-by
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-19
dependsOn: [decision-frontmatter, ledger-recall]
---

```text
DECISION 決めるときに役立った insight は、DECISION の frontmatter の informedBy に insight の id で書く

DEFINE
  informedBy MEANS その DECISION を決めるときに判断を変えた insight。insights/ の id で指す

PREMISE
  P1 FACT  本文の SOURCE に insight の id を書くと、check-decision.mjs は DECISION の id として探し、見つからない参照として落とす
           SOURCE skills/decision/scripts/check-decision.mjs
  P2 FACT  glossary には決定の作業を表す activity decision-recording があり、それに付いた insight が 2 件ある
           SOURCE retrospectives/glossary/decision-recording.md
  P3 FACT  ユーザーは、insight を指す書き方として本文の SOURCE insight:<id> ではなく frontmatter の informedBy を選んだ
           SOURCE 2026-11-19 のユーザーとの議論

RULE
  R1 MAY       frontmatter の informedBy に、insights/ にある insight の id を [<id>, ...] で書く
  R2 MUST      informedBy に書くのは、その DECISION の判断を実際に変えた insight だけにする
  R3 MUST      informedBy の先は insights/ に実在する insight にする（アーカイブ・encode したものも含む）
  R4 MUST      ページのカードの header と recall.mjs --id に informedBy を出す。recall.mjs --id <insight> の in にも出す
  R5 MUST NOT  本文の SOURCE に insight の id をそのまま書く

SCENARIO 調査の進め方の insight が効いた
  GIVEN recall.mjs が insight research-verify-internal-hypotheses を出し、それに従って調査の問いを組み直した
  WHEN  その調査の結果で DECISION を書く
  THEN  frontmatter に informedBy: [research-verify-internal-hypotheses] を書く

REJECTED
  X1 本文の SOURCE に insight:<id> と接頭辞を付けて書く
     COUNTEREXAMPLE  どの insight を根拠にしたかを見るために本文を読む必要があり、decision-frontmatter で関係を frontmatter に寄せた形と食い違う
  X2 読み出した insight をすべて informedBy に書く
     COUNTEREXAMPLE  recall.mjs --activity decision-recording は判断に関係しない insight も出すので、根拠でない insight が並ぶ

NON-GOAL
  informedBy から insight の採点を付けること。採点は retrospective が 履歴 に書く
```
