export function publicEventsPayload({ from, to, cursor } = {}) {
  const payload = {};
  if (from != null) payload.from = from;
  if (to != null) payload.to = to;
  if (cursor != null) payload.cursor = cursor;
  return payload;
}
