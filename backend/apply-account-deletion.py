"""Patch astrology-api's server.js in place:
1. Fix DELETE /api/astro-event/:eventId (it referenced an undefined `userId`, so every
   chart delete threw) and scope the delete to the signed-in owner.
2. Add DELETE /api/account, which deletes the signed-in user's rows in every user-owned
   table and their Supabase auth user, in one transaction (App Store guideline 5.1.1(v)).

Usage (on the server): python3 apply-account-deletion.py server.js
Leaves everything uncommitted. Back up server.js first.
"""
import sys

p = sys.argv[1]
s = open(p).read()

old_check = '''  // Security check: ensure the requesting user is the one they're asking for data about
  if (verified.data.user.id !== userId) {
    return res.status(403).json({
      success: false,
      message: "Forbidden: You can only request your own data.",
    });
  }
  try {
    // --- Validation ---
    if (!eventId || isNaN(parseInt(eventId))) {'''
new_check = '''  const userId = verified.data.user.id;
  try {
    // --- Validation ---
    if (!eventId || isNaN(parseInt(eventId))) {'''
assert s.count(old_check) == 1, "event delete check block not found exactly once"
s = s.replace(old_check, new_check)

old_q = '''      WHERE event_id = ?;
    `;
    const result = await conn.query(deleteQuery, [eventId]);'''
new_q = '''      WHERE event_id = ? AND user_id = ?;
    `;
    const result = await conn.query(deleteQuery, [eventId, userId]);'''
assert s.count(old_q) == 1, "event delete query not found exactly once"
s = s.replace(old_q, new_q)

anchor = "// 9. Start the server"
assert s.count(anchor) == 1, "start-server anchor not found"
assert "/api/account" not in s, "account endpoint already present"
endpoint = '''// 8b. Account deletion (App Store guideline 5.1.1(v))
// DELETE /api/account - permanently deletes the signed-in user's data and Supabase account
app.delete("/api/account", async (req, res) => {
  const { authorization } = req.headers;
  if (!authorization) {
    return res.status(401).json({ error: "Missing JWT token" });
  }
  const verified = await supabase.auth.getUser(authorization);
  const userId = verified?.data?.user?.id;
  if (!userId) {
    return res.status(401).json({ error: "Invalid JWT token" });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    const counts = {};
    for (const table of [
      "chat_messages",
      "conversations",
      "astro_event_data",
      "user_encryption_keys",
      "user_query_stats",
    ]) {
      const result = await conn.query(`DELETE FROM ${table} WHERE user_id = ?`, [userId]);
      counts[table] = result.affectedRows;
    }

    const { error: authError } = await supabase.auth.admin.deleteUser(userId);
    if (authError) {
      await conn.rollback();
      console.error("Account deletion: Supabase deleteUser failed:", authError.message);
      return res.status(500).json({ error: "Could not delete the account. Please try again." });
    }

    await conn.commit();
    console.log(`Account deleted for user ${userId}:`, counts);
    res.json({ success: true });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    console.error("Account deletion error:", err.message);
    res.status(500).json({ error: "Could not delete the account. Please try again." });
  } finally {
    if (conn) conn.release();
  }
});

'''
s = s.replace(anchor, endpoint + anchor)
open(p, "w").write(s)
print("patched")
