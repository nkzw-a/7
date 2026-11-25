---
id: decision-id-slug
status: agreed
agreedBy: nkzw-a
agreedOn: 2026-11-18
replaces: [decision-as-record-unit]
---

```text
DECISION 見出し行には意図の 1 文だけを書き、識別子は英語の slug で書く

DEFINE
  slug MEANS 決定の中身を表す、kebab-case の英語の短い名前

PREMISE
  P1 FACT  retrospective の台帳は、insight と用語を kebab-case の英語の id で持ち、改名しても id を変えない
           SOURCE ~/.agents/skills/retrospective/SKILL.md
  P2 FACT  見出し行に連番を入れた形（DECISION D-003  予約語は…）を、ユーザーが読みにくいと判断した
           SOURCE 2026-11-18 のユーザーとの議論

RULE
  R1 MUST      DECISION の見出し行には、意図の 1 文だけを書く
  R3 MUST NOT  一度付けた ID を変える（見出しの文を直しても ID は変えない）
  R4 MUST      他の DECISION・BY・SOURCE からは ID で参照する

SCENARIO 見出しの文を直す
  GIVEN reserved-words-uppercase の見出しの言い回しを直したい
  WHEN  新しい DECISION で見出しを置き換える
  THEN  他の DECISION の「BY reserved-words-uppercase」は書き換えずにそのまま指せる

REJECTED
  X1 連番を見出し行に置く（decision-as-record-unit の R2）
     COUNTEREXAMPLE  「DECISION D-003  予約語は…」で番号が文の頭に割り込み、意図の文が読みにくい
  X2 連番を ID 行に移す
     COUNTEREXAMPLE  「SOURCE D-004, D-006」から中身が分からず、索引を引き直さないと読めない

NOTE
  decision-as-record-unit の R2（D- と 3 桁の連番）をこの DECISION で置き換えた
  R2「見出し行の次に ID 行を置き、slug を書く。その次に STATUS 行を置く」は decision-frontmatter で
  置き換えたため、RULE から消した。見出し行の「ID 行に書く」も「書く」に改めた（2026-11-18）
```
