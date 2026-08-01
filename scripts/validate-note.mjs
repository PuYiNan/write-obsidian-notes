#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const QUADRANT_RE = /#任务\/Q[1-4]/g;
const TASK_RE = /^\s*- \[[ xX]\]\s+(.+)$/;
const WIKILINK_RE = /!?\[\[([^\]]+)\]\]/g;
const MARKDOWN_LINK_RE = /!?\[[^\]\n]*\]\(([^)\n]+)\)/g;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CREATED_RE = /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?$/;
const FRONTMATTER_KEY_RE = /^([A-Za-z_][A-Za-z0-9_-]*):(?:\s*(.*))?$/;
const TEMPLATER_RE = /<%[\s\S]*?%>/;
const ILLEGAL_FILENAME_RE = /[<>:"/\\|?*]/;
const WINDOWS_RESERVED_RE = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?$/i;
const RAW_MACHINE_PATH_RE = /[A-Za-z]:[\\/][^\s<>"'）)]+|\\\\[^\\\s]+\\[^\s<>"'）)]+|~[\\/][^\s<>"'）)]+|\/(?:Users|home|Volumes|mnt|tmp|var|opt|etc)\/[^\s<>"'）)]+/g;

function readUtf8(file) {
  const bytes = fs.readFileSync(file);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
}

function findVault(note) {
  let current = path.dirname(note);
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

function parseFrontmatter(text, errors, warnings, { allowTemplater = false } = {}) {
  if (!text.startsWith("---\n") && !text.startsWith("---\r\n")) {
    warnings.push("missing YAML frontmatter");
    return {};
  }
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) {
    errors.push("frontmatter has no closing --- delimiter");
    return {};
  }
  const block = lines.slice(1, end);
  if (block.some((line) => line.includes("\t"))) errors.push("frontmatter contains tab indentation");
  const values = {};
  const keys = [];
  for (const line of block) {
    const match = line.match(FRONTMATTER_KEY_RE);
    if (!match) continue;
    const key = match[1];
    keys.push(key);
    values[key] = (match[2] || "").trim().replace(/^['"]|['"]$/g, "");
  }
  const duplicateKeys = [...new Set(keys.filter((key, index) => keys.indexOf(key) !== index))].sort();
  if (duplicateKeys.length) errors.push(`duplicate frontmatter keys: ${duplicateKeys.join(", ")}`);
  if (!values.type) warnings.push("frontmatter has no non-empty type");
  for (const key of ["date", "target_date"]) {
    const isTemplateExpression = allowTemplater && TEMPLATER_RE.test(values[key] || "");
    if (values[key] && !isTemplateExpression && !DATE_RE.test(values[key])) warnings.push(`${key} is not YYYY-MM-DD: ${values[key]}`);
  }
  const createdIsTemplateExpression = allowTemplater && TEMPLATER_RE.test(values.created || "");
  if (values.created && !createdIsTemplateExpression && !CREATED_RE.test(values.created)) {
    warnings.push(`created is not YYYY-MM-DD or YYYY-MM-DD HH:mm: ${values.created}`);
  }
  return values;
}

function walkMarkdown(root) {
  const files = [];
  const stack = [root];
  const skipped = new Set([".git", ".obsidian", "node_modules"]);
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory() && !skipped.has(entry.name)) stack.push(fullPath);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) files.push(fullPath);
    }
  }
  return files;
}

function buildNoteIndex(vault) {
  const byName = new Map();
  const byRelative = new Map();
  if (!vault || !fs.existsSync(vault)) return { byName, byRelative };
  for (const file of walkMarkdown(vault)) {
    const stem = path.parse(file).name;
    const names = byName.get(stem) || [];
    names.push(file);
    byName.set(stem, names);
    const relative = path.relative(vault, file).split(path.sep).join("/");
    byRelative.set(relative.toLowerCase(), file);
    byRelative.set(relative.slice(0, -3).toLowerCase(), file);
  }
  return { byName, byRelative };
}

function markdownDestination(raw) {
  const value = raw.trim();
  if (value.startsWith("<")) {
    const end = value.indexOf(">");
    return end >= 0 ? value.slice(1, end).trim() : value.slice(1).trim();
  }
  return value.split(/\s+/, 1)[0];
}

function isMachineAbsolutePath(value) {
  const target = value.trim();
  return (
    /^file:/i.test(target) ||
    /^[A-Za-z]:[\\/]/.test(target) ||
    /^\\\\/.test(target) ||
    /^~[\\/]/.test(target) ||
    /^\/(?!\/)/.test(target)
  );
}

function isRemoteDestination(value) {
  return /^[A-Za-z][A-Za-z0-9+.-]*:/.test(value) || /^\/\//.test(value);
}

function lineNumberAt(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

function maskCodeExamples(text) {
  let inFence = false;
  return text.split(/\r?\n/).map((line) => {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      return " ".repeat(line.length);
    }
    if (inFence) return " ".repeat(line.length);
    return line.replace(/`[^`]*`/g, (match) => " ".repeat(match.length));
  }).join("\n");
}

function resolveLocalLink(note, vault, rawTarget) {
  let target = rawTarget.split("#", 1)[0].split("?", 1)[0];
  if (!target) return true;
  try {
    target = decodeURIComponent(target);
  } catch {
    // Keep the original target so malformed encoding becomes an unresolved-link warning.
  }
  const nativeTarget = target.replace(/[\\/]/g, path.sep);
  const candidates = [path.resolve(path.dirname(note), nativeTarget)];
  if (vault) candidates.push(path.resolve(vault, nativeTarget));
  return candidates.some((candidate) => fs.existsSync(candidate));
}

function validatePortableReferences(note, text, vault, errors, warnings) {
  for (const match of text.matchAll(MARKDOWN_LINK_RE)) {
    const target = markdownDestination(match[1]);
    if (!target || target.startsWith("#")) continue;
    const line = lineNumberAt(text, match.index);
    if (isMachineAbsolutePath(target)) {
      errors.push(`line ${line} has a non-portable absolute Markdown link: ${target}`);
      continue;
    }
    if (!isRemoteDestination(target) && !resolveLocalLink(note, vault, target)) {
      warnings.push(`line ${line} has an unresolved Markdown link: ${target}`);
    }
  }

  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const prose = line
      .replace(MARKDOWN_LINK_RE, "")
      .replace(WIKILINK_RE, "")
      .replace(/`[^`]*`/g, "")
      .replace(/\b[A-Za-z][A-Za-z0-9+.-]*:\/\/\S+/g, "");
    const matches = [...prose.matchAll(RAW_MACHINE_PATH_RE)];
    if (matches.length) {
      warnings.push(`line ${index + 1} contains a machine-local absolute path in prose: ${matches[0][0]}`);
    }
  }
}

function validateLinks(note, text, vault, errors, warnings) {
  if (!vault) return;
  const { byName, byRelative } = buildNoteIndex(vault);
  for (const match of text.matchAll(WIKILINK_RE)) {
    const raw = match[1];
    const target = raw.split("|", 1)[0].split("#", 1)[0].split("^", 1)[0].trim();
    if (!target || /^[a-z]+:\/\//i.test(target)) continue;
    if (isMachineAbsolutePath(target)) {
      errors.push(`line ${lineNumberAt(text, match.index)} has a non-portable absolute wikilink: [[${raw}]]`);
      continue;
    }
    const normalized = target.replace(/\\/g, "/");
    const candidates = normalized.toLowerCase().endsWith(".md") ? [normalized] : [normalized, `${normalized}.md`];
    if (candidates.some((candidate) => byRelative.has(candidate.toLowerCase()))) continue;
    const relativePath = path.resolve(path.dirname(note), normalized + (path.extname(normalized) ? "" : ".md"));
    if (fs.existsSync(relativePath)) continue;
    const matches = byName.get(path.parse(normalized).name) || [];
    if (!matches.length) warnings.push(`unresolved wikilink: [[${raw}]]`);
    else if (matches.length > 1) warnings.push(`ambiguous wikilink: [[${raw}]] resolves to ${matches.length} notes`);
  }
}

export function validateNote(rawNote, rawVault = null) {
  const note = path.resolve(rawNote);
  const vault = rawVault ? path.resolve(rawVault) : findVault(note);
  const errors = [];
  const warnings = [];
  let text;
  try {
    text = readUtf8(note);
  } catch (error) {
    return { note, errors: [`cannot read UTF-8 file: ${error.message}`], warnings };
  }
  const basename = path.basename(note);
  if (path.extname(note).toLowerCase() !== ".md") errors.push("file extension is not .md");
  if (ILLEGAL_FILENAME_RE.test(basename)) errors.push("filename contains a cross-platform-unsafe character");
  if (basename.endsWith(" ") || basename.endsWith(".")) errors.push("filename ends with a space or period and is unsafe for cross-platform sync");
  if (WINDOWS_RESERVED_RE.test(basename)) errors.push("filename uses a Windows-reserved basename and is unsafe for cross-platform sync");
  const isTemplate = note.split(path.sep).includes("99-模板");
  parseFrontmatter(text, errors, warnings, { allowTemplater: isTemplate });
  const proseText = maskCodeExamples(text);
  if (TEMPLATER_RE.test(proseText) && !isTemplate) errors.push("unresolved Templater expression outside 99-模板");
  const taskTexts = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const match = line.match(TASK_RE);
    if (!match) continue;
    const quadrants = line.match(QUADRANT_RE) || [];
    if (quadrants.length > 1) errors.push(`line ${index + 1} has multiple task quadrants: ${quadrants.join(", ")}`);
    if (!isTemplate) taskTexts.push(match[1].trim().replace(/\s+/g, " ").toLowerCase());
  }
  const counts = new Map();
  for (const task of taskTexts) counts.set(task, (counts.get(task) || 0) + 1);
  const duplicates = [...counts.values()].filter((count) => count > 1).length;
  if (duplicates) warnings.push(`contains ${duplicates} duplicated task text(s)`);
  validatePortableReferences(note, proseText, vault, errors, warnings);
  validateLinks(note, proseText, vault, errors, warnings);
  return { note, errors, warnings };
}

function parseArgs(argv) {
  const notes = [];
  let vault = null;
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--vault") vault = argv[++index];
    else if (argv[index].startsWith("--")) throw new Error(`Unknown validate option: ${argv[index]}`);
    else notes.push(argv[index]);
  }
  if (!notes.length) throw new Error("Provide at least one Markdown note to validate.");
  return { notes, vault };
}

export function runValidate(argv = process.argv.slice(2)) {
  const { notes, vault } = parseArgs(argv);
  let exitCode = 0;
  for (const note of notes) {
    const result = validateNote(note, vault);
    console.log(`${result.note}: ${result.errors.length ? "FAIL" : "OK"}`);
    for (const message of result.errors) console.log(`  ERROR: ${message}`);
    for (const message of result.warnings) console.log(`  WARN: ${message}`);
    if (result.errors.length) exitCode = 1;
  }
  return exitCode;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  try {
    process.exitCode = runValidate();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
