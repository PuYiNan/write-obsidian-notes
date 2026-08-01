import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { discoverVaults } from "../scripts/discover-vault.mjs";
import { installSkill } from "../scripts/install-skill.mjs";
import { validateNote } from "../scripts/validate-note.mjs";

function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "write-obsidian-notes-"));
}

test("discovers a vault from a portable Obsidian registry", () => {
  const root = tempRoot();
  try {
    const home = path.join(root, "home");
    const config = path.join(root, "config");
    const vault = path.join(root, "synced", "My Vault");
    fs.mkdirSync(path.join(vault, ".obsidian"), { recursive: true });
    fs.mkdirSync(path.join(vault, "manuals"), { recursive: true });
    fs.mkdirSync(path.join(config, "obsidian"), { recursive: true });
    fs.writeFileSync(path.join(vault, "manuals", "ai.md"), "---\ntype: system-manual\naudience: ai\nversion: \"2.3\"\n---\n", "utf8");
    fs.writeFileSync(path.join(config, "obsidian", "obsidian.json"), JSON.stringify({ vaults: { test: { path: vault } } }), "utf8");
    const results = discoverVaults({ start: root, home, env: { XDG_CONFIG_HOME: config } });
    assert.equal(results.length, 1);
    assert.equal(results[0].path, fs.realpathSync(vault));
    assert.deepEqual(results[0].ai_manuals, ["manuals/ai.md"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("validates good notes and rejects unsafe task/template content", () => {
  const root = tempRoot();
  try {
    fs.mkdirSync(path.join(root, ".obsidian"), { recursive: true });
    const valid = path.join(root, "valid.md");
    const invalid = path.join(root, "invalid.md");
    fs.writeFileSync(valid, "---\ntype: knowledge\ncreated: 2026-08-01 12:00\n---\n\n# Valid\n", "utf8");
    fs.writeFileSync(invalid, "---\ntype: knowledge\ndate: 2026/08/01\n---\n\n# <% tp.file.title %>\n- [ ] Test #任务/Q1 #任务/Q2\n", "utf8");
    assert.deepEqual(validateNote(valid, root).errors, []);
    const result = validateNote(invalid, root);
    assert.equal(result.errors.length, 2);
    assert.match(result.warnings.join("\n"), /date is not YYYY-MM-DD/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("accepts Templater date expressions only inside the template directory", () => {
  const root = tempRoot();
  try {
    fs.mkdirSync(path.join(root, ".obsidian"), { recursive: true });
    fs.mkdirSync(path.join(root, "99-模板"), { recursive: true });
    const template = path.join(root, "99-模板", "daily.md");
    const normal = path.join(root, "normal.md");
    const content = "---\ntype: daily\ndate: <% tp.date.now(\"YYYY-MM-DD\") %>\ncreated: <% tp.date.now(\"YYYY-MM-DD HH:mm\") %>\n---\n\n# <% tp.file.title %>\n";
    fs.writeFileSync(template, content, "utf8");
    fs.writeFileSync(normal, content, "utf8");
    const templateResult = validateNote(template, root);
    assert.deepEqual(templateResult.errors, []);
    assert.equal(templateResult.warnings.some((message) => /date is not|created is not/.test(message)), false);
    const normalResult = validateNote(normal, root);
    assert.match(normalResult.warnings.join("\n"), /date is not YYYY-MM-DD/);
    assert.match(normalResult.warnings.join("\n"), /created is not YYYY-MM-DD/);
    assert.match(normalResult.errors.join("\n"), /unresolved Templater expression/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("rejects machine-local links but permits absolute paths inside command examples", () => {
  const root = tempRoot();
  try {
    fs.mkdirSync(path.join(root, ".obsidian"), { recursive: true });
    fs.mkdirSync(path.join(root, "98-附件"), { recursive: true });
    fs.writeFileSync(path.join(root, "98-附件", "report.json"), "{}\n", "utf8");
    const note = path.join(root, "portable-links.md");
    fs.writeFileSync(note, `---
type: knowledge
---

- [库内报告](98-附件/report.json)
- [网站](https://example.com/reference)
- [本机报告](C:\\Users\\Example\\report.json)
- [文件 URI](file:///C:/Users/Example/report.json)
- [[D:\\Private\\source.pdf]]
- 原电脑位置（不可移植）：C:\\Users\\Example\\source.pdf
- Templater 示例：\`<% tp.file.title %>\`

~~~powershell
New-Item -Path C:\\Services\\Forgejo
cat /etc/hosts
~~~

~~~markdown
[绝对路径示例](C:\\Example\\file.txt)
[[D:\\Example\\file.txt]]
~~~
`, "utf8");
    const result = validateNote(note, root);
    assert.equal(result.errors.length, 3);
    assert.match(result.errors.join("\n"), /absolute Markdown link/);
    assert.match(result.errors.join("\n"), /absolute wikilink/);
    assert.equal(result.warnings.filter((message) => /machine-local absolute path/.test(message)).length, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("warns when a vault-relative Markdown attachment is missing", () => {
  const root = tempRoot();
  try {
    fs.mkdirSync(path.join(root, ".obsidian"), { recursive: true });
    const note = path.join(root, "missing-attachment.md");
    fs.writeFileSync(note, "---\ntype: knowledge\n---\n\n[报告](98-附件/missing.json)\n", "utf8");
    const result = validateNote(note, root);
    assert.deepEqual(result.errors, []);
    assert.match(result.warnings.join("\n"), /unresolved Markdown link/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("installs the skill into a single project for all three agents", () => {
  const root = tempRoot();
  try {
    installSkill(["--project", "--project-dir", root, "--tools", "codex", "claude", "pi"]);
    for (const relative of [
      ".codex/skills/write-obsidian-notes/SKILL.md",
      ".claude/skills/write-obsidian-notes/SKILL.md",
      ".pi/skills/write-obsidian-notes/SKILL.md",
    ]) assert.equal(fs.existsSync(path.join(root, relative)), true, relative);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
