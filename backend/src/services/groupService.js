import { pool } from '../db/pool.js';

const shapeMember = (r, ownerId) => ({
  id: r.id,
  name: r.name,
  email: r.email,
  studentId: r.student_id,
  isOwner: r.id === ownerId,
});

export async function getGroupById(groupId, db = pool) {
  const { rows } = await db.query('SELECT id, name, owner_id, created_at FROM groups WHERE id = $1', [groupId]);
  const g = rows[0];
  if (!g) return null;
  const { rows: members } = await db.query(
    `SELECT u.id, u.name, u.email, u.student_id
     FROM group_members gm JOIN users u ON u.id = gm.user_id
     WHERE gm.group_id = $1 ORDER BY gm.joined_at, u.id`,
    [groupId]
  );
  return {
    id: g.id,
    name: g.name,
    ownerId: g.owner_id,
    createdAt: g.created_at,
    members: members.map((m) => shapeMember(m, g.owner_id)),
  };
}

export async function getGroupForUser(userId, db = pool) {
  const { rows } = await db.query('SELECT group_id FROM group_members WHERE user_id = $1', [userId]);
  return rows[0] ? getGroupById(rows[0].group_id, db) : null;
}

/** Roll-up of every assignment that applies to a group. */
export async function getGroupProgress(groupId, db = pool) {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS assignments,
            COUNT(*) FILTER (WHERE confirmed = members) AS completed,
            COALESCE(SUM(confirmed), 0) AS confirmed,
            COALESCE(SUM(members), 0) AS total
     FROM assignment_group_progress WHERE group_id = $1`,
    [groupId]
  );
  const r = rows[0];
  return {
    assignments: r.assignments,
    completed: r.completed,
    confirmed: r.confirmed,
    total: r.total,
    pct: r.total ? Math.round((r.confirmed / r.total) * 100) : 0,
  };
}
