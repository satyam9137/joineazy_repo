import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const pct = (c, m) => (m ? Math.round((c / m) * 100) : 0);

router.get(
  '/overview',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const [totals, completion, perAssignment, leaderboard] = await Promise.all([
      query(
        `SELECT
           (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
           (SELECT COUNT(*) FROM groups) AS groups,
           (SELECT COUNT(*) FROM assignments) AS assignments,
           (SELECT COUNT(*) FROM assignments WHERE due_date < now()) AS overdue_assignments,
           (SELECT COUNT(*) FROM users u WHERE u.role = 'student'
              AND NOT EXISTS (SELECT 1 FROM group_members gm WHERE gm.user_id = u.id)) AS ungrouped`
      ),
      query(
        `SELECT COALESCE(SUM(confirmed), 0) AS confirmed,
                COALESCE(SUM(members), 0) AS members,
                COUNT(*) FILTER (WHERE confirmed = members) AS complete,
                COUNT(*) FILTER (WHERE confirmed > 0 AND confirmed < members) AS partial,
                COUNT(*) FILTER (WHERE confirmed = 0) AS not_started
         FROM assignment_group_progress`
      ),
      query(
        `SELECT a.id, a.title, a.due_date,
                COUNT(p.group_id) AS groups_total,
                COUNT(p.group_id) FILTER (WHERE p.confirmed = p.members) AS groups_complete,
                COALESCE(SUM(p.members), 0) AS members,
                COALESCE(SUM(p.confirmed), 0) AS confirmed
         FROM assignments a
         LEFT JOIN assignment_group_progress p ON p.assignment_id = a.id
         GROUP BY a.id ORDER BY a.due_date`
      ),
      query(
        `SELECT g.id, g.name,
                COUNT(*) AS assignments,
                COUNT(*) FILTER (WHERE p.confirmed = p.members) AS completed,
                SUM(p.confirmed) AS confirmed, SUM(p.members) AS members
         FROM groups g JOIN assignment_group_progress p ON p.group_id = g.id
         GROUP BY g.id
         ORDER BY SUM(p.confirmed)::float / NULLIF(SUM(p.members), 0) DESC NULLS LAST, g.name`
      ),
    ]);

    const t = totals.rows[0];
    const c = completion.rows[0];
    res.json({
      totals: {
        students: t.students,
        groups: t.groups,
        assignments: t.assignments,
        overdueAssignments: t.overdue_assignments,
        ungroupedStudents: t.ungrouped,
      },
      completion: {
        confirmed: c.confirmed,
        members: c.members,
        pct: pct(c.confirmed, c.members),
        groupStatus: { complete: c.complete, partial: c.partial, notStarted: c.not_started },
      },
      assignments: perAssignment.rows.map((r) => ({
        id: r.id,
        title: r.title,
        dueDate: r.due_date,
        groupsTotal: r.groups_total,
        groupsComplete: r.groups_complete,
        members: r.members,
        confirmed: r.confirmed,
        pct: pct(r.confirmed, r.members),
      })),
      groups: leaderboard.rows.map((r) => ({
        id: r.id,
        name: r.name,
        assignments: r.assignments,
        completed: r.completed,
        confirmed: r.confirmed,
        members: r.members,
        pct: pct(r.confirmed, r.members),
      })),
    });
  })
);

export default router;
