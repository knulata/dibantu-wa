import { readJSON, writeJSON } from './store.js';

const WEBHOOKS_FILE = 'data/webhooks.json';
let webhooks = readJSON(WEBHOOKS_FILE, []);

export function registerWebhook(url) {
  if (!webhooks.includes(url)) {
    webhooks.push(url);
    writeJSON(WEBHOOKS_FILE, webhooks);
  }
}

export function getWebhooks() {
  return [...webhooks];
}

export async function forwardToWebhooks(payload) {
  const results = await Promise.allSettled(
    webhooks.map(url =>
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    )
  );
  const failed = results.filter(r => r.status === 'rejected').length;
  if (failed) console.log(`Webhook delivery: ${results.length - failed}/${results.length} succeeded`);
}
