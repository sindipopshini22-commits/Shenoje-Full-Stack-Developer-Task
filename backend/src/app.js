import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { query } from './db.js';

export const app = express();
app.use(cors());
app.use(express.json());

const errorJson = (res, status, message, errors) => res.status(status).json(errors ? { success: false, message, errors } : { success: false, message });

const idSchema = z.string().regex(/^\d+$/, 'ID-ja nuk është e vlefshme.').transform(Number).refine((value) => Number.isSafeInteger(value) && value > 0);
const patchSchema = z.object({
  title: z.string().trim().min(1, 'Titulli është i detyrueshëm.').max(200, 'Titulli mund të ketë maksimumi 200 karaktere.'),
  body: z.string().max(50000, 'Përmbajtja mund të ketë maksimumi 50.000 karaktere.'),
}).partial().strict().refine((value) => Object.keys(value).length > 0, { message: 'Duhet të dërgoni titullin, përmbajtjen ose të dyja.' });

app.get('/api/health', async (_req, res, next) => {
  try { const { rows } = await query('SELECT count(*)::int AS notes FROM notes'); res.json({ ok: true, ...rows[0] }); }
  catch (error) { next(error); }
});

app.get('/api/users', async (_req, res, next) => {
  try { const { rows } = await query('SELECT id, name, email FROM users ORDER BY id'); res.json(rows); }
  catch (error) { next(error); }
});

const requireUser = async (req, res, next) => {
  try {
    const raw = req.header('X-User-Id');
    if (!raw) return errorJson(res, 401, 'Duhet të zgjidhni një përdorues.');
    if (!/^\d+$/.test(raw)) return errorJson(res, 401, 'Përdoruesi i zgjedhur nuk është i vlefshëm.');
    const id = Number(raw);
    if (!Number.isSafeInteger(id) || id <= 0) return errorJson(res, 401, 'Përdoruesi i zgjedhur nuk është i vlefshëm.');
    const { rows } = await query('SELECT id, name, email FROM users WHERE id = $1', [id]);
    if (!rows[0]) return errorJson(res, 401, 'Përdoruesi nuk u gjet.');
    req.user = rows[0];
    next();
  } catch (error) { next(error); }
};

app.use('/api/notes', requireUser);
app.use('/api/trash', requireUser);

const parseId = (value, res) => {
  const result = idSchema.safeParse(value);
  if (!result.success) { errorJson(res, 400, 'ID-ja e shënimit nuk është e vlefshme.'); return null; }
  return result.data;
};

const findVisibleNote = async (id, userId) => {
  const { rows } = await query(`
    SELECT n.*, owner.name AS owner_name, (n.user_id = $2) AS "isOwner"
    FROM notes n JOIN users owner ON owner.id = n.user_id
    WHERE n.id = $1
      AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.note_id = n.id)
      AND (n.user_id = $2 OR EXISTS (SELECT 1 FROM note_shares s WHERE s.note_id = n.id AND s.user_id = $2))
  `, [id, userId]);
  return rows[0];
};

app.get('/api/notes', async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT n.id, n.title, n.meeting_at, n.duration_sec, n.created_at, n.updated_at,
             left(n.body, 220) AS preview, count(s.user_id)::int AS "shareCount"
      FROM notes n LEFT JOIN note_shares s ON s.note_id = n.id
      WHERE n.user_id = $1 AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.note_id = n.id)
      GROUP BY n.id ORDER BY n.meeting_at DESC
    `, [req.user.id]);
    res.json({ success: true, notes: rows });
  } catch (error) { next(error); }
});

app.get('/api/notes/shared', async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT n.id, n.title, n.meeting_at, n.duration_sec, n.created_at, n.updated_at,
             left(n.body, 220) AS preview, owner.name AS "ownerName"
      FROM notes n JOIN note_shares s ON s.note_id = n.id JOIN users owner ON owner.id = n.user_id
      WHERE s.user_id = $1 AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.note_id = n.id)
      ORDER BY n.meeting_at DESC
    `, [req.user.id]);
    res.json({ success: true, notes: rows });
  } catch (error) { next(error); }
});

app.get('/api/trash', async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT n.id, n.title, n.meeting_at, n.duration_sec, t.created_at AS "trashedAt"
      FROM trash t JOIN notes n ON n.id = t.note_id
      WHERE t.user_id = $1 ORDER BY t.created_at DESC
    `, [req.user.id]);
    res.json({ success: true, notes: rows });
  } catch (error) { next(error); }
});

app.get('/api/notes/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, res); if (id === null) return;
    const note = await findVisibleNote(id, req.user.id);
    if (!note) return errorJson(res, 404, 'Shënimi nuk u gjet.');
    res.json({ success: true, note });
  } catch (error) { next(error); }
});

app.patch('/api/notes/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, res); if (id === null) return;
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = {};
      for (const issue of parsed.error.issues) errors[issue.path[0] || 'body'] = issue.message;
      return errorJson(res, 400, 'Kontrolloni të dhënat e shënimit.', errors);
    }
    const note = await findVisibleNote(id, req.user.id);
    if (!note) return errorJson(res, 404, 'Shënimi nuk u gjet.');
    if (!note.isOwner) return errorJson(res, 403, 'Shënimet e ndara mund të lexohen, por jo të përditësohen.');

    const sets = []; const params = [];
    if (parsed.data.title !== undefined) { params.push(parsed.data.title); sets.push(`title = $${params.length}`); }
    if (parsed.data.body !== undefined) { params.push(parsed.data.body); sets.push(`body = $${params.length}`); }
    params.push(id);
    const { rows } = await query(`UPDATE notes SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length} RETURNING *`, params);
    res.json({ success: true, note: rows[0] });
  } catch (error) { next(error); }
});

app.delete('/api/notes/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, res); if (id === null) return;
    const note = await findVisibleNote(id, req.user.id);
    if (!note) return errorJson(res, 404, 'Shënimi nuk u gjet.');
    if (!note.isOwner) return errorJson(res, 403, 'Shënimet e ndara nuk mund të hidhen në kosh.');
    const existing = await query('SELECT id FROM trash WHERE note_id = $1', [id]);
    if (existing.rows[0]) return errorJson(res, 404, 'Shënimi është tashmë në kosh.');
    await query('INSERT INTO trash (user_id, note_id, created_at) VALUES ($1, $2, now())', [req.user.id, id]);
    res.json({ success: true, message: 'Shënimi u hodh në kosh.' });
  } catch (error) { next(error); }
});

app.post('/api/trash/:id/restore', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, res); if (id === null) return;
    const { rowCount } = await query('DELETE FROM trash WHERE note_id = $1 AND user_id = $2 RETURNING id', [id, req.user.id]);
    if (rowCount === 0) return errorJson(res, 404, 'Shënimi nuk u gjet në koshin tuaj.');
    res.json({ success: true, message: 'Shënimi u rikthye.' });
  } catch (error) { next(error); }
});

app.delete('/api/trash/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, res); if (id === null) return;
    const { rows } = await query('SELECT n.id FROM trash t JOIN notes n ON n.id = t.note_id WHERE t.note_id = $1 AND t.user_id = $2', [id, req.user.id]);
    if (!rows[0]) return errorJson(res, 404, 'Shënimi nuk u gjet në koshin tuaj.');
    await query('DELETE FROM notes WHERE id = $1', [id]);
    res.json({ success: true, message: 'Shënimi u fshi përgjithmonë.' });
  } catch (error) { next(error); }
});

app.use('/api', (_req, res) => errorJson(res, 404, 'Adresa e kërkuar nuk u gjet.'));
app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && 'body' in error) return errorJson(res, 400, 'Trupi i kërkesës nuk është JSON i vlefshëm.');
  console.error(error); return errorJson(res, 500, 'Ndodhi një gabim i papritur.');
});
