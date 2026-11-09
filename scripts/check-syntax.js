#!/usr/bin/env node
/**
 * Syntax-check every JavaScript file in the repository.
 *
 * The previous implementation was a hand-maintained list of `node --check`
 * calls inside package.json, which silently drifted out of date whenever a
 * file was added or renamed. Walking the tree keeps CI honest with zero
 * dependencies.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const ROOT_ENTRIES = ["server.js", "src", "public", "test", "scripts"];
const IGNORED_DIRECTORIES = new Set(["node_modules", ".git", "data", "coverage", "dist", ".github"]);

function collectJavaScriptFiles(target) {
  const absolute = resolve(root, target);
  const files = [];
  let entries;
  try {
    entries = readdirSync(absolute, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const fullPath = join(absolute, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED_DIRECTORIES.has(entry.name)) files.push(...collectJavaScriptFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(fullPath);
    }
  }
  return files;
}

const files = ROOT_ENTRIES.flatMap((entry) => collectJavaScriptFiles(entry)).sort();
if (files.length === 0) {
  console.error("No JavaScript files found to check. Refusing to report success.");
  process.exit(1);
}

const failures = [];
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failures.push({ file: relative(root, file).split(sep).join("/"), output: (result.stderr || "").trim() });
  }
}

if (failures.length > 0) {
  for (const { file, output } of failures) console.error(`✖ ${file}\n${output}\n`);
  console.error(`Syntax check failed for ${failures.length} of ${files.length} files.`);
  process.exit(1);
}

console.log(`Syntax check passed for ${files.length} files.`);
