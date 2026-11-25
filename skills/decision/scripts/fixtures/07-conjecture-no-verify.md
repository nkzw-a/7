---
id: conjecture-no-verify
status: proposed
---

```text
DECISION fixture

PREMISE
  P1 FACT  something
           SOURCE known-decision
  P2 CONJECTURE  something else

RULE
  R1 MUST  do it

THEOREM
  T1  it holds

PROOF T1
  1. QED  BY R1, P1

REJECTED
  X1 other
     COUNTEREXAMPLE  one case
```
