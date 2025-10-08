/**
 * Minimal VoltAgent integration fallback demo.
 * Tries to use @voltagent/core if available; otherwise falls back to a tiny in-process planner.
 */
import clipboard from 'clipboardy';

// Clipboard helper using clipboardy
async function copyToClipboard(text: string) {
  try {
    await clipboard.write(text);
    return { ok: true };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('Clipboard write failed:', err);
    return { ok: false };
  }
}

export type AgentPlan = { actions: Array<{ type: string; payload?: any }> };

export async function runAgent(prompt: string): Promise<AgentPlan> {
  // Try to use VoltAgent if installed
  try {
    const mod = await import('@voltagent/core');
    if (mod && typeof mod.createAgent === 'function') {
      // create a tiny agent instance if available (best-effort)
      const agent = mod.createAgent({ name: 'demo-agent' });
      const out = await agent.plan(prompt);
      return { actions: Array.isArray(out) ? out : [{ type: 'result', payload: out }] };
    }
  } catch (err) {
    // VoltAgent not available or failed — fall back
  }

  // Fallback planner: very small heuristic parser
  const actions: AgentPlan['actions'] = [];
  const lowered = prompt.toLowerCase();
    // Recognize "copy this text: ..." or short form "copy ..."
    if (lowered.includes('copy this text') || lowered.startsWith('copy ')) {
      // Try both long and short forms
      let match = prompt.match(/copy this text[:]?[\s]*([\s\S]+)$/i);
      if (!match) {
        match = prompt.match(/^copy[\s:]+([\s\S]+)$/i);
      }
      const text = match ? match[1].trim() : 'demo text';
      actions.push({ type: 'copy', payload: text });
  }
  if (lowered.includes('run a script') || lowered.includes('run script')) {
    actions.push({ type: 'run', payload: { cmd: 'echo', args: ['hello from agent'] } });
  }
  if (actions.length === 0) {
    actions.push({ type: 'note', payload: `No actionable plan for prompt: ${prompt}` });
  }

  return { actions };
}

export async function performAction(action: { type: string; payload?: any }) {
  if (action.type === 'copy') {
    return copyToClipboard(action.payload || '');
  }
  if (action.type === 'run') {
    // minimal stub: log the command instead of executing to avoid side-effects
    // eslint-disable-next-line no-console
    console.log('Agent would run command:', action.payload);
    return { ok: true };
  }
  // unknown action
  // eslint-disable-next-line no-console
  console.log('Unknown agent action:', action);
  return { ok: false };
}

// High-level execute API: accept an instruction string and perform safe actions
export async function execute(instruction: string) {
  const plan = await runAgent(instruction);
  const results: any[] = [];
  for (const a of plan.actions) {
    // safety: whitelist allowed run commands
    if (a.type === 'run') {
      const allowed = ['echo', 'ls'];
      const cmd = a.payload?.cmd;
      if (!allowed.includes(cmd)) {
        results.push({ action: a.type, ok: false, error: 'command not allowed' });
        continue;
      }
    }
    const r = await performAction(a);
    results.push({ action: a.type, result: r });
  }
  return { plan, results };
}

const _default = { runAgent, performAction, execute };
export default _default;
