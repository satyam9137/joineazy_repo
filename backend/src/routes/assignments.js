import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, query, tx } from '../db/pool.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { parseId } from '../utils/parseId.js';
import { getGroupForUser } from '../services/groupService.js';

const router = Router();
router.use(requireAuth);

const shape = (r) => ({
  id: r.id,
  title: r.title,
  description: r.description,
  dueDate: r.due_date,
  oneDriveLink: r.onedrive_link,
  assignTo: r.assign_to,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const assignmentSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    description: z.string().trim().max(2000).default(''),
    dueDate: z.string().datetime({ offset: true, message: 'Choose a valid due date' }),
    oneDriveLink: z
      .string()
      .trim()
      .url('Enter a valid link')
      .max(500)
      .refine((u) => /^https?:\/\//i.test(u), 'Link must start with http:// or https://'),
    assignTo: z.enum(['all', 'groups']),
    groupIds: z.array(z.number().int().positive()).default([]),
  })
  .refine((d) => d.assignTo === 'all' || d.groupIds.length > 0, {
    message: 'Select at least one group',
    path: ['groupIds'],
  });

/** Per-group progress with per-student confirmation state. groupIds=null → every targeted group. */
async function loadGroups(assignmentId, groupIds = null, db = pool) {
  const { rows: progress } = await db.query(
    `SELECT p.group_id, g.name, p.members, p.confirmed
     FROM assignment_group_progress p JOIN groups g ON g.id = p.group_id
     WHERE p.assignment_id = $1 AND ($2::int[] IS NULL OR p.group_id = ANY($2::int[]))
     ORDER BY g.name`,
    [assignmentId, groupIds]
  );
  if (!progress.length) return [];
  const { rows: members } = await db.query(
    `SELECT gm.group_id, u.id, u.name, u.email, u.student_id, s.confirmed_at
     FROM group_members gm
     JOIN users u ON u.id = gm.user_id
     LEFT JOIN submissions s ON s.user_id = u.id AND s.assignment_id = $1
     WHERE gm.group_id = ANY($2::int[])
     ORDER BY gm.joined_at, u.id`,
    [assignmentId, progress.map((p) => p.group_id)]
  );
  return progress.map((p) => ({
    id: p.group_id,
    name: p.name,
    members: p.members,
    confirmed: p.confirmed,
    complete: p.members > 0 && p.confirmed === p.members,
    students: members
      .filter((m) => m.group_id === p.group_id)
      .map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        studentId: m.student_id,
        confirmedAt: m.confirmed_at,
      })),
  }));
}

/** Returns the assignment row only if it applies to this student's group. */
async function findApplicable(assignmentId, groupId, db = pool) {
  const { rows } = await db.query(
    `SELECT a.* FROM assignments a
     WHERE a.id = $1 AND (a.assign_to = 'all' OR EXISTS (
       SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = $2::int))`,
    [assignmentId, groupId]
  );
  return rows[0] || null;
}

/* ===================== LIST ===================== */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    if (req.user.role === 'admin') {
      const { rows } = await query(
        `SELECT a.*,
                COUNT(p.group_id) AS groups_total,
                COUNT(p.group_id) FILTER (WHERE p.confirmed = p.members) AS groups_complete,
                COALESCE(SUM(p.members), 0) AS members,
                COALESCE(SUM(p.confirmed), 0) AS confirmed
         FROM assignments a
         LEFT JOIN assignment_group_progress p ON p.assignment_id = a.id
         GROUP BY a.id ORDER BY a.due_date DESC`
      );
      return res.json({
        assignments: rows.map((r) => ({
          ...shape(r),
          stats: {
            groupsTotal: r.groups_total,
            groupsComplete: r.groups_complete,
            members: r.members,
            confirmed: r.confirmed,
          },
        })),
      });
    }

    const group = await getGroupForUser(req.user.id);
    const { rows } = await query(
      `SELECT a.*,
              COALESCE(p.members, 0) AS members,
              COALESCE(p.confirmed, 0) AS confirmed,
              (SELECT confirmed_at FROM submissions s
                 WHERE s.assignment_id = a.id AND s.user_id = $1) AS my_confirmed_at
       FROM assignments a
       LEFT JOIN assignment_group_progress p ON p.assignment_id = a.id AND p.group_id = $2::int
       WHERE a.assign_to = 'all' OR EXISTS (
         SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = $2::int)
       ORDER BY a.due_date ASC`,
      [req.user.id, group?.id ?? null]
    );
    res.json({
      hasGroup: Boolean(group),
      assignments: rows.map((r) => ({
        ...shape(r),
        members: r.members,
        confirmed: r.confirmed,
        myConfirmedAt: r.my_confirmed_at,
        myConfirmed: Boolean(r.my_confirmed_at),
      })),
    });
  })
);

/* ===================== DETAIL ===================== */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'Assignment');
    if (req.user.role === 'admin') {
      const { rows } = await query('SELECT * FROM assignments WHERE id = $1', [id]);
      if (!rows[0]) throw new HttpError(404, 'Assignment not found');
      return res.json({ assignment: shape(rows[0]), groups: await loadGroups(id) });
    }
    const group = await getGroupForUser(req.user.id);
    const a = await findApplicable(id, group?.id ?? null);
    if (!a) throw new HttpError(404, 'Assignment not found');
    const mine = await query('SELECT confirmed_at FROM submissions WHERE assignment_id = $1 AND user_id = $2', [id, req.user.id]);
    res.json({
      assignment: shape(a),
      myConfirmed: mine.rows.length > 0,
      groups: group ? await loadGroups(id, [group.id]) : [],
    });
  })
);

/* ===================== TWO-STEP CONFIRMATION (student) ===================== */
// Step 1: "Yes, I have submitted" -> short-lived, single-purpose token.
router.post(
  '/:id/confirm/request',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'Assignment');
    const group = await getGroupForUser(req.user.id);
    if (!group) throw new HttpError(403, 'Join or create a group before confirming a submission');
    if (!(await findApplicable(id, group.id))) throw new HttpError(404, 'Assignment not found');
    const done = await query('SELECT 1 FROM submissions WHERE assignment_id = $1 AND user_id = $2', [id, req.user.id]);
    if (done.rows.length) throw new HttpError(409, 'You have already confirmed this submission');

    const token = jwt.sign({ sub: req.user.id, aid: id, purpose: 'confirm-submission' }, config.jwtSecret, {
      expiresIn: '2m',
    });
    res.json({ token, expiresInSeconds: 120 });
  })
);

// Step 2: confirm with the token from step 1.
router.post(
  '/:id/confirm',
  requireRole('student'),
  validate(z.object({ token: z.string().min(1, 'Confirmation token missing') })),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'Assignment');
    let payload;
    try {
      payload = jwt.verify(req.body.token, config.jwtSecret);
    } catch {
      throw new HttpError(410, 'This confirmation expired. Please start again');
    }
    if (payload.purpose !== 'confirm-submission' || payload.sub !== req.user.id || payload.aid !== id)
      throw new HttpError(400, 'Invalid confirmation token');

    const group = await getGroupForUser(req.user.id);
    if (!group || !(await findApplicable(id, group.id))) throw new HttpError(404, 'Assignment not found');

    await query(
      `INSERT INTO submissions (assignment_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [id, req.user.id]
    );
    res.json({ assignmentId: id, myConfirmed: true, groups: await loadGroups(id, [group.id]) });
  })
);

/* ===================== CRUD (professor) ===================== */
const admin = requireRole('admin');

async function setTargets(db, assignmentId, { assignTo, groupIds }) {
  await db.query('DELETE FROM assignment_groups WHERE assignment_id = $1', [assignmentId]);
  if (assignTo !== 'groups') return;
  const { rows } = await db.query('SELECT id FROM groups WHERE id = ANY($1::int[])', [groupIds]);
  if (rows.length !== new Set(groupIds).size) throw new HttpError(400, 'One or more selected groups no longer exist');
  for (const { id } of rows)
    await db.query('INSERT INTO assignment_groups (assignment_id, group_id) VALUES ($1, $2)', [assignmentId, id]);
}

router.post(
  '/',
  admin,
  validate(assignmentSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const created = await tx(async (db) => {
      const { rows } = await db.query(
        `INSERT INTO assignments (title, description, due_date, onedrive_link, assign_to, created_by)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [d.title, d.description, d.dueDate, d.oneDriveLink, d.assignTo, req.user.id]
      );
      await setTargets(db, rows[0].id, d);
      return rows[0];
    });
    res.status(201).json({ assignment: shape(created) });
  })
);

router.put(
  '/:id',
  admin,
  validate(assignmentSchema),
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'Assignment');
    const d = req.body;
    const updated = await tx(async (db) => {
      const { rows } = await db.query(
        `UPDATE assignments SET title=$1, description=$2, due_date=$3, onedrive_link=$4, assign_to=$5, updated_at=now()
         WHERE id=$6 RETURNING *`,
        [d.title, d.description, d.dueDate, d.oneDriveLink, d.assignTo, id]
      );
      if (!rows[0]) throw new HttpError(404, 'Assignment not found');
      await setTargets(db, id, d);
      return rows[0];
    });
    res.json({ assignment: shape(updated) });
  })
);

router.delete(
  '/:id',
  admin,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'Assignment');
    const { rowCount } = await query('DELETE FROM assignments WHERE id = $1', [id]);
    if (!rowCount) throw new HttpError(404, 'Assignment not found');
    res.status(204).end();
  })
);

export default router;
