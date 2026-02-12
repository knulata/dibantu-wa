import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  makeCacheableSignalKeyStore,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { forwardToWebhooks } from './webhook.js';
import { ensureDir } from './store.js';

const logger = pino({ level: 'warn' });
const AUTH_DIR = './auth_state';

let sock = null;
let currentQR = null;
let connectionStatus = 'disconnected';

export function getStatus() {
  return connectionStatus;
}

export function getQR() {
  return currentQR;
}

export async function sendMessage(target, message) {
  if (!sock || connectionStatus !== 'connected') {
    throw new Error('WhatsApp not connected');
  }
  // Normalize: ensure @s.whatsapp.net suffix
  const jid = target.includes('@') ? target : `${target.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
  await sock.sendMessage(jid, { text: message });
  return { success: true, jid };
}

export async function startWhatsApp() {
  ensureDir(AUTH_DIR);
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

  sock = makeWASocket.default({
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    logger,
    printQRInTerminal: false,
  });

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      currentQR = qr;
      qrcode.generate(qr, { small: true });
      console.log('QR code generated — scan with WhatsApp');
    }

    if (connection === 'open') {
      connectionStatus = 'connected';
      currentQR = null;
      console.log('WhatsApp connected');
    }

    if (connection === 'close') {
      connectionStatus = 'disconnected';
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.log(`Connection closed (${statusCode}). Reconnect: ${shouldReconnect}`);
      if (shouldReconnect) {
        setTimeout(startWhatsApp, 3000);
      }
    }
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (msg.key.fromMe) continue;
      const sender = msg.key.remoteJid?.replace('@s.whatsapp.net', '') || '';
      const text =
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        '';
      if (!text) continue;

      const payload = {
        sender,
        message: text,
        device: 'dibantu-wa',
        name: msg.pushName || '',
        timestamp: msg.messageTimestamp?.toString() || Date.now().toString(),
      };

      console.log(`Message from ${sender}: ${text.substring(0, 50)}`);
      forwardToWebhooks(payload);
    }
  });
}
