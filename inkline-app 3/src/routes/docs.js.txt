const crypto = require('node:crypto');
const { z } = require('zod');

const MAX_DOCS = 200;
const MAX_BYTES = 300_000;
const idSchema = z.string().regex(/^[a-z0-9]{6,32}$/);

const putBody = z.object({
  title: z.string().max(200),
  data: z.record(z.string(), z.unknown()),
  baseUpdatedAt: z.number().int().nonnegative().optional(),
});

const toDoc = (row) => ({
  id: row.id,
  title: row.title,
  data: JSON.parse(row.data),
  updatedAt: row.updated_at,
  shared: Boolean(row.share_token),
  shareToken: row.share_token || null,
});

function docsRouter({ db, express }) {
  const r = express.Router();

  r.get('/', (req, res) => {
    const rows = db
      .prepare('SELECT * FROM docs WHERE user_id = ? ORDER BY updated_at DESC')
      .all(req.user.id);
    res.json({ docs: rows.map(toDoc) });
  });

  r.put('/:id', (req, res) => {
    const id = idSchema.parse(req.params.id);
    const body = putBody.parse(req.body);
    const json = JSON.stringify(body.data);
    if (Buffer.byteLength(json) > MAX_BYTES) {
      return res
        .status(413)
        .json({ error: 'too_large', message: 'This document is too large to save' });
    }
    const existing = db.prepare('SELECT * FROM docs WHERE id = ?').get(id);
    if (existing && existing.user_id !== req.user.id)
      return res.status(404).json({ error: 'not_found' });
    if (existing && body.baseUpdatedAt !== undefined && body.baseUpdatedAt < existing.updated_at) {
      return res
        .status(409)
        .json({ error: 'conflict', message: 'Changed on another device', server: toDoc(existing) });
    }
    const now = Math.max(Date.now(), existing ? existing.updated_at + 1 : 0);
    if (existing) {
      db.prepare('UPDATE docs SET title = ?, data = ?, updated_at = ? WHERE id = ?').run(
        body.title,
        json,
        now,
        id,
      );
    } else {
      const count = db
        .prepare('SELECT COUNT(*) AS n FROM docs WHERE user_id = ?')
        .get(req.user.id).n;
      if (count >= MAX_DOCS) {
        return res
          .status(409)
          .json({ error: 'limit', message: `You can keep up to ${MAX_DOCS} documents` });
      }
      db.prepare(
        'INSERT INTO docs (id, user_id, title, data, updated_at) VALUES (?, ?, ?, ?, ?)',
      ).run(id, req.user.id, body.title, json, now);
    }
    res.json({ doc: toDoc(db.prepare('SELECT * FROM docs WHERE id = ?').get(id)) });
  });

  r.delete('/:id', (req, res) => {
    const id = idSchema.parse(req.params.id);
    db.prepare('DELETE FROM docs WHERE id = ? AND user_id = ?').run(id, req.user.id);
    res.json({ ok: true });
  });

  r.post('/:id/share', (req, res) => {
    const id = idSchema.parse(req.params.id);
    const row = db.prepare('SELECT * FROM docs WHERE id = ? AND user_id = ?').get(id, req.user.id);
    if (!row) return res.status(404).json({ error: 'not_found' });
    const token = row.share_token || crypto.randomBytes(18).toString('base64url');
    db.prepare('UPDATE docs SET share_token = ? WHERE id = ?').run(token, id);
    res.json({ token });
  });

  r.delete('/:id/share', (req, res) => {
    const id = idSchema.parse(req.params.id);
    db.prepare('UPDATE docs SET share_token = NULL WHERE id = ? AND user_id = ?').run(
      id,
      req.user.id,
    );
    res.json({ ok: true });
  });

  return r;
}

function publicRouter({ db, express }) {
  const r = express.Router();
  r.get('/:token', (req, res) => {
    const token = z
      .string()
      .regex(/^[A-Za-z0-9_-]{10,64}$/)
      .parse(req.params.token);
    const row = db.prepare('SELECT title, data FROM docs WHERE share_token = ?').get(token);
    if (!row)
      return res.status(404).json({ error: 'not_found', message: 'This link is no longer shared' });
    const data = JSON.parse(row.data);
    // Share only what is needed to draw the visual, never the source text.
    res.json({
      title: row.title,
      visual: {
        spec: data.spec,
        themeId: data.themeId,
        paletteId: data.paletteId,
        scale: data.scale,
        showTitle: data.showTitle,
      },
    });
  });
  return r;
}

module.exports = { docsRouter, publicRouter };
