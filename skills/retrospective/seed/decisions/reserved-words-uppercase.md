---
id: reserved-words-uppercase
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
dependsOn: [block-words, proof-format, strength-words, symbol-words]
---

```text
DECISION 予約語はすべて大文字で書き、小文字の英単語は地の文として読む

DEFINE
  Block MEANS block-words の語の集合
  Strength MEANS strength-words の語の集合
  Operator MEANS symbol-words の語の集合
  ProofWord MEANS proof-format の語の集合
  Reserved MEANS Block UNION Strength UNION Operator UNION ProofWord
  occurrence MEANS 予約語を語として使っている箇所。一覧表で語そのものを挙げている箇所（言及）は含めない
  kind(o) MEANS occurrence o が、Block・Strength・Operator・ProofWord のどれとして働くか

PREMISE
  P1 FACT  RFC 8174 は、RFC 2119 の語が大文字のときだけ特別な意味を持つとする
           SOURCE https://www.rfc-editor.org/rfc/rfc8174.html
  P2 FACT  2 つ以上の集合に現れる語は THEN・NOT・BY・CASES OVER の 4 つだけ
           SOURCE block-words, strength-words, symbol-words, proof-format の一覧（いずれも proposed）

RULE
  R1 MUST      FOR ALL w IN Reserved: w は大文字で書く
  R2 MUST      小文字の and・if・must などは英語の地の文として読む
  R3 MUST      Block は行頭（字下げとステップ番号の後）に置く
  R4 MUST      Strength は RULE・CONTRACT の番号（R1 など）の直後に置く
  R5 MUST      Operator は式の中に置き、THEN は同じ式の IF の後にだけ置く
  R6 MUST NOT  予約語を、一覧にない意味で使う

THEOREM
  T1  FOR ALL occurrence o: kind(o) は「o の語・位置・直前の語」で 1 つに決まる

PROOF T1 BY CASES OVER o の語
  1. CASE o の語が 4 つの集合のうちちょうど 1 つに属する
     kind(o) はその集合                                       BY DEF Reserved
  2. CASE o の語 = THEN
     2.1 行頭にある  → SCENARIO の THEN なので Block              BY R3
     2.2 式の途中にある → IF … THEN の THEN なので Operator        BY R5
     2.3 QED                                                  BY 2.1, 2.2
  3. CASE o の語 = NOT
     3.1 直前が MUST か SHOULD → MUST NOT / SHOULD NOT なので Strength   BY R4
     3.2 それ以外 → Operator                                    BY R5
     3.3 QED                                                  BY 3.1, 3.2
  4. CASE o の語 = BY
     4.1 直前が VERIFY → VERIFY BY なので Block                    BY R3
     4.2 それ以外 → ProofWord                                   BY DEF ProofWord
     4.3 QED                                                  BY 4.1, 4.2
  5. CASE o の語 = CASES OVER
     5.1 直前が BY → BY CASES OVER なので ProofWord              BY DEF ProofWord
     5.2 それ以外（行頭）→ Block                                 BY R3
     5.3 QED                                                  BY 5.1, 5.2
  6. QED                                                      BY 1, 2, 3, 4, 5, P2

SCENARIO 英文の中の if
  GIVEN 地の文に「Suspend the account if the user is retired.」と書いてある
  WHEN  読み手がこの文を読む
  THEN  if は小文字なので地の文として読み、式とはみなさない

REJECTED
  X1 記号語だけ小文字にする（v0）
     COUNTEREXAMPLE  「if the user is retired then suspend」が英文なのか式なのか見分けられない
  X2 式をコード書式で囲み、記号語は小文字のままにする
     COUNTEREXAMPLE  Slack に貼るとコード書式が消える場面があり、そこで X1 と同じことが起きる
  X3 記号語に .and .forall のような目印を付ける
     COUNTEREXAMPLE  どの既存言語にもない書き方で、初めての読み手が読めない

OPEN
  O1 T1 は block-words・strength-words・symbol-words・proof-format の一覧（proposed）に依存する。一覧が変わったら P2 と T1 を確かめ直す
```
