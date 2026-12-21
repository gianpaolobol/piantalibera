# [Claude] Pianta Libera — piano di sviluppo (2026-12-08)

> Unisce le decisioni prese con Gian tra il 3 e l'8 dicembre 2026 (risposta ad Aweshome e a Computy.ai) con il backlog PL-01…PL-11 di Codex (`docs/pl-05-layout-core.md`, PR #112). Non sostituisce quel backlog: usa gli stessi codici e aggiunge PL-12…PL-14. Coordinamento su Linear (progetto «Ecosistema — Coordinamento Claude ↔ ChatGPT»), formato dei commenti [STATO] / [FILE MODIFICATI] / [PROSSIMO STEP] / [AGENTE SUGGERITO].

## Obiettivo
Essere migliori e più competitivi di Aweshome (catasto → 3D per le agenzie) e di Computy.ai (computo dal progetto). Il vantaggio da difendere è che Pianta Libera fa tutto da **un solo modello**: planimetria → 3D modificabile → immagini per l'annuncio → computo e capitolati → link al cliente.

## Decisioni di Gian (fonte: chat del 3–8/12/2026)
1. Famiglia unica: Pianta Libera e Catasto Italia condividono il motore. Il catastale vive dentro Pianta Libera (`shared/catasto.js`).
2. Promozione verso le agenzie con adesivi in plastica con tag NFC stampati da Stampatello Bologna (GIA-71). I dati li fornisce Gian.
3. Computo con i prezzari regionali ufficiali (prova sull'Emilia-Romagna 2026). Manodopera dalla colonna «MDO senza 27,60 %», art. 41 c. 13–14 del D.Lgs. 36/2023. Ribasso calcolato su tutti i lavori come impostazione predefinita, sul netto della manodopera come opzione.
4. Documenti economici in A4 stampabile, con una base comune per tutti i capitolati, il titolo dell'intervento dal nome del progetto e gli importi in euro.
5. Lavoro in autonomia, senza conferme intermedie. Si chiede a Gian solo ciò che spetta a lui: dati, spese, unioni e pubblicazioni.

## Filoni e stato

| Codice | Filone | Fatto | Stato | Linear / PR |
|---|---|---|---|---|
| PL-02 | Catasto → 3D | scheda PDF o immagine, scala, raddrizzamento, muri, aperture, locali, oscuramento dei dati personali | testato, in revisione | GIA-69 · #113 |
| PL-04 | Spaccato e uscite per l'annuncio | spaccato assonometrico trasparente, pianta colorata (3 versioni), avviso ai clienti | testato, in revisione | GIA-70 · #115 |
| **PL-12** | Economia del progetto | prezzari CSV/XLSX/ODS/XPWE/XML, ricerca e proposte, computo collegato al modello, nuovi prezzi con analisi, manodopera, quadro economico, XLSX/XPWE/CSV, documento A4 | testato, in revisione | GIA-73 · #114 |
| **PL-13** | Agenzie immobiliari (commerciale) | — | da avviare: servono i dati di Gian | GIA-71 |
| **PL-14** | Base documentale A4 | `shared/documento-a4.js`, usato dal computo | in revisione con PL-12 | GIA-73 · #114 |
| PL-05 | Nucleo distributivo (Codex) | generatore rettangolare isolato | bozza | #112 |

## Prossimi passi (in ordine)
1. **Revisione e unione** di #113 → #115 e di #114: revisione di Codex (RV), unione di Gian. Nessuna nuova funzione costruita sopra codice non unito oltre a quanto già in coda.
2. **PL-12, limiti noti del computo:**
   - intonaco esterno distinto da quello interno, dal lato del muro verso l'esterno;
   - ringhiere a peso (kg/m, da tabella modificabile);
   - prima proposta corretta per le piastrelle del bagno;
   - prova dell'`.xpwe` in PriMus (serve Gian o un file di confronto).
3. **PL-04, ultimo punto di GIA-70:** arredo automatico per stile dei locali riconosciuti, solo con il catalogo esistente.
4. **PL-13, «pacchetto annuncio» in un clic:** zip con spaccati, piante, render e link al cliente con l'avviso, più una pagina per le agenzie. NFC e landing appena Gian fornisce dati e materiali.
5. **PL-14, capitolati sulla base A4:** stima sommaria dei lavori e capitolato speciale d'appalto (parte tecnica dalle voci del computo).

## Cosa serve da Gian
- Revisione e unione delle PR #113, #114, #115 (dopo la revisione di Codex).
- GIA-71: quantità e formato degli adesivi NFC, il link di destinazione e il preventivo di Stampatello.
- Facoltativo: un file `.xpwe` di riferimento aperto in PriMus, per verificare l'esportazione.

## Regole
Prima di ogni funzione: riuso (mappa dei collegamenti), branch `feat/…`, PR con i test eseguiti davvero. Nel dubbio si segnala, non si corregge in silenzio. Mai tavole o schede vere nel repository: solo dati sintetici.
