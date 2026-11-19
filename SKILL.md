---
name: write-obsidian-notes
description: Safely creates, appends, updates, organizes, renames, and archives Markdown notes in the user's Obsidian knowledge vault. Use for 笔记、知识库、Obsidian、收集箱、每日笔记、项目、需求、技术方案、会议记录、故障排查、实验、知识笔记、四象限任务、个人目标、健身记录、复盘、归档、长任务、持续推进、进度回写、接着上次的工作, or when converting raw material into structured vault notes. Also use when checking note metadata, links, templates, duplicates, or task syntax. Works with Claude Code, Pi Agent, and Codex through the portable Agent Skills format.
---

# Write Obsidian Notes

Operate an Obsidian Markdown vault safely and consistently. Use the current agent's native file-reading, search, patch, and validation tools; do not depend on harness-specific tool names.

## Resolve scope and authority

1. Classify the request as read/analyze, create, append, update, reorganize, rename/move, merge, or archive.
2. Do not mutate files for requests that only ask to read, explain, diagnose, review, or propose.
3. Resolve the vault root in this order:
   - Use an explicit user path.
   - Otherwise search the current workspace, working directory, and their ancestors for `.obsidian`, `主页.md`, or `99-模板`.
   - If still unresolved, run `scripts/discover-vault.mjs` from this skill. It checks optional `OBSIDIAN_VAULT`/`OBSIDIAN_VAULT_PATH` variables and Obsidian's local vault registry on Windows, macOS, and Linux.
   - If multiple vaults remain plausible, ask which one to use.
4. Follow higher-level agent/tool policy and the user's current request first, then this skill, then the target note/template conventions.
5. Within the selected vault, locate the unique Markdown file whose frontmatter contains `type: system-manual` and `audience: ai`; never assume its filename or directory. This skill embeds manual version `2.5` dated `2026-11-19`. Read the full live manual only when its version differs, the task changes system rules/templates, or a conflict appears. If no such manual exists, use the bundled references and report that live vault rules were unavailable.

Treat every path in this skill and its references as relative to the selected vault unless it is explicitly labeled `<skill-dir>`. Never assume a drive letter, home directory, username, operating system, or installation location.

## Load only relevant detail

- Read [references/vault-conventions.md](references/vault-conventions.md) when selecting a directory, template, filename, properties, or task format.
- Read [references/note-types.md](references/note-types.md) only for project, requirement, design, meeting, incident, experiment, knowledge, fitness, review, goal, or archive-specific work.
- Always read the actual target note before editing it. Read the actual template before creating a note.

## Apply the core safety rules

1. Treat user-provided facts and existing primary notes as evidence. Leave unknown values empty or mark them `待确认`; never invent dates, owners, measurements, sources, decisions, or conclusions.
2. Preserve the factual meaning of user text. Separate facts, quotations, inferences, proposals, and unresolved questions.
3. Preserve unknown frontmatter fields, existing `type`, useful links, source URLs, units, timestamps, and original evidence.
4. Never store passwords, API keys, tokens, recovery codes, or other secrets in ordinary notes.
5. Never use a machine-local absolute path as a durable reference. Keep command and configuration examples intact, but make reference files portable as described below.
6. Require explicit user authorization before:
   - deleting a file or substantial original content;
   - renaming/moving, merging, or archiving existing notes;
   - batch-changing old notes;
   - changing `type` or a task quadrant;
   - publishing or exposing private content.
7. Do not infer authorization for a destructive action from a general cleanup request.

## Execute the write workflow

### 1. Inspect

- Read the target, its frontmatter, nearby section structure, and relevant linked context.
- Check for an existing same-name file before creating.
- Search for the same event, date, task, training entry, or source before appending.
- Read the matching file in `99-模板` for a new typed note. Copy its structure without modifying the template.
- Capture the target's modification time or content state when the tool supports it.

### 2. Decide

- Choose the smallest operation that fulfills the request.
- Prefer updating the single source of truth over copying content to a dashboard or second note.
- Place unclear captures in `00-收集箱`; do not force a speculative classification.
- Mark important uncertainty inline as `待确认` or report it after the edit.

### 3. Write

- Make a minimal patch. Preserve unrelated content and the existing local style.
- Preserve valid YAML frontmatter and its unknown keys. Do not create a second frontmatter block.
- Resolve Templater expressions such as `<% tp.date.now(...) %>` and `<% tp.file.title %>` to actual values when an agent creates a normal note directly. Leave Templater expressions only inside `99-模板`.
- Use UTF-8 Markdown, cross-platform-safe filenames, and dates in `YYYY-MM-DD` form.
- Append new chronological entries at the location and in the ordering already used by the note.
- Keep raw evidence when summarizing it; place a summary beside it instead of silently replacing it when preservation matters.

### 4. Prevent races and duplicate writes

- Re-read the target immediately before the final write when the task is long-running or sync activity is plausible.
- If the file changed after inspection, stop, re-read, and merge deliberately; never overwrite the newer version blindly.
- Do not let parallel workers edit the same note.
- Make retries idempotent: a repeated run must not create a second identical section, task, table row, workout, decision, or source entry.
- Wait for synchronization to settle before cross-device-sensitive edits when sync state is visible.

### 5. Protect Obsidian links

- Preserve working `[[wikilinks]]`, aliases, headings, embeds, Markdown links, and block references.
- Before renaming or moving a note, search the vault for inbound links and update them in the same authorized operation.
- Avoid ambiguous basename links when two notes share a filename; use a vault-relative path.
- Link to the canonical note instead of duplicating its maintained facts.
- Distinguish executable path examples from references. Paths inside commands, logs, and configuration examples may remain absolute when that is part of the evidence.
- For a durable reference file that is safe and reasonably sized, ask before copying it into `98-附件/<topic>/`, then use a vault-relative wikilink or Markdown link. Never silently sync private, secret-bearing, licensed, or large files.
- For code and versioned artifacts, prefer a stable repository URL plus a commit, tag, release, or artifact identifier over a checkout path.
- If a file cannot be synchronized, preserve the essential facts in the note and record its filename, source device or system, content description, and checksum when available. Label it `仅本机可用` or `未同步`; do not present its path as a working cross-device link.
- Never create Markdown links, wikilinks, or `file:` URIs whose target is a drive-letter path, UNC path, home-relative path, or operating-system absolute path.

### 6. Validate

- Re-read the final file and verify frontmatter, title, placement, dates, tasks, links, and preserved facts.
- Resolve `<skill-dir>` as the directory containing this `SKILL.md`; do not resolve it from the current working directory. Run the bundled validator with Node.js 18 or newer:

  `node "<skill-dir>/scripts/validate-note.mjs" --vault "<vault-root>" "<note-path>" ["<note-path>" ...]`

- The scripts use only built-in Node.js modules and install no runtime dependencies. If Node.js is unavailable, perform equivalent checks with native agent tools instead of blocking the note operation.
- Resolve validator errors before completion. Review warnings and either fix them or report why they are acceptable.
- For broad or structural edits, also search for duplicate filenames, unresolved links, duplicate tasks, and unprocessed Templater expressions.
- Treat validator errors for absolute local links as blocking. Review warnings for bare local paths and either convert the reference, label it as intentionally local evidence, or confirm that it is only a command/configuration example.

## Sustain long-running work

A note written once is not a maintained note. When the conversation itself is the work — multi-step, multi-session, project-shaped, or carrying an issue, a pull request, a milestone, or an ongoing investigation — bind it to the note that owns it and keep that note current for the whole task, not only at the first write.

### Recover before continuing

1. Decide whether the current work belongs to an existing project, requirement, design, incident, experiment, or goal note.
2. Locate it in this order: an explicit user reference; the note whose `project_id` or `project` matches the repository, folder, issue, or system under work; the active-notes listing.
3. Read its `status`, `progress`, `next_milestone`, `blocker`, `last_reviewed`, milestone table, and most recent decisions before planning anything. Treat them as the entry point to the task, not as background reading.
4. When the owning note is unclear or several are plausible, run the bundled listing instead of guessing:

   `node "<skill-dir>/scripts/active-notes.mjs" --vault "<vault-root>"`

   Never silently pick between two live candidates; ask which one owns the work.

### Write back at real events

Update the owning note as soon as any of these happens. Do not wait for the end of the session and do not wait to be asked:

- a milestone or stage starts, completes, blocks, or is abandoned;
- a decision is made, revised, or reversed;
- the direction, scope, or plan changes;
- an attempt fails, a fix is rolled back, or a suspected cause is disproved;
- a reusable conclusion, measurement, or piece of evidence appears;
- a new real next action appears, or an existing one becomes obsolete;
- the user says 记录、更新、记一下, or reports progress that contradicts the note.

Write at event granularity. Do not log every command, every file read, or each checked checkbox. A conversational exchange with no state change needs no write: "nothing to write back" is a valid outcome, silently skipping an event that did happen is not.

### Write to the owner, not to a copy

- Project-shaped work: update the project home — `progress`, `next_milestone`, `blocker`, `last_reviewed: YYYY-MM-DD`, the affected milestone row, one appended `## 决策记录` row (`日期 | 决策 | 原因`), and the `## 下一步任务` list. Put process detail in the requirement, design, incident, or experiment note and link it from the project home.
- Incident or experiment work: append to that note's own chronology first, then reflect the status change on the project home.
- Keep every fact in exactly one canonical note. The project home points to detail; it does not duplicate maintained content.
- `status`, `quadrant`, and `target_date` stay under user control: propose a change with evidence, never apply it silently.
- Never invent `progress` percentages or completion states to satisfy a dashboard query.

### Stay idempotent

- Re-read the note immediately before the write; long-running or synced work may have moved on.
- Merge same-day, same-event updates into the existing line instead of appending a near-duplicate.
- Never create a second frontmatter block, a second `## 决策记录` heading, a duplicate milestone row, or a duplicate next action.
- Correct a wrong entry by appending a dated correction, not by erasing the original record.

### Close the session honestly

Before reporting completion on long-running work:

1. List every owning note this session actually touched.
2. For each note that advanced, verify `last_reviewed` is today, `next_milestone` still matches reality, and no decision or scope change from the conversation is missing.
3. Run `node "<skill-dir>/scripts/active-notes.mjs" --vault "<vault-root>" --stale 3` and report any live note that is stale or missing its required fields.
4. Report one line in the completion report: `回写：已更新 <notes>` or `回写：无实质推进`. If a live note was deliberately left unchanged, say why.

Never claim a project note is current when its `last_reviewed` shows otherwise.
## Enforce task integrity

Use this form only for a real action:

```markdown
- [ ] 动词开头的明确行动 #任务/Q2 📅 2026-08-07
```

- Keep exactly one of `#任务/Q1` through `#任务/Q4` on each real task.
- Do not choose or change a quadrant unless the user decides it or a reliable existing source already specifies it. Otherwise write the action without a quadrant and report `象限待确认`, or ask when the quadrant is required for the requested result.
- Add `📅 YYYY-MM-DD` only for a real commitment date.
- Keep tasks in their context note; never copy them into `02-任务与计划/任务中心.md`.
- Treat task-like lines in `99-模板` as examples, not live tasks.

## Report completion

Lead with the outcome, then report:

```text
已完成：结果摘要
文件：创建、修改、移动的笔记
校验：执行的检查及结果
回写：已更新的项目或笔记；无实质推进则写“无”
待确认：未知信息、冲突、象限或截止日期；没有则写“无”
```

Do not claim success until the requested files exist in the intended location and validation has completed in proportion to the change.
