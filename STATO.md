# Stato — piantalibera

> Formato fisso: `gianpaolobol/registro-delle-idee` → `PROTOCOLLO_AI.md`, sezione 4. Massimo una pagina: i dettagli restano in `CLAUDE.md`, `docs/`.

## Cos'è
Web app per modellare architettura in pianta e in 3D e ottenere render fotorealistici a partire dalla scena modellata; app desktop e mobile.

## Fase
beta pubblica (da confermare)

## Dove è pubblicata
[pagina di download](https://pianta-libera.gianpaolo-franceschini.workers.dev/scarica.html)

## Prossimi passi
1. Verificare e integrare il nucleo PL-05: [roadmap Synaps](docs/pl-05-layout-core.md), adattatore BIM e anteprima non distruttiva.
2. Consolidare PL-01–04 e PL-08 con prove geometriche e interoperabilità.
3. Integrare le CLI verificate di CLI-Anything (Blender e FreeCAD solo dopo correzione e nuova verifica)

## Blocchi
- CI di GitHub ferma: pagamento o limite di spesa dell'account da sistemare (Gian)

- Clone locale: DNS GitHub non risolto; registro centrale: 404 (controllo riuso da completare).

## Componenti condivisi
- Usa da altri repository: CLI-Anything
- Offre agli altri: Quote di spesa AI, limiti per IP e Turnstile (`worker/src/quota.js`, `worker/src/index.js`)

## Linee guida
Segue la versione **1.1.0** (`LINEE_GUIDA.md`).

## Registro aggiornamenti
- 2026-11-26 [Claude] Prima compilazione dai contenuti del repository; le voci "da confermare" vanno verificate.
- 2026-11-29 [Codex] Branch PL-05: nucleo generativo rettangolare isolato, 155 asserzioni JS V8; Node/CI, UI e revisione indipendente da verificare. Nessuna pubblicazione.
