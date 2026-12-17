# Project Brief

## What this repository is

Floorplan is a coding-agent plugin that turns a codebase into an interactive
node-graph map. Every subsystem, module, file and HTTP route gets a plain-English
name and a one-line description, connected by the imports and HTTP calls between
them, at several zoom levels. The map is written to `floorplan/index.html` inside
the code being mapped and is never committed.

## This working copy

- Fork: `git@github.com:colinquek/floorplan.git` (remote `origin`)
- Upstream: `haydenschmitty/floorplan`, synced at v0.11.0, commit `94f81b4`
- Working branch: `update_cq-for-opencode`
- Purpose of the fork: add OpenCode as a supported host agent alongside
  Claude Code and Codex.

## Core requirements

- Zero runtime dependencies. `package.json` exists only to give `npm test` a
  home. Nothing is installed, nothing is downloaded at runtime.
- The map is self-contained and makes no outside network requests. The layout
  engine (elkjs) and fonts are vendored and inlined at build time.
- One outbound network call only, the opt-in waitlist prompt. Guarded by
  `tests/supply-chain.test.mjs`.
- Everything the plugin runs is fingerprinted in `CHECKSUMS.txt`.
- Node 18 or newer. The scripts are plain `.mjs` with no build step.

## Scope of the OpenCode work

- Make the existing skill discoverable and runnable under OpenCode.
- Make the map's Ask bar able to answer questions through the OpenCode CLI.
- Add the packaging a user needs to install it, without breaking the
  supply-chain guarantees above.
- Out of scope: changing how maps are scanned, laid out, or rendered.

## Hard constraints

- Do not break `npm test`. `tests/supply-chain.test.mjs` and
  `tests/release.test.mjs` are tripwires that fail on intended changes, which
  must then be updated together with `docs/is-it-safe.md`.
- Do not add a dependency, a lockfile, a hook, or an MCP server.
- Do not modify the upstream default behaviour for Claude Code or Codex users.
