const crypto = require('node:crypto');
const { openDb } = require('./src/db');
const { createApp } = require('./src/app');

const isProd = process.env.NODE_ENV === 'production';
let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd) {
    console.error('JWT_SECRET is required in production');
    process.exit(1);
  }
  jwtSecret = crypto.randomBytes(32).toString('hex');
  console.warn(
    'JWT_SECRET not set: using a temporary secret, sessions end when the server restarts',
  );
}

const config = {
  isProd,
  jwtSecret,
  secureCookies: isProd,
  trustProxy: isProd ? 1 : false,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 30,
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
};

const db = openDb(process.env.DATABASE_PATH || './data/inkline.db');
const app = createApp({ db, config, log: (l) => console.log(JSON.stringify(l)) });
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(JSON.stringify({ msg: 'listening', port })));
