# Active Context

## Start here

- Work is **committed and pushed**: `25dd013` (the OpenCode port) and `54caaa6`
  (memory bank plus a docs emphasis fix), on `update_cq-for-opencode`, base
  `94f81b4` / tag `floorplan--v0.11.0`.
- **Before syncing onto a new upstream release, read
  [upstream-sync.md](upstream-sync.md) in full.** It holds the invariants, the
  per-file conflict risk, the grep audit that catches what tests cannot, and the
  OpenCode-version watch. A rebase done without it will look clean and be wrong.

## Current focus

Done and verified: full suite 494 pass, 0 fail, 1 skip; guardrail tests 38 pass;
`CHECKSUMS.txt` matches the tree. No open work on the port itself.

Changed: `agent.mjs`, `serve.mjs`, `viewer.html`, `open.mjs`, `build.mjs`,
`SKILL.md`, `tools/checksums.mjs`, `agents/ask/supply-chain.test.mjs`,
`CHECKSUMS.txt`, README and 10 files under `docs/`. New: `.opencode/`,
`tools/install-opencode.mjs`, `docs/opencode.md`,
`tests/fixtures/fake-cli/fake-opencode.mjs`.

Open, if ever picked up: structured answers for OpenCode via a registered answer
tool, which is what would re-enable blueprint **Change**; and a PR upstream.

## Verified before planning

- Fork remote and branch confirmed.
- OpenCode 1.19.6 installed at `~/.opencode/bin/opencode`.
- `opencode run --format json` works non-interactively and streams parseable
  events.
- `OPENCODE=1` and `OPENCODE_PID` are visible to shell commands, so detection
  needs no config.
- The `plan` agent has no read tool in `opencode run`, so the Ask bar must use
  `build`.
- No `--output-schema`, so `structured: false` for OpenCode at first.

## Spike results (plugin API, 1.19.6)

- Installed OpenCode is V1, not the V2 in the docs. `Plugin.define` and
  `ctx.tool.transform` do not exist here. Use `export default async (ctx) => ({
  tool, "chat.message", ... })`.
- Custom tools register and execute from a returned `tool` map with plain
  objects. Proven by a filesystem side effect from `execute`.
- `@opencode-ai/plugin` is NOT needed: `tool()` is an identity function. Keeping
  the plugin dependency-free avoids a lockfile, which
  `tests/supply-chain.test.mjs:58` forbids.
- Decision: nothing to install. Runtime deps already present.

## User decisions locked

- Full plugin (`.opencode/` plugin + command), not skill-only.
- OpenCode is used only when it built the map or `--engine opencode` is passed;
  never a silent fallback for Claude/Codex users.
- Skip the appscloud-ignore-agent-files script for this fork.
- Machine is slow: raise OpenCode CLI timeouts, prefer `--pure`, batch terminal
  probes. See techContext "Performance on a slow machine".

## The change list

See the numbered plan in this session. Grouped:

1. Detection: `agent.mjs` `DETECT`, `CLI_NAMES`, `cliLabel()` ternary.
2. Engine: `serve.mjs` `ENGINES.opencode`, new `opencodeRun()`, `cliEnv()`,
   `describeTool()` for OpenCode tool names.
3. Labels: `viewer.html` `AGENT` ternary, `open.mjs` `CLI` map, `build.mjs`
   `AGENT` report line.
4. Skill text: `SKILL.md` host paragraph, `allowed-tools` note.
5. Packaging: `.opencode/` plugin and command, `tools/checksums.mjs` `PARTS`.
6. Tests: `agents.test.mjs`, `ask.test.mjs`, `release.test.mjs`,
   `supply-chain.test.mjs`.
7. Docs: `docs/opencode.md` plus README and docs cross-links.

## Open decisions — all settled

- Ship the zero-dependency `.opencode/` package (plain `.js` guard + command +
  installer), not TypeScript. No new runtime, no lockfile.
- The appscloud-ignore-agent-files script is skipped for this fork, as asked.
- OpenCode is NOT a fallback engine. Claude and Codex still fall back to each
  other. A test pins that a Claude-built map does not pick OpenCode even when it
  is the only CLI present.

## Patterns to keep

- Every host-specific string lives in one of the small label maps, never inline.
- A missing capability degrades to a hidden button, not a broken one.
- Any change to shipped files means re-running `node tools/checksums.mjs`.
- Any change to what the plugin can spawn means updating
  `tests/supply-chain.test.mjs` and `docs/is-it-safe.md` in the same commit.
- `docs/is-it-safe.md` and the guard are one unit: the page describes what the
  plugin does, the test asserts it. Change one, change the other.
- `node --test tests/supply-chain.test.mjs` rewrites `CHECKSUMS.txt` as part of
  its own run, so running it is also how the file is kept current.

## Learnings

- The repo already anticipated this. `agent.mjs` says "Adding an agent is an
  entry here" and `ENGINES` is a clean strategy map. The port is filling in
  tables, not restructuring.
- `workflow.json` is the host-free description of the same workflow. It is the
  cheapest proof that the core is host agnostic, and a good template for an
  OpenCode-driven driver if one is ever wanted.
