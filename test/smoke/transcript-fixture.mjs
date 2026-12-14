import { html, render } from 'lit';
import plugin from '../../src/browser.ts';
import { groupChatMessages, summarizeChatGroup } from './chatGroups';
import { snapshotTranscriptRenderer, selectTranscriptToolRenderer } from './transcriptRenderers';

const signal = new AbortController().signal;
const active = plugin.activate({ runtimePluginId: 'fixture', lifetimeSignal: signal });
active.start({ capabilities: { resolve: () => ({ createController() {} }) } });
const renderers = active.contributions.transcriptRenderers.filter(r => r.target === 'tool')
  .map(r => snapshotTranscriptRenderer(r, signal));
const select = part => selectTranscriptToolRenderer(part.toolName, renderers).renderer;
const tool = (toolName, fields = {}) => ({ role: 'tool', parts: [{ type: 'toolExecution', toolName, status: 'success', ...fields }] });
const runId = 'docs-417';
const messages = [
  tool('read'), tool('bash'),
  tool('subagent', { status: 'running', args: { agent: 'reviewer', task: 'Check the setup guide against the sample project.' },
    details: { mode: 'single', runId, results: [], progress: [{ agent: 'reviewer', status: 'running', toolCount: 3,
      progressText: 'Checking installation examples', currentTool: 'read' }] } }),
  tool('subagent_wait'),
  ...['status', 'output'].map(action => tool('subagent', { args: { action }, details: { mode: 'management', runId, results: [] },
    resultText: action === 'status' ? 'Review complete' : 'All example commands passed.' })),
  tool('subagent', { details: { unsupported: true }, resultText: 'No additional results.' }),
];
const groups = groupChatMessages(messages, 0, undefined, part => select(part)?.placement === 'standalone');
function standalone(part) {
  const body = select(part).render({ entry: part, signal, scope: { machineId: 'local', sessionId: 'demo' }, fail(error) { throw error; } });
  return body ?? html`<div class="fallback ui-transcript-surface ui-transcript-activity ui-transcript-tool">
    <div class="ui-transcript-heading">${part.toolName} · ${part.resultText}</div></div>`;
}
render(html`${groups.map(group => group.kind === 'group'
  ? html`<details class="activity ui-transcript-surface ui-transcript-activity">
      <summary class="ui-transcript-heading ui-transcript-disclosure">${summarizeChatGroup(group.messages.map(m => m.message))}</summary>
      ${group.messages.map(({ message }) => html`<div class="event">${message.parts[0].toolName}</div>`)}
    </details>`
  : standalone(group.message.parts[0]))}`, document.querySelector('main'));
