# Syncing this fork with an upstream release

Read this first, in full, before touching git, whenever the task is "upstream
shipped 0.12.0, bring our OpenCode support forward".

## Read this before you promise accuracy

Memory cannot make a rebase accurate. The tests can, and this repo already has
them: `tests/supply-chain.test.mjs`, `tests/ask.test.mjs`, `tests/agents.test.mjs`
and `tests/release.test.mjs` together assert every behaviour this fork added.
A rebase is correct when those are green **and** the host-string audit (step 5) is
clean. Do not report a sync as done on the strength of "no conflicts" — a
conflict-free rebase can still leave OpenCode half-wired, because git resolves
text, not intent.

## Two directions — know which one you are doing

- **Pull upstream into the fork** (keep our fork current) — "The procedure" below.
- **Push our work back upstream as a PR** (contribute OpenCode support) —
  "Contributing our work back upstream" near the end. This is a different job: the
  branch must be stripped of fork-only files first, and it is a one-way door once
  the PR is public.

If the request is "merge with upstream" or "get the latest", it is the first. If
it is "open a PR", "contribute", or "rebase our changes into the upstream pull",
it is the second.

## What this fork is, in one commit range

Upstream base at the time of writing: `94f81b4`, tag `floorplan--v0.11.0`, on
`origin/main`. `origin` is the fork (`github.com:colinquek/floorplan`), so
upstream must be added before fetching it:

```bash
git remote add upstream https://github.com/haydenschmitty/floorplan  # once
git fetch upstream --tags
git log --oneline 94f81b4..upstream/main          # what actually changed
git diff --name-only 94f81b4..upstream/main       # which files, for the table below
```

If `94f81b4..upstream/main` is empty, upstream has not moved since our base —
there is nothing to merge, and a rebase is a no-op. Confirm before doing anything:

```bash
git log --oneline -1 upstream/main                # compare with our base 94f81b4
git describe --tags --abbrev=0 upstream/main      # newest release upstream reaches
```

Do **not** find the newest release with `git tag | tail`: tags sort lexically, so
that returns `floorplan--v0.7.3`, not v0.11.0. Use `git tag --sort=-v:refname` or
`git describe --tags` (verified: lexical `tail` gives 0.7.3, version sort gives
0.11.0).

Our work is everything after that base. To see exactly what must survive:

```bash
git diff --name-status 94f81b4..HEAD
```

## The invariants, not the diff

Conflicts are resolved against these, so they are what to preserve. If a
resolution contradicts any line here, the resolution is wrong.

1. **OpenCode is never a silent fallback.** `serve.mjs` has an `allowed()` filter
   in the engine loop; OpenCode is chosen only when `asked === 'opencode'` or the
   map's `meta.agent` is `opencode`. Claude and Codex still fall back to each
   other. Reason: silently answering a Claude-built map through a different
   vendor's provider is a privacy change nobody asked for.
2. **`FLOORPLAN_ASK=1` is set only on Ask spawns**, in `runAgent`, and nowhere
   else. The guard plugin returns `{}` without it. If it ever leaks into a normal
   session, ordinary OpenCode use starts refusing writes.
3. **No dependency, no lockfile.** The guard is plain `.js`. `@opencode-ai/plugin`
   is not required — its `tool()` is an identity function. A lockfile fails
   `supply-chain.test.mjs` on purpose; do not "fix" that test by deleting the
   assertion.
4. **Only Claude writes `CLAUDE.local.md`.** `build.mjs` must not write it, or
   `AGENTS.md`, for `opencode`.
5. **Blueprint Change stays off for OpenCode** (`structured: false` in `ENGINES`),
   because `opencode run` has no answer schema. `canChange` reads this. Do not
   "helpfully" enable it.
6. **`docs/is-it-safe.md` and the guard are one unit.** The page describes what
   `.opencode/plugin/floorplan.js` does; the supply-chain test asserts it. Change
   one, change the other, in the same commit. The page says "no hooks in Claude
   Code or Codex" for a reason — do not restore the flat "no hooks".

## Conflict risk, by file

Ranked by upstream churn over its last 20 releases, so this predicts where the
rebase actually hurts.

| File | Upstream churn | What to check after resolving |
|---|---|---|
| `README.md` | 11 | Badge, headline, comparison table, install section, quick start, privacy, docs table, 4 FAQ answers all name three hosts |
| `skills/floorplan/SKILL.md` | 8 | Host paragraph, `$floorplan`/`/floorplan` step, step 9 engine list, Health "Fix with OpenCode" |
| `assets/serve.mjs` | 4 | `ENGINES.opencode`, `opencodeRun()`, `allowed()` filter, `cliEnv()` regex, `describeTool()` lowercase names, `onDone(out)` in the close handler, 30 s probe timeout |
| `assets/viewer.html` | 2 | `AGENT` map has an `opencode` branch; the `none` branch lists three CLIs |
| `scripts/lib/agent.mjs` | 1 | `DETECT.opencode`, `CLI_NAMES`, `CLI_COMMANDS`, `cliLabel()` |
| `scripts/open.mjs` | low | `pass` array, `CLI` map, 300-iteration startup wait |
| `scripts/build.mjs` | low | the `AGENT  OpenCode` report line |
| `tests/*` | 0 | union of both, never one side |
| `tools/checksums.mjs` | 0 | `PARTS` still contains `.opencode` |

## The procedure

1. Branch from our tip, never rebase in place: `git checkout -b sync/v0.12.0`.
2. `git rebase --onto upstream/main 94f81b4 update_cq-for-opencode` — replays our
   commits onto the new upstream. Resolve per the invariants above, not per the
   old diff.
3. `node --test tests/supply-chain.test.mjs tests/agents.test.mjs tests/ask.test.mjs tests/release.test.mjs`
   — the fast guardrails. Fix until green. This also rewrites `CHECKSUMS.txt`.
4. `node --test` — the whole suite. Expect ~150 s. `aspnet.test.mjs` has a
   wall-clock guard that fails only under full-suite load on a slow machine;
   re-run it alone before believing it.
5. **The host-string audit.** This catches what tests cannot — new two-host
   strings upstream added in places we never touched, and old ones a conflict
   quietly reverted:

   ```bash
   node .memory-bank/audit-hosts.mjs
   ```

   It diffs every "Claude or Codex"-style phrase in `docs/`, `README.md` and
   `skills/floorplan/` against the reviewed baseline in
   `.memory-bank/host-strings.txt`, and exits non-zero on drift. A raw grep is
   useless here: it returns ~26 hits on a correct tree, because some two-host
   phrasing is deliberate (blueprint Change really is Claude/Codex-only, the live
   demo really is scripted for two). So judge the diff, never blanket-replace:

   - **New line** — usually upstream prose that needs OpenCode added. Fix the file.
   - **Missing line** — usually a conflict that reverted our edit. Restore it.

   Then re-record the baseline and confirm the new files survived:

   ```bash
   node .memory-bank/audit-hosts.mjs --update
   ls .opencode/plugin/floorplan.js .opencode/commands/floorplan.md \
      tools/install-opencode.mjs docs/opencode.md \
      tests/fixtures/fake-cli/fake-opencode.mjs
   grep -c opencode skills/floorplan/assets/serve.mjs   # must be well above zero
   ```

   If upstream renames a host or rewrites the phrasing wholesale, the baseline is
   stale rather than the tree — review, then re-record.

6. `node tools/checksums.mjs --check .` — must report all files identical. Run it
   **with `.opencode/node_modules` present**, since that is the state a real
   checkout gets into; see "OpenCode pollutes a checkout" below.
7. Smoke-test the real thing before calling it done. The fake CLI cannot catch an
   OpenCode-side change:

   ```bash
   node tools/install-opencode.mjs
   opencode --version          # see the version watch below
   node skills/floorplan/scripts/open.mjs <project> --engine opencode
   ```

   Ask one question on the map, confirm progress lines and an answer board, and
   confirm a follow-up resumes.
8. Update `activeContext.md` and `progress.md` with the new base SHA, then commit
   signed. Do not push or open a PR unless asked.

## Version watch: the failure that has no test

This port targets OpenCode **V1** (built and verified on 1.19.6). V2 is a
different API and the docs describe V2, so a CLI upgrade can break this while
every test stays green — the tests use a fake CLI that emits V1 shapes.

Check after any OpenCode upgrade, before anything else:

```bash
opencode --version
opencode run --format json --dir . <<< 'hi' | head -3
```

Still `step_start` / `tool_use` / `text` / `step_finish` with a top-level
`sessionID`? Fine. If it emits `Plugin.define`-era shapes, or `--format json`
changes, `opencodeRun()` and the guard both need work and this file is out of
date. Known V1 constraints, all verified, none of them guesses:

- `Plugin.define` and `ctx.tool.transform` do not exist. Plugins are
  `export default async (ctx) => ({ 'tool.execute.before': ... })`.
- Plugins load from `.opencode/plugin/*.js` and `~/.config/opencode/plugin/`,
  never from a `plugins` config array. Config hooks that mutate `skills` or
  `command` are unreliable against the shared background server — that approach
  was tried and abandoned.
- No `--output-schema`, no read-only sandbox flag, no completion event on the
  stream (`onDone` is called from the spawn's close handler instead).
- The `plan` agent has no read tool non-interactively, so Ask must use `build`.
- Detection uses `OPENCODE` / `OPENCODE_PID`, set for every shell command.
- The CLI starts a shared server that only listens *after* its version probe,
  hence the 30 s probe timeout and 60 s startup wait. Lowering either reintroduces
  flaky startup on a slow machine.

## OpenCode pollutes a checkout — the trap that breaks two tests

Running `opencode` anywhere inside this repo, including `opencode --version`,
makes it write its own `node_modules/` (~60 MB), `package.json`,
`package-lock.json` and `.gitignore` into `.opencode/` — the same folder that
holds our shipped guard plugin and command. This is not a sync problem, it is the
normal state of any checkout someone has actually used OpenCode in, and it looks
like a supply-chain violation:

- the lockfile trips `nothing to install: no dependencies and no install scripts`;
- the extra files break `the OpenCode package is a read-only guard and nothing else`;
- `tools/checksums.mjs` sweeps them into `CHECKSUMS.txt` and `--check .` fails.

All three are already handled, so **do not "fix" them by deleting the OpenCode
files or loosening the tests**:

- `.gitignore` has four `.opencode/...` lines (node_modules, package.json,
  package-lock.json, .gitignore). Git tracks only our two files. This is
  repo-owned, so it holds even if OpenCode stops writing its own ignore file.
- `tools/checksums.mjs` has an `OPENCODE_OWNED` filter that drops those paths.
- `tests/supply-chain.test.mjs` filters them in `allFiles`, and the OpenCode test
  asserts on `git ls-files .opencode` (what a release actually ships) rather than
  the disk listing, so a genuinely committed lockfile still fails the test.

If you see those two tests red, first run `git ls-files .opencode` — it must show
exactly `commands/floorplan.md` and `plugin/floorplan.js`. If it does, the tree is
fine and the failures are the filter regressing, not a real dependency.

## Contributing our work back upstream

A different job from pulling upstream in. The fork branch **cannot be PR'd as-is**:
commits `54caaa6` and `b2f9502` mix the feature with fork-only `.memory-bank/`
files, so a PR from `update_cq-for-opencode` would drag the whole memory bank, the
sync runbook and the audit tool into upstream. Build a clean branch instead.

The fork-only files are exactly `.memory-bank/**`. Everything else is the feature.
Verified split: 28 feature files, 10 memory-bank files.

```bash
git fetch upstream
git checkout -b feature/opencode-host upstream/main
# take every changed file EXCEPT the memory bank, as one staged snapshot
git checkout update_cq-for-opencode -- . ':(exclude).memory-bank'
git diff --cached --name-only | grep .memory-bank && echo "LEAK — stop" || echo "clean"
```

That yields a single staged diff of the 28 feature files with no history and no
memory bank. Review it, then commit once (or split into the logical commits the
fork already has) and push to `origin`:

```bash
git commit -S          # message: the OpenCode feature, not the fork bookkeeping
git push -u origin feature/opencode-host
```

Open the PR against `haydenschmitty/floorplan` `main` from the GitHub web UI (the
`gh` CLI is not installed here). Before opening:

- Re-run the guardrail tests and `node tools/checksums.mjs --check .` on the clean
  branch — it must pass without the memory bank present, since upstream won't have it.
- Expect the maintainer to ask for a `CHANGELOG.md` entry. Upstream's convention is
  one entry per release version; adding one here means bumping the manifest version,
  which is the maintainer's call — raise it in the PR rather than guessing a number.
- A PR is a one-way door: once public, the fork's approach, the guard plugin and the
  "no hooks" narrowing are visible to the upstream maintainer. Confirm that is wanted
  before pushing.

After the PR, keep developing on `update_cq-for-opencode` as before; the clean
branch is a throwaway export, not where work continues.

## Things deliberately not done, so do not "fix" them

- **`CHANGELOG.md` has no OpenCode entry.** `release.test.mjs` requires an entry
  matching the manifest version, so writing one means a version bump — the
  maintainer's call. If upstream's release bumps the version, the fork's changelog
  still needs no entry unless we are the ones releasing.
- **`.memory-bank/` is tracked in the fork** but is not part of the plugin. Keep it
  out of any upstream PR: `git diff upstream/main -- . ':(exclude).memory-bank'`.
- **No `.opencode/plugins/floorplan/index.ts`.** There is no V1 API for registering
  a skill or command from a plugin; the installer copies files instead.
- **`docs/is-it-safe.md` narrows "no hooks"** to Claude Code and Codex. That is
  accurate, not an oversight — OpenCode has no hook file and no marketplace, so a
  plugin is the only mechanism available.
- **The live demo line in README still says Claude Code or Codex.** The demo is
  scripted for those two. Leave it.
