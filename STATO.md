# Stato — piantalibera

> Formato fisso: `gianpaolobol/registro-delle-idee` → `PROTOCOLLO_AI.md`, sezione 4. Massimo una pagina: i dettagli restano in `CLAUDE.md`, `docs/`.

## Cos'è
Web app per modellare architettura in pianta e in 3D e ottenere render fotorealistici a partire dalla scena modellata; app desktop e mobile.

## Fase
beta pubblica (da confermare)

## Dove è pubblicata
[pagina di download](https://pianta-libera.gianpaolo-franceschini.workers.dev/scarica.html)

## Prossimi passi
Piano di sviluppo: [docs/piano-sviluppo.md](docs/piano-sviluppo.md) (PL-01…PL-15).
1. Homestyler (`docs/obiettivo-homestyler.md`): misurare H-01, H-13, H-14 su GPU vere e iPhone; poi H-02 e H-03
2. Plan7Architect (`docs/obiettivo-plan7.md`): P7-01 e P7-03 fatti, avanti con gli altri punti
3. PL-15 render a livelli (`docs/render-a-livelli.md`) e CAD Touch da CT-02 (`docs/obiettivo-cadtouch.md`)
4. Catasto → 3D e annuncio: banco privato su schede vere (GIA-69, GIA-70); computo con prezzari regionali (GIA-73)
5. Integrare le CLI verificate di CLI-Anything (Blender e FreeCAD solo dopo correzione e nuova verifica)

## Blocchi
- P.IVA del titolare per privacy e termini (Gian): non trovata nella posta
- Render nel cloud (H-15): scelta del fornitore GPU e della spesa (Gian), poi `RT_CLOUD_URL` e segreto `RT_CLOUD_TOKEN` (`docs/render-cloud.md`)
- Fascicolo online (F3): solo dopo il parere legale (Gian)
- PR #112 (PL-05, Codex): riallineata a main. In attesa della verifica della suite completa sul nuovo commit.

## Componenti condivisi
- Usa da altri repository: CLI-Anything
- Offre agli altri: Quote di spesa AI, limiti per IP e Turnstile (`worker/src/quota.js`, `worker/src/index.js`)

## Linee guida
Segue la versione **1.1.0** (`LINEE_GUIDA.md`).

## Registro aggiornamenti
- 2026-11-26 [Claude] Prima compilazione dai contenuti del repository; le voci "da confermare" vanno verificate.
- 2026-12-03 [Claude] Planimetria catastale (PDF/immagine) → 3D: scala letta dalla scheda, dati personali coperti nel dispositivo, scansione raddrizzata, riconoscimento e revisione del motore CAD → BIM; 11 prove unitarie e 1 nel browser, suite e2e 63/63 in locale (GIA-69).
- 2026-12-04 [Claude] Computo metrico estimativo: prezzari regionali letti dal file ufficiale (XLSX, ODS, XML, CSV, XPWE), ricerca e proposte, quantità collegate al modello, quadro con manodopera e sicurezza, analisi prezzi, aggiornamento d'edizione, export Excel e PriMus; 12 prove unitarie e 2 nel browser, e2e 64/64 in locale (GIA-73, `docs/computo-estimativo.md`).
- 2026-12-04 [Claude] Computo estimativo provato sul prezzario vero dell'Emilia-Romagna 2026 (23.857 voci, 22.705 con manodopera): importatore e proposte corretti di conseguenza, banco privato `scripts/banco-prezzario.mjs` (file fuori dal repository).
- 2026-12-04 [Claude] Computo stampabile in A4 (PDF) ed Excel impaginato; base comune shared/documento-a4.js per i capitolati; titolo dal nome del progetto.
- 2026-12-04 [Claude] Per l'annuncio (GIA-70): spaccato assonometrico PNG trasparente, pianta colorata per tipo di locale (3 versioni), avviso ai clienti nel link condiviso.
- 2026-12-08 [Claude] Arredo automatico per stile (GIA-70 punto 4): 4 stili sul catalogo esistente, posa con porte, finestre e passaggi liberi.
- 2026-12-08 [Claude] Spaccato come le planimetrie per agenzie (muri bianchi, sfondo azzurro, ombre morbide), arredi più curati e modelli realistici ottimizzati, pacchetto per l'annuncio in un clic con vista dall'alto per i portali.
- 2026-12-08 [Claude] Modalità agenzia (scheda catastale → pacchetto in automatico) e Fascicolo dell'immobile v0 (storico per immobile, base dell'ecosistema).
- 2026-12-08 [Claude] Fascicolo condiviso: schema dati v1 (unità, genealogia dei subalterni, eventi append-only, titoli/inviti/accessi) in docs/fascicolo-immobile.md; implementazione F1–F2 avviata in attesa del parere legale, F3 (archivio online) solo dopo il parere.
- 2026-12-08 [Claude] Fascicolo v2: pratiche precedenti, RTI letta (PDF/testo), DiCo/DiRi per impianto, APE (anche da APE Italia) e AQE, stato calcolato di agibilità, APE e impianti con avvisi; 5 prove unitarie, 2 e2e sul fascicolo (suite catasto 7/7).
- 2026-12-08 [Claude] RTI (bozza) sullo schema del Consiglio Notarile di Bologna: titoli, agibilità, impianti, APE dal fascicolo; confronto stato legittimo/rilievo con tolleranze art. 34-bis; Word, PDF e DXF a layer (docs/rti.md). Unitarie 111/111, e2e catasto 8/8; editor 44/49 (5 DXF/DWG non eseguibili senza CDN nel sandbox).
- 2026-12-08 [Claude] RTI provata su un caso reale (dati fuori dal repository): varianti, sanatoria art. 17 L.R. 23/2004, più committenti, testo agibilità, note per punti, sezione I omessa se vuota, titoli del PDF non orfani.
- 2026-12-08 [Claude] RTI, revisione RV-01 di ChatGPT (P0 e P1): soglia 34-bis sulla superficie assentita e data non presunta, esito indeterminato su geometrie non valide, porta→finestra, aperture spostate, muri accorciati e di spessore diverso senza falsi positivi, attestazione solo esplicita del tecnico; allineamento con punti omologhi e residui, ambiguità, rotazioni qualsiasi, sovrapposizione esatta dei locali, legenda su più tavole, stesse etichette in Word/PDF/DXF. In attesa della revisione indipendente.
- 2026-12-14 [Claude] Punti P7-01…P7-14 per superare Plan7Architect (`docs/obiettivo-plan7.md`), divisi fra Claude e Codex.
- 2026-12-14 [Claude] P7-01, primo passo: stato di fatto e comparativa gialli e rossi in pianta e nelle tavole (`shared/comparativa.js`, `editor-src/057-comparativa.js`).
- 2026-12-14 [Claude] Tolto il blocco «CI di GitHub ferma»: il 14/12 la CI di piantalibera gira ed è verde (PR #119, #120, #121 e main).
- 2026-12-14 [Claude] P7-03: muri a strati (stratigrafia nel pannello, retini e legenda nelle tavole, IFC con `IfcMaterialLayerSetUsage`).
- 2026-12-16 [Claude] Piano PL-15 render a livelli (`docs/render-a-livelli.md`), in risposta a Nano Banana 3 e senza dipendere da esso.
- 2026-12-18 [Claude] Punti H-01…H-12 per superare Homestyler (`docs/obiettivo-homestyler.md`, Linear GIA-86); H-01 render fotorealistico nel dispositivo (ray tracing WebGL2, senza quota né filigrana).
- 2026-12-18 [Claude] H-13 anteprima rapida e rete AI contro il rumore (OIDN in ONNX), H-14 motore WebGPU (immagini identiche a WebGL2), H-15 render nel cloud con lo stesso motore (servizio, Worker, pulsante).
- 2026-12-19 [Claude] Punti CT-01…CT-08 per superare CAD Touch (DWG → 3D → arredo da foto → render dal telefono), `docs/obiettivo-cadtouch.md`.
- 2026-12-21 [Claude] Unite su main le PR #113, #114, #115, #117, #118, #120, #121, #122, #123, #124 (conflitti negli elenchi di moduli e test risolti; `str`→`fStr` in fascicolo.js e `RT`→`RTI_ST` in 083-rti.js per nomi duplicati); pagine legali con titolare, indirizzo, Ordine, e-mail e PEC (manca la P.IVA); riepilogo dello stato.
- 2026-12-21 [Codex] Riallineato il nucleo distributivo PL-05 a main, conservata la lista dei moduli dell’editor e aggiunto il test PL-05 alla suite unitaria corrente.
- 2026-12-21 [Codex] Aggiornate le prove browser dell’annuncio e del prezzario per verificare lo ZIP scaricato e il recupero del file dopo ricarica. Il run precedente aveva 76 prove riuscite e 2 fallite.
