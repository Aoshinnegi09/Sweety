import 'dotenv/config';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { todayIn, reportRanges } from '../src/dates.js';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const hash = await bcrypt.hash('SweetyDemo123!', 12);
  const { rows } = await client.query(
    "INSERT INTO users (name,email,password_hash) VALUES ('Alex Morgan','demo@sweety.example',$1) ON CONFLICT (email) DO NOTHING RETURNING id",
    [hash]
  );
  if (!rows.length) {
    await client.query('ROLLBACK');
    console.log('Demo user already exists. Seed skipped to preserve any edits.');
  } else {
    const today = todayIn(process.env.APP_TIMEZONE || 'Asia/Kolkata');
    const { monthly } = reportRanges(today);
    const slots = ['morning', 'breakfast', 'lunch', 'dinner'];
    const insertDay = async (date, index, count) => {
      for (let s = 0; s < count; s++) {
        const value = [103, 142, 128, 151][s] + ((index * 11 + s * 5) % 29) - 14;
        await client.query(
          'INSERT INTO readings (user_id,reading_date,slot,value) VALUES ($1,$2,$3,$4)',
          [rows[0].id, date, slots[s], value]
        );
      }
    };
    const date = new Date(monthly.start + 'T00:00:00Z');
    const end = new Date(today + 'T00:00:00Z');
    let index = 0;
    while (date <= end) {
      const iso = date.toISOString().slice(0, 10);
      if (iso === today) await insertDay(iso, index, 3);
      else if (index % 3 !== 0) await insertDay(iso, index, index % 4 === 0 ? 3 : 4);
      date.setUTCDate(date.getUTCDate() + 1);
      index++;
    }
    await client.query('COMMIT');
    console.log(
      'Demo user and fictional readings created. Login: demo@sweety.example / SweetyDemo123!'
    );
  }
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}
