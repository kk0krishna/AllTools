import { timingSafeEqual } from 'node:crypto';

const MAX_MESSAGE = 3900; // Telegram text limit is 4096; longer text goes as output.txt

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

async function readRaw(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

const readText = (req) => {
  const b = req.body;
  let text = '';
  if (typeof b === 'string') text = b;
  else if (Buffer.isBuffer(b)) text = b.toString('utf8');
  else if (b && typeof b === 'object') text = b.text ?? b.message ?? b.output ?? JSON.stringify(b, null, 2);
  return text || (typeof req.query.text === 'string' ? req.query.text : '');
};

async function telegram(method, form) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TG_TOKEN}/${method}`, { method: 'POST', body: form });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(j.description || `Telegram HTTP ${r.status}`);
}

export default async function handler(req, res) {
  const key = req.headers['x-key'] || (req.headers.authorization || '').replace(/^Bearer /i, '') || req.query.key;
  // 404 (not 401) so the endpoint looks like it does not exist
  if (!process.env.RELAY_KEY || !key || !safeEqual(key, process.env.RELAY_KEY)) return res.status(404).end();
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();

  const q = req.query;
  const tag = typeof q.tag === 'string' && q.tag ? q.tag.slice(0, 40) : '';
  const name = typeof q.name === 'string' && q.name ? q.name.replace(/[\/]/g, '_').slice(0, 120) : '';

  try {
    const form = new FormData();
    form.set('chat_id', process.env.TG_CHAT_ID);

    if (name) {
      // File mode: raw bytes in the body, any type. Body is read from the stream, never parsed.
      const data = await readRaw(req);
      if (!data.length) return res.status(400).json({ error: 'empty file' });
      form.set('document', new Blob([data]), name);
      if (tag) form.set('caption', `[${tag}]`);
      await telegram('sendDocument', form);
      return res.status(200).json({ ok: true, bytes: data.length });
    }

    const text = readText(req);
    if (!text.trim()) return res.status(400).json({ error: 'empty: send text as body, ?text=, or a file with ?name=' });
    const head = tag ? `[${tag}]\n` : '';
    if (head.length + text.length <= MAX_MESSAGE) {
      form.set('text', head + text);
      await telegram('sendMessage', form);
    } else {
      form.set('document', new Blob([text], { type: 'text/plain' }), 'output.txt');
      if (tag) form.set('caption', `[${tag}]`);
      await telegram('sendDocument', form);
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ ok: false, error: String(e.message) });
  }
}
