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
- 2026-12-04 [Claude] Per l'annuncio (GIA-70): spaccato assonometrico PNG trasparente, pianta colorata per tipo di locale (3 versioni), avviso ai clienti nel link condiviso.
- 2026-12-08 [Claude] Arredo automatico per stile (GIA-70 punto 4): 4 stili sul catalogo esistente, posa con porte, finestre e passaggi liberi.
- 2026-12-08 [Claude] Spaccato come le planimetrie per agenzie (muri bianchi, sfondo azzurro, ombre morbide), arredi più curati e modelli realistici ottimizzati, pacchetto per l'annuncio in un clic con vista dall'alto per i portali.
- 2026-12-08 [Claude] Modalità agenzia (scheda catastale → pacchetto in automatico) e Fascicolo dell'immobile v0 (storico per immobile, base dell'ecosistema).
- 2026-12-08 [Claude] Fascicolo condiviso: schema dati v1 (unità, genealogia dei subalterni, eventi append-only, titoli/inviti/accessi) in docs/fascicolo-immobile.md; implementazione F1–F2 avviata in attesa del parere legale, F3 (archivio online) solo dopo il parere.
- 2026-12-08 [Claude] Fascicolo v2: pratiche precedenti, RTI letta (PDF/testo), DiCo/DiRi per impianto, APE (anche da APE Italia) e AQE, stato calcolato di agibilità, APE e impianti con avvisi; 5 prove unitarie, 2 e2e sul fascicolo (suite catasto 7/7).
- 2026-12-08 [Claude] RTI (bozza) sullo schema del Consiglio Notarile di Bologna: titoli, agibilità, impianti, APE dal fascicolo; confronto stato legittimo/rilievo con tolleranze art. 34-bis; Word, PDF e DXF a layer (docs/rti.md). Unitarie 111/111, e2e catasto 8/8; editor 44/49 (5 DXF/DWG non eseguibili senza CDN nel sandbox).
- 2026-12-08 [Claude] RTI provata su un caso reale (dati fuori dal repository): varianti, sanatoria art. 17 L.R. 23/2004, più committenti, testo agibilità, note per punti, sezione I omessa se vuota, titoli del PDF non orfani.
- 2026-12-08 [Claude] RTI, revisione RV-01 di ChatGPT (P0 e P1): soglia 34-bis sulla superficie assentita e data non presunta, esito indeterminato su geometrie non valide, porta→finestra, aperture spostate, muri accorciati e di spessore diverso senza falsi positivi, attestazione solo esplicita del tecnico; allineamento con punti omologhi e residui, ambiguità, rotazioni qualsiasi, sovrapposizione esatta dei locali, legenda su più tavole, stesse etichette in Word/PDF/DXF. In attesa della revisione indipendente.
