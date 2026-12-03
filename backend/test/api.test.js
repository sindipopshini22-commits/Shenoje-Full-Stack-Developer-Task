import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';

let server;
const call = async (path, init = {}) => {
  if (!server) { server = app.listen(0); await new Promise((resolve) => server.once('listening', resolve)); }
  const { port } = server.address();
  return fetch(`http://localhost:${port}${path}`, init);
};
const headers = (userId) => ({ 'X-User-Id': String(userId), 'Content-Type': 'application/json' });

before(async () => { await pool.query('DELETE FROM trash WHERE note_id = 30'); });
after(async () => { await pool.query('DELETE FROM trash WHERE note_id = 30'); server?.close(); await pool.end(); });

test('missing user returns 401', async () => { const res = await call('/api/notes'); assert.equal(res.status, 401); assert.equal((await res.json()).success, false); });
test('unknown user returns 401', async () => { const res = await call('/api/notes', { headers: { 'X-User-Id': '999' } }); assert.equal(res.status, 401); assert.equal((await res.json()).success, false); });
test('shared edit returns 403', async () => { const res = await call('/api/notes/30', { method: 'PATCH', headers: headers(2), body: JSON.stringify({ title: 'Forbidden' }) }); assert.equal(res.status, 403); assert.equal((await res.json()).success, false); });
test('unshared read returns 404', async () => { const res = await call('/api/notes/30', { headers: { 'X-User-Id': '3' } }); assert.equal(res.status, 404); assert.equal((await res.json()).success, false); });
test('trash hides shared note and restore returns it', async () => {
  assert.equal((await call('/api/notes/30', { method: 'DELETE', headers: headers(1) })).status, 200);
  const hidden = await call('/api/notes/shared', { headers: { 'X-User-Id': '2' } });
  assert.equal((await hidden.json()).notes.some((note) => note.id === 30), false);
  assert.equal((await call('/api/trash/30/restore', { method: 'POST', headers: headers(1) })).status, 200);
  const visible = await call('/api/notes/shared', { headers: { 'X-User-Id': '2' } });
  assert.equal((await visible.json()).notes.some((note) => note.id === 30), true);
});
test('invalid JSON returns custom 400', async () => { const res = await call('/api/notes/30', { method: 'PATCH', headers: headers(1), body: '{bad' }); assert.equal(res.status, 400); assert.equal((await res.json()).success, false); });
test('invalid id returns custom 400', async () => { const res = await call('/api/notes/abc', { headers: { 'X-User-Id': '1' } }); assert.equal(res.status, 400); assert.equal((await res.json()).success, false); });
test('unknown route returns custom 404', async () => { const res = await call('/api/unknown', { headers: { 'X-User-Id': '1' } }); assert.equal(res.status, 404); assert.equal((await res.json()).success, false); });