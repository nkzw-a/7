---
id: premise-heading
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
---

```text
DECISION 議論の前提をまとめる見出しを ASSUME から PREMISE に改める

DEFINE
  Premise MEANS この記録の議論で前提として置くもの。確かめ済みかどうかは問わない

PREMISE
  P1 FACT  Lamport の構造化証明と TLA+ の ASSUME は「この範囲で前提として置く」を意味し、
           確かめていないことは含意しない
           SOURCE Lamport, How to Write a 21st Century Proof（2012）, Lamport, Specifying Systems（2002）
  P2 FACT  英語の assume は「確かめずに仮定する」とも読め、FACT を中に置くと矛盾して見える
           SOURCE 2026-11-18 のユーザーの問い返し（「ASSUME の意味は何か」）

RULE
  R1 MUST  前提をまとめる見出しを PREMISE と書き、前提の番号を P1, P2 … とする
  R2 MUST  PREMISE の中身は FACT か CONJECTURE のどちらかにする

SCENARIO 出典のある前提を書く
  GIVEN repo に ADR がある（出典あり）
  WHEN  これを前提として書く
  THEN  PREMISE の下に P1 FACT として書き、SOURCE を付ける

REJECTED
  X1 ASSUME のまま、意味を block-words で固定する
     COUNTEREXAMPLE  decision-as-record-unit を読んだユーザーが「ASSUME の中に FACT があるが、assume の意味は何か」と問い返した（2026-11-18）
  X2 見出しを置かず、FACT と CONJECTURE をそれぞれトップレベルに置く
     COUNTEREXAMPLE  前提がどこまでかの区切りが消え、PROOF の BY で前提だけを数えられない
```
