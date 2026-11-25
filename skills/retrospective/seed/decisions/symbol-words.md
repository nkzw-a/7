---
id: symbol-words
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
---

```text
DECISION 数学の記号のかわりに、次の大文字の英単語を使う

PREMISE
  P1 FACT  Alloy は all / some / no / one / lone / implies / iff / in を、
           SQL は AND / OR / NOT / IN / EXISTS を、Eiffel は old を、
           TLA+ は UNCHANGED を、時相論理は always / eventually を使う
           SOURCE Alloy・SQL・Eiffel・TLA+ の各言語の文書
  P2 CONJECTURE  比較の記号（= != < <= > >=）は数学を学んだ読み手なら誰でも読める
           VERIFY BY 語彙表を知らない読み手に DECISION を 1 件読んでもらう

RULE
  R1 MUST  Operator は次の一覧の語に限る。右端は対応する数学の記号

    -- 論理
    AND                  両方が真                                    ∧
    OR                   少なくとも一方が真（両方でもよい）            ∨
    NOT                  否定                                        ¬
    IF … THEN …          前が真なら後も真。前が偽なら何も言っていない    ⇒
    IMPLIES              IF … THEN と同じ。式の中で短く書くとき         ⇒
    IFF                  両方向の IF                                 ⇔
    -- 量
    FOR ALL x IN S:      S のすべての x で                           ∀
    EXISTS x IN S:       少なくとも 1 つの x で                       ∃
    NO x IN S:           どの x でも成り立たない                      ¬∃
    EXACTLY ONE x IN S:  ちょうど 1 つの x で                         ∃!
    AT MOST ONE x IN S:  0 か 1 つの x で
    -- 定義・代入
    X MEANS …            X をこう定義する（等式ではない）             ≜
    SET x TO …           擬似コードの代入                             :=
    -- 集合
    IN / NOT IN          属する / 属さない                            ∈ ∉
    SUBSET OF            部分集合（同じでもよい）                     ⊆
    UNION / INTERSECT / MINUS   和 / 共通部分 / 差                    ∪ ∩ ∖
    COUNT(S)             要素数                                      |S|
    NONE                 空集合                                      ∅
    EXACTLY ONE OF (A, B, …)    ちょうど 1 つだけ真                  ⊕
    -- 型・多重度
    f: A -> B            A の各要素に B を 1 つ対応させる             →
    ONE / OPTIONAL / MANY / AT LEAST ONE   1 / 0..1 / 0..* / 1..*
    -- 状態・時間
    OLD x                操作の前の x（ENSURE の中）。無印は操作の後   x と x′
    UNCHANGED x          操作の前後で x が変わらない                  x′ = x
    ALWAYS P             到達するどの状態でも P                       □P
    EVENTUALLY P         いつか P になる（期限なし）                  ◇P
    WITHIN D             期間 D 以内に
    BEFORE T             時刻 T までに

  R2 MUST  比較は記号（= != < <= > >=）のまま書く
  R3 MUST  FOR ALL の効く範囲は、その下の字下げが続くところまで

SCENARIO 退職者のアカウント停止を書く
  GIVEN 平文「退職したユーザーのアカウントは基本的に止める」
  WHEN  この語彙で書き直す
  THEN  FOR ALL u IN User, a IN accounts(u):
          IF Retired(u) AND a.app NOT IN Exempt THEN Suspended(a) WITHIN 1 day

REJECTED
  X1 Alloy の lone をそのまま使う
     COUNTEREXAMPLE  Alloy を知らない読み手は lone を「孤独な」と読み、0..1 の意味にたどり着けない
  X2 期限に BY T を使う
     COUNTEREXAMPLE  「Suspended(a) BY R1」が期限なのか根拠なのか見分けられない（BY は proof-format の根拠の語）
```
