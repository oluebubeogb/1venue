// comments: room WebSocket messages handled in the browser.
// Return false to skip the re-render; anything else re-renders the room (R.changed()).
import { onMessage } from '/js/room/registry.js';

function refresh(R) {
  R.panel.refreshComments();
  // Refresh only the comments list so incoming comments don't replace the composer.
  return false;
}

onMessage('comments', (R, m) => {
  const rows = m.comments || [];
  const ids = new Set(rows.map((c) => String(c.id)));
  R.data.comments = [...rows, ...R.data.comments.filter((c) => c.pending || !ids.has(String(c.id)))];
  return refresh(R);
});
onMessage('comment-new', (R, m) => {
  const incoming = m.comment;
  const pending = incoming.clientId && R.data.comments.find((c) => c.clientId === incoming.clientId && c.pending);
  if (pending) {
    const index = R.data.comments.indexOf(pending);
    R.data.comments.splice(index, 1, { ...incoming, mine: true, pending: false, failed: false });
  } else if (!R.data.comments.some((c) => String(c.id) === String(incoming.id))) {
    R.data.comments.push({ ...incoming, mine: false, pending: false });
  }
  const viewingComments = R.panel.tab === 'engage' && R.panel.sub.engage === 'comments';
  if (!viewingComments) R.unread.comments++;
  return refresh(R);
});
onMessage('comment-error', (R, m) => {
  const c = R.data.comments.find((x) => x.clientId === m.clientId && x.pending);
  if (c) { c.failed = true; c.error = m.error || 'Could not post this comment.'; }
  return refresh(R);
});
onMessage('comment-liked', (R, m) => { const c = R.data.comments.find((x) => x.id === m.id); if (c) c.liked = m.liked; return refresh(R); });
onMessage('comment-likes', (R, m) => { const c = R.data.comments.find((x) => x.id === m.id); if (c) c.likeCount = m.likeCount; return refresh(R); });
onMessage('comment-hidden', (R, m) => { R.data.comments = R.data.comments.filter((c) => c.id !== m.id); return refresh(R); });
onMessage('comment-replies', (R, m) => { (m.replies || []).forEach((r) => { if (!R.data.comments.some((c) => String(c.id) === String(r.id))) R.data.comments.push(r); }); return refresh(R); });
