// Floorplan's OpenCode plugin. It does one job the OpenCode CLI cannot do with a flag: make the map's Ask
// bar read-only. `opencode run` has no read-only sandbox (unlike `codex exec --sandbox read-only`), so
// serve.mjs sets FLOORPLAN_ASK=1 on the Ask runs it spawns and this plugin refuses anything that would
// change the codebase, for those runs only. A normal `opencode` session never sees FLOORPLAN_ASK and is
// untouched.
//
// It is a plain object, not the @opencode-ai/plugin helper: that helper's tool()/config shapes are identity
// wrappers, and staying dependency-free keeps Floorplan's "nothing is installed" guarantee. OpenCode loads
// it from .opencode/plugin/ (this repo) or ~/.config/opencode/plugin/ (every project); install-opencode.mjs
// puts it there.
//
// The Ask bar answers with the map (floorplan/query.mjs) plus read/grep/glob on the source, so the only
// shell it needs is `node floorplan/query.mjs …`. Anything else that could write is refused, which is the
// same allowlist Claude Code gets from --allowedTools Bash(node floorplan/query.mjs:*).

const WRITE_TOOLS = new Set(['edit', 'write', 'patch', 'apply_patch', 'multiedit', 'multi_edit']);
// a shell command is allowed only if every &&/||/;/| segment is a query.mjs run and has no redirect
const QUERY_SEGMENT = /^\s*node\s+(?:"[^"]*|[^&;|]*?)floorplan\/query\.mjs\b[^&;|<]*$/;

/** True when a shell command only runs floorplan/query.mjs and writes nothing. */
function queryOnly(command) {
  const cmd = String(command || '');
  if (/[<>]|\$\(|`/.test(cmd)) return false; // redirects, heredocs, command substitution
  const segments = cmd.split(/&&|\|\||;|\|/).map((s) => s.trim()).filter(Boolean);
  return segments.length > 0 && segments.every((s) => QUERY_SEGMENT.test(s));
}

export default async () => {
  // Only the Ask bar sets this; every other OpenCode run returns an empty hook set and behaves normally.
  if (process.env.FLOORPLAN_ASK !== '1') return {};
  return {
    'tool.execute.before': async (input, output) => {
      const tool = (output && output.tool) || (input && input.tool);
      const args = (output && output.args) || (input && input.args) || (output && output.input) || (input && input.input) || {};
      if (WRITE_TOOLS.has(tool)) throw new Error('Floorplan answers questions read-only; it will not change your files.');
      if (tool === 'bash' && !queryOnly(args.command)) {
        throw new Error('Floorplan answers read-only. Only `node floorplan/query.mjs …` may be run; use read, grep or glob to look at the source.');
      }
    },
  };
};
