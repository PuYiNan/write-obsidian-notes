#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runActiveNotes } from "../scripts/active-notes.mjs";
import { runDiscover } from "../scripts/discover-vault.mjs";
import { installSkill } from "../scripts/install-skill.mjs";
import { runValidate } from "../scripts/validate-note.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

function help() {
  console.log(`write-obsidian-notes ${packageJson.version}

Usage:
  write-obsidian-notes install [--project|--global] [--tools codex claude pi] [--mode copy|link] [--force]
  write-obsidian-notes discover [--start PATH] [--json]
  write-obsidian-notes validate --vault VAULT NOTE [NOTE...]
  write-obsidian-notes active --vault VAULT [--stale N] [--types a,b] [--json]
  write-obsidian-notes version

Install defaults to the current project. Global installation respects CODEX_HOME and CLAUDE_CONFIG_DIR.
`);
}

async function main() {
  const [command = "help", ...args] = process.argv.slice(2);
  if (command === "install") return installSkill(args);
  if (command === "discover") return runDiscover(args);
  if (command === "validate") return runValidate(args);
  if (command === "active") return runActiveNotes(args);
  if (command === "version" || command === "--version" || command === "-v") {
    console.log(packageJson.version);
    return 0;
  }
  if (command === "help" || command === "--help" || command === "-h") {
    help();
    return 0;
  }
  throw new Error(`Unknown command: ${command}`);
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
