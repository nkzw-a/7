---
id: block-words
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
dependsOn: [decision-as-record-unit, premise-heading, proof-format, strength-words, theorem-for-derived-claims]
---

```text
DECISION DECISION を組み立てるブロックの語を、次の一覧に限る

PREMISE
  P1 FACT  数学の文章は、各ブロックが定義・前提・主張・証明のどれかを冒頭で宣言する
           SOURCE Lamport, How to Write a 21st Century Proof（2012）
  P2 FACT  OpenSpec は Requirement と Scenario（GIVEN / WHEN / THEN）を、Eiffel は REQUIRE / ENSURE を使う
           SOURCE Fission-AI/OpenSpec docs/writing-specs.md, ECMA-367（Eiffel）

RULE
  R1 MUST  Block は次の一覧の語に限る。左が語、右がその定義

    DECISION        1 件の記録の見出し。意図を 1 文で書く                      （decision-as-record-unit）
    DEFINE          語に意味を与える。真偽はない。X MEANS … の形で書く
    AVOID           定義した語のかわりに使わない語
    PREMISE         この記録の議論で前提として置くものをまとめる見出し。
                    確かめ済みかは問わない。中身は FACT か CONJECTURE        （premise-heading）
    FACT            出典で確かめられる前提。SOURCE を付ける
    SOURCE          FACT の出典（文書・コード・URL）
    CONJECTURE      まだ確かめていない前提。VERIFY BY を付ける
    VERIFY BY       CONJECTURE の確かめ方
    RULE            自分たちが採用するルール。決定の本体。Strength（MUST / SHOULD / MAY など）を付ける  （strength-words）
    THEOREM         FACT と RULE から導かれる保証。PROOF が要る                 （theorem-for-derived-claims）
    PROOF           THEOREM が成り立つことを示す番号付きの手順                  （proof-format）
    INVARIANT       到達しうるどの状態でも成り立ち続ける性質
    CONTRACT        1 つの操作の責任分界。REQUIRE と ENSURE で書き、Strength を付ける  （strength-words）
    REQUIRE         呼ぶ側が満たす条件（事前条件）
    ENSURE          実装側が満たす条件（事後条件）
    CASES OVER      対象全体をもれなく分けた場合分けの表
    SCENARIO        テストできる具体例 1 件。全体の証明にはならない
    GIVEN           SCENARIO の前提となる状態
    WHEN            SCENARIO で起きる出来事
    THEN            SCENARIO で期待する結果
    REJECTED        採らなかった案
    COUNTEREXAMPLE  主張を崩す具体的な 1 件。REJECTED の理由はこれで書く
    NON-GOAL        この DECISION で扱わないと明言するもの
    OPEN            未決の問い。どのステップもこれに依存してはいけない
    NOTE            背景・経緯。根拠には使わない

  R2 MUST  FOR ALL r IN REJECTED: r に COUNTEREXAMPLE を 1 件以上付ける
  R3 MUST  FOR ALL s IN PROOF のステップ: s の BY に CONJECTURE と OPEN を含めない
  R4 MUST  使う業務用語・関数は、すべて同じ DECISION の DEFINE か、引用した DECISION で定義する

REJECTED
  X1 前提の中を区別しない（語彙表 v0 のテンプレート）
     COUNTEREXAMPLE  利用者に確かめる前の推測が FACT と同じ見た目で並び、PROOF の根拠に使われる

OPEN
  O1 Block の語の順番（DECISION 内で書く順）を RULE にするか

NOTE
  R1 の一覧にあった次の 2 行は decision-frontmatter で置き換えたため、一覧から消した（2026-11-18）
    ID              記録の識別子。kebab-case の英語の slug。一度付けたら変えない   （decision-id-slug）
    STATUS          記録の状態。proposed / agreed (人, 日付) / superseded (<ID>)
  識別子と状態は frontmatter の id・status に書く
```
