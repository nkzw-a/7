---
id: decision-as-record-unit
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
---

```text
DECISION 語彙表で書くひとまとまりの記録を DECISION と呼ぶ

DEFINE
  Decision MEANS ある時点で 1 つの意図について決めたことと、その根拠をまとめた記録
AVOID
  Proposal, Module, Proof, ADR（ADR は Decision の一部を公開したものを指す）

PREMISE
  P1 FACT  ADR は、アーキテクチャの決定 1 件を、文脈・決定・結果とともに 1 文書として残す
           SOURCE Michael Nygard, Documenting Architecture Decisions（2011）
  P2 FACT  OpenSpec は、ある時点の変更（change）と、いま有効な仕様（spec）を別のものとして持つ
           SOURCE Fission-AI/OpenSpec docs/concepts.md（commit f085c85）

RULE
  R1 MUST  語彙表で書く記録の単位を DECISION と呼び、見出し行を DECISION で始める

REJECTED
  X1 MODULE（TLA+・Alloy）
     COUNTEREXAMPLE  TLA+ の module には時点も合意の状態もなく、「agreed」「superseded」を書く場所がない
  X2 PROPOSAL（OpenSpec）
     COUNTEREXAMPLE  合意した後も「proposal」と呼ぶことになり、名前が事実と食い違う
  X3 PROOF / QED
     COUNTEREXAMPLE  PROOF は記録の中の 1 ブロックの名前で、DEFINE や REJECTED を含む全体を指せない

NON-GOAL
  いま有効なルールを機能ごとにまとめたもの（OpenSpec の spec にあたるもの）を作るか、
  作るなら何と呼びどう書くか。DECISION が積み重なってから決める

NOTE
  名前は候補を比べた議論の後で、ユーザーが DECISION を選んだ
  RULE R2「DECISION の ID は D- と 3 桁の連番で書く」は decision-id-slug で置き換えたため、
  RULE から消した（2026-11-18）
```
