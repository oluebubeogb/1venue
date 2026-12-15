/**
 * Phase 2B - collaborative whiteboard stroke relay
 */
const { MEMORY } = require('../../config');

module.exports = {
  id: 'whiteboard',
  register(ctx) {
    const { broadcast, sendToParticipant } = ctx;

    ctx.onWs('wb-stroke', ({ msg, participantId, meeting, meetingCode }) => {
      const actor = meeting.participants.get(participantId);
      if (!actor || actor.status !== 'ACTIVE') return;
      if (!Array.isArray(meeting.wbStrokes)) meeting.wbStrokes = [];
      const stroke = {
        id: msg.id || 's_' + Date.now(),
        from: participantId,
        fromName: actor.name,
        tool: ['pencil', 'pen', 'brush', 'eraser'].includes(msg.tool) ? msg.tool : (msg.erase ? 'eraser' : 'pen'),
        points: (Array.isArray(msg.points) ? msg.points : []).slice(0, MEMORY.wbMaxPoints),
        color: typeof msg.color === 'string' ? msg.color.slice(0, 32) : 'ink',
        width: Math.max(0.5, Math.min(120, Number(msg.width) || 3)),
        erase: msg.tool === 'eraser' || !!msg.erase,
        at: Date.now(),
      };
      meeting.wbStrokes.push(stroke);
      if (meeting.wbStrokes.length > MEMORY.wbMaxStrokes) meeting.wbStrokes = meeting.wbStrokes.slice(-Math.ceil(MEMORY.wbMaxStrokes * 0.75));
      broadcast(meetingCode, { type: 'wb-stroke', stroke }, participantId);
    });

    ctx.onWs('wb-clear', ({ participantId, meeting, meetingCode }) => {
      const actor = meeting.participants.get(participantId);
      if (!actor || (actor.role !== 'host' && actor.role !== 'cohost')) return;
      meeting.wbStrokes = [];
      meeting.teamBoardDoc = { version: 2, bg: 'dots', activePage: 0, pages: [{ strokes: [], texts: [], images: [] }] };
      broadcast(meetingCode, { type: 'wb-clear', by: participantId, doc: meeting.teamBoardDoc });
    });

    ctx.onWs('wb-sync', ({ participantId, meeting }) => {
      sendToParticipant(participantId, {
        type: 'wb-sync',
        doc: meeting.teamBoardDoc || null,
        strokes: meeting.wbStrokes || [],
      });
    });

    ctx.onWs('wb-document', ({ msg, participantId, meeting, meetingCode }) => {
      const actor = meeting.participants.get(participantId);
      const doc = msg.doc;
      if (!actor || actor.status !== 'ACTIVE' || !doc || !Array.isArray(doc.pages) || doc.pages.length < 1 || doc.pages.length > 50) return;
      let serialized;
      try { serialized = JSON.stringify(doc); } catch { return; }
      if (serialized.length > MEMORY.timelineMaxChars) {
        sendToParticipant(participantId, { type: 'error', error: 'This shared board is too large to sync' });
        return;
      }
      meeting.teamBoardDoc = doc;
      ctx.broadcast(meetingCode, { type: 'wb-document', doc }, participantId);
    });
  },
};
