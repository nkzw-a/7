---
id: strength-words
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
---

```text
DECISION RULE と CONTRACT の強さを MUST / SHOULD / MAY の 3 段階で書く

PREMISE
  P1 FACT  RFC 2119 は MUST・SHALL・SHOULD・MAY などの語で要件の強さを表す
           SOURCE RFC 2119, RFC 8174
  P2 FACT  OpenSpec は MUST / SHALL を既定とし、SHOULD は正当な例外があるときだけ使う
           SOURCE Fission-AI/OpenSpec docs/writing-specs.md

RULE
  R1 MUST  Strength は次の一覧の語に限る

    MUST         例外なし。破れたら不具合
    MUST NOT     例外なく、してはいけない
    SHOULD       原則そうする。外すなら理由を同じ DECISION に書く
    SHOULD NOT   原則しない。するなら理由を同じ DECISION に書く
    MAY          してもしなくてもよい

  R2 MUST  FOR ALL r IN RULE: r の番号の直後に Strength を 1 つだけ書く

REJECTED
  X1 SHALL も使う
     COUNTEREXAMPLE  OpenSpec の例では SHALL と MUST が同じ spec に混在し、読み手が強さの違いを探す
```
