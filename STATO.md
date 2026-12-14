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
2. Superare Plan7Architect sui punti P7-01…P7-14 (`docs/obiettivo-plan7.md`), a partire da P7-01 (tavole per la pratica, comparativa gialli e rossi)

## Blocchi
- Nessuno noto (14/12/2026)

## Componenti condivisi
- Usa da altri repository: CLI-Anything
- Offre agli altri: Quote di spesa AI, limiti per IP e Turnstile (`worker/src/quota.js`, `worker/src/index.js`)

## Linee guida
Segue la versione **1.1.0** (`LINEE_GUIDA.md`).

## Registro aggiornamenti
- 2026-11-26 [Claude] Prima compilazione dai contenuti del repository; le voci "da confermare" vanno verificate.
- 2026-12-14 [Claude] Punti P7-01…P7-14 per superare Plan7Architect (`docs/obiettivo-plan7.md`), divisi fra Claude e Codex.
- 2026-12-14 [Claude] P7-01, primo passo: stato di fatto e comparativa gialli e rossi in pianta e nelle tavole (`shared/comparativa.js`, `editor-src/057-comparativa.js`).
- 2026-12-14 [Claude] Tolto il blocco «CI di GitHub ferma»: il 14/12 la CI di piantalibera gira ed è verde (PR #119, #120, #121 e main).
- 2026-12-14 [Claude] P7-03: muri a strati (stratigrafia nel pannello, retini e legenda nelle tavole, IFC con `IfcMaterialLayerSetUsage`).
