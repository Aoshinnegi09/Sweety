import { ApiError, SLOT_LABELS } from './validation.js';

const columns = 'id, reading_date::text AS date, slot, value';
const slotOrder = "array_position(ARRAY['morning','breakfast','lunch','dinner']::text[], slot)";

export function readingsRepository(pool) {
  async function conflict(userId, reading, editingId = null) {
    const { rows } = await pool.query(
      'SELECT slot FROM readings WHERE user_id = $1 AND reading_date = $2 AND ($3::integer IS NULL OR id <> $3)',
      [userId, reading.date, editingId]
    );
    if (rows.length >= 4)
      return new ApiError(409, 'You can add only 4 readings per day.', 'DAILY_LIMIT', 'slot');
    return new ApiError(
      409,
      `You already have ${reading.slot === 'morning' ? 'a' : 'an'} ${SLOT_LABELS[reading.slot]} reading for this date.`,
      'DUPLICATE_SLOT',
      'slot'
    );
  }
  return {
    async list(userId, { date, from, to, slot, page, limit }) {
      const args = [userId];
      const predicates = ['user_id = $1'];
      // Only fixed column names/operators are used in SQL; all user input is parameterized.
      for (const [value, predicate] of [
        [date, 'reading_date ='],
        [from, 'reading_date >='],
        [to, 'reading_date <='],
        [slot, 'slot =']
      ]) {
        if (value !== undefined) {
          args.push(value);
          predicates.push(predicate + ' $' + args.length);
        }
      }
      const where = 'WHERE ' + predicates.join(' AND ');
      const { rows } = await pool.query(
        `SELECT ${columns} FROM readings ${where} ORDER BY reading_date DESC, ${slotOrder} LIMIT $${args.length + 1} OFFSET $${args.length + 2}`,
        [...args, limit, (page - 1) * limit]
      );
      const count = await pool.query(`SELECT count(*)::int AS total FROM readings ${where}`, args);
      return { readings: rows, page, limit, total: count.rows[0].total };
    },
    async create(userId, reading) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO readings (user_id,reading_date,slot,value) VALUES ($1,$2,$3,$4) RETURNING ${columns}`,
          [userId, reading.date, reading.slot, reading.value]
        );
        return rows[0];
      } catch (error) {
        if (error.code === '23505' && error.constraint === 'readings_user_date_slot_key')
          throw await conflict(userId, reading);
        throw error;
      }
    },
    async update(userId, id, reading) {
      try {
        const { rows } = await pool.query(
          `UPDATE readings SET reading_date=$3,slot=$4,value=$5,updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING ${columns}`,
          [id, userId, reading.date, reading.slot, reading.value]
        );
        if (!rows.length) throw new ApiError(404, 'Reading not found.', 'NOT_FOUND');
        return rows[0];
      } catch (error) {
        if (error.code === '23505' && error.constraint === 'readings_user_date_slot_key')
          throw await conflict(userId, reading, id);
        throw error;
      }
    },
    async remove(userId, id) {
      const result = await pool.query('DELETE FROM readings WHERE id=$1 AND user_id=$2', [
        id,
        userId
      ]);
      if (!result.rowCount) throw new ApiError(404, 'Reading not found.', 'NOT_FOUND');
    },
    async range(userId, start, end) {
      const { rows } = await pool.query(
        `SELECT ${columns} FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3 ORDER BY reading_date, ${slotOrder}`,
        [userId, start, end]
      );
      return rows;
    }
  };
}

export function summarize(readings) {
  const values = readings.map((r) => r.value);
  return {
    count: values.length,
    highest: values.length ? Math.max(...values) : null,
    lowest: values.length ? Math.min(...values) : null,
    average: values.length
      ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
      : null
  };
}
