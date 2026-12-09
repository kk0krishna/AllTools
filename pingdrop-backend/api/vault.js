import { timingSafeEqual, randomBytes } from 'node:crypto';

// Storage: Telegram is the database. The notes index is one JSON document, pinned in the bot chat
// and replaced in place with editMessageMedia. Each text note / file is also its own chat message.
// Don't pin other messages in the bot chat: the newest pin is treated as the index.

const TOKEN = () => process.env.TG_TOKEN;
const CHAT = () => process.env.TG_CHAT_ID;
const INDEX_NAME = 'index.json';
const MAX_FILE = 4_400_000; // Vercel request/response body cap is ~4.5 MB

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

async function tg(method, body) {
  const init = body instanceof FormData
    ? { method: 'POST', body }
    : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
  const r = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, init);
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(j.description || `Telegram HTTP ${r.status}`);
  return j.result;
}

const tgFile = async (file_id) => {
  const f = await tg('getFile', { file_id });
  const r = await fetch(`https://api.telegram.org/file/bot${TOKEN()}/${f.file_path}`);
  if (!r.ok) throw new Error(`file download failed (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
};

const indexForm = (data) => {
  const form = new FormData();
  form.set('chat_id', CHAT());
  form.set('disable_notification', 'true');
  form.set('document', new Blob([JSON.stringify(data)], { type: 'application/json' }), INDEX_NAME);
  return form;
};

async function loadIndex() {
  const chat = await tg('getChat', { chat_id: CHAT() });
  const p = chat.pinned_message;
  if (p?.document?.file_name === INDEX_NAME) {
    return { msgId: p.message_id, data: JSON.parse((await tgFile(p.document.file_id)).toString('utf8')) };
  }
  const data = { v: 1, notes: [] };
  const m = await tg('sendDocument', indexForm(data));
  await tg('pinChatMessage', { chat_id: CHAT(), message_id: m.message_id, disable_notification: true });
  return { msgId: m.message_id, data };
}

async function saveIndex(msgId, data) {
  data.rev = Date.now(); // guarantees the bytes change, or Telegram rejects the edit
  const form = new FormData();
  form.set('chat_id', CHAT());
  form.set('message_id', String(msgId));
  form.set('media', JSON.stringify({ type: 'document', media: 'attach://f' }));
  form.set('f', new Blob([JSON.stringify(data)], { type: 'application/json' }), INDEX_NAME);
  await tg('editMessageMedia', form);
}

const quiet = (p) => p.catch(() => {}); // archive copies are best effort; the index is the source of truth
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const tagList = (v) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,\s]+/))
  .map((t) => String(t).replace(/^#/, '').trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 20);
const archiveText = (n) => `${n.title ? `${n.title}\n\n` : ''}${n.text}`.slice(0, 4000);

async function readRaw(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  // The key is the only protection; no cookies are used, so any origin may call this.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'x-key, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (!process.env.VAULT_KEY || !safeEqual(req.headers['x-key'] || '', process.env.VAULT_KEY)) return res.status(404).end();
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).end();
  res.setHeader('Cache-Control', 'no-store');
  const { op = 'list', id, name } = req.query;

  try {
    const raw = await readRaw(req);
    const json = () => { try { return JSON.parse(raw.toString('utf8') || '{}'); } catch { return {}; } };
    const { msgId, data } = await loadIndex();
    const now = Date.now();
    const find = (nid) => data.notes.find((n) => n.id === nid);
    let changed = false;

    if (op === 'add') {
      const b = json();
      const n = { id: randomBytes(5).toString('hex'), title: str(b.title, 200), text: str(b.text, 100000),
        tags: tagList(b.tags), pinned: !!b.pinned, created: now, updated: now, file: null, msg: null };
      if (!n.title && !n.text.trim()) return res.status(400).json({ error: 'empty note' });
      const m = await tg('sendMessage', { chat_id: CHAT(), text: archiveText(n) || n.title, disable_notification: true });
      n.msg = m.message_id;
      data.notes.push(n);
      changed = true;
    } else if (op === 'addfile') {
      if (!raw.length) return res.status(400).json({ error: 'empty file' });
      if (raw.length > MAX_FILE) return res.status(413).json({ error: 'file too large (max ~4.4 MB)' });
      const fname = str(name, 120).replace(/[\\/]/g, '_') || 'file';
      const mime = str(req.headers['content-type'], 100) || 'application/octet-stream';
      const form = new FormData();
      form.set('chat_id', CHAT());
      form.set('disable_notification', 'true');
      form.set('document', new Blob([raw], { type: mime }), fname);
      const m = await tg('sendDocument', form);
      data.notes.push({ id: randomBytes(5).toString('hex'), title: str(req.query.title, 200), text: '',
        tags: tagList(req.query.tags), pinned: false, created: now, updated: now, msg: m.message_id,
        file: { name: fname, size: raw.length, mime, file_id: m.document.file_id } });
      changed = true;
    } else if (op === 'update') {
      const b = json();
      const n = find(b.id);
      if (!n) return res.status(404).json({ error: 'no such note' });
      if (typeof b.title === 'string') n.title = b.title.slice(0, 200);
      if (typeof b.text === 'string' && !n.file) n.text = b.text.slice(0, 100000);
      if (b.tags !== undefined) n.tags = tagList(b.tags);
      if (typeof b.pinned === 'boolean') n.pinned = b.pinned;
      n.updated = now;
      if (n.msg && (b.title !== undefined || b.text !== undefined)) {
        await quiet(n.file
          ? tg('editMessageCaption', { chat_id: CHAT(), message_id: n.msg, caption: n.title.slice(0, 1000) })
          : tg('editMessageText', { chat_id: CHAT(), message_id: n.msg, text: archiveText(n) || n.title }));
      }
      changed = true;
    } else if (op === 'delete') {
      const n = find(json().id);
      if (!n) return res.status(404).json({ error: 'no such note' });
      data.notes = data.notes.filter((x) => x !== n);
      if (n.msg) await quiet(tg('deleteMessage', { chat_id: CHAT(), message_id: n.msg }));
      changed = true;
    } else if (op === 'file') {
      const n = find(id);
      if (!n?.file) return res.status(404).json({ error: 'no such file' });
      res.setHeader('Content-Type', n.file.mime || 'application/octet-stream');
      return res.status(200).send(await tgFile(n.file.file_id));
    } else if (op !== 'list') {
      return res.status(400).json({ error: 'unknown op' });
    }

    if (changed) await saveIndex(msgId, data);
    return res.status(200).json({ notes: data.notes });
  } catch (e) {
    return res.status(502).json({ error: String(e.message) });
  }
}
