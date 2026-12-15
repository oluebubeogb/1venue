// qa: room WebSocket messages handled in the browser.
// Return false to skip the re-render; anything else re-renders the room (R.changed()).
import { onMessage } from '/js/room/registry.js';

function updateQa(R) {
  R.panel.refreshQa();
  // The panel updates only the question list; rebuilding the room would discard
  // the active composer and its mobile keyboard state.
  return false;
}

onMessage('qa-list', (R, m) => { R.data.questions = m.questions || []; return updateQa(R); });
onMessage('qa-new', (R, m) => { R.data.questions.push(m.question); if (R.panel.tab !== 'engage') R.unread.engage++; return updateQa(R); });
onMessage('qa-update', (R, m) => { const i = R.data.questions.findIndex((q) => q.id === m.question.id); if (i >= 0) R.data.questions[i] = { ...m.question, voted: R.data.questions[i].voted }; else R.data.questions.push(m.question); return updateQa(R); });
onMessage('qa-voted', (R, m) => { const q = R.data.questions.find((x) => x.id === m.id); if (q) q.voted = m.voted; return updateQa(R); });
