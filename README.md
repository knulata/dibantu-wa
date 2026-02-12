# dibantu-wa

WhatsApp Web bridge for Dibantu using [Baileys](https://github.com/WhiskeySockets/Baileys). Replaces Fonnte as the WhatsApp gateway.

## API Endpoints

All endpoints require `Authorization: Bearer <API_TOKEN>` header.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check (no auth) |
| GET | `/api/status` | Connection status |
| GET | `/api/qr` | Get QR code string for pairing |
| POST | `/api/send` | Send message `{ target, message }` |
| POST | `/api/webhook/register` | Register webhook `{ url }` |

## Incoming Message Webhook Payload

```json
{ "sender": "628xxx", "message": "hello", "device": "dibantu-wa", "name": "John", "timestamp": "1707..." }
```

## Deploy to Railway

1. Push this repo to GitHub
2. Create a new Railway project → **Deploy from GitHub repo**
3. Set environment variables:
   - `API_TOKEN` — secret token for API auth
   - `PORT` is set automatically by Railway
4. Deploy — Railway builds from Dockerfile
5. On first run, visit `GET /api/qr` to get the QR code string, or check Railway logs for the terminal QR
6. Scan QR with WhatsApp on your phone
7. Register your Dibantu webhook:
   ```bash
   curl -X POST https://your-app.railway.app/api/webhook/register \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"url": "https://your-dibantu-app.com/api/webhook"}'
   ```

## Local Development

```bash
npm install
API_TOKEN=test node src/index.js
```

## Persistent Auth

Auth state is stored in `./auth_state/`. On Railway, this persists across restarts within the same deployment. For full persistence, consider attaching a Railway volume mounted at `/app/auth_state`.
