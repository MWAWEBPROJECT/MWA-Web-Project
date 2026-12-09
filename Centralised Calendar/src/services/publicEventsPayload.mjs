export function publicEventsPayload(params = {}) {
  const { from, to, cursor } = params || {};
  const payload = {};
  if (from != null) payload.from = from;
  if (to != null) payload.to = to;
  if (cursor != null) payload.cursor = cursor;
  return payload;
}
