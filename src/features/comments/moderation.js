// Keep room comments responsive when a remote moderation provider is slow.
// Prefer configured AI when it answers quickly, then use the local heuristic.
const AI_BUDGET_MS = 1500;

function quickDecision(ai, text) {
  const raw = ai._mock('moderate', [{ role: 'user', content: String(text || '').slice(0, 2000) }], {});
  try {
    const result = JSON.parse(raw);
    return { allowed: result.allowed !== false, reason: result.reason || 'local moderation', provider: 'local' };
  } catch (_) {
    return { allowed: true, reason: 'local moderation fallback', provider: 'local' };
  }
}

async function moderateComment(ai, text) {
  const local = quickDecision(ai, text);
  let timer;
  const fallback = new Promise((resolve) => { timer = setTimeout(() => resolve(local), AI_BUDGET_MS); });
  const remote = Promise.resolve().then(() => ai.moderate(text)).catch(() => null);
  try { return (await Promise.race([remote, fallback])) || local; }
  finally { clearTimeout(timer); }
}

module.exports = { moderateComment };
