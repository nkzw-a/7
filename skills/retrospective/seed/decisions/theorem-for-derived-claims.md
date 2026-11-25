---
id: theorem-for-derived-claims
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
---

```text
DECISION FACT と RULE から導かれる保証を THEOREM と書く

PREMISE
  P1 FACT  数学と TLA+ は、証明を要する主張を Theorem / THEOREM と呼ぶ
           SOURCE Lamport, How to Write a 21st Century Proof（2012）, TLA+ Proof System ドキュメント

RULE
  R1 MUST      導かれる保証を THEOREM と書き、番号を T1, T2 … とする
  R2 MUST NOT  THEOREM に強さの語を付ける（強さは RULE が持つ）

REJECTED
  X1 GUARANTEE（語彙表 v0〜v0.1）
     COUNTEREXAMPLE  語彙表 v0.1 では同じ種類の主張が THEOREM と GUARANTEE の 2 語で書かれ、1 つの概念に 2 語ができた
```
