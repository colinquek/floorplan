# System Patterns

## The two-layer split

The thing that makes a new host cheap is that almost nothing knows who built the
map.

- Mechanical layer: `skills/floorplan/scripts/*.mjs` and `scripts/lib/*.mjs`
  (about 10k lines). Scan, parse imports and routes, match HTTP calls to
  endpoints, lay out, render, health check. Host agnostic.
- Host layer: a short list of places that name Claude Code or Codex. This is the
  whole port surface.

## Authoritative files

| File | Role |
|---|---|
| `skills/floorplan/SKILL.md` | The workflow the agent follows. Prose contract. |
| `skills/floorplan/workflow.json` | The same workflow as data, for running with no agent session. |
| `skills/floorplan/scripts/lib/agent.mjs` | `DETECT` map, `AGENTS` list, `CLI_NAMES`, `cliLabel()`. |
| `skills/floorplan/assets/serve.mjs` | Map server. `ENGINES` map, `claudeRun()`, `codexRun()`, `cliEnv()`, `describeCommand()`. |
| `skills/floorplan/assets/viewer.html` | The page. `AGENT_ID` / `AGENT` constant picks the name in prompts. |
| `skills/floorplan/scripts/open.mjs` | Starts the server, prints whether Ask works. Has its own `CLI` label map. |
| `skills/floorplan/scripts/build.mjs` | Records `meta.agent`, prints the `AGENT` line, decides on `CLAUDE.local.md`. |
| `tools/checksums.mjs` | `PARTS` list of directories fingerprinted into `CHECKSUMS.txt`. |

## Engine abstraction in serve.mjs

`ENGINES` is one entry per host: `name`, `site`, `structured`, optional
`schemaFile`, `find()` returning `{ cmd, args, path }`, and `run(body, mode)`
returning `{ args, input, onEvent, lastError? }`.

`runAgent()` spawns `cli.cmd`, feeds `run.input` on stdin, splits stdout on
newlines, JSON-parses each line and hands it to `run.onEvent(ev, out)` where
`out` is `{ progress, answer, fail }`. Adding a host means writing one `run`
function that maps that host's event stream onto those three callbacks.

`structured` gates blueprint editing from the map:
`canChange = !engine || ENGINES[engine].structured`. A host without structured
output simply loses the Change button.

## Agent identity flow

`detectAgent()` reads `--agent` / `FLOORPLAN_AGENT`, else probes env vars, else
defaults to `claude`. The value is stored in `graph.json` at `meta.agent`.
`viewer.html` reads `window.FLOORPLAN_SERVER.engine` first, then `.want`, then
`G.meta.agent`, and picks its label from a hardcoded ternary.

## Distribution pattern

One skill folder, several thin manifests pointing at it:

- `.claude-plugin/plugin.json` plus `.claude-plugin/marketplace.json`
- `.codex-plugin/plugin.json` plus `.agents/plugins/marketplace.json`
- `skills/floorplan/agents/openai.yaml` for the Codex display interface

`tools/checksums.mjs` fingerprints `skills`, `.claude-plugin`, `.codex-plugin`,
`.agents` and `package.json`.

## Test tripwires

`tests/supply-chain.test.mjs` asserts the exact key set of each manifest, that no
hooks or MCP config exist, that no lockfile exists, and a fixed list of programs
the plugin may spawn. `tests/release.test.mjs` asserts every manifest agrees on
name and version. Both fail loudly on an intended change and must be updated in
the same commit as `docs/is-it-safe.md`.

## Notes on extending

- Adding a host is an entry in `agent.mjs` `DETECT`, per its own header comment.
- `cliLabel()` has a hardcoded `engine === 'codex' ? ... : ...` ternary that
  assumes two hosts.
- `cliEnv()` strips host env vars so a spawned CLI does not think it is nested
  inside its own session. A new host needs its vars added there.
