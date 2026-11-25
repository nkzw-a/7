---
id: proof-format
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
---

```text
DECISION PROOF は番号付きの階層で書き、各ステップに BY で根拠を付ける

PREMISE
  P1 FACT  Lamport の構造化証明は、番号付きの主張の階層で証明を書き、各階層を QED で閉じる
           SOURCE Lamport, How to Write a Proof（1993）, How to Write a 21st Century Proof（2012）
  P2 FACT  TLAPS は BY・BY DEF・SUFFICES・CASE・PICK・QED を使う
           SOURCE TLA+ Proof System ドキュメント

RULE
  R1 MUST  ProofWord は次の一覧の語に限る

    BY …                 根拠に使うステップ・FACT・RULE・THEOREM・DECISION
    BY DEF X             X の定義を展開して使う
    BY CASES OVER x      x の値で場合分けして示す
    BY INDUCTION ON n    n についての帰納法で示す
    BASE                 帰納法の土台
    STEP                 帰納法の一歩（n で成り立つとして n + 1 で示す）
    CASE                 場合分けの 1 ケース
    SUFFICES             「これを示せば十分」と目標を置き換える
    QED                  その階層の主張が、上の兄弟ステップから従う

  R2 MUST  ステップ番号はドット区切りで書く（2 階層目の 3 番目は 2.3）
  R3 MUST  各階層の最後のステップは QED にする
  R4 MUST  BY は主張の後、同じ行の右側に書く
  R5 MUST  BY CASES OVER で示すとき、CASE の和が対象全体を覆うことを QED の BY で示す
  R6 MUST  BY INDUCTION ON で示すとき、対象に循環がないことを PREMISE の FACT として書く

REJECTED
  X1 Lamport の ⟨2⟩3 をそのまま使う
     COUNTEREXAMPLE  Markdown と Slack で ⟨ ⟩ が入力しにくく、<2>3 と書くと HTML のタグとして消える
  X2 有限個の既存の対象を全部確かめたことを BY INDUCTION と書く
     COUNTEREXAMPLE  今ある 4 件で確かめても、5 件目を足したときに成り立つかは示していない
```
