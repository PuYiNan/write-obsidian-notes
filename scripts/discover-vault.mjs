#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

function isDirectory(candidate) {
  try {
    return fs.statSync(candidate).isDirectory();
  } catch {
    return false;
  }
}

function isFile(candidate) {
  try {
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

function normalizeCandidate(rawPath) {
  if (!rawPath) return null;
  try {
    const decoded = String(rawPath).includes("%") ? decodeURIComponent(String(rawPath)) : String(rawPath);
    const resolved = path.resolve(decoded.replace(/^~(?=$|[\\/])/, os.homedir()));
    return isDirectory(resolved) ? fs.realpathSync(resolved) : null;
  } catch {
    return null;
  }
}

function addCandidate(found, rawPath, source) {
  const candidate = normalizeCandidate(rawPath);
  if (!candidate) return;
  const key = process.platform === "win32" ? candidate.toLowerCase() : candidate;
  const current = found.get(key) ?? { path: candidate, sources: new Set() };
  current.sources.add(source);
  found.set(key, current);
}

function addAncestors(found, rawStart) {
  let current = path.resolve(rawStart);
  if (isFile(current)) current = path.dirname(current);
  while (true) {
    if (
      isDirectory(path.join(current, ".obsidian")) ||
      isDirectory(path.join(current, "99-模板")) ||
      isFile(path.join(current, "主页.md"))
    ) {
      addCandidate(found, current, "workspace");
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

function configFiles(home, env) {
  const candidates = [];
  if (env.APPDATA) candidates.push(path.join(env.APPDATA, "obsidian", "obsidian.json"));
  candidates.push(path.join(home, "Library", "Application Support", "obsidian", "obsidian.json"));
  candidates.push(path.join(env.XDG_CONFIG_HOME || path.join(home, ".config"), "obsidian", "obsidian.json"));
  return [...new Set(candidates.map((item) => path.resolve(item)))];
}

function addRegistryVaults(found, home, env) {
  for (const config of configFiles(home, env)) {
    if (!isFile(config)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(config, "utf8"));
      const vaults = data && typeof data === "object" ? data.vaults : null;
      if (!vaults || typeof vaults !== "object") continue;
      for (const item of Object.values(vaults)) {
        if (item && typeof item === "object") addCandidate(found, item.path, `registry:${config}`);
      }
    } catch {
      // Ignore unreadable or malformed Obsidian registries and continue discovery.
    }
  }
}

function frontmatterValue(text, key) {
  if (!text.startsWith("---")) return null;
  const lines = text.split(/\r?\n/).slice(0, 80);
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) return null;
  const prefix = `${key}:`;
  const line = lines.slice(1, end).find((entry) => entry.startsWith(prefix));
  return line ? line.slice(prefix.length).trim().replace(/^['"]|['"]$/g, "") : null;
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

function findAiManuals(vault) {
  const matches = [];
  for (const file of walkMarkdown(vault)) {
    try {
      const text = fs.readFileSync(file, "utf8").slice(0, 8192);
      if (frontmatterValue(text, "type") === "system-manual" && frontmatterValue(text, "audience") === "ai") {
        matches.push(path.relative(vault, file).split(path.sep).join("/"));
      }
    } catch {
      // Skip unreadable notes.
    }
  }
  return matches.sort();
}

function describeVault(vault, sources) {
  const markers = {
    obsidian: isDirectory(path.join(vault, ".obsidian")),
    templates: isDirectory(path.join(vault, "99-模板")),
    home_note: isFile(path.join(vault, "主页.md")),
  };
  const aiManuals = findAiManuals(vault);
  const score = Number(markers.obsidian) * 4 + Number(markers.templates) * 2 + Number(markers.home_note) + Number(aiManuals.length > 0) * 3;
  return { path: vault, score, sources: [...sources].sort(), markers, ai_manuals: aiManuals };
}

export function discoverVaults({ start = process.cwd(), home = os.homedir(), env = process.env } = {}) {
  const found = new Map();
  for (const name of ["OBSIDIAN_VAULT", "OBSIDIAN_VAULT_PATH"]) addCandidate(found, env[name], `env:${name}`);
  addAncestors(found, start);
  addRegistryVaults(found, path.resolve(home), env);
  return [...found.values()]
    .map((item) => describeVault(item.path, item.sources))
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));
}

function parseArgs(argv) {
  const options = { json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--start") options.start = argv[++index];
    else if (arg === "--home") options.home = argv[++index];
    else throw new Error(`Unknown discover option: ${arg}`);
  }
  return options;
}

export function runDiscover(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const results = discoverVaults(options);
  if (options.json) console.log(JSON.stringify(results, null, 2));
  else {
    for (const item of results) {
      const manuals = item.ai_manuals.join(", ") || "no AI manual found";
      console.log(`[${item.score}] ${item.path} | ${manuals}`);
    }
  }
  return results.length === 0 ? 1 : results.length > 1 ? 2 : 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  try {
    process.exitCode = runDiscover();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
