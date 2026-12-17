#!/usr/bin/env node
// Install Floorplan into OpenCode. OpenCode has no marketplace, so this copies the three pieces Floorplan
// needs into OpenCode's own config folders, where they load for every project:
//
//   plugin/floorplan.js      the read-only guard for the map's Ask bar (see the file for why it is needed)
//   commands/floorplan.md    the /floorplan command
//   skills/floorplan/        the skill itself (self-contained: its scripts, references and assets)
//
// Global by default (~/.config/opencode, which OpenCode reads on Linux, macOS and Windows). Pass
// --project <dir> to install into one project's .opencode/ instead. Re-run after updating Floorplan to
// refresh the copies; pass --uninstall to remove them. No dependencies, nothing is downloaded.
//
// usage: node tools/install-opencode.mjs [--project <dir>] [--uninstall]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const has = (f) => argv.includes('--' + f);
const opt = (f) => { const i = argv.indexOf('--' + f); return i < 0 ? null : argv[i + 1]; };

// where OpenCode looks for plugins, commands and skills: global config, or one project's .opencode
const target = has('project')
  ? path.join(path.resolve(opt('project')), '.opencode')
  : path.join(os.homedir(), '.config', 'opencode');

// [source under the repo, destination under the target]
const FILES = [
  [path.join('.opencode', 'plugin', 'floorplan.js'), path.join('plugin', 'floorplan.js')],
  [path.join('.opencode', 'commands', 'floorplan.md'), path.join('commands', 'floorplan.md')],
];
const SKILL_SRC = path.join('skills', 'floorplan');
const SKILL_DST = path.join('skills', 'floorplan');

const copyFile = (from, to) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
};
const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else if (e.isFile()) copyFile(a, b);
  }
};
const rmrf = (p) => { try { fs.rmSync(p, { recursive: true, force: true }); return true; } catch { return false; } };

const rel = (p) => path.relative(process.cwd(), p) || '.';

if (has('uninstall')) {
  const removed = [];
  for (const [, dst] of FILES) if (rmrf(path.join(target, dst))) removed.push(dst);
  if (rmrf(path.join(target, SKILL_DST))) removed.push(SKILL_DST + '/');
  console.log(removed.length
    ? `Removed Floorplan from ${target}:\n  ${removed.join('\n  ')}`
    : `Nothing to remove in ${target}.`);
  process.exit(0);
}

const missing = FILES.map(([s]) => s).filter((s) => !fs.existsSync(path.join(REPO, s)));
if (!fs.existsSync(path.join(REPO, SKILL_SRC))) missing.push(SKILL_SRC);
if (missing.length) { console.error(`✗ Missing in this Floorplan checkout: ${missing.join(', ')}`); process.exit(1); }

for (const [src, dst] of FILES) copyFile(path.join(REPO, src), path.join(target, dst));
copyDir(path.join(REPO, SKILL_SRC), path.join(target, SKILL_DST));

console.log(`Installed Floorplan for OpenCode into ${target}`);
console.log(`  plugin/floorplan.js   the map's Ask bar stays read-only`);
console.log(`  commands/floorplan.md run /floorplan in any project`);
console.log(`  skills/floorplan/     ${rel(path.join(target, SKILL_DST))}`);
console.log(' ');
console.log('Start a new OpenCode session, then ask for a floorplan or run /floorplan.');
console.log('Re-run this after updating Floorplan, or: node tools/install-opencode.mjs --uninstall');
