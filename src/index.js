import express from 'express';
import { startWhatsApp, getStatus, getQR, sendMessage } from './whatsapp.js';
import { registerWebhook, getWebhooks } from './webhook.js';

const app = express();
app.use(express.json());

const API_TOKEN = process.env.API_TOKEN || '';

function auth(req, res, next) {
  if (!API_TOKEN) return next(); // no token = no auth (dev mode)
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token !== API_TOKEN) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/status', auth, (_req, res) => {
  res.json({ status: getStatus(), webhooks: getWebhooks().length });
});

app.get('/api/qr', auth, (_req, res) => {
  const qr = getQR();
  if (!qr) return res.json({ qr: null, message: 'No QR available (already connected or not yet generated)' });
  res.json({ qr });
});

app.post('/api/send', auth, async (req, res) => {
  try {
    const { target, message } = req.body;
    if (!target || !message) return res.status(400).json({ error: 'target and message required' });
    const result = await sendMessage(target, message);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/webhook/register', auth, (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'url required' });
  registerWebhook(url);
  res.json({ success: true, webhooks: getWebhooks() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`dibantu-wa listening on :${PORT}`);
  startWhatsApp();
});
