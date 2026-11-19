#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const FRONTMATTER_KEY_RE = /^([A-Za-z_][A-Za-z0-9_-]*):(?:\s*(.*))?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_TYPES = ["project", "requirement", "technical-design", "incident", "experiment", "goal"];
const DEFAULT_CLOSED = ["已完成", "已归档", "已取消", "已废弃", "已关闭", "已修复", "已解决", "关闭"];
const SKIP_DIRS = new Set([".obsidian", ".git", ".trash", "node_modules", "99-模板", "98-附件", "90-归档", ".codex", ".claude", ".pi"]);

function readUtf8(file) {
  return fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
}

function findVault(start) {
  let current = path.resolve(start);
  while (true) {
    if (
      fs.existsSync(path.join(current, ".obsidian")) ||
      fs.existsSync(path.join(current, "主页.md")) ||
      fs.existsSync(path.join(current, "99-模板"))
    ) return current;
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

export function parseFrontmatter(text) {
  if (!text.startsWith("---\n") && !text.startsWith("---\r\n")) return {};
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) return {};
  const values = {};
  for (const line of lines.slice(1, end)) {
    const match = line.match(FRONTMATTER_KEY_RE);
    if (!match) continue;
    const key = match[1];
    if (key in values) continue;
    values[key] = (match[2] || "").trim().replace(/^['"]|['"]$/g, "");
  }
  return values;
}

function walkMarkdown(root, found = []) {
  let entries;
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walkMarkdown(full, found);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      found.push(full);
    }
  }
  return found;
}

function toDateOnly(value) {
  if (!DATE_RE.test(value || "")) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(time) ? null : time;
}

function daysBetween(earlier, later) {
  return Math.round((later - earlier) / 86400000);
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseList(raw) {
  return String(raw || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function listActiveNotes({
  vault,
  types = DEFAULT_TYPES,
  statuses = [],
  closed = DEFAULT_CLOSED,
  staleDays = null,
  today = formatLocalDate(new Date()),
  includeMissingReview = true,
} = {}) {
  if (!vault) throw new Error("Provide a vault root with --vault.");
  const root = findVault(vault);
  if (!root) throw new Error(`Not an Obsidian vault: ${vault}`);
  const todayTime = toDateOnly(today);
  if (todayTime === null) throw new Error(`Invalid --today value: ${today}`);
  const typeSet = new Set(types);
  const statusSet = new Set(statuses);
  const closedSet = new Set(closed);
  const files = walkMarkdown(root);
  const notes = [];
  for (const file of files) {
    let text;
    try {
      text = readUtf8(file);
    } catch {
      continue;
    }
    const front = parseFrontmatter(text);
    if (!front.type || !typeSet.has(front.type)) continue;
    const status = front.status || "";
    if (statusSet.size && !statusSet.has(status)) continue;
    if (!statusSet.size && closedSet.has(status)) continue;
    const reviewed = front.last_reviewed || "";
    const reviewedTime = toDateOnly(reviewed);
    const stat = fs.statSync(file);
    const requiresReview = front.type === "project" || front.type === "goal";
    const modifiedTime = Date.parse(`${formatLocalDate(stat.mtime)}T00:00:00Z`);
    const basisTime = reviewedTime ?? (requiresReview ? null : modifiedTime);
    const daysSince = basisTime === null ? null : Math.max(0, daysBetween(basisTime, todayTime));
    const note = {
      path: path.relative(root, file).split(path.sep).join("/"),
      type: front.type,
      status,
      progress: front.progress || "",
      next_milestone: front.next_milestone || "",
      blocker: front.blocker || "",
      last_reviewed: reviewed,
      days_since_review: daysSince,
      review_basis: reviewedTime !== null ? "last_reviewed" : requiresReview ? "missing" : "mtime",
      modified: formatLocalDate(stat.mtime),
      missing_review: requiresReview && reviewedTime === null,
    };
    if (staleDays !== null) {
      const stale =
        requiresReview && reviewedTime === null
          ? includeMissingReview
          : daysSince !== null && daysSince >= staleDays;
      if (!stale) continue;
      note.reason = reviewedTime === null
        ? requiresReview
          ? "last_reviewed 缺失"
          : `最后修改 ${note.modified}，已 ${daysSince} 天`
        : `last_reviewed ${reviewed}，已 ${daysSince} 天`;
    }
    notes.push(note);

  }
  notes.sort((left, right) => {
    const leftDays = left.days_since_review === null ? Number.POSITIVE_INFINITY : left.days_since_review;
    const rightDays = right.days_since_review === null ? Number.POSITIVE_INFINITY : right.days_since_review;
    if (leftDays !== rightDays) return rightDays - leftDays;
    return left.path.localeCompare(right.path);
  });
  return { vault: root, today, count: notes.length, notes };
}

function dash(value) {
  return value && value.trim() ? value.trim() : "—";
}

function printResult(result) {
  console.log(`vault: ${result.vault}`);
  console.log(`today: ${result.today} | live notes: ${result.count}`);
  for (const note of result.notes) {
    const suffix = note.review_basis === "mtime" ? " mtime" : "";
    const age = note.days_since_review === null ? "—" : `${note.days_since_review}d${suffix}`;
    const parts = [
      `[${age}]`,
      note.type,
      dash(note.status),
      note.path,
      `progress=${dash(note.progress)}`,
      `next=${dash(note.next_milestone)}`,
      `blocker=${dash(note.blocker)}`,
      `review=${dash(note.last_reviewed)}`,
    ];
    if (note.reason) parts.push(`STALE(${note.reason})`);
    console.log(parts.join(" | "));
  }
  const missing = result.notes.filter((note) => note.missing_review).length;
  if (missing) console.log(`warn: ${missing} note(s) have no valid last_reviewed`);
}

function parseArgs(argv) {
  const options = { types: DEFAULT_TYPES, closed: DEFAULT_CLOSED };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--vault") options.vault = argv[++index];
    else if (arg === "--types") options.types = parseList(argv[++index]);
    else if (arg === "--status") options.statuses = parseList(argv[++index]);
    else if (arg === "--closed") options.closed = parseList(argv[++index]);
    else if (arg === "--today") options.today = argv[++index];
    else if (arg === "--stale") {
      const raw = argv[++index];
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid --stale value: ${raw}`);
      options.staleDays = value;
    } else if (arg === "--no-missing") options.includeMissingReview = false;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw new Error(`Unknown active-notes option: ${arg}`);
  }
  return options;
}

const HELP = `Usage: active-notes.mjs --vault <vault-root> [--types a,b] [--status 进行中] [--stale 3] [--today YYYY-MM-DD] [--json]

Lists live project-shaped notes with progress, next_milestone, blocker, and last_reviewed.
--stale N keeps notes whose last_reviewed is missing or at least N days old.`;

export function runActiveNotes(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log(HELP);
    return 0;
  }
  const result = listActiveNotes(options);
  if (options.json) console.log(JSON.stringify(result, null, 2));
  else printResult(result);
  return 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  try {
    process.exitCode = runActiveNotes();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
