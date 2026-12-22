import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, signToken, toUser } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes' },
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  studentId: z.string().trim().max(30).optional().or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  role: z.enum(['student', 'admin']).default('student'),
  adminCode: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, studentId, password, role, adminCode } = req.body;

    if (role === 'admin' && adminCode !== config.adminInviteCode) {
      throw new HttpError(403, 'Invalid professor access code');
    }
    if (role === 'student' && !studentId) {
      throw new HttpError(400, 'Student ID is required', { studentId: 'Student ID is required' });
    }

    const hash = await bcrypt.hash(password, 10);
    try {
      const { rows } = await query(
        `INSERT INTO users (name, email, student_id, password_hash, role)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [name, email, role === 'student' ? studentId : null, hash, role]
      );
      const user = toUser(rows[0]);
      res.status(201).json({ token: signToken(user), user });
    } catch (err) {
      if (err.code === '23505') {
        const field = err.constraint?.includes('student_id') ? 'student ID' : 'email';
        throw new HttpError(409, `An account with this ${field} already exists`);
      }
      throw err;
    }
  })
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
    const row = rows[0];
    const ok = row && (await bcrypt.compare(password, row.password_hash));
    if (!ok) throw new HttpError(401, 'Incorrect email or password');
    const user = toUser(row);
    res.json({ token: signToken(user), user });
  })
);

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

export default router;
