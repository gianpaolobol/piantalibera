# Stato — piantalibera

> Formato fisso: `gianpaolobol/registro-delle-idee` → `PROTOCOLLO_AI.md`, sezione 4. Massimo una pagina: i dettagli restano in `CLAUDE.md`, `docs/`.

## Cos'è
Web app per modellare architettura in pianta e in 3D e ottenere render fotorealistici a partire dalla scena modellata; app desktop e mobile.

## Fase
beta pubblica (da confermare)

## Dove è pubblicata
[pagina di download](https://pianta-libera.gianpaolo-franceschini.workers.dev/scarica.html)

## Prossimi passi
1. Integrare le CLI verificate di CLI-Anything (Blender e FreeCAD solo dopo correzione e nuova verifica)
2. Superare Homestyler sui punti H-01…H-15 (`docs/obiettivo-homestyler.md`): H-01, H-13, H-14 e H-15 implementati; da misurare su GPU vere; poi H-02 e H-03
3. Superare Plan7Architect sui punti P7-01…P7-14 (`docs/obiettivo-plan7.md`), a partire da P7-01 (tavole per la pratica, comparativa gialli e rossi)
4. PL-15 render a livelli: cambiare un solo oggetto, colore esatto, esportazione a livelli dal modello 3D (`docs/render-a-livelli.md`)
5. Superare CAD Touch sui punti CT-01…CT-08 (`docs/obiettivo-cadtouch.md`), a partire da CT-02 («Tocca 3D» dal DWG)

## Blocchi
- Render nel cloud (H-15): scelta del fornitore GPU e della spesa (Gian), poi `RT_CLOUD_URL` e segreto `RT_CLOUD_TOKEN` (`docs/render-cloud.md`)
- CI di GitHub ferma: pagamento o limite di spesa dell'account da sistemare (Gian)

## Componenti condivisi
- Usa da altri repository: CLI-Anything
- Offre agli altri: Quote di spesa AI, limiti per IP e Turnstile (`worker/src/quota.js`, `worker/src/index.js`)

## Linee guida
Segue la versione **1.1.0** (`LINEE_GUIDA.md`).

## Registro aggiornamenti
- 2026-11-26 [Claude] Prima compilazione dai contenuti del repository; le voci "da confermare" vanno verificate.
- 2026-12-14 [Claude] Punti P7-01…P7-14 per superare Plan7Architect (`docs/obiettivo-plan7.md`), divisi fra Claude e Codex.
- 2026-12-16 [Claude] Piano PL-15 render a livelli (`docs/render-a-livelli.md`), in risposta a Nano Banana 3 e senza dipendere da esso.
- 2026-12-18 [Claude] Punti H-01…H-12 per superare Homestyler (`docs/obiettivo-homestyler.md`, Linear GIA-86); H-01 render fotorealistico nel dispositivo (ray tracing WebGL2, senza quota né filigrana).
- 2026-12-18 [Claude] H-13 anteprima rapida e rete AI contro il rumore (OIDN in ONNX), H-14 motore WebGPU (immagini identiche a WebGL2), H-15 render nel cloud con lo stesso motore (servizio, Worker, pulsante).
- 2026-12-19 [Claude] Punti CT-01…CT-08 per superare CAD Touch (DWG → 3D → arredo da foto → render dal telefono), `docs/obiettivo-cadtouch.md`.
