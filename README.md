# write-obsidian-notes

Portable Agent Skill and dependency-free Node.js CLI for safely creating, updating, organizing, and validating notes in an Obsidian vault. It supports Codex, Claude Code, and Pi Agent without hard-coded vault paths.

## Install from GitHub with npm

Install into one project:

```bash
npm install --save-dev github:PuYiNan/write-obsidian-notes
npx write-obsidian-notes install --project --tools codex claude pi
```

Install for the current user:

```bash
npm install --global github:PuYiNan/write-obsidian-notes
write-obsidian-notes install --global --tools codex claude pi
```

After publication to the npm registry, replace the GitHub package spec with `write-obsidian-notes`.

## Commands

```bash
write-obsidian-notes discover --json
write-obsidian-notes validate --vault "/path/to/vault" "/path/to/note.md"
write-obsidian-notes active --vault "/path/to/vault" --stale 3
write-obsidian-notes install --project --tools codex claude pi
write-obsidian-notes install --global --tools codex claude pi
```

Project installation writes the skill to `.codex/skills`, `.claude/skills`, and `.pi/skills` under the selected project. Global installation uses each tool's user-level skill directory and respects `CODEX_HOME` and `CLAUDE_CONFIG_DIR`; use `--pi-root`, `--codex-root`, or `--claude-root` for explicit overrides.

The CLI requires Node.js 18 or newer and has no runtime dependencies.

## Long-running project upkeep

A project home is a live record, not an opening snapshot. The skill writes back at real events — milestone start, finish, block, or abandonment; decision made or reversed; scope change; failed attempt; reusable finding; new or obsolete next action — and closes the session with an explicit note-state check instead of reporting completion on a stale page.

```bash
write-obsidian-notes active --vault "/path/to/vault" --types project,requirement --stale 3
write-obsidian-notes active --vault "/path/to/vault" --json
```

The listing reads frontmatter only. `progress`, `next_milestone`, `blocker`, and `last_reviewed` come from the note; detail notes that do not carry `last_reviewed` fall back to file mtime. Projects and goals with no valid `last_reviewed` are reported as stale, and `--stale N` keeps only notes whose last review, or file modification, is at least N days old. Run it when resuming long work and again before declaring it finished.

## Portable references

The validator rejects machine-local absolute paths used as Markdown links, wikilinks, or `file:` URIs, warns about bare absolute paths in prose, and ignores path examples inside fenced code blocks. Store synchronized reference files inside the vault and link them with vault-relative paths; use stable repository URLs and exact versions for code artifacts.
