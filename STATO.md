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

## Blocchi
- CI di GitHub ferma: pagamento o limite di spesa dell'account da sistemare (Gian)

## Componenti condivisi
- Usa da altri repository: CLI-Anything
- Offre agli altri: Quote di spesa AI, limiti per IP e Turnstile (`worker/src/quota.js`, `worker/src/index.js`)

## Linee guida
Segue la versione **1.1.0** (`LINEE_GUIDA.md`).

## Registro aggiornamenti
- 2026-11-26 [Claude] Prima compilazione dai contenuti del repository; le voci "da confermare" vanno verificate.
- 2026-12-04 [Claude] Computo metrico estimativo: prezzari regionali letti dal file ufficiale (XLSX, ODS, XML, CSV, XPWE), ricerca e proposte, quantità collegate al modello, quadro con manodopera e sicurezza, analisi prezzi, aggiornamento d'edizione, export Excel e PriMus; 12 prove unitarie e 2 nel browser, e2e 64/64 in locale (GIA-73, `docs/computo-estimativo.md`).
- 2026-12-04 [Claude] Computo estimativo provato sul prezzario vero dell'Emilia-Romagna 2026 (23.857 voci, 22.705 con manodopera): importatore e proposte corretti di conseguenza, banco privato `scripts/banco-prezzario.mjs` (file fuori dal repository).
- 2026-12-04 [Claude] Computo stampabile in A4 (PDF) ed Excel impaginato; base comune shared/documento-a4.js per i capitolati; titolo dal nome del progetto.
