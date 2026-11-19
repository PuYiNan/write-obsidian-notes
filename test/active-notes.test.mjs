import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { listActiveNotes, parseFrontmatter } from "../scripts/active-notes.mjs";

function tempVault() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "write-obsidian-notes-active-"));
  fs.mkdirSync(path.join(root, ".obsidian"), { recursive: true });
  fs.mkdirSync(path.join(root, "99-模板"), { recursive: true });
  fs.mkdirSync(path.join(root, "90-归档"), { recursive: true });
  fs.mkdirSync(path.join(root, "03-工作项目", "Alpha"), { recursive: true });
  return root;
}

function writeNote(file, frontmatter, body = "# Note\n") {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `---\n${frontmatter}\n---\n\n${body}`, "utf8");
}

function setModified(file, date) {
  const time = new Date(`${date}T08:00:00Z`);
  fs.utimesSync(file, time, time);
}

test("parses scalar frontmatter and ignores nested or duplicate keys", () => {
  const front = parseFrontmatter('---\ntype: project\nstatus: "进行中"\ntags:\n  - 项目\nstatus: 已完成\n---\n');
  assert.equal(front.type, "project");
  assert.equal(front.status, "进行中");
  assert.equal(front.tags, "");
});

test("lists live project notes with review age and skips closed, template, and archived notes", () => {
  const root = tempVault();
  try {
    writeNote(path.join(root, "03-工作项目", "Alpha", "Alpha-项目主页.md"),
      "type: project\nstatus: 进行中\nprogress: 3/5\nnext_milestone: 接入评审\nblocker: \"\"\nlast_reviewed: 2026-11-10");
    writeNote(path.join(root, "03-工作项目", "Alpha", "Alpha-已完成.md"),
      "type: project\nstatus: 已完成\nlast_reviewed: 2026-11-18");
    writeNote(path.join(root, "99-模板", "04-项目主页.md"), "type: project\nstatus: 进行中");
    writeNote(path.join(root, "90-归档", "旧项目-项目主页.md"), "type: project\nstatus: 进行中");
    writeNote(path.join(root, "03-工作项目", "Alpha", "需求-导出.md"), "type: requirement\nstatus: 草稿");
    setModified(path.join(root, "03-工作项目", "Alpha", "需求-导出.md"), "2026-11-15");
    const result = listActiveNotes({ vault: root, today: "2026-11-19" });
    const paths = result.notes.map((note) => note.path).sort();
    assert.deepEqual(paths, ["03-工作项目/Alpha/Alpha-项目主页.md", "03-工作项目/Alpha/需求-导出.md"]);
    const project = result.notes.find((note) => note.type === "project");
    assert.equal(project.progress, "3/5");
    assert.equal(project.next_milestone, "接入评审");
    assert.equal(project.days_since_review, 9);
    assert.equal(project.review_basis, "last_reviewed");
    assert.equal(project.missing_review, false);
    const requirement = result.notes.find((note) => note.type === "requirement");
    assert.equal(requirement.review_basis, "mtime");
    assert.equal(requirement.days_since_review, 4);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("marks projects without last_reviewed as stale and filters by --stale", () => {
  const root = tempVault();
  try {
    writeNote(path.join(root, "03-工作项目", "Alpha", "Alpha-项目主页.md"),
      "type: project\nstatus: 进行中\nnext_milestone: 联调");
    writeNote(path.join(root, "03-工作项目", "Alpha", "Beta-项目主页.md"),
      "type: project\nstatus: 进行中\nlast_reviewed: 2026-11-18");
    const all = listActiveNotes({ vault: root, today: "2026-11-19" });
    const alpha = all.notes.find((note) => note.path.includes("Alpha-项目主页"));
    const beta = all.notes.find((note) => note.path.includes("Beta-项目主页"));
    assert.equal(alpha.missing_review, true);
    assert.equal(alpha.review_basis, "missing");
    assert.equal(beta.days_since_review, 1);
    const stale = listActiveNotes({ vault: root, today: "2026-11-19", staleDays: 3 });
    assert.deepEqual(stale.notes.map((note) => note.path), ["03-工作项目/Alpha/Alpha-项目主页.md"]);
    assert.match(stale.notes[0].reason, /last_reviewed 缺失/);
    const strict = listActiveNotes({ vault: root, today: "2026-11-19", staleDays: 3, includeMissingReview: false });
    assert.equal(strict.count, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("filters by explicit status and rejects a non-vault directory", () => {
  const root = tempVault();
  try {
    writeNote(path.join(root, "03-工作项目", "Alpha", "Alpha-项目主页.md"), "type: project\nstatus: 暂停\nlast_reviewed: 2026-11-19");
    writeNote(path.join(root, "03-工作项目", "Alpha", "Gamma-项目主页.md"), "type: project\nstatus: 进行中\nlast_reviewed: 2026-11-19");
    const paused = listActiveNotes({ vault: root, today: "2026-11-19", statuses: ["暂停"] });
    assert.deepEqual(paused.notes.map((note) => note.status), ["暂停"]);
    assert.throws(() => listActiveNotes({ vault: os.tmpdir(), today: "2026-11-19" }), /Not an Obsidian vault/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
