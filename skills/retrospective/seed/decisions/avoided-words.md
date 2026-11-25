---
id: avoided-words
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
dependsOn: [premise-heading, proof-format, strength-words, symbol-words, theorem-for-derived-claims]
---

```text
DECISION 真偽が決まらない語と、同じ意味の別名を使わない

PREMISE
  P1 FACT  retrospective skill は insight の when を「判断する時点で観測できる条件」で書き、
           「注意深く」「適切に」を不可としている
           SOURCE ~/.agents/skills/retrospective/SKILL.md
  P2 FACT  OpenSpec は観測できない要件（「gracefully に扱う」）を悪い例とする
           SOURCE Fission-AI/OpenSpec docs/writing-specs.md

RULE
  R1 MUST NOT  次の語を RULE・THEOREM・INVARIANT・CONTRACT の中で使う。右はかわりの書き方

    基本的に・原則・通常は・usually     MUST + 例外の集合、または SHOULD + 外す理由
    適切に・必要に応じて・柔軟に        IF … THEN … で条件を書く
    明らかに・当然                      BY でステップを書く
    「ユーザーは〜」（量化なし）         FOR ALL / EXISTS
    「または」（一方だけのつもりで）     EXACTLY ONE OF (…)

  R2 MUST NOT  同じ意味の別名を使う

    GUARANTEE   → THEOREM   （theorem-for-derived-claims）
    SHALL       → MUST      （strength-words）
    ⟨2⟩3        → 2.3       （proof-format）
    lone        → AT MOST ONE（symbol-words）
    ASSUME      → PREMISE   （premise-heading）

SCENARIO lint で見つける
  GIVEN RULE の行に「原則」と書いてある
  WHEN  DECISION を検査する
  THEN  R1 の違反として行番号つきで報告する

NOTE
  R1 と R2 は一覧が固定なので、lint（文字列の照合）で機械的に検出できる
```
