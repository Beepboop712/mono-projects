const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { ZodError } = require('zod');
const { authRouter, requireUser } = require('./auth');
const { docsRouter, publicRouter } = require('./routes/docs');
const { generateRouter } = require('./generate');

function createApp({ db, config, fetchImpl = fetch, log = () => {} }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ['https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: config.secureCookies ? [] : null,
        },
      },
    }),
  );

  app.use((req, res, next) => {
    const t = Date.now();
    res.on('finish', () =>
      log({ method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - t }),
    );
    next();
  });

  app.use('/api', express.json({ limit: '400kb' }));

  // State-changing requests must carry a header that cross-site forms cannot set.
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    if (req.get('x-requested-with') !== 'inkline') {
      return res.status(403).json({ error: 'csrf', message: 'Request blocked' });
    }
    next();
  });

  const limit = (windowMs, max) =>
    rateLimit({
      windowMs,
      limit: max,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'rate_limited', message: 'Too many requests. Try again later' },
    });
  const authLimiter = limit(15 * 60 * 1000, config.rateLimitMax);
  const genLimiter = limit(60 * 60 * 1000, config.rateLimitMax * 2);

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter({ db, config, express, limiter: authLimiter }));
  app.use('/api/docs', requireUser(db, config), docsRouter({ db, express }));
  app.use('/api/public', publicRouter({ db, express }));
  app.use(
    '/api/generate',
    (req, res, next) => (req.path === '/status' ? next() : requireUser(db, config)(req, res, next)),
    generateRouter({ config, express, fetchImpl, limiter: genLimiter }),
  );
  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

  const pub = path.join(__dirname, '..', 'public');
  app.get('/s/:token', (_req, res) => res.sendFile(path.join(pub, 'share.html')));
  app.use(express.static(pub, { extensions: ['html'], maxAge: config.isProd ? '1h' : 0 }));

  app.use((err, _req, res, _next) => {
    if (err instanceof ZodError) {
      const first = err.issues[0];
      return res.status(400).json({
        error: 'invalid',
        message: first
          ? `${first.path.join('.') || 'request'}: ${first.message}`
          : 'Invalid request',
      });
    }
    if (err.type === 'entity.too.large')
      return res.status(413).json({ error: 'too_large', message: 'Request is too large' });
    if (err.type === 'entity.parse.failed')
      return res.status(400).json({ error: 'invalid', message: 'Malformed JSON' });
    log({ level: 'error', message: err.message });
    res.status(500).json({ error: 'server_error', message: 'Something went wrong on the server' });
  });

  return app;
}

module.exports = { createApp };
