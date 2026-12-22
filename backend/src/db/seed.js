import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool, tx } from './pool.js';
import { migrate } from './migrate.js';

const DAY = 86400000;
const PASSWORD = 'password123';

export async function seed({ reset = false } = {}) {
  await migrate();
  if (reset) {
    await pool.query(
      'TRUNCATE submissions, assignment_groups, assignments, group_members, groups, users RESTART IDENTITY CASCADE'
    );
  } else {
    const { rows } = await pool.query('SELECT 1 FROM users LIMIT 1');
    if (rows.length) return false;
  }

  const hash = await bcrypt.hash(PASSWORD, 10);

  await tx(async (db) => {
    const u = async (name, email, studentId, role) =>
      (
        await db.query(
          `INSERT INTO users (name, email, student_id, password_hash, role)
           VALUES ($1,$2,$3,$4,$5) RETURNING id`,
          [name, email, studentId, hash, role]
        )
      ).rows[0].id;

    const prof = await u('Prof. Ananya Rao', 'prof@joineazy.test', null, 'admin');
    const aarav = await u('Aarav Mehta', 'aarav@joineazy.test', 'STU1001', 'student');
    const diya = await u('Diya Shah', 'diya@joineazy.test', 'STU1002', 'student');
    const kabir = await u('Kabir Nair', 'kabir@joineazy.test', 'STU1003', 'student');
    const meera = await u('Meera Iyer', 'meera@joineazy.test', 'STU1004', 'student');
    const rohan = await u('Rohan Gupta', 'rohan@joineazy.test', 'STU1005', 'student');
    await u('Sana Khan', 'sana@joineazy.test', 'STU1006', 'student'); // ungrouped
    await u('Vikram Patel', 'vikram@joineazy.test', 'STU1007', 'student'); // ungrouped

    const g = async (name, owner, members) => {
      const id = (
        await db.query('INSERT INTO groups (name, owner_id) VALUES ($1,$2) RETURNING id', [name, owner])
      ).rows[0].id;
      for (const m of members)
        await db.query('INSERT INTO group_members (group_id, user_id) VALUES ($1,$2)', [id, m]);
      return id;
    };
    const atlas = await g('Team Atlas', aarav, [aarav, diya, kabir]);
    await g('Pixel Pioneers', meera, [meera, rohan]);

    const a = async (title, description, days, link, assignTo, groupIds = []) => {
      const id = (
        await db.query(
          `INSERT INTO assignments (title, description, due_date, onedrive_link, assign_to, created_by)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [title, description, new Date(Date.now() + days * DAY), link, assignTo, prof]
        )
      ).rows[0].id;
      for (const gid of groupIds)
        await db.query('INSERT INTO assignment_groups VALUES ($1,$2)', [id, gid]);
      return id;
    };

    const a1 = await a(
      'Market Research Report',
      'Analyse one consumer-tech market. 10 pages max, include at least three primary sources. Upload a single PDF to the OneDrive folder.',
      -2, 'https://onedrive.live.com/?folder=market-research', 'all'
    );
    const a2 = await a(
      'Product Prototype Demo',
      'Record a 5-minute walkthrough of your prototype and upload the video with a one-page design rationale.',
      4, 'https://onedrive.live.com/?folder=prototype-demo', 'all'
    );
    await a(
      'Case Study: Unit Economics',
      'Atlas only: extended case study on unit economics. Show your working in a spreadsheet.',
      9, 'https://onedrive.live.com/?folder=unit-economics', 'groups', [atlas]
    );
    await a(
      'Final Pitch Deck',
      'Ten slides maximum. Upload the PPTX and a PDF export.',
      21, 'https://onedrive.live.com/?folder=final-pitch', 'all'
    );

    const sub = (assignment, user) =>
      db.query('INSERT INTO submissions (assignment_id, user_id) VALUES ($1,$2)', [assignment, user]);
    for (const s of [aarav, diya, kabir, meera]) await sub(a1, s);
    for (const s of [aarav, meera, rohan]) await sub(a2, s);
  });
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed({ reset: process.argv.includes('--reset') })
    .then((done) => {
      console.log(
        done
          ? `Seeded. All demo accounts use password "${PASSWORD}".`
          : 'Database already has data. Use --reset to wipe and reseed.'
      );
      return pool.end();
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
