// Idempotent room-comment persistence shared by HTTP and WebSocket transports.
const data = require('../../venue/data');

const requests = new Map();
const TTL_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5000;

function prune(now = Date.now()) {
  for (const [key, entry] of requests) if (entry.at < now - TTL_MS) requests.delete(key);
  while (requests.size > MAX_REQUESTS) requests.delete(requests.keys().next().value);
}

function submitComment({ meetingCode, authorKey, clientId, ...comment }) {
  if (!clientId) return data.addComment(comment);
  prune();
  const key = `${meetingCode}:${authorKey}:${clientId}`;
  const prior = requests.get(key);
  if (prior) return prior.promise;

  const entry = { at: Date.now() };
  entry.promise = data.addComment(comment).then((saved) => {
    entry.comment = saved;
    return saved;
  }).catch((error) => {
    requests.delete(key);
    throw error;
  });
  requests.set(key, entry);
  return entry.promise;
}

module.exports = { submitComment };
