# Progress

## What works today

- Upstream Floorplan 0.11.0 builds and maps codebases under Claude Code, Codex
  and, in this fork, OpenCode.
- `npm test` is the whole verification surface and runs on `node --test`.
- The fork is two commits ahead of upstream `94f81b4`, so any diff on this branch
  is attributable to the OpenCode work.
- `.memory-bank/upstream-sync.md` is the runbook for carrying this forward across
  upstream releases. Read it before any rebase.

## Status of the OpenCode work

| Area | Status |
|---|---|
| Feasibility assessed against the real repo | done |
| OpenCode CLI behaviour verified locally | done |
| Change list produced | done |
| Memory bank created | done |
| Code changes | done |
| Tests updated | done |
| Docs written | done |
| `CHECKSUMS.txt` regenerated | done (63 files, `.opencode/` included) |
| Full suite green | done (494 pass, 0 fail, 1 skip) |
| Committed and pushed | done (`25dd013`, `54caaa6`) |

## What is left

- Nothing on the port. Optional: a PR upstream, and structured answers for
  OpenCode (which would re-enable blueprint **Change**).
- `CHANGELOG.md` deliberately untouched. `tests/release.test.mjs` requires an
  entry matching the manifest version, so an entry means a version bump — the
  maintainer's call, not part of a feature branch.
- Not re-verified since the last `serve.mjs` edit: a live end-to-end Ask against
  the real CLI. Covered by the fake-CLI test and verified live earlier, but the
  fake cannot catch an OpenCode-side change. Step 7 of upstream-sync.md covers it.

## What was built, and where it differed from the plan

Phase 1 shipped as planned: `agent.mjs` detection and `cliLabel`, the
`opencodeRun()` engine in `serve.mjs`, `cliEnv()`/`describeTool()`, the
viewer/open/build labels, `SKILL.md`, detection and engine tests,
`docs/opencode.md` plus README and `docs/README.md`, and `CHECKSUMS.txt`.

Phase 2 shipped, differently from the sketch. There is no
`.opencode/plugins/floorplan/index.ts`: OpenCode 1.19.6 has no plugin API for
registering a skill or a command, and a config hook that mutates `skills`/`command`
proved unreliable against its shared background server. Instead:

- `.opencode/plugin/floorplan.js` — the read-only guard, a plain object, no SDK.
- `.opencode/commands/floorplan.md` — the `/floorplan` command.
- `tools/install-opencode.mjs` — copies those two plus `skills/floorplan/` into
  `~/.config/opencode` (or `--project <dir>/.opencode`), with `--uninstall`.
- `tools/checksums.mjs` `PARTS` gained `.opencode`.

Not done, still open if wanted: structured answers via a registered answer tool,
which is what would re-enable blueprint **Change** under OpenCode.

## Known issues and risks

- OpenCode is mid-migration from V1 to V2 plugins. This port targets V1
  (`opencode run --format json`, `tool.execute.before`). `Plugin.define` and
  `ctx.tool.transform` are V2 and do not exist in 1.19.6, so a V2 upgrade is the
  likeliest thing to break this.
- The read-only guard is the weakest link. It is a plugin, not a sandbox: an
  OpenCode bug that skips `tool.execute.before`, or a write through a tool name
  not in `WRITE_TOOLS`, is not caught. `WRITE_TOOLS` covers
  `edit,write,patch,apply_patch,multiedit,multi_edit`; a new write tool in a
  future OpenCode needs adding there.
- `docs/is-it-safe.md` used to promise "no hooks" flatly. That is now "no hooks
  in Claude Code or Codex", because installing for OpenCode necessarily copies a
  plugin that runs in a session. The claim and the guard are pinned together in
  `tests/supply-chain.test.mjs`.
- `tools/checksums.mjs --check` does NOT work on an OpenCode install: it reports
  every repo file the install omits as `Missing:` and exits non-zero. Verified.
  The docs tell people to `sha256sum` the guard and `grep '.opencode/'
  CHECKSUMS.txt` instead.
- `tests/aspnet.test.mjs` has a wall-clock guard (<2000 ms) that fails only under
  full-suite load on a slow machine. It passes in isolation. Pre-existing, not a
  regression from this work.
- First Ask latency is higher than the Claude path: `opencode run` starts a
  shared background server and only listens after its version probe. Mitigated
  with a 30 s probe timeout and a 60 s startup wait in `open.mjs`.

## Decision history

- Chose `opencode run --format json` over the HTTP server API. It matches how
  `claude -p` and `codex exec` are already spawned, so it reuses `runAgent()`
  unchanged.
- Chose the `build` agent over `plan` for Ask, because `plan` has no read tool
  non-interactively and would answer from the map only.
- OpenCode is never a silent fallback. Claude and Codex fall back to each other;
  OpenCode answers only for a map it built, or one given `--engine opencode`.
  Decided because a Claude-built map answering through a different vendor's
  provider would be a silent privacy change. Enforced by the `allowed()` filter
  in `serve.mjs` and pinned by a test.
- No `@opencode-ai/plugin` dependency. Its `tool()` is an identity wrapper, and
  installing anything would create a lockfile, which
  `tests/supply-chain.test.mjs` forbids. Plain `.js` ships instead.
- Read-only is done with `FLOORPLAN_ASK=1` plus the guard plugin rather than a
  prompt instruction, because `opencode run` has no sandbox flag and a prompt is
  not enforcement. The variable is set only on Ask spawns, so ordinary OpenCode
  sessions are untouched.
