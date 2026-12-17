# Tech Context

## Runtime

- Node.js 18 or newer. Plain ESM `.mjs`, no build step, no bundler.
- Zero dependencies, by policy and by test. `package.json` is `private: true`
  and exists for `npm test`.
- Tests: `node --test`, so `npm test`. Fixtures under `tests/fixtures`.
- CI: `.github/workflows/test.yml` and `macos.yml`.

## Vendored assets

`skills/floorplan/assets/vendor/` holds elkjs 0.9.3 and the Inter and
JetBrains Mono fonts. `build.mjs` inlines them so the map works offline.
`tests/supply-chain.test.mjs` checks vendored files match published versions.

## Host CLIs the map spawns

| Host | Discovery | Ask command |
|---|---|---|
| Claude Code | `which claude`, `~/.local/bin/claude`, `%APPDATA%\npm\claude.cmd` | `claude -p --output-format stream-json --json-schema ...` |
| Codex | `which codex`, Codex desktop app bundle | `codex exec --json --sandbox read-only --skip-git-repo-check --ephemeral --output-schema <file> -C <root>` |
| OpenCode | to be added: `which opencode`, `~/.opencode/bin/opencode` | `opencode run --format json` |

## OpenCode environment facts (verified locally, v1.19.6)

- Binary is a single Bun-compiled ELF at `~/.opencode/bin/opencode`. `strings`
  finds nothing useful in it, so env vars were probed by running a command
  through it instead.
- Shell commands run by OpenCode see `OPENCODE=1` and `OPENCODE_PID=<pid>`.
  These are the detection hooks.
- `opencode run --format json` emits one JSON object per line with `type` of
  `step_start`, `tool_use`, `text`, `step_finish`, and carries `sessionID` at
  top level.
- `tool_use` shape: `part.tool` (`read`, `glob`, `grep`, `bash`, ...),
  `part.callID`, `part.state.status` (`completed` or `error`),
  `part.state.input`, `part.state.output`, `part.state.error`.
- Final answer is the last `type: "text"` event, `part.text`.
- `--session <id>` resumes a session, which replaces Codex's `convos` transcript
  trick.
- `--model provider/model` and `--variant` exist. `--agent <name>` selects an
  agent.
- The `plan` agent has no read tool in non-interactive runs, so it cannot answer
  questions about source. The Ask bar must use `build`, not `plan`.
- No `--output-schema`, so no structured output. `--auto` exists but grants
  write permission, which the Ask bar must not use.

## OpenCode extension surface

- Skills: discovered from `.opencode/skills`, `.claude/skills`,
  `.agents/skills`, global and project. `SKILL.md` with `name`, `description`,
  optional `metadata.opencode/autoinvoke`. `${CLAUDE_SKILL_DIR}` is not
  substituted, same gap Codex has.
- Plugins: `.opencode/plugins/<name>/index.ts`, or a package via
  `opencode plugin add`. V2 API is `Plugin.define({ id, setup(ctx) })` with
  `ctx.tool.transform`, `ctx.skill.transform`, `ctx.command.transform`,
  `ctx.agent.transform`, and hooks on session, tool, shell and permission.
  V1 exported a `server()` function returning hook maps.
- Commands: `.opencode/commands/<name>.md`.
- No marketplace concept. Install is `opencode plugin add github:owner/repo` or
  a local path in `opencode.jsonc`.

## Dependencies for OpenCode support (spike verdict, v1.19.6)

Runtime needs, all already present — nothing to install:

- Node >= 18. Have v22.22.1.
- OpenCode CLI on PATH. Have `~/.opencode/bin/opencode` 1.19.6.
- The floorplan scripts are already zero-dependency `.mjs`.

Optional, dev-only, NOT installed:

- `@opencode-ai/plugin` (npm, latest 1.19.6). Verified: `tool()` is
  `function tool(input){return input}` plus `tool.schema = z`. A plain
  `{ description, args, async execute() }` object registers and executes
  identically without it. It only adds TypeScript types and a zod re-export.
- Installing it is BLOCKED by this repo's own guarantees:
  `tests/supply-chain.test.mjs:58` asserts no `package-lock.json` exists
  ("nothing is installed"), and `package.json` is `private` with zero deps.
  `npm install` would create a lockfile and `node_modules`, failing that test
  and breaking `docs/is-it-safe.md`. So the plugin ships as plain `.js` with
  plain-object tools, no SDK, no lockfile.

Plugin API facts for 1.19.6 (V1, not the V2 in current docs):

- A plugin is `export default async (ctx) => ({ ... })`. `ctx` keys:
  `options, agent, aisdk, catalog, command, integration, plugin, reference, skill`.
  There is no `ctx.tool` / `ctx.skill.transform` in this version — that is V2.
- Custom tools come from the returned `tool: { name: {description,args,execute} }`.
- Hooks come from returned keys like `"chat.message"`, `"tool.execute.before"`.
- Discovered from `.opencode/plugin/*.js` (singular `plugin` also works) and
  `.opencode/tool/<name>.js`. `.opencode/plugins/<dir>/index.js` loads too.
- `opencode run --format json` streams `step_start | tool_use | text |
  step_finish`, each with top-level `sessionID`. `tool_use` has
  `part.tool`, `part.state.{status,input,output,error}`. Final answer is the
  last `text` event's `part.text`. `--session <id>` resumes.
- The `plan` agent has no read tool non-interactively; Ask must use `build`.

## Performance on a slow machine

The user's machine is slow; OpenCode cold-starts a 215 MB Bun binary and may
attach a shared background server. Build the port to tolerate this:

- `serve.mjs` `--version` probe uses `execFileSync(..., timeout: 15000)`. Raise
  the OpenCode path to ~30000 ms, or skip the version probe when it times out
  rather than treating the engine as missing.
- `runAgent()` has no wall-clock timeout on the spawned CLI, which is correct
  for slow answers; do not add a short one. The browser SSE and the map's own
  Stop button are the cancel path.
- `open.mjs` waits up to 100 x 200 ms = 20 s for the map server to listen. That
  is the floorplan server, not OpenCode, so it is fine; the OpenCode cost is
  per-question latency, surfaced as a spinner.
- Prefer `--pure` on Ask runs to skip loading the user's other plugins, cutting
  per-question startup. Confirm it does not disable the read tools we need.
- When driving OpenCode from a terminal during development, use generous
  timeouts (>= 90 s) and avoid repeated `opencode run` calls; batch questions
  into one run where possible.

## Tooling constraints

- `tools/checksums.mjs` must be re-run to regenerate `CHECKSUMS.txt` whenever a
  shipped file changes.
- `docs/is-it-safe.md` and `tests/supply-chain.test.mjs` move together.
