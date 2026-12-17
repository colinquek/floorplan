# Product Context

## Why it exists

People build apps with heavy AI help and cannot explain how the result fits
together. "What happens when someone checks out?" has no answer without reading
the code. Floorplan draws the diagram nobody drew, in words the owner can read.

## Who it is for

- Builders who shipped with AI and do not read the code.
- Teams onboarding someone onto an unfamiliar repo.
- Anyone working alongside an agent who wants to see which parts a change touched.

## How it should work

- Ask in plain words, get a map a few minutes later. No config, no API keys, it
  runs on the sign-in the host agent already has.
- Plain language by default. "Takes card payments at checkout", not "Stripe API
  wrapper". One switch reveals the developer view.
- Zoom from the whole app down to a single file and its endpoints, with what uses
  it and what it uses at every level.
- Updates re-read only what changed, so keeping the map current is cheap.
- Nothing is committed. The map lives in `floorplan/`, which ignores itself.

## The host-agent promise

Floorplan is distributed as a skill, not a service. The same scripts run under
every host, and the host's own sign-in powers the map's Ask bar. This is the
product reason a third host is a small change rather than a rewrite: the map
itself has no idea who built it.

## Experience goals for an OpenCode user

- Install once, then ask for a floorplan the same way as in Claude Code or Codex.
- The Ask bar answers from real source, read-only, on their own OpenCode sign-in.
- The map never claims to be wired to Claude or Codex when OpenCode built it.
- Where an OpenCode capability does not exist, the map degrades quietly instead
  of offering a button that fails. Blueprint editing from the map is the example.

## Positioning

The README compares Floorplan with Archify and Understand Anything. That table
already lists OpenCode under competitors, so supporting it closes a gap the
project itself points at.
