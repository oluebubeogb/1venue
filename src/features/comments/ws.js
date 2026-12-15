/** Room plugin: comments. Turn off with FEATURE_COMMENTS=false. */
const data = require('../../venue/data');
const { submitComment } = require('./submission');
const { mod, active, voterKey, limited } = require('../../core/room-helpers');
const commentError = (ctx, pid, clientId, error) => ctx.sendToParticipant(pid, { type: 'comment-error', clientId: clientId || null, error });

// ------------------------------------------------------------------ comments
function commentTarget(meeting, code) {
  return meeting.eventId ? { type: 'event', key: String(meeting.eventId) } : { type: 'room', key: `${code}:${meeting.historyId || 0}` };
}
const commentsPlugin = {
  id: 'comments',
  register(ctx) {
    const { broadcast } = ctx;
    ctx.onRegister((ws, meeting, pid) => {
      const p = meeting.participants.get(pid);
      const t = commentTarget(meeting, meeting.code || '');
      data.listComments(t.type, t.key, { viewerKey: p ? voterKey(p) : '', limit: 60 })
        .then((comments) => { try { ws.send(JSON.stringify({ type: 'comments', comments })); } catch (_) {} }).catch(() => {});
    });
    ctx.onWs('comment-add', async ({ msg, participantId: pid, meeting, meetingCode }) => {
      const p = active(meeting, pid);
      if (!p) return commentError(ctx, pid, msg.clientId, 'You are no longer connected to this meeting.');
      const clientId = typeof msg.clientId === 'string' ? msg.clientId.slice(0, 100) : '';
      const authorKey = voterKey(p);
      if (limited(pid, 'comment', 1500)) return commentError(ctx, pid, msg.clientId, 'Please wait a moment before posting another comment.');
      const t = commentTarget(meeting, meetingCode);
      let moderation = null;
      const ai = require('../venue/ai');
      if (ai.status().enabled && meeting.settings && meeting.settings.aiModeration !== false) {
        moderation = await require('./moderation').moderateComment(ai, msg.body);
        if (moderation && !moderation.allowed) return commentError(ctx, pid, msg.clientId, `Comment held: ${moderation.reason || 'community guidelines'}`);
      }
      try {
        const comment = await submitComment({ meetingCode, authorKey, clientId, targetType: t.type, targetKey: t.key, parentId: msg.parentId || null, userId: p.userId, authorName: p.name, body: msg.body, moderation });
        if (!clientId) {
          // Compatibility for older clients that don't send a request id.
          broadcast(meetingCode, { type: 'comment-new', comment });
          return;
        }
        ctx.sendToParticipant(pid, { type: 'comment-saved', clientId, comment });
        broadcast(meetingCode, { type: 'comment-new', comment }, pid);
      } catch (e) { commentError(ctx, pid, msg.clientId, e.message); }
    });
    ctx.onWs('comment-like', async ({ msg, participantId: pid, meeting, meetingCode }) => {
      const p = active(meeting, pid);
      if (!p) return;
      const r = await data.toggleCommentLike(Number(msg.id), voterKey(p));
      ctx.sendToParticipant(pid, { type: 'comment-liked', id: Number(msg.id), liked: r.liked });
      broadcast(meetingCode, { type: 'comment-likes', id: Number(msg.id), likeCount: r.likeCount });
    });
    ctx.onWs('comment-replies', async ({ msg, participantId: pid, meeting, ws }) => {
      const p = active(meeting, pid);
      if (!p) return;
      const t = commentTarget(meeting, meeting.code || '');
      const replies = await data.listComments(t.type, t.key, { parentId: Number(msg.id), viewerKey: voterKey(p) });
      ws.send(JSON.stringify({ type: 'comment-replies', id: Number(msg.id), replies }));
    });
    ctx.onWs('comment-hide', async ({ msg, participantId: pid, meeting, meetingCode }) => {
      const c = await data.getComment(Number(msg.id));
      const p = active(meeting, pid);
      if (!c || !p || !(mod(meeting, pid) || c.author_key === voterKey(p))) return;
      await data.hideComment(c.id);
      broadcast(meetingCode, { type: 'comment-hidden', id: Number(c.id) });
    });
  },
};

module.exports = commentsPlugin;
