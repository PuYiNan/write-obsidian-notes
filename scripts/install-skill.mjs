#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SKILL_NAME = "write-obsidian-notes";
const RUNTIME_ENTRIES = ["SKILL.md", "agents", "references", "scripts"];
const SOURCE_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function expandHome(value, home) {
  return path.resolve(String(value).replace(/^~(?=$|[\\/])/, home));
}

function sameLocation(left, right) {
  try {
    return fs.realpathSync(left) === fs.realpathSync(right);
  } catch {
    return path.resolve(left) === path.resolve(right);
  }
}

function assertSafeTarget(target) {
  if (path.basename(target) !== SKILL_NAME || path.basename(path.dirname(target)) !== "skills") {
    throw new Error(`Refusing unsafe install target: ${target}`);
  }
}

function removeExactTarget(target) {
  assertSafeTarget(target);
  fs.rmSync(target, { recursive: true, force: true });
}

function copyRuntime(source, target) {
  assertSafeTarget(target);
  fs.mkdirSync(target, { recursive: true });
  try {
    for (const entry of RUNTIME_ENTRIES) {
      fs.cpSync(path.join(source, entry), path.join(target, entry), {
        recursive: true,
        filter: (item) => !/[\\/]__pycache__(?:[\\/]|$)|\.pyc$|[\\/]\.DS_Store$/.test(item),
      });
    }
  } catch (error) {
    removeExactTarget(target);
    throw error;
  }
}

function installTarget(source, target, mode, force) {
  source = path.resolve(source);
  target = path.resolve(target);
  assertSafeTarget(target);
  if (fs.existsSync(target) && sameLocation(source, target)) {
    console.log(`SKIP ${target} (already the source)`);
    return;
  }
  if (fs.existsSync(target)) {
    if (!force) throw new Error(`${target} already exists; rerun with --force to replace this exact skill directory`);
    removeExactTarget(target);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (mode === "link") {
    try {
      fs.symlinkSync(source, target, process.platform === "win32" ? "junction" : "dir");
    } catch (error) {
      throw new Error(`Could not create ${target}; use --mode copy where symbolic links are restricted. ${error.message}`);
    }
  } else copyRuntime(source, target);
  console.log(`INSTALLED ${target} (${mode})`);
}

function parseArgs(argv) {
  const options = { tools: ["codex", "claude", "pi"], mode: "copy", scope: "project", force: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--project") options.scope = "project";
    else if (arg === "--global") options.scope = "global";
    else if (arg === "--force") options.force = true;
    else if (arg === "--mode") options.mode = argv[++index];
    else if (arg === "--home") options.home = argv[++index];
    else if (arg === "--project-dir") options.projectDir = argv[++index];
    else if (arg === "--codex-root") options.codexRoot = argv[++index];
    else if (arg === "--claude-root") options.claudeRoot = argv[++index];
    else if (arg === "--pi-root") options.piRoot = argv[++index];
    else if (arg === "--tools") {
      const tools = [];
      while (index + 1 < argv.length && !argv[index + 1].startsWith("--")) {
        tools.push(...argv[++index].split(",").filter(Boolean));
      }
      options.tools = tools;
    } else throw new Error(`Unknown install option: ${arg}`);
  }
  if (!options.tools.length || options.tools.some((tool) => !["codex", "claude", "pi"].includes(tool))) {
    throw new Error("--tools accepts codex, claude, and/or pi");
  }
  if (!['copy', 'link'].includes(options.mode)) throw new Error("--mode must be copy or link");
  return options;
}

export function installSkill(argv = process.argv.slice(2), env = process.env) {
  const options = parseArgs(argv);
  const home = path.resolve(options.home || os.homedir());
  const projectDir = path.resolve(options.projectDir || process.cwd());
  let targets;
  if (options.scope === "project") {
    targets = {
      codex: path.join(projectDir, ".codex", "skills", SKILL_NAME),
      claude: path.join(projectDir, ".claude", "skills", SKILL_NAME),
      pi: path.join(projectDir, ".pi", "skills", SKILL_NAME),
    };
  } else {
    const codexRoot = expandHome(options.codexRoot || env.CODEX_HOME || path.join(home, ".codex"), home);
    const claudeRoot = expandHome(options.claudeRoot || env.CLAUDE_CONFIG_DIR || path.join(home, ".claude"), home);
    const piRoot = expandHome(options.piRoot || path.join(home, ".pi", "agent"), home);
    targets = {
      codex: path.join(codexRoot, "skills", SKILL_NAME),
      claude: path.join(claudeRoot, "skills", SKILL_NAME),
      pi: path.join(piRoot, "skills", SKILL_NAME),
    };
  }
  for (const tool of [...new Set(options.tools)]) installTarget(SOURCE_ROOT, targets[tool], options.mode, options.force);
  return 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  try {
    process.exitCode = installSkill();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
