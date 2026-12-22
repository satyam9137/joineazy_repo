import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { query, tx } from '../db/pool.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { parseId } from '../utils/parseId.js';
import { getGroupById, getGroupForUser, getGroupProgress } from '../services/groupService.js';

const router = Router();
router.use(requireAuth);

/* ---------- Professor: every group with its progress ---------- */
router.get(
  '/',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const { rows } = await query('SELECT id FROM groups ORDER BY name');
    const groups = await Promise.all(
      rows.map(async ({ id }) => ({
        ...(await getGroupById(id)),
        progress: await getGroupProgress(id),
      }))
    );
    res.json({ groups });
  })
);

/* ---------- Student: own group ---------- */
const student = requireRole('student');

router.get(
  '/me',
  student,
  asyncHandler(async (req, res) => {
    const group = await getGroupForUser(req.user.id);
    res.json({
      group: group && { ...group, progress: await getGroupProgress(group.id) },
      maxGroupSize: config.maxGroupSize,
    });
  })
);

const createSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(50),
});

router.post(
  '/',
  student,
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const group = await tx(async (db) => {
      const existing = await db.query('SELECT 1 FROM group_members WHERE user_id = $1', [req.user.id]);
      if (existing.rows.length) throw new HttpError(409, 'You are already in a group. Leave it before creating a new one');
      const { rows } = await db.query('INSERT INTO groups (name, owner_id) VALUES ($1, $2) RETURNING id', [
        req.body.name,
        req.user.id,
      ]);
      await db.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [rows[0].id, req.user.id]);
      return getGroupById(rows[0].id, db);
    });
    res.status(201).json({ group: { ...group, progress: await getGroupProgress(group.id) } });
  })
);

const addSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter a student email or ID').max(120),
});

router.post(
  '/me/members',
  student,
  validate(addSchema),
  asyncHandler(async (req, res) => {
    const group = await tx(async (db) => {
      const mine = await getGroupForUser(req.user.id, db);
      if (!mine) throw new HttpError(400, 'Create a group first');
      if (mine.ownerId !== req.user.id) throw new HttpError(403, 'Only the group owner can add members');
      if (mine.members.length >= config.maxGroupSize)
        throw new HttpError(409, `Groups can have at most ${config.maxGroupSize} members`);

      const id = req.body.identifier;
      const { rows } = await db.query(
        `SELECT id, role FROM users WHERE lower(email) = lower($1) OR student_id = $1 LIMIT 1`,
        [id]
      );
      const target = rows[0];
      if (!target || target.role !== 'student')
        throw new HttpError(404, 'No student found with that email or ID');

      const taken = await db.query('SELECT group_id FROM group_members WHERE user_id = $1', [target.id]);
      if (taken.rows.length) {
        throw new HttpError(
          409,
          taken.rows[0].group_id === mine.id ? 'That student is already in your group' : 'That student is already in another group'
        );
      }
      await db.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)', [mine.id, target.id]);
      return getGroupById(mine.id, db);
    });
    res.status(201).json({ group: { ...group, progress: await getGroupProgress(group.id) } });
  })
);

router.delete(
  '/me/members/:userId',
  student,
  asyncHandler(async (req, res) => {
    const userId = parseId(req.params.userId, 'Member');
    const mine = await getGroupForUser(req.user.id);
    if (!mine) throw new HttpError(400, 'You are not in a group');
    if (mine.ownerId !== req.user.id) throw new HttpError(403, 'Only the group owner can remove members');
    if (userId === req.user.id) throw new HttpError(400, 'Use "Leave group" to remove yourself');
    const { rowCount } = await query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [mine.id, userId]);
    if (!rowCount) throw new HttpError(404, 'That student is not in your group');
    const group = await getGroupById(mine.id);
    res.json({ group: { ...group, progress: await getGroupProgress(group.id) } });
  })
);

router.post(
  '/me/leave',
  student,
  asyncHandler(async (req, res) => {
    await tx(async (db) => {
      const mine = await getGroupForUser(req.user.id, db);
      if (!mine) throw new HttpError(400, 'You are not in a group');
      await db.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [mine.id, req.user.id]);
      const rest = mine.members.filter((m) => m.id !== req.user.id);
      if (!rest.length) {
        await db.query('DELETE FROM groups WHERE id = $1', [mine.id]);
      } else if (mine.ownerId === req.user.id) {
        await db.query('UPDATE groups SET owner_id = $1 WHERE id = $2', [rest[0].id, mine.id]); // longest-standing member inherits
      }
    });
    res.json({ ok: true });
  })
);

export default router;
