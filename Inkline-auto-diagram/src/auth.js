const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { z } = require('zod');

const COOKIE = 'inkline_session';
const WEEK = 7 * 24 * 3600;

const credentials = z.object({
  email: z.email().max(254),
  password: z.string().min(8, 'Use at least 8 characters').max(200),
});

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(pw, stored) {
  const [alg, saltHex, hashHex] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

// Hash compared against when the email is unknown, so timing does not reveal which emails exist.
const DUMMY_HASH = hashPassword('dummy-password-for-timing');

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name)
      return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function authRouter({ db, config, express, limiter }) {
  const r = express.Router();
  const setSession = (res, user) => {
    const token = jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: WEEK });
    res.cookie(COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.secureCookies,
      maxAge: WEEK * 1000,
      path: '/',
    });
  };
  const publicUser = (u) => ({ id: u.id, email: u.email });

  r.post('/register', limiter, (req, res) => {
    const { email, password } = credentials.parse(req.body);
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      return res
        .status(409)
        .json({ error: 'email_taken', message: 'That email already has an account' });
    }
    const info = db
      .prepare('INSERT INTO users (email, pass_hash, created_at) VALUES (?, ?, ?)')
      .run(email, hashPassword(password), Date.now());
    const user = { id: Number(info.lastInsertRowid), email };
    setSession(res, user);
    res.status(201).json({ user: publicUser(user) });
  });

  r.post('/login', limiter, (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const ok = verifyPassword(password, row ? row.pass_hash : DUMMY_HASH);
    if (!row || !ok) {
      return res
        .status(401)
        .json({ error: 'bad_credentials', message: 'Email or password is incorrect' });
    }
    setSession(res, row);
    res.json({ user: publicUser(row) });
  });

  r.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  // Used by the app on load: a signed-out visitor gets 200 with no user instead of a 401 in the console.
  r.get('/session', (req, res) => {
    const token = readCookie(req, COOKIE);
    if (!token) return res.json({ user: null });
    try {
      const { sub } = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(sub);
      return res.json({ user: user ? publicUser(user) : null });
    } catch {
      res.clearCookie(COOKIE, { path: '/' });
      res.json({ user: null });
    }
  });

  r.get('/me', requireUser(db, config), (req, res) => res.json({ user: publicUser(req.user) }));

  r.delete('/me', requireUser(db, config), (req, res) => {
    const { password } = z.object({ password: z.string().max(200) }).parse(req.body);
    if (!verifyPassword(password, req.user.pass_hash)) {
      return res.status(401).json({ error: 'bad_credentials', message: 'Password is incorrect' });
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  return r;
}

function requireUser(db, config) {
  return (req, res, next) => {
    const token = readCookie(req, COOKIE);
    if (!token)
      return res.status(401).json({ error: 'unauthenticated', message: 'Sign in to continue' });
    try {
      const { sub } = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(sub);
      if (!user) throw new Error('gone');
      req.user = user;
      next();
    } catch {
      res.clearCookie(COOKIE, { path: '/' });
      res
        .status(401)
        .json({ error: 'unauthenticated', message: 'Your session expired. Sign in again' });
    }
  };
}

module.exports = { authRouter, requireUser, hashPassword, verifyPassword };
