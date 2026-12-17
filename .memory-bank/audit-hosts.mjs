#!/usr/bin/env node
// Fork-only audit: has a sync drifted the "which hosts are named" prose?
//
// A raw grep for two-host phrasing returns ~26 hits on a correct tree, because
// some of them are deliberate (blueprint Change really is Claude/Codex-only, the
// live demo really is scripted for two hosts). So this diffs against a reviewed
// baseline instead of asking a human to re-judge 26 lines every release.
//
//   node .memory-bank/audit-hosts.mjs           # compare against the baseline
//   node .memory-bank/audit-hosts.mjs --update  # re-record it after reviewing
//
// Non-zero exit means drift. Read each line before re-recording: a new hit is
// usually upstream prose that needs OpenCode added, and a vanished hit is
// usually a conflict that reverted one of our edits.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = path.join(REPO, '.memory-bank', 'host-strings.txt');
const PATTERN = 'Claude Code or Codex|Claude or Codex|Claude Code and Codex|claude or codex|Claude Code, Codex|Claude, Codex';

const current = () => {
  const out = execFileSync('grep', ['-rn', '-E', PATTERN, 'docs', 'README.md', 'skills/floorplan',
    '--include=*.md', '--include=*.mjs', '--include=*.js', '--include=*.html'],
  { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  // line numbers drop out, so a reflow elsewhere in a file is not reported as drift
  return out.split('\n').filter(Boolean).map((l) => l.replace(/:(\d+):/, ':')).sort();
};

let lines;
try {
  lines = current();
} catch {
  lines = []; // grep exits 1 when nothing matches
}

if (process.argv.includes('--update')) {
  fs.writeFileSync(BASE, lines.join('\n') + '\n');
  console.log(`Recorded ${lines.length} host-naming lines in ${path.relative(REPO, BASE)}.`);
  process.exit(0);
}

if (!fs.existsSync(BASE)) {
  console.error('No baseline. Run: node .memory-bank/audit-hosts.mjs --update');
  process.exit(1);
}
const baseline = fs.readFileSync(BASE, 'utf8').split('\n').filter(Boolean);
const gone = baseline.filter((l) => !lines.includes(l));
const added = lines.filter((l) => !baseline.includes(l));

if (!gone.length && !added.length) {
  console.log(`Clean: ${lines.length} host-naming lines match the baseline.`);
  process.exit(0);
}
if (added.length) console.log(`\nNew since the baseline — usually upstream prose that needs OpenCode:\n  ${added.join('\n  ')}`);
if (gone.length) console.log(`\nGone since the baseline — usually a conflict that reverted our edit:\n  ${gone.join('\n  ')}`);
console.log('\nReview each, fix the file, then: node .memory-bank/audit-hosts.mjs --update');
process.exit(1);
