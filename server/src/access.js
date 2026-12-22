// Who may work on an event: its owner, and the co-organisers who accepted
// the owner's invite.

/** "owner", "organiser" or null: what this user is to the event. */
export async function eventRole(env, userId, eventId) {
  if (!userId || !eventId) return null;
  const row = await env.DB.prepare("SELECT owner_id FROM events WHERE id = ?").bind(eventId).first();
  if (!row) return null;
  if (row.owner_id === userId) return "owner";
  const org = await env.DB.prepare("SELECT 1 AS ok FROM event_organisers WHERE event_id = ? AND user_id = ?").bind(eventId, userId).first();
  return org ? "organiser" : null;
}
