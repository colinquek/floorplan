// Stands in for `opencode` in tests: answers --version, and for `run` logs what it was given (arguments and
// the piped prompt) to $FAKE_LOG, then prints the JSONL events a real `opencode run --format json` emits
// (step_start, tool_use, text, step_finish, each with a top-level sessionID). A prompt containing
// "SIGNED-OUT" fails the way OpenCode does when no provider is connected.
import fs from 'node:fs';

const args = process.argv.slice(2);
if (args[0] === '--version') { console.log('1.19.6'); process.exit(0); }
let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify({ args, input, ask: process.env.FLOORPLAN_ASK || null }) + '\n');
  const session = 'ses_test00000000000000000000';
  const out = (type, part) => console.log(JSON.stringify({ type, timestamp: Date.now(), sessionID: session, part: { id: 'prt_x', sessionID: session, ...part } }));
  out('step_start', { type: 'step-start' });
  if (input.includes('SIGNED-OUT')) {
    console.log(JSON.stringify({ type: 'error', timestamp: Date.now(), sessionID: session, error: { message: 'You are not logged in. Run opencode auth login.' } }));
    return;
  }
  // a query.mjs run and a source read, in OpenCode's lowercase tool names, to check the progress feed
  out('tool_use', { type: 'tool', tool: 'bash', callID: 'c1', state: { status: 'completed', input: { command: 'node floorplan/query.mjs find "refund"' }, output: '' } });
  out('step_finish', { type: 'step-finish', reason: 'tool-calls' });
  out('step_start', { type: 'step-start' });
  out('tool_use', { type: 'tool', tool: 'read', callID: 'c2', state: { status: 'completed', input: { filePath: 'shop-api/routes/orders.js' }, output: '...' } });
  out('step_finish', { type: 'step-finish', reason: 'tool-calls' });
  out('step_start', { type: 'step-start' });
  out('text', { type: 'text', text: JSON.stringify({
    title: 'Refunds', answer: 'Refunds go through [[f:shop-api/routes/orders.js]].',
    items: [{ id: 'f:shop-api/routes/orders.js', note: 'Holds the refund endpoint.' }], steps: [], followups: ['Who can ask for one?'],
  }) });
  out('step_finish', { type: 'step-finish', reason: 'stop' });
});
