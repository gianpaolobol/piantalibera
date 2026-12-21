# [Claude] Render fotorealistico nel cloud (H-15) — 2026-12-18

Per chi ha un dispositivo lento: il progetto va a un server con scheda grafica che apre **lo stesso editor** e chiama
lo stesso motore (`rtRender()` in `editor-src/057-raytracing.js`). Stessa camera, stessa geometria, stessa riduzione
del rumore: l'immagine è quella che si otterrebbe sul dispositivo, solo più in fretta.

## Come funziona

1. Nell'editor: Esporta → Render fotorealistico… → **Calcola nel cloud…** (il pulsante compare solo se il servizio è
   attivo e si evidenzia quando sul dispositivo mancherebbero più di 90 s). Servono il consenso all'invio del
   progetto e, per i visitatori, la verifica anti-bot.
2. Il Worker (`POST /api/rt-cloud`, `worker/src/index.js`) controlla consenso, Turnstile, quota giornaliera per
   visitatore (contatore «cloud», separato dai render AI), tetto globale e interruttore; poi passa il lavoro al
   servizio GPU con il segreto `RT_CLOUD_TOKEN`. L'immagine resta in KV per un'ora (`GET /api/render/<id>/image/0`).
3. Il servizio (`server/rt-cloud/server.mjs`) tiene aperto Chrome con la GPU, serve l'editor solo a sé stesso,
   esegue un lavoro alla volta (coda di 4) e non conserva nulla.

Contratto condiviso: `shared/rt-cloud.js` (progetto ≤ 8 MB, lato lungo ≤ 3840 px, 4K al massimo, ≤ 2048 campioni).

## Messa in servizio (decisioni e spese: Gian)

1. **Macchina con GPU NVIDIA** presso un fornitore a scelta (a ore o sempre accesa). Il contenitore:
   `docker build -f server/rt-cloud/Dockerfile -t pianta-libera-rt-cloud .` e
   `docker run --gpus all -e RT_CLOUD_TOKEN=<segreto> -p 8790:8790 pianta-libera-rt-cloud`.
   Senza Docker: `cd server/rt-cloud && npm install && RT_CLOUD_TOKEN=… node server.mjs` (Chrome di Playwright).
2. **Verifica della GPU**: `curl -H "Authorization: Bearer <segreto>" https://<server>/health` deve indicare la scheda
   NVIDIA in `gpu.renderer` (se compare «llvmpipe» o «SwiftShader» la grafica è simulata: controllare il NVIDIA
   Container Toolkit con la capacità `graphics` e le opzioni `CHROME_ARGS`).
3. **HTTPS** davanti al servizio (proxy del fornitore, Caddy o Cloudflare Tunnel).
4. **Worker**: `RT_CLOUD_URL` in `worker/wrangler.toml` e il segreto con
   `npx wrangler secret put RT_CLOUD_TOKEN --config worker/wrangler.toml` (lo stesso valore del servizio, ≥ 32 caratteri).
   Quote: `RT_CLOUD_PER_IP_DAILY` (2), `RT_CLOUD_GLOBAL_DAILY` (20, è il tetto di spesa), `RT_CLOUD_OWNER_DAILY` (100).
   Interruttore del solo cloud: chiave KV `config:kill_rt_cloud = "1"`.
5. **Prova di costo**: misurare tempo per immagine (Full HD, 256 campioni) e prezzo orario della macchina; il costo per
   immagine è prezzo orario × tempo. Da scrivere qui prima di aprire il servizio ai visitatori.

## Provato (18/12/2026, ambiente senza GPU)

- `tests/rt-cloud.test.mjs`: contratto, servizio spento senza URL o con segreto corto, segreto inoltrato solo al servizio,
  consenso, Turnstile, quota per visitatore e globale, errori con quota restituita, interruttore.
- Catena completa in locale con grafica simulata: editor → server locale (`RT_CLOUD_URL`) → servizio → immagine
  (268×480, 8 campioni, 19 s). `/health` senza segreto risponde 401.
- **Non provato**: una GPU vera, il contenitore Docker, un fornitore.
