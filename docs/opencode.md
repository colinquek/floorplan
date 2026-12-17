# Floorplan in OpenCode

Floorplan works in [OpenCode](https://opencode.ai) the same way it works in Claude Code and Codex: the same skill, scripts and map, on your own sign-in. There are no API keys to set up.

## What you need

- [OpenCode](https://opencode.ai/docs) 1.4 or newer, with a provider connected (`opencode auth login`).
- [Node.js](https://nodejs.org) 18 or newer.

## Install

OpenCode has no plugin marketplace, so Floorplan installs by copying its three pieces into OpenCode's own config folders. From a Floorplan checkout:

```bash
node tools/install-opencode.mjs
```

That puts them in `~/.config/opencode`, which OpenCode reads for every project:

| Installed | What it does |
| --- | --- |
| `plugin/floorplan.js` | Keeps the map's Ask bar read-only |
| `commands/floorplan.md` | The `/floorplan` command |
| `skills/floorplan/` | The skill: its scripts, references and the map itself |

To install into one project instead of everywhere, pass a folder:

```bash
node tools/install-opencode.mjs --project /path/to/my-app
```

That writes to `/path/to/my-app/.opencode/`. Then start a new OpenCode session. Re-run the same command after updating Floorplan to refresh the copies.

## Make your first map

Open your project in OpenCode and ask in plain words:

> Draw a floorplan of this codebase

To call it by name, type `/floorplan`. Everything after that is the same as in Claude Code ([Getting started](getting-started.md#make-your-first-map)): OpenCode scans the code, describes every part, file and web request, builds the map and opens it. Later, "update the floorplan" re-reads only what changed.

OpenCode runs the map's server as a normal command, so it keeps running after the command ends and the Ask bar can reach it. If the map's server stops, start it yourself from the project folder:

```bash
node floorplan/serve.mjs
```

## Asking questions on the map

The map's Ask bar runs your own OpenCode on your computer: `opencode run --format json`, in your project folder, on the provider you have connected. It reads the map and your source to answer, and can't change any files. A follow-up question resumes the same OpenCode session, so it remembers the conversation.

OpenCode is used only for a map you built with OpenCode, or when you ask for it. It is never picked up behind your back for a map Claude Code or Codex built. To choose it:

```bash
node floorplan/serve.mjs --engine opencode
```

It finds `opencode` on your PATH, and the default install at `~/.opencode/bin/opencode`. If yours is somewhere else, pass `--opencode /path/to/opencode`. `--model provider/model` picks the model; otherwise your OpenCode settings decide.

### How it stays read-only

`opencode run` has no read-only sandbox flag, so Floorplan supplies one. The map's server starts OpenCode with `FLOORPLAN_ASK=1`, and the installed `plugin/floorplan.js` watches every tool call in that session: it refuses edits and writes, and refuses shell commands unless they are a `node floorplan/query.mjs` read. Your ordinary OpenCode sessions never see this — the plugin does nothing at all unless the map's server set that variable.

## What's different from Claude Code

- **No notes file.** In Claude Code, Floorplan can keep a short note in `CLAUDE.local.md` (personal and never committed, and only if you say yes) that points future sessions at the map. OpenCode has no personal, uncommitted equivalent (`AGENTS.md` is shared with your team), so in OpenCode Floorplan leaves your project's notes alone.
- **No Claude app.** Publishing the map to the Claude app is a Claude feature. In OpenCode the map opens in your browser, served from your computer.
- **No Change switch on blueprints.** Codex answers a blueprint change request with the updated plan as text, which the map's server saves. OpenCode can't be given an answer schema, so on a blueprint its Ask bar answers questions but has no **Change** switch — ask OpenCode in a session to edit the plan instead.
- **"Fix with OpenCode".** The Health panel's ready-made fix prompts are for pasting into OpenCode, and on a blueprint so is **Build this with OpenCode**.

## Update or remove it

Re-run the installer to refresh the copies after updating Floorplan:

```bash
node tools/install-opencode.mjs
```

To take it out:

```bash
node tools/install-opencode.mjs --uninstall
```

Add `--project <dir>` to either command if you installed per project. Your maps stay in each project's `floorplan/` folder until you delete them.

## Trying a working copy

The installer always copies from the checkout you run it in, so point it at your clone:

```bash
cd /path/to/floorplan && node tools/install-opencode.mjs
```

After you change the plugin or the skill there, run it again and start a new OpenCode session — OpenCode reads the installed copy, not your clone.
