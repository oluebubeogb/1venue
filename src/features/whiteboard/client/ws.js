// whiteboard: room WebSocket messages handled in the browser.
// Return false to skip the re-render; anything else re-renders the room (R.changed()).
import { onMessage } from '/js/room/registry.js';

onMessage('wb-sync', (R, m) => { if (m.doc) { R.teamDoc = m.doc; if (R.teamBoard) R.teamBoard.doc = m.doc; } else { R.teamStrokes = m.strokes || []; if (R.teamBoard) R.teamBoard.strokes = R.teamStrokes; } return false; });
onMessage('wb-document', (R, m) => { if (m.doc) { R.teamDoc = m.doc; if (R.teamBoard) R.teamBoard.doc = m.doc; } return false; });
onMessage('wb-stroke', (R, m) => { (R.teamStrokes ||= []).push(m.stroke); if (R.teamBoard) R.teamBoard.append([m.stroke]); return false; });
onMessage('wb-clear', (R, m) => { R.teamStrokes = []; R.teamDoc = m.doc || { version: 2, bg: 'dots', activePage: 0, pages: [{ strokes: [], texts: [], images: [] }] }; if (R.teamBoard) R.teamBoard.doc = R.teamDoc; return false; });
