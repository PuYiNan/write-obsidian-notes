# Vault conventions

This is the compact operational snapshot of the vault's AI manual, version 2.5 dated 2026-11-19. Locate the live manual by `type: system-manual` plus `audience: ai`; never assume its absolute path, filename, or directory. Every path below is relative to the selected vault root.

## Sources of truth

| Content | Canonical location |
|---|---|
| Tasks | The project, meeting, knowledge, or life note where the task arose |
| Task dashboard | `02-任务与计划/任务中心.md`; query-only, never copy tasks here |
| Fitness | One `fitness-cycle` note per cycle; append workouts and measurements there |
| Templates | Existing files in `99-模板` |
| Human workflow | The unique manual with `type: system-manual` and `audience: human` |

## Long-running work

A project-shaped or multi-session task is not finished when its first note is written. The project home is a live record, not an opening snapshot.

| Field or section | Meaning | Canonical location |
|---|---|---|
| `progress` | Current stage, one line | Project home |
| `next_milestone` | Next concrete milestone; empty or `待确认` when unknown | Project home |
| `blocker` | Current blocking issue; empty when none | Project home |
| `last_reviewed` | Date the note was last checked against reality | Project home |
| `## 里程碑` row | Milestone status and output | Project home |
| `## 决策记录` | One row per decision: date, decision, reason | Project home |
| `## 下一步任务` | Real next actions | Project home |
| Process detail | Chronology, logs, raw evidence, experiment results | Requirement, design, incident, experiment note |

Rules:

- Write back at real events — milestone start/finish/block/abandon, decision or reversal, scope change, failed attempt, reusable finding, new or obsolete action. Not on a timer, not once per command.
- `last_reviewed` changes only when the note was actually checked against reality; never set it for a cosmetic edit.
- Never fabricate `progress`, `status`, `quadrant`, or `target_date`. Propose the value with evidence and let the user confirm.
- Keep one canonical copy of each fact: the project home links to the detail note instead of restating its maintained content.
- Before resuming long work and again before closing it, list live notes with `node "<skill-dir>/scripts/active-notes.mjs" --vault "<vault-root>" --stale 3` and report stale or incomplete ones.
## Directory routing

| Directory | Put here |
|---|---|
| `00-收集箱` | Ideas, raw captures, temporary excerpts, unclear items |
| `01-每日笔记` | Daily focus, events, short summaries |
| `02-任务与计划` | Task dashboard, personal goals, someday/maybe |
| `03-工作项目` | Project home, requirements, designs, meetings, incidents, experiments |
| `04-知识库` | Reusable concepts, methods, summaries, tutorials |
| `05-生活` | Health, fitness cycles, life plans |
| `06-复盘` | Weekly and periodic reviews |
| `90-归档` | Finished material with no unresolved task |
| `98-附件` | Synchronized reference files organized by project or topic |
| `99-模板` | Template sources only; never real notes or live tasks |

## Portable references

- Use vault-relative links for notes and synchronized attachments; never use a machine-local absolute path as a durable link.
- Put safe, reasonably sized reference files in `98-附件/<topic>/` only after confirming that synchronization is allowed.
- Prefer a repository URL plus an exact commit, tag, or release for code and versioned artifacts.
- For files that cannot be synchronized, keep a sufficient summary plus filename, source system, purpose, and checksum when available; label the material `仅本机可用` or `未同步`.
- Preserve absolute paths when they are part of commands, logs, or configuration examples rather than references.

## Template routing and types

| Scenario | Template | Expected `type` | Destination |
|---|---|---|---|
| Raw capture | `01-快速记录.md` | `inbox` | `00-收集箱` |
| Daily note | `02-每日笔记.md` | `daily` | `01-每日笔记` |
| Weekly review | `03-周复盘.md` | `weekly-review` | `06-复盘` |
| Project home | `04-项目主页.md` | `project` | `03-工作项目` |
| Requirement | `05-功能需求.md` | `requirement` | Project folder |
| Technical design | `06-技术方案.md` | `technical-design` | Project folder |
| Bug or incident | `07-Bug与故障排查.md` | `incident` | Project folder |
| Debug experiment | `08-调试实验记录.md` | `experiment` | Project folder |
| Meeting | `09-会议记录.md` | `meeting` | Project folder |
| Reusable knowledge | `10-知识笔记.md` | `knowledge` | `04-知识库` |
| Fitness cycle | `11-健身周期记录.md` | `fitness-cycle` | `05-生活/健身` |
| Personal goal | `12-个人目标.md` | `goal` | `02-任务与计划` |

Read the actual template instead of reconstructing its headings from this table.

## Naming

| Type | Filename pattern |
|---|---|
| Capture | `YYYY-MM-DD HHmm 简短主题.md` |
| Daily | `YYYY-MM-DD.md` |
| Weekly review | `YYYY-Www 周复盘.md` |
| Project | `项目名-项目主页.md` |
| Requirement | `需求-功能名称.md` |
| Design | `方案-方案主题.md` |
| Incident | `故障-YYYY-MM-DD-问题摘要.md` |
| Experiment | `实验-YYYY-MM-DD-验证内容.md` |
| Meeting | `会议-YYYY-MM-DD-主题.md` |
| Fitness cycle | `日期范围 + 目标.md` |
| Goal | `目标-结果.md` |

For reliable syncing across Windows, macOS, and Linux, do not use `\ / : * ? " < > |`, control characters, a trailing space/period, or Windows-reserved basenames such as `CON`, `PRN`, `AUX`, `NUL`, `COM1`, and `LPT1`.

## Frontmatter

- Preserve `type`; indexes depend on it.
- Use existing vocabulary for `status` instead of inventing synonyms.
- Use `created: YYYY-MM-DD HH:mm`, event dates as `date: YYYY-MM-DD`, and real target dates as `target_date: YYYY-MM-DD`.
- Leave unknown `project`, `area`, `target_date`, owner, and other values empty or mark them in prose as `待确认`.
- Preserve tag list style and other unknown keys.

## Task quadrants

| Tag | Meaning |
|---|---|
| `#任务/Q1` | Important and urgent |
| `#任务/Q2` | Important, not urgent |
| `#任务/Q3` | Urgent, not important |
| `#任务/Q4` | Neither important nor urgent |

Use one quadrant only. Fitness tasks may additionally use `#领域/健身`. Never infer priority from tone alone.
