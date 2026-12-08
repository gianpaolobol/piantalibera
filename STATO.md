# Stato — piantalibera

> Formato fisso: `gianpaolobol/registro-delle-idee` → `PROTOCOLLO_AI.md`, sezione 4. Massimo una pagina: i dettagli restano in `CLAUDE.md`, `docs/`.

## Cos'è
Web app per modellare architettura in pianta e in 3D e ottenere render fotorealistici a partire dalla scena modellata; app desktop e mobile.

## Fase
beta pubblica (da confermare)

## Dove è pubblicata
[pagina di download](https://pianta-libera.gianpaolo-franceschini.workers.dev/scarica.html)

## Prossimi passi
Piano completo: [docs/piano-sviluppo.md](docs/piano-sviluppo.md) (PL-01…PL-14).
1. Revisione e unione delle PR #113 (catasto → 3D), #115 (annuncio), #114 (computo e A4)
2. PL-12: limiti del computo (intonaco esterno, ringhiere a peso, piastrelle del bagno, prova PriMus)
3. PL-04: arredo automatico per stile (GIA-70, punto 4)
4. PL-13: pacchetto annuncio in un clic e materiali per le agenzie (NFC, GIA-71)
5. PL-14: stima sommaria e capitolato speciale sulla base A4

## Blocchi
- Unione delle PR #113, #114, #115 (Gian, dopo la revisione di Codex)
- Dati per gli adesivi NFC delle agenzie, GIA-71 (Gian)

## Componenti condivisi
- Usa da altri repository: CLI-Anything
- Offre agli altri: Quote di spesa AI, limiti per IP e Turnstile (`worker/src/quota.js`, `worker/src/index.js`)

## Linee guida
Segue la versione **1.1.0** (`LINEE_GUIDA.md`).

## Registro aggiornamenti
- 2026-11-26 [Claude] Prima compilazione dai contenuti del repository; le voci "da confermare" vanno verificate.
- 2026-12-08 [Claude] Piano di sviluppo (docs/piano-sviluppo.md): decisioni del 3–8/12 e nuovi filoni PL-12…PL-14; tolto il blocco «CI ferma», non più vero (la CI gira sul repository pubblico).
