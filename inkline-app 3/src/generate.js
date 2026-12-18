const { z } = require('zod');

const PROMPT =
  'You turn text into diagram specs. Return a JSON array of exactly 3 objects. Each is a different visual type chosen from: process, cycle, timeline, tree, mindmap, comparison, funnel, pyramid, cards, stats, matrix. Put the best fit first and make the other two sensible alternatives. Each object has: type; title (max 8 words, may be empty); items: 3 to 8 objects with label (max 5 words), detail (max 18 words, may be empty), level (0, 1 or 2; only for tree and mindmap where the first item is level 0 and the root, others 1 or 2), value (only for stats, a short figure like "42%" taken from the text); columns (only for comparison): array of {title, points:[short strings]} with 2 to 4 columns; axes (only for matrix): [horizontal axis label, vertical axis label] with exactly 4 items as the quadrants. Use the wording and facts of the source text and invent nothing. Return only the JSON, no markdown.\n\nSOURCE TEXT:\n';

const body = z.object({ text: z.string().min(1).max(12000) });

function extractJson(text) {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start < 0 || end < start) throw new Error('no json array');
  return JSON.parse(text.slice(start, end + 1));
}

function generateRouter({ config, express, fetchImpl, limiter }) {
  const r = express.Router();
  r.get('/status', (_req, res) => res.json({ claude: Boolean(config.anthropicKey) }));
  r.post('/', limiter, async (req, res) => {
    if (!config.anthropicKey) {
      return res
        .status(501)
        .json({ error: 'not_configured', message: 'Claude is not configured on this server' });
    }
    const { text } = body.parse(req.body);
    let upstream;
    try {
      upstream = await fetchImpl('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': config.anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: 4000,
          messages: [{ role: 'user', content: PROMPT + text }],
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      return res
        .status(502)
        .json({ error: 'upstream_unreachable', message: 'Could not reach Claude' });
    }
    if (!upstream.ok) {
      return res
        .status(502)
        .json({ error: 'upstream_error', message: `Claude returned status ${upstream.status}` });
    }
    try {
      const json = await upstream.json();
      const out = (json.content || []).map((c) => c.text || '').join('');
      res.json({ visuals: extractJson(out) });
    } catch {
      res
        .status(502)
        .json({ error: 'bad_output', message: 'Claude returned something that could not be read' });
    }
  });
  return r;
}

module.exports = { generateRouter, PROMPT, extractJson };
