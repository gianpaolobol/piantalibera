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
2. Planimetria catastale → 3D: banco privato su schede vere, poi spaccato assonometrico e pianta 2D colorata per l'annuncio (GIA-69, `docs/catasto-3d.md`)
3. Superare Plan7Architect sui punti P7-01…P7-14 (`docs/obiettivo-plan7.md`), a partire da P7-01 (tavole per la pratica, comparativa gialli e rossi)
4. PL-15 render a livelli: cambiare un solo oggetto, colore esatto, esportazione a livelli dal modello 3D (`docs/render-a-livelli.md`)
5. Superare CAD Touch sui punti CT-01…CT-08 (`docs/obiettivo-cadtouch.md`), a partire da CT-02 («Tocca 3D» dal DWG)

## Blocchi
- CI di GitHub ferma: pagamento o limite di spesa dell'account da sistemare (Gian)

## Componenti condivisi
- Usa da altri repository: CLI-Anything
- Offre agli altri: Quote di spesa AI, limiti per IP e Turnstile (`worker/src/quota.js`, `worker/src/index.js`)

## Linee guida
Segue la versione **1.1.0** (`LINEE_GUIDA.md`).

## Registro aggiornamenti
- 2026-11-26 [Claude] Prima compilazione dai contenuti del repository; le voci "da confermare" vanno verificate.
- 2026-12-03 [Claude] Planimetria catastale (PDF/immagine) → 3D: scala letta dalla scheda, dati personali coperti nel dispositivo, scansione raddrizzata, riconoscimento e revisione del motore CAD → BIM; 11 prove unitarie e 1 nel browser, suite e2e 63/63 in locale (GIA-69).
- 2026-12-14 [Claude] Punti P7-01…P7-14 per superare Plan7Architect (`docs/obiettivo-plan7.md`), divisi fra Claude e Codex.
- 2026-12-16 [Claude] Piano PL-15 render a livelli (`docs/render-a-livelli.md`), in risposta a Nano Banana 3 e senza dipendere da esso.
- 2026-12-19 [Claude] Punti CT-01…CT-08 per superare CAD Touch (DWG → 3D → arredo da foto → render dal telefono), `docs/obiettivo-cadtouch.md`.
